import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { Ajv } from "ajv";
import { describe, expect, it } from "vite-plus/test";
import { parse } from "yaml";

import {
  parseTargetVersion,
  readTargetVersion,
  replaceAboutVersions,
  replaceCsvVersion,
  replaceManualVersions,
  replaceYamlVersions,
  TARGET_VERSION_FILE,
  TARGET_VERSION_SCHEMA_FILE,
  TARGET_VERSION_SCHEMA_ID,
  type TargetVersion,
  targetFiles,
  targetVersionJsonSchemaText,
  targetVersionSchema,
} from "./target-version.ts";

const ROOT = join(import.meta.dirname, "..", "..");

// 版は実在しない値にする（実際の版を上げても、このテストを直さずに済むように）
const TARGET: TargetVersion = {
  $schema: TARGET_VERSION_SCHEMA_ID,
  channel: "dev",
  verifiedAt: "2099-01-02",
  ace: { tag: "v9.9.0-dev99", commit: "0123abcd", committedAt: "2099-01-01T20:30:00-05:00" },
  game: "9.9.9.9",
  workshop: [
    {
      name: "MOD A",
      id: "0000000000000001",
      mod: "core",
      version: "9.9.9",
      publishedAt: "2099-01-01T21:00:00Z",
    },
    {
      name: "MOD B",
      id: "0000000000000002",
      mod: "breathing",
      version: "9.9.8",
      publishedAt: "2099-01-02T01:02:03Z",
    },
    {
      name: "All",
      id: "0000000000000003",
      mod: "general",
      version: "9.9.9",
      publishedAt: "2099-01-01T21:00:00Z",
    },
  ],
};

function manual(mod: string, body = "本文\n"): string {
  return [
    "---",
    "title: 例",
    `mod: ${mod}`,
    "channel: dev",
    'mod_version: "1.0.0"',
    'ace_commit: "aaaaaaa"',
    'game_version: "1.0.0.0"',
    "verified_at: 2000-01-01",
    "order: 1",
    "---",
    body,
  ].join("\n");
}

describe("版の書き換え", () => {
  it("原稿の front matter を、原稿の mod の Workshop の版にそろえる", () => {
    const out = replaceManualVersions(manual("breathing"), TARGET, "x.md");
    expect(out).toContain('mod_version: "9.9.8"');
    expect(out).toContain('ace_commit: "0123abcd"');
    expect(out).toContain('game_version: "9.9.9.9"');
    expect(out).toContain("verified_at: 2099-01-02\n");
    expect(out).toContain("title: 例\nmod: breathing\n");
    expect(out.endsWith("---\n本文\n")).toBe(true);
  });

  it("原稿の本文の「本体（版）」も書き換え、ほかの 4 桁の版は触らない", () => {
    const body = "- 数値は本体（1.0.0.0）の閾値。[1.3.0.130 Changelog](https://example.com)\n";
    const out = replaceManualVersions(manual("core", body), TARGET, "x.md");
    expect(out).toContain("本体（9.9.9.9）の閾値。[1.3.0.130 Changelog]");
  });

  it("Workshop に行の無い mod・違う channel・版の行の無い原稿は例外にする", () => {
    expect(() => replaceManualVersions(manual("ai"), TARGET, "x.md")).toThrow(/mod: ai/u);
    expect(() =>
      replaceManualVersions(
        manual("core").replace("channel: dev", "channel: release"),
        TARGET,
        "x.md",
      ),
    ).toThrow(/channel/u);
    expect(() =>
      replaceManualVersions(
        manual("core").replace('game_version: "1.0.0.0"\n', ""),
        TARGET,
        "x.md",
      ),
    ).toThrow(/game_version/u);
  });

  it("CSV の注記を All in One の版にする", () => {
    const csv = "# 説明\n# ACE Medical（Dev 1.0.0）のコードの式から計算した目安。\n経過,値\n0,1\n";
    expect(replaceCsvVersion(csv, TARGET, "x.csv")).toBe(
      "# 説明\n# ACE Medical（Dev 9.9.9）のコードの式から計算した目安。\n経過,値\n0,1\n",
    );
    expect(() => replaceCsvVersion("経過,値\n", TARGET, "x.csv")).toThrow(/注記/u);
  });

  it("YAML の verifiedAt とコメントの版を書き換え、本文の値は触らない", () => {
    const yaml = [
      "# Dev 版（Workshop の 1.0.0、ACE-Anvil の v1.0.0-dev1）とゲーム本体 1.0.0.0 で確かめた。",
      "$schema: ./x.json",
      'verifiedAt: "2000-01-01"',
      "text: ゲーム本体 1.0.0.0 の値",
      "",
    ].join("\n");
    expect(replaceYamlVersions(yaml, TARGET, "x.yaml")).toBe(
      [
        "# Dev 版（Workshop の 9.9.9、ACE-Anvil の v9.9.0-dev99）とゲーム本体 9.9.9.9 で確かめた。",
        "$schema: ./x.json",
        'verifiedAt: "2099-01-02"',
        "text: ゲーム本体 1.0.0.0 の値",
        "",
      ].join("\n"),
    );
    expect(() => replaceYamlVersions("rows: []\n", TARGET, "x.yaml")).toThrow(/verifiedAt/u);
  });

  it("about の印の間を作り直し、同じ版の MOD を 1 行にまとめ、時刻を JST と原文で書く", () => {
    const text = [
      "## 対象の版と MOD",
      "",
      "<!-- target-version:start（説明） -->",
      "- 古い内容",
      "<!-- target-version:end -->",
      "- 手で書く違いの文",
      "",
    ].join("\n");
    expect(replaceAboutVersions(text, TARGET, "about.md")).toBe(
      [
        "## 対象の版と MOD",
        "",
        "<!-- target-version:start（説明） -->",
        "- 対象は ACE Medical の **Dev 版**。Workshop の版の番号は、MOD ごとに下の表のとおり。",
        "",
        "| MOD（Workshop の名前） | 版 | Workshop の公開 |",
        "|---|---|---|",
        "| MOD A | 9.9.9 | 2099-01-02 06:00 JST ／ 原文 2099-01-01 21:00:00 GMT |",
        "| MOD B | 9.9.8 | 2099-01-02 10:02 JST ／ 原文 2099-01-02 01:02:03 GMT |",
        "| All | 9.9.9 | 2099-01-02 06:00 JST ／ 原文 2099-01-01 21:00:00 GMT |",
        "",
        "- 読んだソースは ACE-Anvil のタグ `v9.9.0-dev99`（コミット `0123abcd`、2099-01-02 10:30 JST ／ 原文 2099-01-01 20:30:00 -0500）。",
        "- 各原稿に付けた版は、その原稿の MOD の版。",
        "- ゲーム本体は 9.9.9.9 で確かめた。",
        "<!-- target-version:end -->",
        "- 手で書く違いの文",
        "",
      ].join("\n"),
    );
    expect(() => replaceAboutVersions("本文\n", TARGET, "about.md")).toThrow(/印/u);
  });

  it("版がそろっていれば、版を 1 つだけ書き、公開の時刻を範囲で書く", () => {
    const same: TargetVersion = {
      ...TARGET,
      workshop: TARGET.workshop.map((e) => ({ ...e, version: "9.9.9" })),
    };
    const text = "<!-- target-version:start -->\n<!-- target-version:end -->\n";
    const out = replaceAboutVersions(text, same, "about.md");
    expect(out).toContain("Workshop の版の番号は、どの MOD も 9.9.9。");
    expect(out).toContain(
      "| MOD A ／ MOD B | 9.9.9 | 2099-01-02 06:00〜10:02 JST ／ 原文 2099-01-01 21:00:00〜2099-01-02 01:02:03 GMT |",
    );
    expect(out).toContain("その原稿の MOD の版（どれも 9.9.9）。");
  });
});

function parsed(value: unknown): boolean {
  return targetVersionSchema.safeParse(value).success;
}

describe("対象の版のファイル", () => {
  it("書き間違いはスキーマで見つかる", () => {
    expect(parsed(TARGET)).toBe(true);
    expect(parsed({ ...TARGET, game: "9.9.9" })).toBe(false);
    expect(parsed({ ...TARGET, verifiedAt: "2099-1-2" })).toBe(false);
    expect(parsed({ ...TARGET, ace: { ...TARGET.ace, commit: "0123ABCD" } })).toBe(false);
    expect(parsed({ ...TARGET, workshop: TARGET.workshop.slice(0, 2) })).toBe(false);
    expect(parsed({ ...TARGET, workshop: [...TARGET.workshop, TARGET.workshop[0]] })).toBe(false);
    expect(parsed({ ...TARGET, version: "9.9.9" })).toBe(false);
  });

  it("YAML の形の間違いは、ファイル名と場所を添えて知らせる", () => {
    expect(() => parseTargetVersion("channel: dev\n")).toThrow(/target-version\.yaml/u);
  });

  it("JSON Schema を content/ に書き出し、YAML がそれに合う（エディタでエラーが出ない）", () => {
    const path = join(ROOT, "content", TARGET_VERSION_SCHEMA_FILE);
    const text = targetVersionJsonSchemaText();
    let current: string | null = null;
    try {
      current = readFileSync(path, "utf8");
    } catch {
      current = null;
    }
    if (current !== text) {
      writeFileSync(path, text);
    }
    expect(readFileSync(path, "utf8")).toBe(text);

    const value: unknown = parse(readFileSync(join(ROOT, TARGET_VERSION_FILE), "utf8"));
    const validate = new Ajv({ allErrors: true }).compile(JSON.parse(text));
    validate(value);
    expect(validate.errors ?? []).toStrictEqual([]);
  });
});

// 版を上げたときの書き換え漏れ・手で直した所のずれを、pnpm test（CI）で見つけるため
describe("リポジトリの版", () => {
  const target = readTargetVersion(ROOT);
  const files = targetFiles(ROOT);

  it("原稿・CSV・フロー・クイック表・用語集を対象にしている", () => {
    const paths = files.map((f) => f.path);
    expect(paths).toContain("content/manuals/about-this-manual.md");
    expect(paths).toContain("content/manuals/hemorrhage.md");
    expect(paths.filter((p) => p.endsWith(".csv")).length).toBeGreaterThan(0);
    expect(paths.filter((p) => p.endsWith(".flow.yaml")).length).toBeGreaterThan(0);
    expect(paths).toContain("content/quickref.yaml");
    expect(paths).toContain("content/glossary.yaml");
  });

  it.each(files)("$path の版は content/target-version.yaml とそろっている", ({ path, replace }) => {
    const text = readFileSync(join(ROOT, path), "utf8");
    expect(
      replace(text, target, path),
      `${path} の版が content/target-version.yaml とずれています。pnpm target:set を実行してください`,
    ).toBe(text);
  });
});
