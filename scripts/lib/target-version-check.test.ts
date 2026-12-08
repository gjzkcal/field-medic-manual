import { describe, expect, it } from "vite-plus/test";

import {
  aceIssue,
  compareParts,
  gameIssue,
  newerTag,
  parseAceTag,
  parseGameTag,
  parseWorkshopPage,
  summarizeCompare,
  tagNamesFromRefs,
  workshopIssue,
} from "./target-version-check.ts";
import { TARGET_VERSION_SCHEMA_ID, type TargetVersion } from "./target-version.ts";

// 版は実在しない値にする（実際の版を上げても、このテストを直さずに済むように）
const TARGET: TargetVersion = {
  $schema: TARGET_VERSION_SCHEMA_ID,
  channel: "dev",
  verifiedAt: "2099-01-02",
  ace: { tag: "v9.9.0-dev9", commit: "0123abcd", committedAt: "2099-01-01T20:30:00-05:00" },
  game: "9.9.0.9",
  workshop: [
    {
      name: "MOD A",
      id: "000000000000000A",
      mod: "core",
      version: "9.9.9",
      publishedAt: "2099-01-01T21:00:00Z",
    },
    {
      name: "All",
      id: "000000000000000B",
      mod: "general",
      version: "9.9.9",
      publishedAt: "2099-01-01T21:00:00Z",
    },
  ],
};

function dev(tag: string): number[] | null {
  return parseAceTag(tag, "dev");
}

describe("版の比べ方", () => {
  it("Dev のタグは dev の番号まで数で比べる（文字列の順では dev10 が dev9 より前になる）", () => {
    expect(dev("v9.9.0-dev10")).toStrictEqual([9, 9, 0, 10]);
    expect(dev("v1.4.3")).toBeNull();
    expect(parseAceTag("v1.4.3", "release")).toStrictEqual([1, 4, 3]);
    expect(
      newerTag(["v9.9.0-dev8", "v9.9.0-dev10", "v1.4.3", "v9.9.0-dev9"], "v9.9.0-dev9", dev),
    ).toBe("v9.9.0-dev10");
    expect(newerTag(["v10.0.0-dev1", "v9.9.0-dev99"], "v9.9.0-dev9", dev)).toBe("v10.0.0-dev1");
  });

  it("新しいタグが無ければ null、今の版を読めなければ例外", () => {
    expect(newerTag(["v9.9.0-dev8", "v9.9.0-dev9"], "v9.9.0-dev9", dev)).toBeNull();
    expect(() => newerTag([], "9.9", parseGameTag)).toThrow(/9\.9/u);
  });

  it("本体のタグは 4 つの数で比べる", () => {
    expect(newerTag(["v9.9.0.8", "v9.9.0.10", "v9.9.1"], "v9.9.0.9", parseGameTag)).toBe(
      "v9.9.0.10",
    );
    expect(compareParts([1, 2], [1, 2, 0])).toBe(0);
  });

  it("matching-refs の応答からタグの名前を取り出す", () => {
    expect(
      tagNamesFromRefs([{ ref: "refs/tags/v9.9.0-dev9", object: {} }, { ref: "refs/heads/x" }]),
    ).toStrictEqual(["v9.9.0-dev9"]);
    expect(() => tagNamesFromRefs({ message: "Not Found" })).toThrow(/expected array/u);
  });
});

describe("ACE-Anvil の差分", () => {
  it("変わった医療の addon の名前を、重複なく並べる", () => {
    const summary = summarizeCompare({
      files: [
        { filename: "addons/medical_core/scripts/a.c" },
        { filename: "addons/medical_core/scripts/b.c" },
        { filename: "addons/medical_breathing/prefabs/c.et" },
        { filename: "addons/core/scripts/d.c" },
        { filename: "docs/medical_core/e.mdx" },
      ],
    });
    expect(summary).toStrictEqual({
      fileCount: 5,
      medicalAddons: ["medical_breathing", "medical_core"],
      truncated: false,
    });
  });

  it("300 ファイルで打ち切られた差分は、全部を見られないと知らせる", () => {
    const files = Array.from({ length: 300 }, (_, i) => ({ filename: `x/${String(i)}` }));
    const summary = summarizeCompare({ files });
    expect(summary.truncated).toBe(true);
    expect(aceIssue(TARGET, "v9.9.0-dev10", summary).body).toContain(
      "手元で `git diff v9.9.0-dev9 v9.9.0-dev10 -- addons/` を見る",
    );
  });

  it("Issue の題にタグ、本文に差分の URL と医療の MOD の変更を書く", () => {
    const issue = aceIssue(TARGET, "v9.9.0-dev10", {
      fileCount: 3,
      medicalAddons: ["medical_core"],
      truncated: false,
    });
    expect(issue.title).toBe("ACE-Anvil に新しいタグ v9.9.0-dev10 が出た");
    expect(issue.body).toContain(
      "https://github.com/acemod/ACE-Anvil/compare/v9.9.0-dev9...v9.9.0-dev10",
    );
    expect(issue.body).toContain("の変更: あり（`medical_core`）");
    expect(
      aceIssue(TARGET, "v9.9.0-dev10", { fileCount: 1, medicalAddons: [], truncated: false }).body,
    ).toContain("の変更: なし");
  });
});

function page(asset: unknown): string {
  return `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { asset } },
  })}</script></html>`;
}

describe("Workshop", () => {
  it("ページの __NEXT_DATA__ から今の版と公開の日時を読む", () => {
    const html = page({
      id: "000000000000000A",
      currentVersionNumber: "9.9.10",
      versions: [
        { version: "9.9.10", createdAt: "2099-01-03T01:02:03.000Z" },
        { version: "9.9.9", createdAt: "2099-01-01T21:00:00.000Z" },
      ],
    });
    expect(parseWorkshopPage(html, "000000000000000A")).toStrictEqual({
      version: "9.9.10",
      publishedAt: "2099-01-03T01:02:03Z",
    });
  });

  it("ページの形が違う・別の MOD のページなら例外にする", () => {
    expect(() => parseWorkshopPage("<html></html>", "000000000000000A")).toThrow(/__NEXT_DATA__/u);
    expect(() => parseWorkshopPage(page({ id: "000000000000000A" }), "000000000000000A")).toThrow(
      /形/u,
    );
    expect(() =>
      parseWorkshopPage(
        page({ id: "000000000000000B", currentVersionNumber: "9.9.9" }),
        "000000000000000A",
      ),
    ).toThrow(/別の MOD/u);
  });

  it("新しい版の MOD があれば、最も新しい版を題にした 1 件にまとめる", () => {
    const [a, all] = TARGET.workshop;
    if (a === undefined || all === undefined) {
      throw new Error("TARGET の workshop が足りません");
    }
    const issue = workshopIssue([
      { entry: a, current: { version: "9.9.11", publishedAt: "2099-01-03T00:00:00Z" } },
      { entry: all, current: { version: "9.9.10", publishedAt: null } },
    ]);
    expect(issue?.title).toBe("Workshop の ACE の MOD に新しい版 9.9.11 が出た");
    expect(issue?.body).toContain(
      "| [MOD A](https://reforger.armaplatform.com/workshop/000000000000000A) | 9.9.9 | **9.9.11**（新しい） | 2099-01-03T00:00:00Z |",
    );
    expect(issue?.body).toContain("| 9.9.9 | **9.9.10**（新しい） | 不明 |");
    expect(
      workshopIssue([{ entry: a, current: { version: "9.9.9", publishedAt: null } }]),
    ).toBeNull();
  });
});

describe("ゲーム本体", () => {
  it("Issue の題に版、本文に Script-Diff の差分の URL を書く", () => {
    const issue = gameIssue(TARGET, "v9.9.0.10");
    expect(issue.title).toBe("ゲーム本体の新しい版 9.9.0.10 が出た");
    expect(issue.body).toContain(
      "https://github.com/BohemiaInteractive/Arma-Reforger-Script-Diff/compare/v9.9.0.9...v9.9.0.10",
    );
  });
});
