// @vitest-environment jsdom
/**
 * 피커는 값의 주인이 저장할 수 있는 것만 보이고 낸다 — 투명도 · 테마 색 (2026-12-10 시안 A).
 * Why: Site 의 Theme color 는 테마 색을 골라도 아무 일이 없었고, 투명도는 조절해도 버려졌다.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../../i18n";
import { useFillUIStore } from "../hooks/useFillValues";
import { ColorPickerPanel } from "./ColorPickerPanel";

vi.mock("../stylesHost", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useStylesHost: () => ({ readSelectedId: () => null }),
  useStylesSelectedId: () => null,
}));
vi.mock("../hooks/useDocumentColors", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useDocumentColors: () => ["#11223380"],
}));

beforeEach(() => useFillUIStore.getState().setColorInputMode("rgba"));
afterEach(cleanup);

function mount(props: { alpha?: boolean; tokens?: boolean; value?: string }) {
  const onChangeEnd = vi.fn();
  const { container } = render(
    <I18nProvider initialLocale="en-US">
      <ColorPickerPanel
        value="#3660F080"
        {...props}
        onChangeEnd={onChangeEnd}
      />
    </I18nProvider>,
  );
  return { container, onChangeEnd };
}
const palette = (container: HTMLElement, name: string) =>
  container.querySelector(`[data-palette="${name}"]`);
const documentSwatch = (container: HTMLElement) =>
  palette(container, "document")!.querySelector(
    ".color-picker-palette__swatch",
  )!;

describe("ColorPickerPanel capabilities", () => {
  it("default — alpha and the Theme palette", () => {
    const { container, onChangeEnd } = mount({});
    expect(palette(container, "theme")).not.toBeNull();
    expect(container.querySelectorAll(".react-aria-ColorSlider")).toHaveLength(
      2,
    );
    fireEvent.click(documentSwatch(container));
    expect(onChangeEnd).toHaveBeenLastCalledWith("#11223380");
  });

  it("alpha off — no alpha control, every input commits opaque", () => {
    const { container, onChangeEnd } = mount({ alpha: false });
    expect(container.querySelectorAll(".react-aria-ColorSlider")).toHaveLength(
      1,
    );
    const hex = screen.getByRole("textbox", { name: "HEX" });
    expect((hex as HTMLInputElement).value).toBe("3660F0");
    expect(container.querySelector('[aria-label="A"]')).toBeNull();
    fireEvent.click(documentSwatch(container));
    expect(onChangeEnd).toHaveBeenLastCalledWith("#112233FF");
    fireEvent.focus(hex);
    fireEvent.change(hex, { target: { value: "AABBCC40" } });
    fireEvent.blur(hex);
    expect(onChangeEnd).toHaveBeenLastCalledWith("#AABBCCFF");
  });

  it("tokens off — no Theme palette; a stored token still shows its color", () => {
    const { container } = mount({ tokens: false, value: "var(--accent)" });
    expect(palette(container, "theme")).toBeNull();
    expect(palette(container, "document")).not.toBeNull();
    expect(
      (screen.getByRole("textbox", { name: "HEX" }) as HTMLInputElement).value,
    ).not.toBe("000000");
  });
});
