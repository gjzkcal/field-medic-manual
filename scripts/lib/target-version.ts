// マニュアルが対象にしている版（content/target-version.yaml）と、その版を各ファイルに書き写す処理。
// 版は原稿の front matter・CSV の注記・YAML の先頭のコメントなどにも書いてある。そこを手で直すと漏れても気づけないので、
// 正をこの YAML に置き、各ファイルはここから書き換える（pnpm target:set）。ずれは target-version.test.ts が見つける。
// front matter から版を消して読み込みのときに引く形にしないのは、起動時の同期が md の本文のハッシュで入れ直しを決めており、
// 版だけ変えても DB に入れ直されなくなるため。

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";
import { z } from "zod";

import type { ModChannel } from "../../src/lib/bindings/ModChannel.ts";
import type { ModTarget } from "../../src/lib/bindings/ModTarget.ts";

export const TARGET_VERSION_FILE = join("content", "target-version.yaml");
export const TARGET_VERSION_SCHEMA_FILE = "target-version.v1.schema.json";
export const TARGET_VERSION_SCHEMA_ID = `./${TARGET_VERSION_SCHEMA_FILE}`;

// Record にしておくと、Rust 側で MOD が増えたときに、ここへの書き漏れが型の検査で見つかる
const MOD_TARGETS: Record<ModTarget, null> = {
  core: null,
  hitzones: null,
  circulation: null,
  breathing: null,
  defibrillation: null,
  ai: null,
  general: null,
};
const MOD_CHANNELS: Record<ModChannel, null> = { release: null, dev: null };
const CHANNEL_LABELS: Record<ModChannel, string> = { release: "Release", dev: "Dev" };

function isModTarget(value: unknown): value is ModTarget {
  return typeof value === "string" && Object.hasOwn(MOD_TARGETS, value);
}

function isModChannel(value: unknown): value is ModChannel {
  return typeof value === "string" && Object.hasOwn(MOD_CHANNELS, value);
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/u.test(value) && !Number.isNaN(Date.parse(value));
}

const WORKSHOP_VERSION = /^\d+\.\d+\.\d+$/u;
const GAME_VERSION = /^\d+(?:\.\d+){3}$/u;

const workshopEntrySchema = z.strictObject({
  name: z.string().min(1).meta({ description: "Workshop での MOD の名前" }),
  id: z
    .string()
    .regex(/^[0-9A-F]{16}$/u, "Workshop の ID（16 桁の 16 進、大文字）で書いてください")
    .meta({ description: "Workshop の ID（URL の末尾）" }),
  mod: z
    .custom<ModTarget>(isModTarget, "原稿の mod の値で書いてください")
    .optional()
    .meta({
      type: "string",
      enum: Object.keys(MOD_TARGETS),
      description: "この MOD の版を mod_version に使う原稿の mod。原稿の無い MOD は省く",
    }),
  version: z
    .string()
    .regex(WORKSHOP_VERSION, "Workshop の版（例: 1.5.42）で書いてください")
    .meta({ description: "Workshop の版" }),
  publishedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u, "GMT の日時（例: 2026-11-25T21:08:01Z）")
    .meta({ description: "Workshop でその版が公開された日時（GMT）" }),
});

export const targetVersionSchema = z
  .strictObject({
    $schema: z.literal(TARGET_VERSION_SCHEMA_ID),
    channel: z
      .custom<ModChannel>(isModChannel, "版は release / dev のどちらかです")
      .meta({ type: "string", enum: Object.keys(MOD_CHANNELS), description: "ACE の版" }),
    verifiedAt: z
      .string()
      .refine(isIsoDate, "YYYY-MM-DD で書いてください")
      .meta({ description: "原稿の中身を新しい版で確かめた日（YYYY-MM-DD）" }),
    ace: z.strictObject({
      tag: z
        .string()
        .regex(/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/u, "ACE-Anvil のタグ（例: v1.5.0-dev42）")
        .meta({ description: "読んだ ACE-Anvil のタグ" }),
      commit: z
        .string()
        .regex(/^[0-9a-f]{7,40}$/u, "16 進の小文字で 7〜40 桁")
        .meta({ description: "タグのコミット（原稿の ace_commit）" }),
      committedAt: z
        .string()
        .regex(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/u,
          "オフセット付きの日時（例: 2026-11-25T15:55:02-05:00）",
        )
        .meta({ description: "タグのコミットの日時（GitHub の表示のまま、オフセット付き）" }),
    }),
    game: z
      .string()
      .regex(GAME_VERSION, "ゲーム本体の版（例: 1.9.0.37）で書いてください")
      .meta({ description: "原稿の数値を確かめたゲーム本体の版（原稿の game_version）" }),
    workshop: z.array(workshopEntrySchema).min(1).meta({ description: "Workshop の MOD ごとの版" }),
  })
  .superRefine((target, ctx) => {
    const mods = new Set<string>();
    const ids = new Set<string>();
    for (const [i, entry] of target.workshop.entries()) {
      if (entry.mod !== undefined) {
        if (mods.has(entry.mod)) {
          ctx.addIssue({
            code: "custom",
            path: ["workshop", i, "mod"],
            message: `mod が重複しています: ${entry.mod}`,
          });
        }
        mods.add(entry.mod);
      }
      if (ids.has(entry.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["workshop", i, "id"],
          message: `id が重複しています: ${entry.id}`,
        });
      }
      ids.add(entry.id);
    }
    // CSV と YAML のコメントに書く「Workshop の版」は、全部入りの All in One の版を使うため
    if (!mods.has("general")) {
      ctx.addIssue({
        code: "custom",
        path: ["workshop"],
        message: "mod: general（All in One）の行が要ります",
      });
    }
  });

export type TargetVersion = z.infer<typeof targetVersionSchema>;

/** VS Code の YAML 拡張が読む JSON Schema の文字列（末尾に改行）。src/lib/json-schema.ts と同じ設定で作る */
export function targetVersionJsonSchemaText(): string {
  const json = z.toJSONSchema(targetVersionSchema, {
    target: "draft-7",
    io: "input",
    unrepresentable: "any",
  });
  return `${JSON.stringify(json, null, 2)}\n`;
}

export function parseTargetVersion(text: string): TargetVersion {
  const result = targetVersionSchema.safeParse(parse(text));
  if (!result.success) {
    throw new Error(`${TARGET_VERSION_FILE} の形が違います:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export function readTargetVersion(root: string): TargetVersion {
  return parseTargetVersion(readFileSync(join(root, TARGET_VERSION_FILE), "utf8"));
}

export function workshopVersionOf(target: TargetVersion, mod: string): string {
  const entry = target.workshop.find((e) => e.mod === mod);
  if (entry === undefined) {
    throw new Error(`${TARGET_VERSION_FILE} の workshop に mod: ${mod} の行がありません`);
  }
  return entry.version;
}

function allInOneVersion(target: TargetVersion): string {
  return workshopVersionOf(target, "general");
}

/** 置き換える箇所が 1 つも無ければ例外にする（書き方が変わって黙って素通りするのを防ぐ） */
function replaceRequired(
  text: string,
  pattern: RegExp,
  replacement: string,
  file: string,
  what: string,
): string {
  if (!pattern.test(text)) {
    throw new Error(`${file} に${what}が見つかりません`);
  }
  return text.replace(pattern, () => replacement);
}

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/u;

function frontMatterValue(frontMatter: string, key: string): string | null {
  const value = new RegExp(`^${key}:[ \\t]*(.*)$`, "mu").exec(frontMatter)?.[1];
  return value === undefined ? null : value.trim().replace(/^"(.*)"$/u, "$1");
}

/** 原稿（content/manuals/*.md）の front matter の版と、本文の「本体（版）」を書き換える */
export function replaceManualVersions(text: string, target: TargetVersion, file: string): string {
  const match = FRONT_MATTER.exec(text);
  if (match === null) {
    throw new Error(`${file} に front matter がありません`);
  }
  const frontMatter = match[1] ?? "";
  const channel = frontMatterValue(frontMatter, "channel");
  if (channel !== target.channel) {
    throw new Error(
      `${file} の channel（${channel ?? "なし"}）が ${TARGET_VERSION_FILE} の channel（${target.channel}）と違います`,
    );
  }
  const mod = frontMatterValue(frontMatter, "mod") ?? "";
  const lines: [string, string][] = [
    ["mod_version", `"${workshopVersionOf(target, mod)}"`],
    ["ace_commit", `"${target.ace.commit}"`],
    ["game_version", `"${target.game}"`],
    // YAML の日付型のまま書く（これまでの原稿の書き方に合わせる。読み込みはどちらの形でも受け付ける）
    ["verified_at", target.verifiedAt],
  ];
  let replaced = frontMatter;
  for (const [key, value] of lines) {
    replaced = replaceRequired(
      replaced,
      new RegExp(`^${key}:.*$`, "mu"),
      `${key}: ${value}`,
      file,
      `の front matter の ${key}`,
    );
  }
  const body = text.slice(match[0].length).replaceAll(/本体（\d+(?:\.\d+){3}）/gu, () => {
    return `本体（${target.game}）`;
  });
  return `---\n${replaced}\n---\n${body}`;
}

/** グラフの CSV（content/manuals/data/*.csv）の先頭の注記「ACE Medical（Dev 版の番号）」を書き換える */
export function replaceCsvVersion(text: string, target: TargetVersion, file: string): string {
  return replaceRequired(
    text,
    /ACE Medical（(?:Dev|Release) [^）]*）/gu,
    `ACE Medical（${CHANNEL_LABELS[target.channel]} ${allInOneVersion(target)}）`,
    file,
    "の注記「ACE Medical（Dev 版の番号）」",
  );
}

/**
 * フロー・クイック表・用語集の YAML の verifiedAt と、先頭のコメントの版を書き換える。
 * コメントの版は、書いてあるファイルだけ直す（版を書いていないフローもある）。本文の値は触らない。
 */
export function replaceYamlVersions(text: string, target: TargetVersion, file: string): string {
  const replaced = replaceRequired(
    text,
    /^verifiedAt:.*$/mu,
    `verifiedAt: "${target.verifiedAt}"`,
    file,
    "の verifiedAt",
  );
  return replaced.replaceAll(/^#.*$/gmu, (line) =>
    line
      .replaceAll(/ACE-Anvil の v[0-9A-Za-z.-]*[0-9A-Za-z]/gu, `ACE-Anvil の ${target.ace.tag}`)
      .replaceAll(/Workshop の \d+\.\d+\.\d+/gu, `Workshop の ${allInOneVersion(target)}`)
      .replaceAll(/ゲーム本体 \d+(?:\.\d+){3}/gu, `ゲーム本体 ${target.game}`),
  );
}

const ABOUT_BLOCK = /(<!-- target-version:start[^\n]*-->\n)[\s\S]*?(<!-- target-version:end -->)/u;

/** 「このマニュアルの読み方」の、印（target-version:start〜end）の間を版の説明で置き換える */
export function replaceAboutVersions(text: string, target: TargetVersion, file: string): string {
  if (!ABOUT_BLOCK.test(text)) {
    throw new Error(`${file} に <!-- target-version:start --> 〜 end の印が見つかりません`);
  }
  return text.replace(ABOUT_BLOCK, (_match, start: string, end: string) =>
    [start, aboutBlock(target), "\n", end].join(""),
  );
}

function aboutBlock(target: TargetVersion): string {
  const versions = new Set(target.workshop.map((e) => e.version));
  const [onlyVersion] = versions;
  const same = versions.size === 1 && onlyVersion !== undefined;
  const channel = CHANNEL_LABELS[target.channel];
  return [
    same
      ? `- 対象は ACE Medical の **${channel} 版**。Workshop の版の番号は、どの MOD も ${onlyVersion}。`
      : `- 対象は ACE Medical の **${channel} 版**。Workshop の版の番号は、MOD ごとに下の表のとおり。`,
    "",
    "| MOD（Workshop の名前） | 版 | Workshop の公開 |",
    "|---|---|---|",
    ...workshopRows(target),
    "",
    `- 読んだソースは ACE-Anvil のタグ \`${target.ace.tag}\`（コミット \`${target.ace.commit}\`、${commitTime(target.ace.committedAt)}）。`,
    same
      ? `- 各原稿に付けた版は、その原稿の MOD の版（どれも ${onlyVersion}）。`
      : "- 各原稿に付けた版は、その原稿の MOD の版。",
    `- ゲーム本体は ${target.game} で確かめた。`,
  ].join("\n");
}

// 同じ版の MOD は 1 行にまとめる（7 行並べると、版がそろっていることが読み取りにくいため）。
// All in One は個別の MOD の代わりに入れるものなので、版が同じでも別の行にする
function workshopRows(target: TargetVersion): string[] {
  const groups = new Map<string, TargetVersion["workshop"]>();
  const allInOne = target.workshop.filter((e) => e.mod === "general");
  for (const entry of target.workshop) {
    if (entry.mod !== "general") {
      groups.set(entry.version, [...(groups.get(entry.version) ?? []), entry]);
    }
  }
  return [...groups.values(), allInOne]
    .filter((entries) => entries.length > 0)
    .map((entries) => {
      const names = entries.map((e) => e.name).join(" ／ ");
      const version = entries[0]?.version ?? "";
      return `| ${names} | ${version} | ${publishedRange(entries.map((e) => e.publishedAt))} |`;
    });
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** `2026-11-25T21:08:01Z` → ["2026-11-26", "06:08"]（JST） */
function jst(iso: string): [string, string] {
  const shifted = new Date(Date.parse(iso) + JST_OFFSET_MS).toISOString();
  return [shifted.slice(0, 10), shifted.slice(11, 16)];
}

/** `2026-11-25T21:08:01Z` → ["2026-11-25", "21:08:01"]（書いてあるとおり） */
function original(iso: string): [string, string] {
  return [iso.slice(0, 10), iso.slice(11, 19)];
}

function range([firstDate, firstTime]: [string, string], [lastDate, lastTime]: [string, string]) {
  if (firstDate === lastDate) {
    return firstTime === lastTime
      ? `${firstDate} ${firstTime}`
      : `${firstDate} ${firstTime}〜${lastTime}`;
  }
  return `${firstDate} ${firstTime}〜${lastDate} ${lastTime}`;
}

function publishedRange(times: string[]): string {
  const sorted = times.toSorted();
  const first = sorted[0] ?? "";
  const last = sorted.at(-1) ?? first;
  return `${range(jst(first), jst(last))} JST ／ 原文 ${range(original(first), original(last))} GMT`;
}

/** `2026-11-25T15:55:02-05:00` → `2026-11-26 05:55 JST ／ 原文 2026-11-25 15:55:02 -0500` */
function commitTime(iso: string): string {
  const [date, time] = jst(iso);
  const offset = iso.slice(19).replace(":", "");
  return `${date} ${time} JST ／ 原文 ${iso.slice(0, 10)} ${iso.slice(11, 19)} ${offset}`;
}

export interface TargetFile {
  /** リポジトリの根からのパス（区切りは /） */
  path: string;
  replace: (text: string, target: TargetVersion, file: string) => string;
}

const MANUALS_DIR = "content/manuals";
const ABOUT_FILE = `${MANUALS_DIR}/about-this-manual.md`;

function listFiles(root: string, dir: string, suffix: string): string[] {
  return readdirSync(join(root, dir))
    .filter((name) => name.endsWith(suffix))
    .toSorted()
    .map((name) => `${dir}/${name}`);
}

/**
 * 版を書き写すファイルの一覧。medication.yaml の verifiedAt は、薬の設定値を確かめた日で版上げとは別に直すので含めない。
 */
export function targetFiles(root: string): TargetFile[] {
  const manuals = listFiles(root, MANUALS_DIR, ".md").map((path): TargetFile => ({
    path,
    replace:
      path === ABOUT_FILE
        ? (text, target, file) =>
            replaceAboutVersions(replaceManualVersions(text, target, file), target, file)
        : replaceManualVersions,
  }));
  const csvs = listFiles(root, `${MANUALS_DIR}/data`, ".csv").map((path): TargetFile => ({
    path,
    replace: replaceCsvVersion,
  }));
  const yamls = [
    ...listFiles(root, "content/flows", ".flow.yaml"),
    "content/quickref.yaml",
    "content/glossary.yaml",
  ].map((path): TargetFile => ({ path, replace: replaceYamlVersions }));
  return [...manuals, ...csvs, ...yamls];
}
