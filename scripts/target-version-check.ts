// 使い方: node scripts/target-version-check.ts                 新しい版を探して、立てる Issue の文面を表示する（書き込まない）
//         node scripts/target-version-check.ts --create-issues  同じ題の Issue（閉じたものを含む）が無ければ立てる（Actions で使う）
// 環境変数 GITHUB_TOKEN があれば GitHub の API に添える（--create-issues では必須）。GITHUB_REPOSITORY は Issue を立てるリポジトリ。
// .github/workflows/target-version-check.yml が毎日動かす。

import { join } from "node:path";
import process from "node:process";

import {
  ACE_REPO,
  aceIssue,
  GAME_REPO,
  gameIssue,
  type IssueDraft,
  ISSUE_LABEL,
  newerTag,
  parseAceTag,
  parseGameTag,
  parseWorkshopPage,
  summarizeCompare,
  tagNamesFromRefs,
  type WorkshopCheck,
  workshopIssue,
} from "./lib/target-version-check.ts";
import { readTargetVersion } from "./lib/target-version.ts";

const ROOT = join(import.meta.dirname, "..");
const createIssues = process.argv.includes("--create-issues");
const token = process.env["GITHUB_TOKEN"] ?? "";
const repository = process.env["GITHUB_REPOSITORY"] ?? "gjzkcal/field-medic-manual";
// 利用者の情報を送らないよう、ツールの名前だけを名乗る
const USER_AGENT = "field-medic-manual-target-version-check";

async function github(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": USER_AGENT,
  };
  if (token !== "") {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const response = await fetch(`https://api.github.com/${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`GitHub の API（${path}）が ${String(response.status)} を返しました`);
  }
  return response.json();
}

async function workshopPage(id: string): Promise<string> {
  const response = await fetch(`https://reforger.armaplatform.com/workshop/${id}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!response.ok) {
    throw new Error(`Workshop の ${id} のページが ${String(response.status)} を返しました`);
  }
  return response.text();
}

async function findDrafts(): Promise<IssueDraft[]> {
  const target = readTargetVersion(ROOT);
  const drafts: IssueDraft[] = [];

  const aceTags = tagNamesFromRefs(await github(`repos/${ACE_REPO}/git/matching-refs/tags/v`));
  const aceTag = newerTag(aceTags, target.ace.tag, (tag) => parseAceTag(tag, target.channel));
  process.stdout.write(`ACE-Anvil: 対象 ${target.ace.tag}、最新 ${aceTag ?? "（同じ）"}\n`);
  if (aceTag !== null) {
    const compare = await github(`repos/${ACE_REPO}/compare/${target.ace.tag}...${aceTag}`);
    drafts.push(aceIssue(target, aceTag, summarizeCompare(compare)));
  }

  const checks: WorkshopCheck[] = [];
  for (const entry of target.workshop) {
    const current = parseWorkshopPage(await workshopPage(entry.id), entry.id);
    process.stdout.write(`Workshop: ${entry.name} 対象 ${entry.version}、今 ${current.version}\n`);
    checks.push({ entry, current });
  }
  const workshop = workshopIssue(checks);
  if (workshop !== null) {
    drafts.push(workshop);
  }

  const gameTags = tagNamesFromRefs(await github(`repos/${GAME_REPO}/git/matching-refs/tags/v`));
  const gameTag = newerTag(gameTags, `v${target.game}`, parseGameTag);
  process.stdout.write(`ゲーム本体: 対象 ${target.game}、最新 ${gameTag ?? "（同じ）"}\n`);
  if (gameTag !== null) {
    drafts.push(gameIssue(target, gameTag));
  }
  return drafts;
}

const issueSchemaTitle = (json: unknown): string[] =>
  Array.isArray(json)
    ? json.flatMap((item: unknown) =>
        typeof item === "object" &&
        item !== null &&
        "title" in item &&
        typeof item.title === "string"
          ? [item.title]
          : [],
      )
    : [];

// 閉じた Issue も見る。上げないと決めて閉じた版の Issue を、毎日立て直さないため
async function existingTitles(): Promise<Set<string>> {
  const titles = new Set<string>();
  for (let page = 1; ; page += 1) {
    const items = issueSchemaTitle(
      await github(`repos/${repository}/issues?state=all&per_page=100&page=${String(page)}`),
    );
    for (const title of items) {
      titles.add(title);
    }
    if (items.length < 100) {
      return titles;
    }
  }
}

async function main(): Promise<void> {
  const drafts = await findDrafts();
  if (drafts.length === 0) {
    process.stdout.write("新しい版はありません。\n");
    return;
  }
  if (!createIssues) {
    for (const draft of drafts) {
      process.stdout.write(`\n--- ${draft.title}\n${draft.body}`);
    }
    return;
  }
  if (token === "") {
    throw new Error("--create-issues には GITHUB_TOKEN が要ります");
  }
  const titles = await existingTitles();
  for (const draft of drafts) {
    if (titles.has(draft.title)) {
      process.stdout.write(`立て済み: ${draft.title}\n`);
      continue;
    }
    await github(`repos/${repository}/issues`, {
      method: "POST",
      body: JSON.stringify({ title: draft.title, body: draft.body, labels: [ISSUE_LABEL] }),
    });
    process.stdout.write(`立てた: ${draft.title}\n`);
  }
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
