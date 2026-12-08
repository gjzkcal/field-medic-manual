// content/target-version.yaml より新しい ACE-Anvil のタグ・Workshop の版・ゲーム本体の版を見つけ、知らせる Issue の文面を作る。
// 通信は scripts/target-version-check.ts が行い、ここには取ってきた値を読む・比べる・文面にする純関数だけを置く（テストのため）。
// Issue の本文には、形を確かめた値（タグ・版・日時・addon の名前）と URL だけを書く。上流のコミットメッセージやページの文章を
// 写さないのは、Issue を読んだ人や Claude が、外から来た文章を指示と取り違えないようにするため。

import { z } from "zod";

import type { TargetVersion } from "./target-version.ts";

export const ACE_REPO = "acemod/ACE-Anvil";
export const GAME_REPO = "BohemiaInteractive/Arma-Reforger-Script-Diff";
export const ISSUE_LABEL = "documentation";
// GitHub の compare（API と画面）は、変わったファイルを 300 個までしか返さない
export const COMPARE_FILE_LIMIT = 300;

const ACE_DEV_TAG = /^v(\d+)\.(\d+)\.(\d+)-dev(\d+)$/u;
const ACE_RELEASE_TAG = /^v(\d+)\.(\d+)\.(\d+)$/u;
const GAME_TAG = /^v(\d+)\.(\d+)\.(\d+)\.(\d+)$/u;

function numbers(match: RegExpExecArray | null): number[] | null {
  return match === null ? null : match.slice(1).map(Number);
}

/** ACE-Anvil のタグを比べられる数の並びにする。channel に合わないタグ（Dev なら v1.4.3 など）は null */
export function parseAceTag(tag: string, channel: TargetVersion["channel"]): number[] | null {
  return numbers((channel === "dev" ? ACE_DEV_TAG : ACE_RELEASE_TAG).exec(tag));
}

/** Script-Diff のタグ（v1.9.0.42）を数の並びにする */
export function parseGameTag(tag: string): number[] | null {
  return numbers(GAME_TAG.exec(tag));
}

export function parseWorkshopVersion(version: string): number[] | null {
  return numbers(/^(\d+)\.(\d+)\.(\d+)$/u.exec(version));
}

export function compareParts(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) {
      return diff;
    }
  }
  return 0;
}

/** タグの名前の一覧から、parse できるものの中で最も新しいものを返す。current より新しくなければ null */
export function newerTag(
  tags: readonly string[],
  current: string,
  parse: (tag: string) => number[] | null,
): string | null {
  const base = parse(current);
  if (base === null) {
    throw new Error(`今の版 ${current} を読めません`);
  }
  let best: { tag: string; parts: number[] } | null = null;
  for (const tag of tags) {
    const parts = parse(tag);
    if (parts !== null && compareParts(parts, best?.parts ?? base) > 0) {
      best = { tag, parts };
    }
  }
  return best?.tag ?? null;
}

const refsSchema = z.array(z.object({ ref: z.string() }));

/** `git/matching-refs/tags/…` の応答からタグの名前を取り出す */
export function tagNamesFromRefs(json: unknown): string[] {
  return refsSchema
    .parse(json)
    .map((r) => r.ref)
    .filter((ref) => ref.startsWith("refs/tags/"))
    .map((ref) => ref.slice("refs/tags/".length));
}

const compareSchema = z.object({ files: z.array(z.object({ filename: z.string() })).default([]) });

export interface CompareSummary {
  fileCount: number;
  /** 変わった医療の addon（`addons/medical_*`）の名前 */
  medicalAddons: string[];
  /** 変わったファイルが多く、API の応答に全部は入っていない */
  truncated: boolean;
}

export function summarizeCompare(json: unknown): CompareSummary {
  const files = compareSchema.parse(json).files.map((f) => f.filename);
  const addons = new Set<string>();
  for (const file of files) {
    const name = /^addons\/(medical_[a-z0-9_]+)\//u.exec(file)?.[1];
    if (name !== undefined) {
      addons.add(name);
    }
  }
  return {
    fileCount: files.length,
    medicalAddons: [...addons].toSorted(),
    truncated: files.length >= COMPARE_FILE_LIMIT,
  };
}

const nextDataSchema = z.object({
  props: z.object({
    pageProps: z.object({
      asset: z.object({
        id: z.string(),
        currentVersionNumber: z.string(),
        versions: z.array(z.object({ version: z.string(), createdAt: z.string() })).default([]),
      }),
    }),
  }),
});

export interface WorkshopCurrent {
  version: string;
  /** その版の公開の日時（GMT、`2026-11-25T21:08:01Z` の形）。ページに無ければ null */
  publishedAt: string | null;
}

/**
 * Workshop の MOD のページ（HTML）から、今の版を読む。ページは Next.js で作られ、表示に使う JSON が
 * `<script id="__NEXT_DATA__">` に入っている。形が変わったら例外にする（黙って「新しい版なし」にしないため）。
 */
export function parseWorkshopPage(html: string, id: string): WorkshopCurrent {
  const json = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/u.exec(
    html,
  )?.[1];
  if (json === undefined) {
    throw new Error(
      `Workshop の ${id} のページに __NEXT_DATA__ がありません（ページの作りが変わった）`,
    );
  }
  const parsed = nextDataSchema.safeParse(JSON.parse(json));
  if (!parsed.success) {
    throw new Error(
      `Workshop の ${id} のページの形が想定と違います:\n${z.prettifyError(parsed.error)}`,
    );
  }
  const { asset } = parsed.data.props.pageProps;
  if (asset.id !== id) {
    throw new Error(`Workshop の ${id} のページが、別の MOD（${asset.id}）を返しました`);
  }
  if (parseWorkshopVersion(asset.currentVersionNumber) === null) {
    throw new Error(`Workshop の ${id} の版を読めません`);
  }
  const createdAt = asset.versions.find((v) => v.version === asset.currentVersionNumber)?.createdAt;
  const publishedAt =
    createdAt !== undefined && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/u.test(createdAt)
      ? `${createdAt.slice(0, 19)}Z`
      : null;
  return { version: asset.currentVersionNumber, publishedAt };
}

export interface IssueDraft {
  title: string;
  body: string;
}

const FOOTER =
  "版を上げる手順は README の「対象の版を上げる手順」にある。上げないと決めたときは、理由を書いて閉じる（同じ題の Issue は二度と立たない）。\n\n" +
  "<sub>毎日の自動の確認（`.github/workflows/target-version-check.yml`）が立てた Issue。</sub>\n";

export function aceIssue(target: TargetVersion, tag: string, compare: CompareSummary): IssueDraft {
  const from = target.ace.tag;
  const medical = compare.truncated
    ? `変わったファイルが ${String(COMPARE_FILE_LIMIT)} 個を超え、API では全部を見られない。手元で \`git diff ${from} ${tag} -- addons/\` を見る`
    : compare.medicalAddons.length === 0
      ? "なし"
      : `あり（${compare.medicalAddons.map((a) => `\`${a}\``).join("、")}）`;
  return {
    title: `ACE-Anvil に新しいタグ ${tag} が出た`,
    body: [
      `\`content/target-version.yaml\` の ACE-Anvil のタグ（\`${from}\`、コミット \`${target.ace.commit}\`）より新しいタグ \`${tag}\` が出た。`,
      "",
      `- 差分: https://github.com/${ACE_REPO}/compare/${from}...${tag}`,
      `- 変わったファイル: ${compare.truncated ? `${String(COMPARE_FILE_LIMIT)} 個以上` : `${String(compare.fileCount)} 個`}`,
      `- 医療の MOD（\`addons/medical_*\`）の変更: ${medical}`,
      "",
      FOOTER,
    ].join("\n"),
  };
}

export interface WorkshopCheck {
  entry: TargetVersion["workshop"][number];
  current: WorkshopCurrent;
}

/** Workshop の MOD のどれかが対象の版より新しければ、1 件の Issue にまとめる（題は最も新しい版） */
export function workshopIssue(checks: readonly WorkshopCheck[]): IssueDraft | null {
  const newer = checks.filter(({ entry, current }) => {
    const now = parseWorkshopVersion(current.version);
    const base = parseWorkshopVersion(entry.version);
    return now !== null && base !== null && compareParts(now, base) > 0;
  });
  const newest = newer
    .map((c) => c.current.version)
    .toSorted((a, b) =>
      compareParts(parseWorkshopVersion(b) ?? [], parseWorkshopVersion(a) ?? []),
    )[0];
  if (newest === undefined) {
    return null;
  }
  const rows = checks.map(({ entry, current }) => {
    const version = newer.some((c) => c.entry.id === entry.id)
      ? `**${current.version}**（新しい）`
      : current.version;
    const published = current.publishedAt ?? "不明";
    return `| [${entry.name}](https://reforger.armaplatform.com/workshop/${entry.id}) | ${entry.version} | ${version} | ${published} |`;
  });
  return {
    title: `Workshop の ACE の MOD に新しい版 ${newest} が出た`,
    body: [
      "`content/target-version.yaml` の版より新しい版が Workshop に出た。",
      "",
      "| MOD | 対象の版 | Workshop の版 | 公開（GMT） |",
      "|---|---|---|---|",
      ...rows,
      "",
      "MOD は数分ずつずれて公開されるので、この表に出ていない MOD も、同じ版になっていないかを確かめる。",
      "",
      FOOTER,
    ].join("\n"),
  };
}

export function gameIssue(target: TargetVersion, tag: string): IssueDraft {
  const from = `v${target.game}`;
  return {
    title: `ゲーム本体の新しい版 ${tag.slice(1)} が出た`,
    body: [
      `\`content/target-version.yaml\` のゲーム本体の版（${target.game}）より新しい版 ${tag.slice(1)} の、公式のスクリプトの公開（${GAME_REPO}）が出た。`,
      "",
      `- スクリプトの差分: https://github.com/${GAME_REPO}/compare/${from}...${tag}（GitHub の画面は ${String(COMPARE_FILE_LIMIT)} ファイルで打ち切られるので、手元で \`git diff ${from} ${tag}\` を見る）`,
      "- スクリプトに加えて、prefab と設定の差分も確かめてから、`game` を上げる。",
      "",
      FOOTER,
    ].join("\n"),
  };
}
