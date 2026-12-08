import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vite-plus/test";

import type { PendingUpdate } from "@/lib/tauri";
import { axeViolations } from "@/test/axe";

import { UpdateDialog } from "./UpdateDialog";
import { useUpdateStore } from "./update-store";

function fakeUpdate(install: PendingUpdate["install"] = () => Promise.resolve()): PendingUpdate {
  return {
    info: {
      version: "0.0.2",
      currentVersion: "0.0.1",
      date: "2026-09-30 12:00:00.0 +00:00:00",
      notes: "- クイック表の誤字を直した",
    },
    install,
    dismiss: () => Promise.resolve(),
  };
}

afterEach(() => {
  cleanup();
  clearMocks();
  useUpdateStore.setState(useUpdateStore.getInitialState());
});

describe("UpdateDialog", () => {
  it("新しい版・公開日（JST）・変更点を出し、「後で」で閉じる", () => {
    useUpdateStore.setState({
      status: { kind: "available", update: fakeUpdate(), installError: null },
      dialogOpen: true,
    });
    render(<UpdateDialog />);

    expect(screen.getByRole("heading", { name: "新しい版があります" })).toBeTruthy();
    expect(screen.getByText(/v0\.0\.1 → v0\.0\.2/u)).toBeTruthy();
    expect(screen.getByText(/2026\/09\/30 21:00 JST/u)).toBeTruthy();
    expect(screen.getByText("- クイック表の誤字を直した")).toBeTruthy();
    // 変更点は中をスクロールして読むので、キーボードでも届く
    const notes = screen.getByRole("region", { name: "変更点" });
    expect(notes.textContent).toContain("クイック表の誤字を直した");
    expect(notes.tabIndex).toBe(0);
    // 窓より高い中身は、ダイアログの中でスクロールできる
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("max-h-[calc(100dvh-2rem)]");
    expect(dialog.className).toContain("overflow-y-auto");

    fireEvent.click(screen.getByRole("button", { name: "後で" }));

    expect(useUpdateStore.getState().dialogOpen).toBe(false);
    expect(useUpdateStore.getState().status.kind).toBe("available");
  });

  it("「今すぐ更新」でインストールし、起動し直す", async () => {
    const restarted: string[] = [];
    mockIPC((cmd) => {
      restarted.push(cmd);
      return null;
    });
    let installed = false;
    useUpdateStore.setState({
      status: {
        kind: "available",
        update: fakeUpdate(() => {
          installed = true;
          return Promise.resolve();
        }),
        installError: null,
      },
      dialogOpen: true,
    });
    render(<UpdateDialog />);

    fireEvent.click(screen.getByRole("button", { name: "今すぐ更新" }));

    await expect.poll(() => restarted).toEqual(["plugin:process|restart"]);
    expect(installed).toBe(true);
  });

  it("ダウンロード中は進み具合を出し、ボタンを押せなくする", () => {
    useUpdateStore.setState({
      status: {
        kind: "installing",
        update: fakeUpdate(),
        progress: { downloaded: 5 * 1024 * 1024, total: 10 * 1024 * 1024 },
      },
      dialogOpen: true,
    });
    render(<UpdateDialog />);

    expect(screen.getByText("5.0 / 10.0 MB")).toBeTruthy();
    expect(screen.getByRole("button", { name: "今すぐ更新" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "後で" }).hasAttribute("disabled")).toBe(true);
  });

  it("お知らせとダウンロード中の画面で、axe の違反がなく、ダウンロード中は進み具合へフォーカスを移す", async () => {
    useUpdateStore.setState({
      status: { kind: "available", update: fakeUpdate(), installError: "署名が合いません" },
      dialogOpen: true,
    });
    const { rerender } = render(<UpdateDialog />);
    await screen.findByRole("dialog");
    expect(await axeViolations()).toStrictEqual([]);

    useUpdateStore.setState({
      status: {
        kind: "installing",
        update: fakeUpdate(),
        progress: { downloaded: 5 * 1024 * 1024, total: 10 * 1024 * 1024 },
      },
    });
    rerender(<UpdateDialog />);
    const status = await screen.findByRole("status");
    expect(status.textContent).toBe("更新をダウンロードしています");
    // 押した「今すぐ更新」は押せなくなるので、フォーカスをダイアログの中の進み具合へ移す
    expect(document.activeElement).toBe(status.parentElement);
    expect(await axeViolations()).toStrictEqual([]);
  });

  it("失敗したときは理由を出す", () => {
    useUpdateStore.setState({
      status: { kind: "available", update: fakeUpdate(), installError: "署名が一致しません" },
      dialogOpen: true,
    });
    render(<UpdateDialog />);

    expect(screen.getByText(/署名が一致しません/u)).toBeTruthy();
  });

  it("更新が無ければ何も出さない", () => {
    render(<UpdateDialog />);

    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
