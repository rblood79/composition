// @vitest-environment jsdom
/** ADR-352 Phase 6 독립 확인 — 비운 px 칸이 「Auto」 대신 0 을 보였다. */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PxNumberInput } from "./PxNumberInput";

const input = () =>
  screen.getByRole<HTMLInputElement>("combobox", { name: "Hexagon Size" });

describe("PxNumberInput 의 빈 값", () => {
  it("placeholder 가 있으면 비어 보이고, 친 값만 쓴다", () => {
    const onCommit = vi.fn();
    render(
      <PxNumberInput
        label="Hexagon Size"
        value={undefined}
        placeholder="Auto"
        min={4}
        onCommit={onCommit}
      />,
    );
    expect(input().value).toBe("");
    expect(input().placeholder).toBe("Auto");
    fireEvent.focus(input());
    fireEvent.blur(input());
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "30" } });
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(onCommit).toHaveBeenCalledWith(30);
  });

  it("placeholder 가 없으면 0 이다", () => {
    render(
      <PxNumberInput
        label="Hexagon Size"
        value={undefined}
        onCommit={() => {}}
      />,
    );
    expect(input().value).toBe("0");
  });
});
