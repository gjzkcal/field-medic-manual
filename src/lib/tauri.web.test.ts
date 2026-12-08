// Web 版の実装（tauri.web.ts）が、デスクトップ版（tauri.ts）の代わりに使えることを確かめる。
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { bundledManuals } from "@/features/content/bundle";
import { bundledFlows, flowIdOfFileName } from "@/features/triage/bundle";
import { flowOfDetail, loadFlowTree } from "@/features/triage/load";
import { isAppError } from "@/lib/app-error";
import * as desktop from "@/lib/tauri";
import * as web from "@/lib/tauri.web";
import { CONVERT_TIMEOUT_MS } from "@/test/samples";
import { readLocalSetting, writeLocalSetting } from "@/web/local-settings";

afterEach(() => {
  localStorage.clear();
});

describe("tauri.web.ts", () => {
  it("デスクトップ版と同じ名前と型の関数を持つ", () => {
    // 関数を足し忘れたり型がずれたりすると、ここが tsc（pnpm lint）で落ちる
    const api: typeof desktop = web;
    expect(Object.keys(api).toSorted()).toStrictEqual(Object.keys(desktop).toSorted());
  });

  describe("同梱した原稿", { timeout: CONVERT_TIMEOUT_MS * 2 }, () => {
    it("すべての原稿を一覧に出し、ファイル名の id で開ける", async () => {
      const manuals = await bundledManuals();
      const docs = await web.docList();
      expect(docs.map((d) => `${d.id}.md`).toSorted()).toStrictEqual(
        manuals.map((m) => m.fileName).toSorted(),
      );
      for (const summary of docs) {
        const detail = await web.docGet(summary.id);
        expect({ id: summary.id, hasSections: detail.sections.length > 0 }).toStrictEqual({
          id: summary.id,
          hasSections: true,
        });
      }
      const outline = await web.docOutline();
      expect(outline.map((d) => d.id)).toStrictEqual(docs.map((d) => d.id));
    });

    it("ない原稿は not_found で失敗する（ビューアが「見つかりません」を出す）", async () => {
      const error: unknown = await web.docGet("no-such-manual").catch((e: unknown) => e);
      expect(isAppError(error) && error.kind).toBe("not_found");
    });

    it("同梱したフローをすべて一覧に出し、サブフローまで開ける", async () => {
      const sources = await bundledFlows();
      const flows = await web.triageList();
      expect(flows.map((f) => f.id).toSorted((a, b) => a.localeCompare(b))).toStrictEqual(
        sources
          .map((s) => flowIdOfFileName(s.fileName) ?? "")
          .toSorted((a, b) => a.localeCompare(b)),
      );
      for (const summary of flows) {
        const tree = await loadFlowTree(summary.id, web.triageGet);
        expect(tree.root.id).toBe(summary.id);
      }
      // 実行画面と同じく、json を zod で読み直せる
      const first = flows[0];
      if (first === undefined) {
        throw new Error("同梱したフローがありません");
      }
      expect(flowOfDetail(await web.triageGet(first.id)).title).toBe(first.title);
    });

    it("ないフローは not_found で失敗する（実行画面が「見つかりません」を出す）", async () => {
      const error: unknown = await web.triageGet("no-such-flow").catch((e: unknown) => e);
      expect(isAppError(error) && error.kind).toBe("not_found");
    });

    it("同義語で検索でき、クイック表を読める", async () => {
      const hits = await web.searchQuery("TQ");
      expect(hits.some((h) => h.kind === "section")).toBe(true);
      expect((await web.quickrefList()).rows.length).toBeGreaterThan(0);
      expect((await web.tagList()).length).toBeGreaterThan(0);
    });
  });

  it("設定を localStorage に保存して読み戻す", async () => {
    expect(await web.settingsGet("viewer")).toBeNull();
    await web.settingsSet("viewer", { fontSize: "xl" });
    expect(await web.settingsGet("viewer")).toStrictEqual({ fontSize: "xl" });
    // ほかのサイトと origin を共有するので、名前の付いたキーに入れる
    expect(localStorage.getItem("field-medic-manual:settings:viewer")).toBe('{"fontSize":"xl"}');
  });

  it("Web 版にない機能は、空の結果か何もしない", async () => {
    expect(await web.favList()).toStrictEqual([]);
    expect(await web.historyList(10)).toStrictEqual([]);
    expect(await web.checkForUpdate()).toBeNull();
    expect(web.currentWindowLabel()).toBe("main");
    const error: unknown = await web
      .favToggle({ kind: "flow", flowId: "x" })
      .catch((e: unknown) => e);
    expect(isAppError(error) && error.kind).toBe("invalid_input");
    const saveError: unknown = await web.triageDelete("x").catch((e: unknown) => e);
    expect(isAppError(saveError) && saveError.kind).toBe("invalid_input");
  });

  it("外部で開くのは http・https だけにする", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    try {
      for (const url of [
        "javascript:alert(1)",
        "file:///C:/Windows",
        "data:text/html,x",
        "mailto:a@example.com",
      ]) {
        const error: unknown = await web.openExternal(url).catch((e: unknown) => e);
        expect([url, isAppError(error) && error.kind]).toStrictEqual([url, "invalid_input"]);
      }
      expect(open).not.toHaveBeenCalled();
      await web.openExternal("https://example.com/");
      expect(open).toHaveBeenCalledWith("https://example.com/", "_blank", "noopener,noreferrer");
    } finally {
      open.mockRestore();
    }
  });
});

function brokenStorage(): Storage {
  throw new Error("SecurityError");
}

describe("local-settings", () => {
  it("読めなければ null にして、既定値で動かす", () => {
    expect(readLocalSetting("viewer", brokenStorage)).toBeNull();
  });

  it("壊れた JSON も null にする", () => {
    localStorage.setItem("field-medic-manual:settings:viewer", "{");
    expect(readLocalSetting("viewer")).toBeNull();
  });

  it("書けなければ io のエラーにする", () => {
    let thrown: unknown;
    try {
      writeLocalSetting("viewer", {}, brokenStorage);
    } catch (error: unknown) {
      thrown = error;
    }
    expect(isAppError(thrown) && thrown.kind).toBe("io");
  });
});
