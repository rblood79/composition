// @vitest-environment jsdom
/**
 * (2026-12-06, 사용자 「1 진행 · 2 grip 변경」 — reui 대조) Resizable Handle 의 누름과 grip:
 *
 * 1. 누름 = pointerdown 순간 (reui `active:` · react-resizable-panels `data-separator="active"`). 움직이기
 *    전에도 pill 이 누름 모양 (6 × 48 accent) 이 되도록 Handle 이 `data-pressed` 를 내고, pill 의 누름
 *    선택자가 그것을 읽는다. 놓으면 (손잡이 밖에서 놓아도) 지운다.
 * 2. `withHandle` grip = reui 의 지금 모양 — 선 가운데 4 × 24 막대 (glyph 없음 · 색은 선보다 진한 gray-400, 세로 Group
 *    에서는 24 × 4). Canvas 도형과 DOM 규칙이 같은 값.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { RESIZABLE_CHROME_SELECTORS as NEUTRAL_CHROME } from "../../../../../../packages/shared/src/catalog/document/resizableChrome";
import { connectRules } from "../../../../../../packages/shared/src/catalog/connection/webSelectors";
import type { ResizablePanelState } from "../../../../../../packages/shared/src/components/Resizable";
import ResizableHandleControl from "../../../../../../packages/shared/src/components/useResizableHandle";
import { cssVarColor } from "../../../../../../packages/shared/src/catalog/runtime/rulePaint";
import { catalogResizableHandleShapes } from "../ruleShapes";

// (as the DOM sheet spells them)
const RESIZABLE_CHROME_SELECTORS = connectRules(NEUTRAL_CHROME);

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

const panel = (id: string): ResizablePanelState => ({
  domId: id,
  derived: undefined,
  share: 50,
  collapsed: false,
  collapsedSize: undefined,
  display: { grow: 50 },
  isDisabled: false,
});

function mountHandle(disabled = false): HTMLElement {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root!.render(
      <ResizableHandleControl
        attrs={{ "data-variant": "pill" }}
        forwardedRef={null}
        draw={(attrs) => <div {...attrs} />}
        state={{
          orientation: "horizontal",
          isDisabled: false,
          handleVariant: "pill",
          panels: [panel("a"), panel("b")],
          write: () => {},
        }}
        index={0}
        disabled={disabled}
      />,
    ),
  );
  return host.querySelector('[role="separator"]') as HTMLElement;
}

const pointer = (type: string, target: EventTarget, pointerId = 1) =>
  act(() => {
    const event = new MouseEvent(type, {
      bubbles: true,
      button: 0,
      buttons: 1,
    });
    Object.defineProperty(event, "pointerId", { value: pointerId });
    target.dispatchEvent(event);
  });

describe("Resizable Handle — 누름은 pointerdown 순간", () => {
  it("pointerdown → data-pressed (움직이기 전), 손잡이 밖에서 놓아도 지운다", () => {
    const handle = mountHandle();
    expect(handle.hasAttribute("data-pressed")).toBe(false);
    pointer("pointerdown", handle);
    expect(handle.hasAttribute("data-pressed")).toBe(true);
    pointer("pointerup", document.body);
    expect(handle.hasAttribute("data-pressed")).toBe(false);
  });
  it("다른 pointer (멀티터치의 다른 손가락) 를 떼어도 누름은 남는다", () => {
    const handle = mountHandle();
    pointer("pointerdown", handle, 1);
    pointer("pointerup", document.body, 2);
    pointer("pointercancel", window, 2);
    expect(handle.hasAttribute("data-pressed")).toBe(true);
    pointer("pointerup", document.body, 1);
    expect(handle.hasAttribute("data-pressed")).toBe(false);
  });
  it("같은 손잡이의 둘째 손가락은 첫째의 누름을 바꾸지 않는다 (useMove 처럼 첫 pointer)", () => {
    const handle = mountHandle();
    pointer("pointerdown", handle, 1);
    pointer("pointerdown", handle, 2);
    pointer("pointerup", handle, 2);
    expect(handle.hasAttribute("data-pressed")).toBe(true);
    pointer("pointerup", document.body, 1);
    expect(handle.hasAttribute("data-pressed")).toBe(false);
  });
  it("pointercancel 도 지운다", () => {
    const handle = mountHandle();
    pointer("pointerdown", handle);
    pointer("pointercancel", window);
    expect(handle.hasAttribute("data-pressed")).toBe(false);
  });
  it("비활성 손잡이는 누름이 없다", () => {
    const handle = mountHandle(true);
    pointer("pointerdown", handle);
    expect(handle.hasAttribute("data-pressed")).toBe(false);
  });
  it("pill 의 누름 모양 (6 × 48) 은 data-pressed 가 고른다", () => {
    const pressed = (axis: "horizontal" | "vertical") =>
      (
        RESIZABLE_CHROME_SELECTORS[
          `&[data-orientation="${axis}"][data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before`
        ] as { styles: Record<string, string> } | undefined
      )?.styles.transform;
    expect(pressed("horizontal")).toBe("translate(-50%, -50%) scale(1, 1)");
    expect(pressed("vertical")).toBe("translate(-50%, -50%) scale(1, 1)");
  });
});

describe("Resizable Handle — pill 이 쉴 때 선과 구분된다", () => {
  it("pill 휴지 = gray-400 (선 gray-200 보다 진함 — 사용자 「line · pill 이 같다」), hover 는 길이", () => {
    const pill = catalogResizableHandleShapes({
      type: "ResizableHandle",
      node: {
        props: { variant: "pill" },
        derivedProps: { _resizableHandleAxis: "row" },
      } as never,
      rect: { width: 1, height: 200 } as never,
      theme: "light",
    }) as { fill?: string }[];
    expect(pill[0]!.fill).toBe(cssVarColor("var(--border-hover)", "light"));
    expect(pill[0]!.fill).not.toBe(
      cssVarColor("var(--neutral-surface-hover)", "light"),
    );
    const rest = (
      RESIZABLE_CHROME_SELECTORS['&[data-variant="pill"]::before'] as {
        styles: Record<string, string>;
      }
    ).styles.background;
    expect(rest).toBe("var(--border-hover)");
  });
});

describe("Resizable Handle — withHandle grip = reui 4 × 24 막대", () => {
  const grip = (axis: "row" | "column") =>
    catalogResizableHandleShapes({
      type: "ResizableHandle",
      node: {
        props: { withHandle: true },
        derivedProps: { _resizableHandleAxis: axis },
      } as never,
      rect:
        axis === "row"
          ? ({ width: 1, height: 200 } as never)
          : ({ width: 300, height: 1 } as never),
      theme: "light",
    }) as { type: string; width?: number; height?: number; fill?: string }[];

  it("Canvas: 막대 하나 (glyph 없음) · 선보다 진한 gray-400 · 세로 Group 은 눕는다", () => {
    const row = grip("row");
    expect(row).toHaveLength(1);
    expect(row[0]).toMatchObject({ type: "roundRect", width: 4, height: 24 });
    expect(row[0]!.fill).toBe(cssVarColor("var(--border-hover)", "light"));
    expect(grip("column")[0]).toMatchObject({ width: 24, height: 4 });
  });
  it("DOM: 같은 크기 · 같은 색, glyph 규칙 없음", () => {
    const styles = (selector: string) =>
      (
        RESIZABLE_CHROME_SELECTORS[selector] as
          { styles: Record<string, string> } | undefined
      )?.styles;
    expect(
      styles('&[data-orientation="horizontal"] > .resizable-grip'),
    ).toEqual({ width: "4px", height: "24px" });
    expect(styles('&[data-orientation="vertical"] > .resizable-grip')).toEqual({
      width: "24px",
      height: "4px",
    });
    // (The bar is its border — 2 px each side fills the 4 px — so forced colours draw it in
    //  CanvasText; a background there becomes the page's Canvas colour and the bar disappears.)
    expect(styles("& > .resizable-grip")).toMatchObject({
      "box-sizing": "border-box",
      border: "2px solid var(--border-hover)",
    });
    expect(styles("& > .resizable-grip")?.background).toBeUndefined();
    expect(styles("& > .resizable-grip svg")).toBeUndefined();
  });
});
