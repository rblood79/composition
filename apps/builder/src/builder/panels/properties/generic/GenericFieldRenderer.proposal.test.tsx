import { useProjectVariableNames } from "../hooks/useVisibleVariableNames";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { type ResolvedField } from "@composition/shared";

import { I18nProvider } from "@/i18n";
import {
  openStylesFixture,
  type StylesFixture,
} from "../../styles/__tests__/support/catalogStylesFixture";
import {
  FieldValueSourceContext,
  type FieldValueSource,
} from "./fieldValueSource";
import { GenericFieldRenderer } from "./GenericFieldRenderer";

/**
 * 2026-10-13 (사용자 「순서도 맞춰」): a section's fields stand in one key order whatever order the
 * contract declares them in and whatever kind they are — Checkbox had Error Message before Name and
 * TextField after, a date's Min Value (text) and NumberField's (number) stood on either side of Name,
 * and the chips' Disabled · Required order differed.
 */
const SOURCE: FieldValueSource = {
  useVariableNames: useProjectVariableNames,
  useValue: (_id, _origin, _key, baseValue) => baseValue,
  useValuesSnapshot: (_id, _origin, _keys, baseValues) =>
    JSON.stringify(baseValues),
};

let fixture: StylesFixture;
beforeAll(async () => {
  fixture = await openStylesFixture([]);
});
afterEach(cleanup);

const field = (
  key: string,
  kind: ResolvedField["kind"],
  section = "content",
): ResolvedField => ({
  key,
  kind,
  label: key,
  section,
  origin: "semantic",
  isOverridden: false,
  baseValue: undefined,
  currentValue: undefined,
});

const mount = (fields: ResolvedField[], onSemanticUpdate = vi.fn()) => {
  const view = render(
    <GenericFieldRenderer
      fields={fields}
      onSemanticUpdate={onSemanticUpdate}
      onStyleUpdate={vi.fn()}
      elementId="field-1"
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) =>
        (
          <I18nProvider>
            {fixture.wrapper({
              children: (
                <FieldValueSourceContext.Provider value={SOURCE}>
                  {children}
                </FieldValueSourceContext.Provider>
              ),
            })}
          </I18nProvider>
        ) as ReactElement,
    },
  );
  return { view, onSemanticUpdate };
};

const sel = (key: string): ResolvedField => ({
  ...field(key, "enum", "selection"),
  options: [
    { value: "none", label: "None" },
    { value: "single", label: "Single" },
  ],
});

/** 사용자 결정 2026-12-12 「속성 재분류 시안」 — 컨트롤 변경. */
describe("Design panel — 시안 컨트롤", () => {
  it("빈 선택 금지는 칩이 아니라 선택 모드 행 끝의 자물쇠", () => {
    const { view, onSemanticUpdate } = mount([
      sel("selectionMode"),
      {
        ...field("disallowEmptySelection", "boolean", "selection"),
        label: "Disallow Empty Selection",
      },
    ]);
    // 칩 묶음에 없다
    expect(view.container.querySelector(".property-chips")).toBeNull();
    const lock = view.container.querySelector(
      ".fieldset-row .fieldset-actions button",
    ) as HTMLElement;
    expect(lock).toBeTruthy();
    fireEvent.click(lock);
    expect(onSemanticUpdate).toHaveBeenCalledWith(
      "disallowEmptySelection",
      true,
    );
    view.unmount();
  });

  it("선택 모드가 없는 목록에서는 빈 선택 금지가 그대로 칩", () => {
    const { view } = mount([
      field("disallowEmptySelection", "boolean", "selection"),
    ]);
    expect(view.container.querySelector(".property-chips")).not.toBeNull();
    view.unmount();
  });

  it("위치 격자 오른쪽에 간격 · 교차 간격이 서고 행 목록에서는 빠진다", () => {
    const placement: ResolvedField = {
      ...field("placement", "enum", "overlay"),
      options: [{ value: "bottom", label: "Bottom" }],
    };
    const { view } = mount([
      placement,
      {
        ...field("offset", "number", "overlay"),
        label: "Offset",
        baseValue: 8,
      },
      {
        ...field("crossOffset", "number", "overlay"),
        label: "Cross offset",
        baseValue: 0,
      },
    ]);
    const aside = view.container.querySelector(".property-placement__aside");
    expect(aside).not.toBeNull();
    expect(aside!.querySelectorAll("fieldset").length).toBe(2);
    // 격자 밖에 같은 칸이 한 번 더 서지 않는다
    expect(
      [...view.container.querySelectorAll("legend")].filter(
        (legend) => legend.textContent === "Offset",
      ).length,
    ).toBe(1);
    view.unmount();
  });

  it("목록이 있는 문자열 배열 (간트 숨길 기능) 은 칩 — 누르면 목록에 넣는다", () => {
    const hidden: ResolvedField = {
      ...field("hiddenFeatures", "string-array", "schedule"),
      options: [
        { value: "a", label: "Alpha" },
        { value: "b", label: "Beta" },
      ],
    };
    const { view, onSemanticUpdate } = mount([hidden]);
    const chip = [
      ...view.container.querySelectorAll(
        ".property-chips .react-aria-ToggleButton",
      ),
    ].find((b) => b.textContent === "Beta") as HTMLElement;
    fireEvent.click(chip);
    expect(onSemanticUpdate).toHaveBeenCalledWith("hiddenFeatures", ["b"]);
    view.unmount();
  });
});
