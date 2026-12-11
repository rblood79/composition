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
 * 사용자 결정 2026-12-12 「오른쪽 액션 영역」 시안 — 칩이던 켜짐 · 꺼짐과 고르기가 기준 행의 오른쪽 칸으로,
 * 한 칸에는 액션 하나 (「기본값으로」 가 생기면 ⋮ 메뉴 하나).
 */
const source = (values: Record<string, unknown> = {}): FieldValueSource => ({
  useVariableNames: useProjectVariableNames,
  useValue: (_id, _origin, key, base) => (key in values ? values[key] : base),
  useValuesSnapshot: (_id, _origin, keys, bases) =>
    JSON.stringify(
      keys.map((key, i) => (key in values ? values[key] : bases[i])),
    ),
});

let fixture: StylesFixture;
beforeAll(async () => {
  fixture = await openStylesFixture([]);
});
afterEach(cleanup);

const field = (
  key: string,
  kind: ResolvedField["kind"],
  section: string,
  extra: Partial<ResolvedField> = {},
): ResolvedField => ({
  key,
  kind,
  label: key,
  section,
  origin: "semantic",
  isOverridden: false,
  baseValue: undefined,
  currentValue: undefined,
  ...extra,
});

const draw = (
  fields: ResolvedField[],
  values: Record<string, unknown> = {},
  update = vi.fn(),
) => {
  const view = render(
    <GenericFieldRenderer
      fields={fields}
      onSemanticUpdate={update}
      onStyleUpdate={vi.fn()}
      elementId="el-1"
    />,
    {
      wrapper: ({ children }: { children: ReactNode }) =>
        (
          <I18nProvider>
            {fixture.wrapper({
              children: (
                <FieldValueSourceContext.Provider value={source(values)}>
                  {children}
                </FieldValueSourceContext.Provider>
              ),
            })}
          </I18nProvider>
        ) as ReactElement,
    },
  );
  return { ...view, update };
};

describe("행 오른쪽 액션 칸", () => {
  it("isInvalid 는 칩이 아니라 오류 메시지 행의 토글 — 누르면 true", () => {
    const { container, update } = draw([
      field("errorMessage", "string", "validation"),
      field("isInvalid", "boolean", "validation"),
    ]);
    const row = container.querySelector(".fieldset-row")!;
    const toggle = row.querySelector<HTMLElement>(
      ".fieldset-actions [aria-label='isInvalid']",
    )!;
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    // 칩 묶음에는 없다
    expect(container.querySelectorAll(".fieldset-row")).toHaveLength(1);
    fireEvent.click(toggle);
    expect(update).toHaveBeenCalledWith("isInvalid", true);
  });

  it("기준 행이 없으면 isInvalid 는 칩으로 남는다", () => {
    const { container } = draw([field("isInvalid", "boolean", "validation")]);
    expect(container.querySelector(".fieldset-actions")).toBeNull();
    expect(container.querySelector("button[aria-pressed]")).not.toBeNull();
  });

  it("searchMatch 는 검색어 행의 토글 — 켜면 fuzzy, 끄면 contains", () => {
    const base = field("searchMatch", "enum", "sort", {
      baseValue: "contains",
      options: [
        { value: "contains", label: "Contains" },
        { value: "fuzzy", label: "Fuzzy" },
      ],
    });
    const { container, update } = draw([
      field("searchText", "string", "sort"),
      base,
    ]);
    fireEvent.click(
      container.querySelector(".fieldset-actions [aria-pressed]")!,
    );
    expect(update).toHaveBeenCalledWith("searchMatch", "fuzzy");
  });

  it("target 은 URL 행의 메뉴 — 항목을 고르면 그 값을 쓴다", () => {
    const { container, update } = draw([
      field("href", "string", "content"),
      field("target", "enum", "content", {
        options: [
          { value: "_self", label: "Same Window" },
          { value: "_blank", label: "New Window" },
        ],
      }),
    ]);
    const trigger = container.querySelector<HTMLElement>(
      ".fieldset-actions button",
    )!;
    fireEvent.click(trigger);
    const item = [
      ...document.querySelectorAll<HTMLElement>("[role=menuitem]"),
    ].find((node) => /New|새/.test(node.textContent ?? ""))!;
    fireEvent.click(item);
    expect(update).toHaveBeenCalledWith("target", "_blank");
  });

  it("「기본값으로」 가 생기면 위치 행의 뒤집기 토글과 한 ⋮ 메뉴로 합친다", () => {
    const fields = [
      field("placement", "enum", "overlay", {
        baseValue: "bottom",
        options: [
          { value: "bottom", label: "Bottom" },
          { value: "top", label: "Top" },
        ],
      }),
      field("shouldFlip", "boolean", "overlay", { baseValue: true }),
    ];
    // 기본값 그대로 — 토글 단추
    const clean = draw(fields);
    expect(
      clean.container.querySelectorAll(".fieldset-actions button"),
    ).toHaveLength(1);
    expect(
      clean.container.querySelector(".fieldset-actions [aria-pressed]"),
    ).not.toBeNull();
    clean.unmount();
    // 위치를 바꿨다 — 단추 하나 (⋮ 메뉴), 메뉴 안에 둘
    const dirty = draw(fields, { placement: "top" });
    const buttons = dirty.container.querySelectorAll(
      ".fieldset-actions button",
    );
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.getAttribute("aria-pressed")).toBeNull();
    fireEvent.click(buttons[0]!);
    expect(document.querySelectorAll("[role=menuitem]")).toHaveLength(2);
  });

  it("isOpen 은 팝업 구획 머리줄의 토글", () => {
    const { container, update } = draw([
      field("isOpen", "boolean", "overlay"),
      field("offset", "number", "overlay"),
    ]);
    const toggle = container.querySelector<HTMLElement>(
      ".section-actions [aria-label='isOpen']",
    )!;
    fireEvent.click(toggle);
    expect(update).toHaveBeenCalledWith("isOpen", true);
    expect(
      container.querySelector(".fieldset-row [aria-label='isOpen']"),
    ).toBeNull();
  });
});
