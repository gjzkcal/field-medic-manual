// 原稿の検査。content/manuals/ の原稿を直したら `pnpm test` で確かめる。
// アプリと同じ bundle.ts（import.meta.glob）から読むので、同梱のされ方も一緒に確かめられる。
import { describe, expect, it } from "vite-plus/test";

import { bundledManuals, readBundledData } from "@/features/content/bundle";
import { convertManual } from "@/features/content/markdown";
import { resolveLink } from "@/features/library/link";
import { readRepoFile } from "@/test/samples";

const manuals = await bundledManuals();
const converted = await Promise.all(
  manuals.map(async (manual) => ({ manual, ...(await convertManual(manual, readRepoFile, readBundledData)) })),
);
function byOrder(): typeof converted {
  return [...converted].toSorted((a, b) => (a.doc.meta.order ?? Infinity) - (b.doc.meta.order ?? Infinity));
}
const anchorsByFile = new Map(
  converted.map(({ manual, doc }) => [manual.fileName, new Set(doc.sections.map((s) => s.anchor))]),
);

describe("同梱した原稿", () => {
  it("1 つ以上ある", () => {
    expect(manuals.length).toBeGreaterThan(0);
  });

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: 警告なしで変換でき、対象モジュールと確認日が書いてある",
    (_, { doc, warnings }) => {
      expect(warnings).toStrictEqual([]);
      expect(doc.meta.modTarget, "front matter の mod を書いてください").not.toBeNull();
      expect(doc.meta.verifiedAt, "front matter の verified_at を書いてください").not.toBeNull();
      expect(doc.sections.length).toBeGreaterThan(0);
    },
  );

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: 内部リンクの行き先（ファイルとアンカー）がある",
    (fileName, { doc }) => {
      const broken: string[] = [];
      for (const section of doc.sections) {
        const container = document.createElement("div");
        container.innerHTML = section.html;
        for (const a of Array.from(container.querySelectorAll("a[href]"))) {
          const href = a.getAttribute("href") ?? "";
          const link = resolveLink(href);
          const ok =
            link.kind === "external" ||
            (link.kind === "anchor" && anchorsByFile.get(fileName)?.has(link.anchor) === true) ||
            (link.kind === "doc" &&
              anchorsByFile.has(link.fileName) &&
              (link.anchor === null || anchorsByFile.get(link.fileName)?.has(link.anchor) === true));
          if (!ok) {
            broken.push(decodeURIComponent(href));
          }
        }
      }
      expect(
        broken,
        "リンク切れです。他の原稿へは content/manuals/ のファイル名と見出しのアンカー（例: tourniquet.md#使い方）、同じ原稿の中は #アンカー で書きます",
      ).toStrictEqual([]);
    },
  );

  // 組み合わせの節の見出しの形。AI キャラの話（### AI の場合）や「Circulation の有無で…」のような入れ物の見出しには当たらない
  const COMBINATION_HEADING = /(?:Hitzones|Circulation|Breathing|AI) *(?:を入れている(?:場合|とき)|なし.*の場合)/u;
  // 見出しの形は組み合わせの節だが、中身はどの組み合わせでも読ませたいので条件を付けないもの
  const UNCONDITIONAL_HEADINGS = new Set([
    // あり / なしを比べる表と、組み合わせに関係のない「AI の場合」を含む
    "death-second-chance.md#circulation-を入れているときの結果",
  ]);

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: MOD の組み合わせの見出しには表示条件の印がある",
    (fileName, { doc }) => {
      const missing = doc.sections
        .filter(
          (s) =>
            COMBINATION_HEADING.test(s.title) &&
            s.mods.length === 0 &&
            s.withoutMods.length === 0 &&
            !UNCONDITIONAL_HEADINGS.has(`${fileName}#${s.anchor}`),
        )
        .map((s) => s.title);
      expect(
        missing,
        "見出しの直後に <!-- mods: circulation -->（入れているとき）か <!-- mods: !circulation -->（入れていないとき）を書いてください",
      ).toStrictEqual([]);
    },
  );

  // 組み合わせごとの列の見出しの形
  const COMBINATION_COLUMN = /Circulation (?:あり|なし|を入れている)|Core だけ|Core \+ Circulation|Hitzones を足し/u;
  // 列を切り替えない表（ファイル名か「ファイル名#節のアンカー」）
  const UNSWITCHED_TABLES = new Set([
    // 組み合わせを見比べるための表
    "about-this-manual.md",
    // 「（Circulation なし）」は列の値の前提の注記で、組み合わせごとの列ではない
    "bleeding-system.md#出血が始まる条件",
  ]);

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: 組み合わせごとの列がある表には列の印がある",
    (fileName, { doc }) => {
      if (UNSWITCHED_TABLES.has(fileName)) {
        return;
      }
      const missing: string[] = [];
      for (const section of doc.sections.filter((s) => !UNSWITCHED_TABLES.has(`${fileName}#${s.anchor}`))) {
        const container = document.createElement("div");
        container.innerHTML = section.html;
        for (const table of Array.from(container.querySelectorAll("table"))) {
          const header = Array.from(table.rows[0]?.cells ?? [], (cell) => cell.textContent);
          if (header.some((text) => COMBINATION_COLUMN.test(text)) && !Object.hasOwn(table.dataset, "modColumns")) {
            missing.push(`${section.title}: ${header.join(" | ")}`);
          }
        }
      }
      expect(
        missing,
        "表の直前に <!-- columns: - | circulation | !circulation --> のように列ごとの条件を書いてください（条件のない列は -）",
      ).toStrictEqual([]);
    },
  );

  it("「MOD による違い」だけを入れる見出しは作らない", () => {
    const wrappers = converted.flatMap(({ manual, doc }) =>
      doc.sections.filter((s) => s.title === "MOD による違い").map(() => manual.fileName),
    );
    // 既定の設定では配下の組み合わせの節が隠れ、中身のない見出しだけが残るため。組み合わせの節は関係する節の h3 に置く
    expect(wrappers, "組み合わせの節は、効果・効き方など関係する節の h3 に置いてください").toStrictEqual([]);
  });

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: Dev の原稿は読んだソースのコミットと本体の版を書き、本文に出てくるコミットもそれと同じ",
    (_, { manual, doc }) => {
      if (doc.meta.modChannel !== "dev") {
        return;
      }
      // 末尾の欄はこの 2 つから出し、冒頭の NOTE には版を書かない決まりなので、書き忘れると読んだ版がどこにも出ない
      expect(doc.meta.aceCommit, "front matter の ace_commit を書いてください").not.toBeNull();
      expect(doc.meta.gameVersion, "front matter の game_version を書いてください").not.toBeNull();
      // 版の違いの説明（「ソースの dev ブランチ `…` では〜」）に書いたコミット。数字だけの値は設定値などと紛れるので除く
      const cited = [...manual.text.matchAll(/`([0-9a-f]{7,40})`/gu)]
        .map((m) => m[1] ?? "")
        .filter((hash) => /[a-f]/u.test(hash) && /\d/u.test(hash));
      expect(
        cited.filter((hash) => hash !== doc.meta.aceCommit),
        "本文のコミットを front matter の ace_commit に合わせてください",
      ).toStrictEqual([]);
    },
  );

  it.each(converted.map((c) => [c.manual.fileName, c] as const))(
    "%s: 冒頭の NOTE は 1 文ずつ改行して表示する",
    (_, { manual, doc }) => {
      const block = /^> \[!NOTE\]\n((?:> .*\n)+)/mu.exec(manual.text)?.[1];
      expect(block, "冒頭に > [!NOTE] を書いてください").toBeDefined();
      // 行末の \ がないと、Markdown の決まりで行がつながって 1 段落に詰まって表示される
      const lines = (block ?? "").trimEnd().split("\n");
      expect(
        lines.slice(0, -1).filter((line) => !line.endsWith("\\")),
        "冒頭の NOTE の最後以外の行末に \\ を付けてください",
      ).toStrictEqual([]);
      const container = document.createElement("div");
      container.innerHTML = doc.sections.map((s) => s.html).join("");
      expect(container.querySelector(".markdown-alert-note")?.querySelectorAll("br").length).toBe(lines.length - 1);
    },
  );

  it("すべてに order があり、重複しない（ライブラリと見出しツリーの並び順）", () => {
    const missing = converted.filter((c) => c.doc.meta.order === null).map((c) => c.manual.fileName);
    expect(missing, "front matter の order を書いてください").toStrictEqual([]);
    const orders = converted.map((c) => c.doc.meta.order);
    expect(new Set(orders).size, "order が重複しています").toBe(orders.length);
  });

  it("すべてに category があり、同じ分類は order の上で続けて並ぶ（ライブラリと見出しツリーの分類）", () => {
    const missing = converted.filter((c) => c.doc.meta.category === null).map((c) => c.manual.fileName);
    expect(missing, "front matter の category を書いてください").toStrictEqual([]);
    // 途切れると、後ろの原稿が前の分類の見出しの下へ移り、order の順と画面の並びが食い違う
    const runs = byOrder().map((c) => c.doc.meta.category).filter((c, i, all) => i === 0 || c !== all[i - 1]);
    expect(new Set(runs).size, `同じ分類の原稿の間に別の分類の原稿があります: ${runs.join(" → ")}`).toBe(runs.length);
  });

  it("「このマニュアルの読み方」の「マニュアルの一覧」は分類ごとの表で、order の順に並び、分類が front matter と合う", () => {
    const about = converted.find((c) => c.manual.fileName === "about-this-manual.md");
    const sections = about?.doc.sections ?? [];
    const start = sections.findIndex((s) => s.level === 2 && s.title === "マニュアルの一覧");
    expect(start, "about-this-manual.md に「マニュアルの一覧」の節がありません").toBeGreaterThanOrEqual(0);
    const next = sections.findIndex((s, i) => i > start && s.level <= 2);
    // 分類ごとの小見出し（h3）の下に表を置く。小見出しの名前を分類として照合する
    const groups = sections.slice(start + 1, next === -1 ? undefined : next).filter((s) => s.level === 3);
    const rows = groups.flatMap((group) => {
      const container = document.createElement("div");
      container.innerHTML = group.html;
      return Array.from(container.querySelectorAll("table tbody tr")).map((tr) => {
        const href = tr.querySelector("a[href]")?.getAttribute("href") ?? "";
        const link = resolveLink(href);
        return { fileName: link.kind === "doc" ? link.fileName : href, category: group.title };
      });
    });
    const expected = byOrder();
    expect(
      rows.map((r) => r.fileName),
      "表の並びと order の順を合わせてください",
    ).toStrictEqual(expected.map((c) => c.manual.fileName));
    expect(
      rows.map((r) => [r.fileName, r.category]),
      "表を置いた小見出し（分類）と front matter の category を合わせてください",
    ).toStrictEqual(expected.map((c) => [c.manual.fileName, c.doc.meta.category]));
  });

  it("ファイル名は英小文字・数字・ハイフンだけ（sourcePath とリンクに使うため）", () => {
    for (const m of manuals) {
      expect(m.fileName).toMatch(/^[a-z0-9-]+\.md$/u);
    }
  });
});
