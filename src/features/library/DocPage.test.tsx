import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { TooltipProvider } from "@/components/ui/tooltip";
import { groupByCategory } from "@/features/library/doc-category";
import { DocPage } from "@/features/library/DocPage";
import { EmbeddedFlowchart } from "@/features/library/viewer/EmbeddedFlowchart";
import {
  DEFAULT_MOD_SETTINGS,
  loadModSettings,
  useModSettings,
} from "@/features/settings/mod-settings";
import type { DocDetail } from "@/lib/bindings/DocDetail";
import type { DocOutline } from "@/lib/bindings/DocOutline";
import type { Section } from "@/lib/bindings/Section";
import { axeViolations } from "@/test/axe";

// 左のツリーと本文の節が描き直された回数を、描くたびに呼ばれる関数の回数で数える（動きは変えない）
vi.mock(import("@/features/library/doc-category"), { spy: true });
vi.mock(import("@/features/library/viewer/EmbeddedFlowchart"), { spy: true });

const ASSET_ID = "a".repeat(64);

function section(id: number, level: number, title: string, anchor: string, html: string): Section {
  return {
    id,
    parentId: null,
    level,
    title,
    anchor,
    orderIndex: id,
    html,
    plainText: "",
    page: null,
    tags: [],
    mods: [],
    withoutMods: [],
  };
}

const META = {
  modTarget: "core",
  modChannel: null,
  modVersion: null,
  verifiedAt: "2026-09-25",
  aceCommit: null,
  gameVersion: null,
  tags: [],
  order: null,
  category: null,
} as const;

const HEMORRHAGE: DocDetail = {
  id: "d1",
  title: "止血",
  sourceType: "markdown",
  sourcePath: "bundle://manuals/hemorrhage.md",
  sourceHash: "h",
  meta: { ...META, tags: ["出血"] },
  sectionCount: 3,
  createdAt: "2026-09-25T00:00:00.000Z",
  updatedAt: "2026-09-25T00:00:00.000Z",
  originalAssetId: null,
  assets: [{ id: ASSET_ID, mime: "image/png", fileName: "diagram.png", size: 1 }],
  sections: [
    section(
      1,
      1,
      "止血",
      "止血",
      [
        '<p>関連: <a href="cardiac-arrest.md#cpr-%E3%81%AE%E6%89%8B%E9%A0%86">CPR</a></p>',
        '<p><a href="https://anvil.acemod.org/dev/">出典</a></p>',
        "<script>window.__hacked = true</script>",
        '<img src="x" alt="壊れた画像" onerror="window.__hacked = true">',
      ].join(""),
    ),
    section(
      2,
      2,
      "止血帯を使う",
      "止血帯を使う",
      [
        "<table><thead><tr><th>程度</th></tr></thead><tbody><tr><td>Class I</td></tr></tbody></table>",
        '<blockquote class="markdown-alert markdown-alert-warning"><p class="markdown-alert-title">警告</p><p>放置しない</p></blockquote>',
        `<p><img alt="図" data-asset-id="${ASSET_ID}"></p>`,
        '<div class="manual-math"><math><mi>x</mi><mo>=</mo></math> <math><mfrac><mi>a</mi><mi>b</mi></mfrac></math></div>',
      ].join(""),
    ),
    section(
      3,
      2,
      "包帯を巻く",
      "包帯を巻く",
      [
        "<p>包帯</p>",
        flowchartFigure(
          JSON.stringify({
            direction: "TB",
            title: "巻いた後",
            nodes: [
              { id: "A", shape: "rect", lines: ["包帯を巻く"] },
              { id: "B", shape: "diamond", lines: ["出血が", "止まる"] },
            ],
            edges: [{ from: "A", to: "B", dashed: false, lines: ["10 s"] }],
          }),
          "包帯を巻く → 出血が 止まる（10 s）",
        ),
        // 形の壊れた印は図にせず、文のリストをそのまま見せる
        flowchartFigure('{"direction":"TB"}', "壊れた図"),
      ].join(""),
    ),
  ],
};

function flowchartFigure(json: string, text: string): string {
  const attr = json.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  return `<figure data-flowchart="${attr}"><ul class="manual-flowchart-text"><li>${text}</li></ul></figure>`;
}

// MOD の組み合わせで分かれた節。条件は変換で親から子へ合わせてあるので、子も親と同じ条件を持つ
const CARDIAC_ARREST: DocDetail = {
  ...HEMORRHAGE,
  id: "d3",
  title: "心停止",
  sourcePath: "bundle://manuals/cardiac-arrest.md",
  meta: { ...HEMORRHAGE.meta, aceCommit: "0123abcd", gameVersion: "9.9.9.9" },
  assets: [],
  sections: [
    section(10, 1, "心停止", "心停止", "<p>共通</p>"),
    {
      ...section(11, 2, "Circulation を入れている場合", "circ", "<p>CPR をする</p>"),
      mods: ["circulation"],
    },
    {
      ...section(12, 2, "Circulation なし（Core だけ）の場合", "no-circ", "<p>CPR はない</p>"),
      withoutMods: ["circulation"],
    },
    {
      ...section(13, 3, "Core の蘇生", "core-revive", "<p>エピネフリン</p>"),
      withoutMods: ["circulation"],
    },
    section(14, 2, "関連ページ", "関連ページ", "<p>リンク</p>"),
  ],
};

const OUTLINE: DocOutline[] = [
  {
    id: "d1",
    title: "止血",
    sourcePath: "bundle://manuals/hemorrhage.md",
    meta: HEMORRHAGE.meta,
    headings: [
      {
        level: 2,
        title: "止血帯を使う",
        anchor: "止血帯を使う",
        mods: [],
        withoutMods: [],
        hasBody: true,
      },
    ],
  },
  {
    id: "d2",
    title: "心停止と CPR",
    sourcePath: "bundle://manuals/cardiac-arrest.md",
    meta: HEMORRHAGE.meta,
    headings: [
      {
        level: 2,
        title: "CPR の手順",
        anchor: "cpr-の手順",
        mods: [],
        withoutMods: [],
        hasBody: true,
      },
      {
        level: 2,
        title: "Breathing を入れているとき",
        anchor: "breathing",
        mods: ["breathing"],
        withoutMods: [],
        hasBody: true,
      },
      {
        level: 2,
        title: "Circulation を入れている場合",
        anchor: "circulation",
        mods: ["circulation"],
        withoutMods: [],
        hasBody: true,
      },
    ],
  },
];

const opened: unknown[] = [];
const revoked: string[] = [];
let savedMods: unknown = null;

function scrollTo(): void {
  // 位置の計算は jsdom ではできないので、呼べることだけを確かめる
}

beforeEach(() => {
  useModSettings.setState({ settings: DEFAULT_MOD_SETTINGS });
  opened.length = 0;
  revoked.length = 0;
  savedMods = null;
  // jsdom にない API の代わり（Blob URL、要素のスクロール、要素の大きさの監視）
  let n = 0;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: () => `blob:test/${String(++n)}`,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: (url: string) => revoked.push(url),
  });
  Element.prototype.scrollTo = scrollTo;
  // Base UI の ScrollArea がスクロールバーの表示を切り替えるときに使う
  Element.prototype.getAnimations = (): Animation[] => [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {
        // 何もしない
      }
      unobserve(): void {
        // 何もしない
      }
      disconnect(): void {
        // 何もしない
      }
    },
  );
  mockIPC((cmd, args) => {
    switch (cmd) {
      case "doc_get":
        return args === undefined || !("id" in args)
          ? Promise.reject(new Error("unexpected"))
          : args["id"] === "d1"
            ? HEMORRHAGE
            : args["id"] === "d3"
              ? CARDIAC_ARREST
              : Promise.reject(new Error("unexpected"));
      case "doc_outline":
        return OUTLINE;
      case "asset_get":
        return new ArrayBuffer(1);
      case "settings_get":
        return savedMods;
      case "plugin:opener|open_url":
        opened.push(args);
        return null;
      default:
        return null;
    }
  });
});

afterEach(() => {
  cleanup();
  clearMocks();
  vi.unstubAllGlobals();
});

function renderDoc(path: string): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(
    [
      { path: "/doc/:id", element: <DocPage /> },
      { path: "/library", element: <p>ライブラリ</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <TooltipProvider>
      <RouterProvider router={router} />
    </TooltipProvider>,
  );
  return router;
}

describe("DocPage", () => {
  it("本文を描画し、表示の直前にも無害化する", async () => {
    renderDoc("/doc/d1");

    expect(await screen.findByRole("heading", { level: 2, name: "止血帯を使う" })).toBeDefined();
    const article = document.querySelector("article");
    expect(article?.querySelector("table td")?.textContent).toBe("Class I");
    expect(article?.querySelector(".markdown-alert-warning")?.textContent).toContain("警告");
    expect(article?.querySelector(".manual-math > math + math > mfrac")).not.toBeNull();
    expect(article?.querySelector("script")).toBeNull();
    expect(article?.querySelector("[onerror]")).toBeNull();
    // モジュールとタグはタイトル（h1）の直下、版と確認日は末尾のフッター
    const h1 = screen.getByRole("heading", { level: 1, name: "止血" });
    expect(h1.nextElementSibling?.textContent).toContain("Core");
    expect(h1.nextElementSibling?.textContent).toContain("#出血");
    const footer = article?.querySelector("footer");
    expect(footer?.textContent).toContain("版を問わない");
    expect(footer?.textContent).toContain("2026-09-25");
    expect(footer?.textContent).not.toContain("ソースのコミット");
    expect(footer?.textContent).not.toContain("ゲーム本体");
    expect(article?.lastElementChild).toBe(footer);
    // 目次にも見出しが並ぶ。h2 は h1 の下の入れ子のリストにする（字下げだけでなく構造でも階層を伝える）
    const toc = screen.getByRole("navigation", { name: "目次" });
    expect(toc.textContent).toContain("包帯を巻く");
    const nested = within(toc).getByRole("link", { name: "止血帯を使う" }).closest("ul");
    expect(nested?.parentElement?.closest("li")?.textContent).toContain("止血");
  });

  it("フローチャートを SVG で描き、文のリストは残す。形の壊れた印は描かない", async () => {
    renderDoc("/doc/d1");

    await waitFor(() => {
      expect(document.querySelector(".manual-flowchart svg")).not.toBeNull();
    });
    const figures = document.querySelectorAll("figure[data-flowchart]");
    const [drawn, broken] = Array.from(figures);
    const svg = drawn?.querySelector("svg");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(Array.from(svg?.querySelectorAll("tspan") ?? [], (t) => t.textContent)).toStrictEqual([
      "包帯を巻く",
      "出血が",
      "止まる",
      "10 s",
    ]);
    expect(svg?.querySelector("polygon")).not.toBeNull();
    expect(svg?.querySelector("path.manual-flowchart-edge")?.getAttribute("marker-end")).toMatch(
      /^url\(#flowchart-arrow-[A-Za-z0-9_-]+\)$/u,
    );
    expect(drawn?.querySelector(".manual-flowchart-text")?.textContent).toBe(
      "包帯を巻く → 出血が 止まる（10 s）",
    );
    expect(broken?.classList.contains("manual-flowchart")).toBe(false);
    expect(broken?.querySelector("svg")).toBeNull();
    expect(broken?.textContent).toBe("壊れた図");
  });

  it("画像に Blob URL を付け、画面を離れると解放する", async () => {
    renderDoc("/doc/d1");

    const img = await screen.findByAltText("図");
    await waitFor(() => {
      expect(img.getAttribute("src")).toMatch(/^blob:test\//u);
    });
    const url = img.getAttribute("src");

    cleanup();
    expect(revoked).toContain(url);
  });

  it("外部リンクはブラウザで開き、アプリ内では遷移しない", async () => {
    const router = renderDoc("/doc/d1");

    fireEvent.click(await screen.findByText("出典"));

    await waitFor(() => {
      expect(opened).toStrictEqual([
        expect.objectContaining({ url: "https://anvil.acemod.org/dev/" }),
      ]);
    });
    expect(router.state.location.pathname).toBe("/doc/d1");
  });

  it("ソースのコミットとゲーム本体の版があれば末尾に出し、コミットを押すと ACE-Anvil のページを開く", async () => {
    renderDoc("/doc/d3");

    const link = await screen.findByRole("link", { name: "0123abcd" });
    expect(link.closest("footer")?.textContent).toContain("ソースのコミット");
    expect(link.closest("footer")?.textContent).toContain("ゲーム本体9.9.9.9");
    fireEvent.click(link);

    await waitFor(() => {
      expect(opened).toStrictEqual([
        expect.objectContaining({ url: "https://github.com/acemod/ACE-Anvil/commit/0123abcd" }),
      ]);
    });
  });

  it("相対パスの md のリンクは、sourcePath で探した文書のアンカーへ移る", async () => {
    const router = renderDoc("/doc/d1");
    await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });

    await waitFor(() => {
      // 目次のツリー（doc_outline）を読み終えてから押す
      expect(document.body.textContent).toContain("心停止と CPR");
    });
    fireEvent.click(screen.getByText("CPR"));

    expect(router.state.location.pathname).toBe("/doc/d2");
    expect(decodeURIComponent(router.state.location.hash)).toBe("#cpr-の手順");
  });

  it("表・グラフ・式・フローチャートのある本文で、axe の違反がない（WCAG 2.2 A・AA）", async () => {
    renderDoc("/doc/d1");
    await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });
    await waitFor(() => {
      expect(document.querySelector(".manual-flowchart svg")).not.toBeNull();
    });
    expect(await axeViolations()).toStrictEqual([]);
  });

  it("読み込みの途中で本文の領域にフォーカスがあれば、読み込めたら表題（h1）へ移す", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/doc/:id",
          element: (
            <main tabIndex={-1}>
              <DocPage />
            </main>
          ),
        },
      ],
      { initialEntries: ["/doc/d1"] },
    );
    render(
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>,
    );
    // 画面の枠（useRouteFocus）が、h1 の無い読み込み中に領域へ置いたフォーカス
    screen.getByRole("main").focus();
    const title = await screen.findByRole("heading", { level: 1, name: "止血" });
    await waitFor(() => {
      expect(document.activeElement).toBe(title);
    });
  });

  it("目次で節を押すと、その見出しにフォーカスが移る", async () => {
    renderDoc("/doc/d1");
    await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "目次" })).getByText("止血帯を使う"),
    );
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { level: 2, name: "止血帯を使う" }),
      );
    });
  });

  it("狭い幅の「目次」ボタンからも節へ跳べ、閉じても跳んだ先の見出しにフォーカスが残る", async () => {
    renderDoc("/doc/d1");
    await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });

    fireEvent.click(screen.getByRole("button", { name: "目次" }));
    const sheet = await screen.findByRole("dialog", { name: "目次" });
    fireEvent.click(within(sheet).getByText("包帯を巻く"));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "目次" })).toBeNull();
    });
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 2, name: "包帯を巻く" }),
    );
  });

  it("見出し・目次・上の帯から、Web 版の URL（id は原稿のファイル名、hl なし）をコピーする", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    // jsdom には Clipboard API が無い
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    vi.stubGlobal("isSecureContext", true);
    try {
      renderDoc("/doc/d1?hl=止血#止血帯を使う");
      const heading = await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });
      const sectionUrl = `https://gjzkcal.github.io/field-medic-manual/doc/hemorrhage#${encodeURIComponent("止血帯を使う")}`;

      fireEvent.click(
        within(heading).getByRole("button", { name: "「止血帯を使う」へのリンクをコピー" }),
      );
      await waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(sectionUrl);
      });
      // ボタンは見出しの中に置くが、見出しの名前には入れない（上の findByRole の name が表題だけで当たる）
      // 文書の表題（h1）の見出しには付けず、上の帯のボタンで文書のリンクを写す
      const h1 = screen.getByRole("heading", { level: 1, name: "止血" });
      expect(within(h1).queryByRole("button")).toBeNull();

      const toc = screen.getByRole("navigation", { name: "目次" });
      fireEvent.click(
        within(toc).getByRole("button", { name: "「包帯を巻く」へのリンクをコピー" }),
      );
      await waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(
          `https://gjzkcal.github.io/field-medic-manual/doc/hemorrhage#${encodeURIComponent("包帯を巻く")}`,
        );
      });
      // 目次の h1 の項目は、文書のリンクにする
      fireEvent.click(within(toc).getByRole("button", { name: "「止血」へのリンクをコピー" }));
      await waitFor(() => {
        expect(writeText).toHaveBeenLastCalledWith(
          "https://gjzkcal.github.io/field-medic-manual/doc/hemorrhage",
        );
      });

      writeText.mockClear();
      fireEvent.click(screen.getByRole("button", { name: "このマニュアルへのリンクをコピー" }));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(
          "https://gjzkcal.github.io/field-medic-manual/doc/hemorrhage",
        );
      });
      expect(await axeViolations(document.body)).toStrictEqual([]);
    } finally {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  });

  it("検索結果から開いたときは検索語をハイライトし、目次で移ると消す", async () => {
    // jsdom には CSS Custom Highlight API がないので、登録された範囲だけを見られる代わりを置く
    const highlights = new Map<string, { ranges: Range[] }>();
    vi.stubGlobal("CSS", { highlights });
    vi.stubGlobal(
      "Highlight",
      class {
        ranges: Range[];
        constructor(...ranges: Range[]) {
          this.ranges = ranges;
        }
      },
    );
    const router = renderDoc(
      `/doc/d1?hl=${encodeURIComponent("包帯")}#${encodeURIComponent("包帯を巻く")}`,
    );
    await screen.findByRole("heading", { level: 2, name: "包帯を巻く" });

    await waitFor(() => {
      const ranges = highlights.get("search-hit")?.ranges ?? [];
      // 見出しと本文と、遅れて描かれる図の文字の 3 か所（目次の中は本文の外、図の文のリストは画面から隠しているので数えない）
      expect(ranges.map(String)).toStrictEqual(["包帯", "包帯", "包帯"]);
      expect(ranges[2]?.startContainer.parentElement?.closest("svg")).not.toBeNull();
    });

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "目次" })).getByText("止血帯を使う"),
    );
    await waitFor(() => {
      expect(router.state.location.search).toBe("");
    });
    expect(highlights.has("search-hit")).toBe(false);
  });

  it("使っている MOD を読み直しても、変わっていなければ本文を差し替えない", async () => {
    // 小窓は出すたびに読み直す。差し替えると、検索語のハイライトと表の横スクロールの位置が失われる
    savedMods = { enabled: ["circulation"] };
    await loadModSettings();
    renderDoc("/doc/d1");
    const cell = await screen.findByRole("cell", { name: "Class I" });

    await act(loadModSettings);
    expect(screen.getByRole("cell", { name: "Class I" })).toBe(cell);

    savedMods = { enabled: ["circulation", "breathing"] };
    await act(loadModSettings);
    expect(useModSettings.getState().settings.enabled).toStrictEqual(["circulation", "breathing"]);
  });

  it("スクロールで読んでいる節が変わっても、目次の強調だけを移し、ツリーと本文は描き直さない", async () => {
    renderDoc("/doc/d1");
    await waitFor(() => {
      expect(document.querySelector("path.manual-flowchart-edge")).not.toBeNull();
    });
    await screen.findByRole("navigation", { name: "マニュアルの見出し" });
    const toc = within(screen.getByRole("navigation", { name: "目次" }));
    const current = (): string | undefined =>
      toc.getAllByRole("link").find((link) => link.hasAttribute("aria-current"))?.textContent;
    // jsdom では位置がすべて 0 なので、一番下まで読んだものとして最後の節が強調される
    await waitFor(() => {
      expect(current()).toBe("包帯を巻く");
    });

    const heading = screen.getByRole("heading", { level: 2, name: "包帯を巻く" });
    vi.spyOn(heading, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 500, 0, 0));
    const viewport = heading.closest('[data-slot="scroll-area-viewport"]');
    if (viewport === null) {
      throw new Error("本文のスクロールの領域が見つかりません");
    }
    vi.spyOn(viewport, "scrollHeight", "get").mockReturnValue(1000);
    vi.mocked(groupByCategory).mockClear();
    vi.mocked(EmbeddedFlowchart).mockClear();

    fireEvent.scroll(viewport);
    await waitFor(() => {
      expect(current()).toBe("止血帯を使う");
    });
    expect(groupByCategory).not.toHaveBeenCalled();
    expect(EmbeddedFlowchart).not.toHaveBeenCalled();
  });

  it("設定の MOD に合わない節を外し、合う節は見出しの代わりにラベルで出し、スイッチですべて出す", async () => {
    renderDoc("/doc/d3");

    expect(await screen.findByText("CPR をする")).toBeDefined();
    // 合う組み合わせの節は、見出しではなくラベルにして目次からも外す
    expect(screen.queryByRole("heading", { name: "Circulation を入れている場合" })).toBeNull();
    const label = document.querySelector('[data-anchor="circ"]');
    expect(label?.textContent).toBe("Circulation あり");
    expect(screen.queryByText("CPR はない")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Core の蘇生" })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "関連ページ" })).toBeDefined();
    const toc = screen.getByRole("navigation", { name: "目次" });
    expect(toc.textContent).toContain("関連ページ");
    expect(toc.textContent).not.toContain("Circulation");
    expect(document.body.textContent).toContain(
      "Core + Circulation + Breathing に合う節を表示しています（設定で変更）。2 節を省略",
    );

    fireEvent.click(screen.getByRole("switch", { name: "すべての組み合わせを表示" }));

    expect(
      screen.getByRole("heading", { level: 2, name: "Circulation を入れている場合" }),
    ).toBeDefined();
    expect(
      screen.getByRole("heading", { level: 2, name: "Circulation なし（Core だけ）の場合" }),
    ).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Core の蘇生" })).toBeDefined();
    expect(document.body.textContent).toContain("すべての組み合わせの節を表示しています");
  });

  it("隠れる節をアンカーで直接開いたときは、隠れている親からまとめて出して印を付ける", async () => {
    renderDoc(`/doc/d3#${encodeURIComponent("core-revive")}`);

    const parent = await screen.findByRole("heading", {
      level: 2,
      name: "Circulation なし（Core だけ）の場合",
    });
    expect(screen.getByRole("heading", { level: 3, name: "Core の蘇生" })).toBeDefined();
    expect(parent.nextElementSibling?.textContent).toContain(
      "今の MOD の設定では表示しない組み合わせです（Circulation なし）",
    );
  });

  it("ツリーの他の文書の見出しも設定の MOD で絞る", async () => {
    useModSettings.setState({ settings: { enabled: ["circulation"] } });
    renderDoc("/doc/d1");
    await screen.findByRole("heading", { level: 2, name: "止血帯を使う" });

    // ツリーは本文より後に載る
    const tree = await screen.findByRole("navigation", { name: "マニュアルの見出し" });
    fireEvent.click(within(tree).getByRole("button", { name: "心停止と CPRの見出し" }));

    expect(within(tree).getByText("CPR の手順")).toBeDefined();
    expect(within(tree).queryByText("Breathing を入れているとき")).toBeNull();
    // 合う組み合わせの見出しも、本文ではラベルになるのでツリーには出さない
    expect(within(tree).queryByText("Circulation を入れている場合")).toBeNull();
  });

  it("見つからない文書はその旨を出す", async () => {
    mockIPC((cmd) => {
      if (cmd === "doc_get") {
        // oxlint-disable-next-line typescript/prefer-promise-reject-errors -- Tauri はコマンドのエラーを Error ではなく AppError の素のオブジェクトで reject する。それを再現する
        return Promise.reject({ kind: "not_found", message: "見つかりません: d9" });
      }
      return [];
    });
    renderDoc("/doc/d9");

    expect(await screen.findByText("マニュアルが見つかりません")).toBeDefined();
  });
});
