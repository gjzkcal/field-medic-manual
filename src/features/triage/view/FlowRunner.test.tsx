import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import type { JSX } from "react";

import { todayJst } from "@/features/library/stale";
import { DEFAULT_MOD_SETTINGS, useModSettings } from "@/features/settings/mod-settings";
import { DEFAULT_VIEWER_SETTINGS, useViewerSettings } from "@/features/settings/viewer-settings";
import type { FlowLookup } from "@/features/triage/runner";
import type { Flow } from "@/features/triage/schema";
import { FlowRunner } from "@/features/triage/view/FlowRunner";
import type { DocOutline } from "@/lib/bindings/DocOutline";
import { KeyInputContext, type KeyInput } from "@/lib/key-input";
import { axeViolations } from "@/test/axe";
import { action, branch, end, makeFlow, question, subflow } from "@/test/flows";

const CHILD = makeFlow("child", "cq", {
  cq: {
    type: "question",
    text: "気道がふさがっている？",
    choices: [
      { label: "はい", tone: "danger", next: "ce" },
      { label: "いいえ", tone: "no", next: "ce" },
    ],
  },
  ce: end("気道を確かめた"),
});

const ROOT: Flow = makeFlow(
  "root",
  "q-safe",
  {
    "q-safe": {
      type: "question",
      text: "周囲は安全？",
      choices: [
        { label: "はい", tone: "yes", next: "a-bleed" },
        { label: "いいえ", tone: "no", next: "q-safe" },
      ],
    },
    "a-bleed": {
      type: "action",
      text: "止血帯で止血する",
      items: ["止血帯"],
      links: ["doc:hemorrhage.md#止血帯を使う"],
      timerSec: 90,
      ifMissing: { next: "a-no-tq" },
      next: "sf",
    },
    "a-no-tq": { type: "action", text: "止血帯なしで対処する", next: "sf" },
    sf: subflow("child", "e-stable"),
    "e-stable": end("安定。定期的に再評価する"),
  },
  { verifiedAt: "2026-09-25" },
);

const LOOKUP: FlowLookup = (id) => (id === "child" ? CHILD : id === "root" ? ROOT : undefined);

const OUTLINE: DocOutline[] = [
  {
    id: "d1",
    title: "止血",
    sourcePath: "bundle://manuals/hemorrhage.md",
    meta: {
      modTarget: "core",
      modChannel: null,
      modVersion: null,
      verifiedAt: null,
      aceCommit: null,
      gameVersion: null,
      tags: [],
      order: null,
      category: null,
    },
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
];

function renderRunner(
  initialPath = "/triage/root",
  root = ROOT,
): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(
    [
      { path: "/triage/:id", element: <FlowRunner root={root} lookup={LOOKUP} /> },
      { path: "/doc/:id", element: <p>ビューア</p> },
    ],
    { initialEntries: [initialPath] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function heading(): string {
  return screen.getByRole("heading", { level: 2 }).textContent;
}

function press(key: string): void {
  fireEvent.keyDown(window, { key });
}

function badges(): string[] {
  return screen
    .getAllByRole("list", { name: "TCCC・MARCH PAWS の段階" })
    .flatMap((list) => [...list.querySelectorAll("li")].map((li) => li.textContent));
}

beforeEach(() => {
  mockIPC((cmd) => (cmd === "doc_outline" ? OUTLINE : null));
});

afterEach(() => {
  cleanup();
  clearMocks();
  useModSettings.setState({ settings: DEFAULT_MOD_SETTINGS, storageError: null });
  useViewerSettings.setState({
    settings: DEFAULT_VIEWER_SETTINGS,
    changed: false,
    storageError: null,
  });
});

describe("FlowRunner", () => {
  it("キーボードだけで、サブフローを通って end まで進める", () => {
    const router = renderRunner();
    expect(heading()).toBe("周囲は安全？");

    press("1");
    expect(heading()).toBe("止血帯で止血する");
    expect(router.state.location.search).toBe("?path=0");

    press("Enter");
    expect(heading()).toBe("気道がふさがっている？");
    expect(screen.getByText("child のタイトル")).toBeDefined();

    press("2");
    expect(heading()).toBe("気道を確かめた");
    expect(screen.getByRole("button", { name: /元のフローへ戻る/u })).toBeDefined();

    press("1");
    expect(heading()).toBe("安定。定期的に再評価する");
    expect(screen.getByText("安定")).toBeDefined();
    expect(router.state.location.search).toBe("?path=0.0.1.0");
  });

  it("物品を使う処置では 2 で「持っていない」の行き先へ進み、Enter は「次へ」のまま", () => {
    const router = renderRunner("/triage/root?path=0");
    expect(screen.getByRole("button", { name: /止血帯を持っていない/u })).toBeDefined();

    press("2");
    expect(heading()).toBe("止血帯なしで対処する");
    expect(router.state.location.search).toBe("?path=0.1");

    press("Backspace");
    press("Enter");
    expect(heading()).toBe("気道がふさがっている？");
  });

  it("Backspace で戻り、Esc で最初から、パンくずで途中へ戻る", () => {
    renderRunner("/triage/root?path=0.0.1");
    expect(heading()).toBe("気道を確かめた");

    press("Backspace");
    expect(heading()).toBe("気道がふさがっている？");

    fireEvent.click(screen.getByRole("button", { name: /周囲は安全？/u }));
    expect(heading()).toBe("周囲は安全？");

    press("1");
    press("Escape");
    expect(heading()).toBe("周囲は安全？");
  });

  it("選択肢の数より大きい数字や、入力欄の中のキーは無視する", () => {
    render(<input aria-label="検索" />);
    renderRunner();
    press("3");
    expect(heading()).toBe("周囲は安全？");
    fireEvent.keyDown(screen.getByRole("textbox", { name: "検索" }), { key: "1" });
    expect(heading()).toBe("周囲は安全？");
  });

  it("長い経路は古い歩を畳み、押すと全部出す", () => {
    // 「いいえ」で同じ質問に 5 回戻ってから進む
    renderRunner("/triage/root?path=1.1.1.1.1.0");
    expect(screen.queryAllByRole("button", { name: /周囲は安全？/u })).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "…ほか 3 歩" }));
    expect(screen.queryAllByRole("button", { name: /周囲は安全？/u })).toHaveLength(6);
    // 押したボタンは消えるので、広げた先頭の歩へフォーカスを移す
    expect(document.activeElement).toBe(
      screen.getAllByRole("button", { name: /周囲は安全？/u })[0],
    );
  });

  it("設定でキー操作をオフにすると、数字キーと Space を受けず、番号の印も出さない", () => {
    useViewerSettings.setState({ settings: { ...DEFAULT_VIEWER_SETTINGS, triageKeys: false } });
    renderRunner();
    expect(screen.queryByText("1")).toBeNull();
    press("1");
    expect(heading()).toBe("周囲は安全？");

    // Enter・Backspace・Esc は文字のキーではないので残す。ボタンでも進める
    fireEvent.click(screen.getByRole("button", { name: /はい/u }));
    expect(heading()).toBe("止血帯で止血する");
    expect(screen.queryByText("Space")).toBeNull();
    press(" ");
    expect(screen.getByRole("button", { name: /開始/u })).toBeDefined();
    press("Backspace");
    expect(heading()).toBe("周囲は安全？");
  });

  it("答えのボタンは、tone が違っても同じ見た目で、「危険」とも読み上げない", () => {
    // 状態が重い側の答え（tone: danger）を赤くしたり「危険」と付けたりすると、押してはいけない答えに読める
    renderRunner("/triage/root?path=0.0");
    expect(heading()).toBe("気道がふさがっている？");
    // たどった経路のボタンにも「はい」が入るので、数字キーの印と文言だけのボタンに絞る
    const yes = screen.getByRole("button", { name: /^(?:1\s*)?はい$/u });
    const no = screen.getByRole("button", { name: /^(?:2\s*)?いいえ$/u });
    expect(yes.className).toBe(no.className);
    expect(yes.textContent).not.toContain("危険");
    expect(yes.querySelector("svg")).toBeNull();
  });

  it("URL の経路から続きを表示し、無効な部分は捨てる", () => {
    renderRunner("/triage/root?path=0.9.9");
    expect(heading()).toBe("止血帯で止血する");
  });

  it("action は物品・タイマー・関連リンクを出し、リンクからビューアの節へ移る", async () => {
    const router = renderRunner("/triage/root?path=0");
    expect(screen.getByText("止血帯", { selector: "[data-slot=badge]" })).toBeDefined();
    expect(screen.getByRole("timer").textContent).toBe("1:30");

    const link = await screen.findByRole("button", { name: "止血 › 止血帯を使う" });
    fireEvent.click(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/doc/d1");
    });
    expect(router.state.location.hash).toBe(`#${encodeURIComponent("止血帯を使う")}`);
  });

  it("確認日が古いか書かれていなければ警告する", () => {
    renderRunner("/triage/root", { ...ROOT, verifiedAt: "2020-01-01" });
    expect(screen.getByText("内容が古い可能性があります")).toBeDefined();
    cleanup();
    // 確認日のないサブフローに入ったときも出す
    renderRunner("/triage/root?path=0.0", { ...ROOT, verifiedAt: todayJst(new Date()) });
    expect(screen.getByText("内容が古い可能性があります")).toBeDefined();
    cleanup();
    renderRunner("/triage/root", { ...ROOT, verifiedAt: todayJst(new Date()) });
    expect(screen.queryByText("内容が古い可能性があります")).toBeNull();
  });

  it("設定の MOD で branch を自動で進め、どの設定で分岐しているかを出す", () => {
    const flow = makeFlow("root", "b-pulse", {
      "b-pulse": branch([[["circulation"], "q-pulse"]], "a-core"),
      "q-pulse": question("脈がある？", "e", "e"),
      "a-core": action("Core のエピネフリン", "e"),
      e: end("終わり"),
    });
    renderRunner("/triage/root", flow);
    expect(heading()).toBe("脈がある？");
    expect(screen.getByText(/Core \+ Circulation \+ Breathing/u)).toBeDefined();
    cleanup();

    useModSettings.setState({ settings: { enabled: ["breathing"] } });
    renderRunner("/triage/root", flow);
    expect(heading()).toBe("Core のエピネフリン");
    expect(screen.getByText(/Core \+ Breathing/u)).toBeDefined();
  });

  it("MARCH の文字をバッジで出す。ノードの march がフロー全体の march より優先する", async () => {
    const flow = makeFlow(
      "root",
      "q",
      {
        q: question("出血している？", "a", "e"),
        a: { type: "action", text: "回復体位にする", next: "e", march: ["a"] },
        e: end("終わり"),
      },
      { march: ["m"] },
    );
    renderRunner("/triage/root", flow);
    expect(badges()).toStrictEqual(["M 大出血"]);
    expect(await axeViolations()).toStrictEqual([]);

    press("1");
    expect(heading()).toBe("回復体位にする");
    expect(badges()).toStrictEqual(["A 気道"]);
  });

  it("質問・タイマーのある処置・終わりの画面で、axe の違反がない（WCAG 2.2 A・AA）", async () => {
    renderRunner();
    expect(await axeViolations()).toStrictEqual([]);

    press("1");
    expect(heading()).toBe("止血帯で止血する");
    await screen.findByRole("button", { name: /止血帯を使う/u });
    expect(await axeViolations()).toStrictEqual([]);

    cleanup();
    renderRunner("/triage/root?path=0.0.1.0");
    expect(heading()).toBe("安定。定期的に再評価する");
    expect(await axeViolations()).toStrictEqual([]);
  });

  it("キーが届く置き場所では、キーの案内を出し、「キーで操作」は出さない", () => {
    renderRunner();
    expect(screen.getByText("Backspace")).toBeDefined();
    expect(screen.getByText("Esc")).toBeDefined();
    expect(screen.getByText("1")).toBeDefined();
    expect(screen.queryByRole("button", { name: "キーで操作" })).toBeNull();
  });
});

function runnerIn(keyInput: KeyInput, router: ReturnType<typeof createMemoryRouter>): JSX.Element {
  return (
    <KeyInputContext value={keyInput}>
      <RouterProvider router={router} />
    </KeyInputContext>
  );
}

function runnerRouter(initialPath: string): ReturnType<typeof createMemoryRouter> {
  return createMemoryRouter(
    [{ path: "/triage/:id", element: <FlowRunner root={ROOT} lookup={LOOKUP} /> }],
    { initialEntries: [initialPath] },
  );
}

describe("FlowRunner（キーが届かない置き場所）", () => {
  it("キーの案内を出さず、「キーで操作」で届くようにすると、同じ場所で案内が戻る", async () => {
    const activate = vi.fn<() => void>();
    const router = runnerRouter("/triage/root?path=0");
    const { rerender } = render(runnerIn({ receiving: false, activate }, router));
    expect(heading()).toBe("止血帯で止血する");
    for (const key of ["Backspace", "Esc", "Space", "1"]) {
      expect(screen.queryByText(key)).toBeNull();
    }
    expect(await axeViolations()).toStrictEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "キーで操作" }));
    expect(activate).toHaveBeenCalledOnce();

    rerender(runnerIn({ receiving: true, activate }, router));
    expect(heading()).toBe("止血帯で止血する");
    for (const key of ["Backspace", "Esc", "Space", "1"]) {
      expect(screen.getByText(key)).toBeDefined();
    }
    // ボタンは消えるので、フォーカスは質問へ移す
    expect(screen.queryByRole("button", { name: "キーで操作" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2 }));
  });

  it("終わりの画面の Enter の案内も出さない", () => {
    const router = runnerRouter("/triage/root?path=0.0.1.0");
    render(runnerIn({ receiving: false, activate: null }, router));
    expect(heading()).toBe("安定。定期的に再評価する");
    expect(screen.queryByText("Enter")).toBeNull();
    // 届くようにする手段がない置き場所では、ボタンも出さない
    expect(screen.queryByRole("button", { name: "キーで操作" })).toBeNull();
  });
});
