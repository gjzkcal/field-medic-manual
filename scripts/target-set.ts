// 使い方: pnpm target:set          content/target-version.yaml の版を、原稿・CSV・フロー・クイック表・用語集に書き写す
//         pnpm target:set --check  書き込まずに、ずれているファイルを挙げる（ずれがあれば終了コード 1）
// 版を上げる手順は README の「対象の版を上げる手順」。verifiedAt はこのスクリプトでは変えない（YAML に確かめた日を書く）。

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

import { readTargetVersion, TARGET_VERSION_FILE, targetFiles } from "./lib/target-version.ts";

const ROOT = join(import.meta.dirname, "..");
const check = process.argv.includes("--check");

let target;
try {
  target = readTargetVersion(ROOT);
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}

const changed: string[] = [];
const failures: string[] = [];
for (const { path, replace } of targetFiles(ROOT)) {
  const full = join(ROOT, path);
  const text = readFileSync(full, "utf8");
  let next: string;
  try {
    next = replace(text, target, path);
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
    continue;
  }
  if (next !== text) {
    changed.push(path);
    if (!check) {
      writeFileSync(full, next);
    }
  }
}

for (const failure of failures) {
  process.stderr.write(`${failure}\n`);
}
if (failures.length > 0) {
  process.stderr.write(
    "書き換えられないファイルがあります。上の箇所を直してから、もう一度実行してください。\n",
  );
  process.exit(1);
}

const summary = `ACE ${target.ace.tag}（${target.ace.commit}）、本体 ${target.game}、確認日 ${target.verifiedAt}`;
if (changed.length === 0) {
  process.stdout.write(`どのファイルも ${TARGET_VERSION_FILE} とそろっています（${summary}）。\n`);
} else if (check) {
  process.stderr.write(
    `${TARGET_VERSION_FILE} とずれているファイルがあります。pnpm target:set で書き換えてください:\n${changed.map((p) => `  ${p}\n`).join("")}`,
  );
  process.exit(1);
} else {
  process.stdout.write(
    `${String(changed.length)} 個のファイルを ${summary} に書き換えました:\n${changed.map((p) => `  ${p}\n`).join("")}` +
      "about-this-manual.md の、前の版との違いの文は手で書き直してください。\n",
  );
}
