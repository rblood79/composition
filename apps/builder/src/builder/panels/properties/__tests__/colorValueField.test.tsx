// @vitest-environment jsdom
/**
 * 색을 글자로 저장하는 prop — 견본 버튼이 공용 피커를 열고 글자 입력은 그대로다 (2026-12-10 시안 A).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ResolvedField } from "@composition/shared";
import {
  colorFieldBinding,
  colorSwatchBinding,
  colorSwatchPickerBinding,
  colorSwatchPickerItemBinding,
  eventCalendarEventBinding,
} from "../../../../../../../packages/shared/src/catalog/bindings";
import { ganttBadgeColors } from "../../../../../../../packages/shared/src/catalog/rule/ganttBarColors";
import { I18nProvider } from "../../../../i18n";
import { ColorValueField } from "../generic/ColorValueField";

vi.mock("../../styles/stylesHost", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useStylesHost: () => ({ readSelectedId: () => null }),
  useStylesSelectedId: () => null,
}));
vi.mock("../../styles/hooks/useDocumentColors", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useDocumentColors: () => ["#112233FF"],
}));
afterEach(cleanup);

function mount(kind: string, value?: string) {
  const onChange = vi.fn();
  render(
    <I18nProvider initialLocale="en-US">
      <ColorValueField
        field={{ key: "color", kind, label: "Color" } as ResolvedField}
        value={value}
        onChange={onChange}
        invalidMessage="invalid"
      />
    </I18nProvider>,
  );
  return onChange;
}
const trigger = () =>
  screen.getByRole("button", { name: "Pick a color: Color" });
const input = () => screen.getByRole("textbox") as HTMLInputElement;
const type = (text: string) => {
  fireEvent.focus(input());
  fireEvent.change(input(), { target: { value: text } });
  fireEvent.blur(input());
};

describe("color value field", () => {
  it("the contracts that store a color as text use it", () => {
    expect(colorSwatchBinding.props.accepts.color!.kind).toBe("color");
    expect(colorFieldBinding.props.accepts.value!.kind).toBe("color");
    expect(colorSwatchPickerBinding.props.accepts.defaultValue!.kind).toBe(
      "color",
    );
    expect(colorSwatchPickerItemBinding.props.accepts.color!.kind).toBe(
      "color",
    );
    expect(eventCalendarEventBinding.props.accepts.color!.kind).toBe(
      "named-color",
    );
  });

  it("opening writes nothing; a pick writes the hex; no Theme palette", () => {
    const onChange = mount("color", "hsl(200, 50%, 50%)");
    fireEvent.click(trigger());
    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector('[data-palette="theme"]')).toBeNull();
    fireEvent.click(
      document.querySelector(
        '[data-palette="document"] .color-picker-palette__swatch',
      )!,
    );
    expect(onChange).toHaveBeenCalledWith("#112233");
  });

  it("text stays — a CSS name, a variable (empty swatch), empty clears", () => {
    const onChange = mount("color", "{{ brand }}");
    expect(trigger().hasAttribute("data-empty")).toBe(true);
    type("rebeccapurple");
    expect(onChange).toHaveBeenLastCalledWith("rebeccapurple");
    type("");
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });

  it("a hex shows like the shared color input; a bare code is written with #", () => {
    const onChange = mount("color", "#22cc88");
    expect(input().value).toBe("22CC88");
    fireEvent.focus(input());
    fireEvent.blur(input());
    expect(onChange).not.toHaveBeenCalled();
    type("ff000080");
    expect(onChange).toHaveBeenCalledWith("#ff000080");
  });

  it("rac-color refuses what RAC does not parse", () => {
    const onChange = mount("rac-color", "#ff0000");
    type("red");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("invalid");
    type("#00ff00");
    expect(onChange).toHaveBeenCalledWith("#00ff00");
  });

  it("named-color opens on the Badge names and keeps the name", () => {
    const onChange = mount("named-color", "purple");
    expect(trigger().hasAttribute("data-empty")).toBe(false);
    fireEvent.click(trigger());
    const cells = [...document.querySelectorAll(".color-cell")];
    expect(cells).toHaveLength(ganttBadgeColors().length);
    expect(
      cells
        .filter((cell) => cell.hasAttribute("data-selected"))
        .map((cell) => cell.getAttribute("aria-label")),
    ).toEqual(["Purple"]);
    fireEvent.click(screen.getByRole("button", { name: "Positive" }));
    expect(onChange).toHaveBeenCalledWith("positive");
  });

  it("named-color with a literal opens on the picker", () => {
    mount("named-color", "#ff0000");
    fireEvent.click(trigger());
    expect(document.querySelector(".color-picker-panel")).not.toBeNull();
  });
});
