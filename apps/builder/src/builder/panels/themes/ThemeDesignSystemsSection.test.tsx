import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import { ThemeDesignSystemsSection } from "./ThemeDesignSystemsSection";
import {
  ThemesHostContext,
  type StoredDesignSystemView,
  type ThemesHost,
} from "./themesHostContext";

afterEach(cleanup);

describe("ADR-345 — 디자인 시스템 이름 편집", () => {
  it("열린 이름 입력이 Undo·Redo의 문서 값을 따르고 blur로 옛 이름을 다시 쓰지 않는다", () => {
    let entry: StoredDesignSystemView = {
      entryId: "project:designSystem:custom",
      setId: "custom",
      name: "Original",
      tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
    };
    const rename = vi.fn().mockResolvedValue(true);
    const host = {
      useStoredDesignSystems: () => [entry],
      renameStoredDesignSystem: rename,
    } as unknown as ThemesHost;
    const panel = () => (
      <ThemesHostContext.Provider value={host}>
        <ThemeDesignSystemsSection />
      </ThemesHostContext.Provider>
    );
    const { rerender } = render(panel());
    fireEvent.click(
      screen.getByRole("button", { name: "Edit design system: Original" }),
    );
    const input = screen
      .getByRole("group", { name: "Name" })
      .querySelector("input")!;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Renamed" } });
    fireEvent.blur(input);
    expect(rename).toHaveBeenCalledWith(entry.entryId, "Renamed");
    entry = { ...entry, name: "Renamed" };
    rerender(panel());
    expect(input.value).toBe("Renamed");

    for (const name of ["Original", "Renamed"]) {
      entry = { ...entry, name };
      rerender(panel());
      expect(input.value).toBe(name);
      expect(
        screen.getByText(name, { selector: ".theme-row-name" }),
      ).toBeTruthy();
      fireEvent.focus(input);
      fireEvent.blur(input);
    }
    expect(rename).toHaveBeenCalledTimes(1);
  });
});
