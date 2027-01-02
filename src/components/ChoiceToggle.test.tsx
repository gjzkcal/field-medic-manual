import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { ChoiceToggle } from "@/components/ChoiceToggle";

afterEach(cleanup);

describe("ChoiceToggle", () => {
  it("別の項目を押すと、その値を渡す", () => {
    const onValueChange = vi.fn<(value: "card" | "table") => void>();
    render(
      <ChoiceToggle
        aria-label="表示の形"
        options={["card", "table"]}
        value="card"
        onValueChange={onValueChange}
        labelOf={(v) => (v === "card" ? "カード" : "表")}
      />,
    );
    expect(screen.getByRole("group", { name: "表示の形" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "カード" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: "表" }));
    expect(onValueChange.mock.calls).toStrictEqual([["table"]]);
  });

  it("選択中の項目を押し直しても、選択を外さない", () => {
    const onValueChange = vi.fn<(value: "card" | "table") => void>();
    render(
      <ChoiceToggle
        options={["card", "table"]}
        value="card"
        onValueChange={onValueChange}
        labelOf={(v) => v}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "card" }));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "card" }).getAttribute("aria-pressed")).toBe("true");
  });
});
