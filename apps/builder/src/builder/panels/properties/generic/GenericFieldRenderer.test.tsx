import { useProjectVariableNames } from "../hooks/useVisibleVariableNames";
import { fireEvent } from "@testing-library/react";
import { resolveTestEditContract as resolveEditContract } from "../../../catalogRuntime/__tests__/support/editContractFixture";
/**
 * ADR-159 P4a — Properties view(live 경로) 필드 피커 게이트.
 *
 * PropertiesPanel 의 실경로는 `useEditContract → GenericFieldRenderer` 다
 * (CatalogInspectorFields 아님). string kind 필드가 템플릿 대상 키 + 소유 collection
 * 컬럼 존재 시 PropertyFieldTemplateInput(필드 피커)으로 렌더되는지 가드한다 —
 * P4a 최초 배선이 CatalogInspectorFields 에만 있어 live 미노출된 회귀의 재발 차단.
 */
import { cleanup, render } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { type ResolvedField } from "@composition/shared";

// 렌더러 게이트만 단위 검증한다 — 소유 collection 컬럼은 field value source 의 `useOwnerFields` 가
// 공급한다 (ADR-248 4e-9 C: 옛 store source 대신 아래 stub source, 나머지 host 는 catalog).
const ownerColumnsMock = vi.fn<() => string[] | null>(() => null);
const STUB_FIELD_VALUE_SOURCE: FieldValueSource = {
  useVariableNames: useProjectVariableNames,
  useValue: (_id, _origin, _key, baseValue) => baseValue,
  useValuesSnapshot: (_id, _origin, _keys, baseValues) =>
    JSON.stringify(baseValues),
  useOwnerFields: () => ownerColumnsMock()?.map((key) => ({ key })) ?? null,
  useVariableName: (ref) => (ref === "!var.v-age" ? "age" : undefined),
};

import { I18nProvider } from "@/i18n";
import type { ReactElement, ReactNode } from "react";
import {
  openStylesFixture,
  type StylesFixture,
} from "../../styles/__tests__/support/catalogStylesFixture";
import {
  FieldValueSourceContext,
  type FieldValueSource,
} from "./fieldValueSource";
import { GenericFieldRenderer } from "./GenericFieldRenderer";

let fixture: StylesFixture;
beforeAll(async () => {
  fixture = await openStylesFixture([]);
});

const stringField = (
  key: string,
  origin: ResolvedField["origin"] = "semantic",
): ResolvedField => ({
  key,
  kind: "string",
  label: key === "children" ? "Text" : key,
  section: "content",
  origin,
  isOverridden: false,
  baseValue: undefined,
  currentValue: "{role}",
});

const renderFields = (fields: ResolvedField[]) =>
  renderWithI18n(
    <GenericFieldRenderer
      fields={fields}
      onSemanticUpdate={vi.fn()}
      onStyleUpdate={vi.fn()}
      elementId="text-1"
    />,
  );

/** 표시 계층이 `useI18n` 을 쓰므로 provider 밑에서 그린다 (ADR-200 R7). */
const renderWithI18n = (ui: ReactElement) =>
  render(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nProvider>
        {fixture.wrapper({
          children: (
            <FieldValueSourceContext.Provider value={STUB_FIELD_VALUE_SOURCE}>
              {children}
            </FieldValueSourceContext.Provider>
          ),
        })}
      </I18nProvider>
    ),
  });

describe("GenericFieldRenderer — ADR-159 P4a 필드 피커 게이트", () => {
  it("템플릿 텍스트 키(children) + 소유 컬럼 존재 → 필드 피커 입력 렌더", () => {
    ownerColumnsMock.mockReturnValue(["num", "role", "email"]);
    const { container } = renderFields([stringField("children")]);
    expect(
      container.querySelector('button[aria-label="Insert field"]'),
    ).not.toBeNull();
  });

  it("소유 컬럼 없음(null) → 일반 입력 유지", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([stringField("children")]);
    expect(
      container.querySelector('button[aria-label="Insert field"]'),
    ).toBeNull();
    expect(container.querySelector("input")).not.toBeNull();
  });

  it("템플릿 대상 아닌 string 키(placeholder) → 일반 입력 유지", () => {
    ownerColumnsMock.mockReturnValue(["num", "role"]);
    const { container } = renderFields([stringField("placeholder")]);
    expect(
      container.querySelector('button[aria-label="Insert field"]'),
    ).toBeNull();
  });

  it("style origin string 키는 컬럼이 있어도 일반 입력 (Style view 침범 금지)", () => {
    ownerColumnsMock.mockReturnValue(["num", "role"]);
    const { container } = renderFields([stringField("children", "style")]);
    expect(
      container.querySelector('button[aria-label="Insert field"]'),
    ).toBeNull();
  });
});

/**
 * ADR-208 P1ⓐ — `visibleWhen` live 결선.
 *
 * 어휘(`PropContract.visibleWhen`)와 평가기(`evaluateVisibility`)는 오래전부터 있었으나
 * live 경로에 닿지 않았다 — `ResolvedField` 가 조건을 운반하지 않아 `Card.binding.ts:110`
 * 의 선언이 화면에서 무동작이었다. ADR-159 P4a 가 `CatalogInspectorFields` 에만 배선돼
 * live 미노출됐던 것과 같은 형태다 (본 파일 상단 주석).
 *
 * 판정 입력은 **`currentValue`(override ?? default)** 다. 원시 `props[key]` 로 하면 기본값이
 * 저장되지 않은 노드에서 조건 키가 `undefined` 가 되어 `oneOf` 가 전부 거짓이 되고, 유효한
 * 필드가 통째로 사라진다 (ADR-208 R7).
 */
const boolField = (
  key: string,
  currentValue: unknown,
  visibleWhen?: ResolvedField["visibleWhen"],
): ResolvedField => ({
  key,
  kind: "boolean",
  label: key,
  section: "state",
  origin: "semantic",
  isOverridden: false,
  baseValue: currentValue,
  currentValue,
  ...(visibleWhen ? { visibleWhen } : {}),
});

const enumField = (
  key: string,
  currentValue: unknown,
  visibleWhen?: ResolvedField["visibleWhen"],
): ResolvedField => ({
  key,
  kind: "enum",
  label: key,
  section: "content",
  origin: "semantic",
  isOverridden: false,
  baseValue: currentValue,
  currentValue,
  options: [
    { value: "bar", label: "Bar" },
    { value: "radar", label: "Radar" },
  ],
  ...(visibleWhen ? { visibleWhen } : {}),
});

// 필드 라벨은 legend 한 번 (Switch 안의 중복 글자는 2026-09-14 에 제거 — 접근 이름은 aria-label).
// 2026-09-15 부터 라벨은 전부 legend (suffix · inline 폐기) — 접근 이름 (fieldset aria-label) 도
//   같이 세어 두면 어느 모드든 같은 판정.
// 2026-09-15 컨트롤 어법: boolean 은 섹션당 칩 묶음 — 필드 이름은 legend (「Options」) 가 아니라
//   칩 버튼 글자에 있다. 칩도 같이 센다.
const labels = (container: HTMLElement): string[] =>
  [
    ...container.querySelectorAll(
      "label, legend, fieldset.properties-aria[aria-label], .property-chips .react-aria-ToggleButton",
    ),
  ].map((l) =>
    l.classList.contains("react-aria-ToggleButton")
      ? (l.textContent ?? "")
      : (l.getAttribute("aria-label") ?? l.textContent ?? ""),
  );

describe("GenericFieldRenderer — ADR-208 visibleWhen live 결선", () => {
  it("조건 미선언 필드는 그대로 보인다 (결선의 노출면은 선언한 필드뿐)", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([boolField("isDisabled", false)]);
    expect(labels(container)).toContain("isDisabled");
  });

  it("equals 조건이 거짓이면 필드가 사라진다 (Card.isSelectable=false → isSelected)", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([
      boolField("isSelectable", false),
      boolField("isSelected", false, { key: "isSelectable", equals: true }),
    ]);
    expect(labels(container)).toContain("isSelectable");
    expect(labels(container)).not.toContain("isSelected");
  });

  it("equals 조건이 참이면 다시 나온다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([
      boolField("isSelectable", true),
      boolField("isSelected", false, { key: "isSelectable", equals: true }),
    ]);
    expect(labels(container)).toContain("isSelected");
  });

  it("oneOf 는 형제 필드의 값으로 판정한다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([
      enumField("chartType", "radar"),
      boolField("gridRings", false, { key: "chartType", oneOf: ["radar"] }),
      boolField("orientation", false, {
        key: "chartType",
        oneOf: ["bar", "line", "area"],
      }),
    ]);
    expect(labels(container)).toContain("gridRings");
    expect(labels(container)).not.toContain("orientation");
  });

  it("판정은 currentValue 를 쓴다 — 조건 키가 미저장이어도 기본값으로 판정 (R7)", () => {
    ownerColumnsMock.mockReturnValue(null);
    // isOverridden:false = props 에 chartType 이 없다. currentValue 는 contract.default.
    const { container } = renderFields([
      enumField("chartType", "bar"),
      boolField("orientation", false, {
        key: "chartType",
        oneOf: ["bar", "line", "area"],
      }),
    ]);
    expect(labels(container)).toContain("orientation");
  });

  it("한 섹션의 필드가 전부 숨겨지면 섹션 제목도 사라진다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const { container } = renderFields([
      enumField("chartType", "bar"),
      boolField("gridRings", false, { key: "chartType", equals: "radar" }),
    ]);
    const titles = [...container.querySelectorAll(".section-title")].map(
      (e) => e.textContent ?? "",
    );
    expect(titles).not.toContain("State");
  });
});

/**
 * ADR-208 G2 ③ — **결선 seam** (계약 → 렌더러) 종단.
 *
 * 위 케이스들은 `ResolvedField` 를 손으로 만들어 렌더러만 검사한다. 그러면 `resolveEditContract`
 * 가 조건을 운반하지 않아도 전부 GREEN 이다 — 실제로 그 상태로 오래 있었다. 여기서는 계약을
 * 진짜로 돌려 seam 을 잇는다.
 */
describe("GenericFieldRenderer — ADR-208 결선 seam (resolveEditContract → 렌더러)", () => {
  const chartModeFields = (dataMode: string): ResolvedField[] =>
    resolveEditContract({
      id: "chart-mode",
      type: "Chart",
      props: { dataMode },
    } as never).fields.filter((f) => f.origin === "semantic");

  it("equals 조건 — Chart dataMode=group 에서만 Value (metric) 가 나온다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const controls = (container: HTMLElement): string[] =>
      [...container.querySelectorAll("[aria-label]")].map(
        (e) => e.getAttribute("aria-label") ?? "",
      );
    const group = renderFields(chartModeFields("group")).container;
    expect([...labels(group), ...controls(group)]).toContain("Value");
    cleanup();
    const columns = renderFields(chartModeFields("columns")).container;
    expect([...labels(columns), ...controls(columns)]).not.toContain("Value");
  });

  it("Chart bar → 극좌표 전용 항목이 안 보이고, radar 로 바꾸면 보인다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const chartFields = (chartType: string): ResolvedField[] =>
      resolveEditContract({
        id: "chart-1",
        type: "Chart",
        props: { chartType, gridLine: "dashed" },
      } as never).fields.filter((f) => f.origin === "semantic");

    // enum/number 컨트롤의 이름은 `<label>` 이 아니라 `aria-label` 에 있다 (PropertySelect).
    const controls = (container: HTMLElement): string[] =>
      [...container.querySelectorAll("[aria-label]")].map(
        (e) => e.getAttribute("aria-label") ?? "",
      );

    const bar = controls(renderFields(chartFields("bar")).container);
    expect(bar).toContain("Orientation");
    expect(bar).toContain("Stack type");
    expect(bar).not.toContain("Grid type");
    expect(bar).not.toContain("Inner radius (%)");

    const radar = controls(renderFields(chartFields("radar")).container);
    expect(radar).toContain("Grid type");
    expect(radar).toContain("Inner radius (%)");
    expect(radar).not.toContain("Orientation");
    // radar 는 stackType 을 무시한다 (ADR-207 R8) — 유일하게 빠지는 종류.
    expect(radar).not.toContain("Stack type");
  });
});

describe("ADR-209 숨긴 종류와 AND 조건", () => {
  it("숨긴 필드도 조건 입력에는 남고 두 조건을 모두 만족해야 노출한다", () => {
    ownerColumnsMock.mockReturnValue(null);
    const fields = [
      { ...enumField("chartType", "radar"), editorHidden: true },
      boolField("showGrid", true),
      boolField("fillGrid", false, {
        all: [
          { key: "chartType", equals: "radar" },
          { key: "showGrid", truthy: true },
        ],
      }),
    ];
    const { container, rerender } = renderFields(fields);
    expect(container.textContent).not.toContain("chartType");
    expect(container.textContent).toContain("fillGrid");
    // 계약이 재해석되면 새 배열 (PropertiesPanel `semanticFields` useMemo) — 렌더러는 배열 참조로
    //   섹션 배치를 memo 하므로 production 과 같이 새 배열을 넘긴다
    const next = [fields[0]!, boolField("showGrid", false), fields[2]!];
    rerender(
      <GenericFieldRenderer
        fields={next}
        onSemanticUpdate={vi.fn()}
        onStyleUpdate={vi.fn()}
        elementId="text-1"
      />,
    );
    expect(container.textContent).not.toContain("fillGrid");
  });
});

/**
 * 2026-09-15 컨트롤 어법 — boolean 칩 묶음의 쓰기 경로: 각 칩은 자기 prop 하나를 쓰고, 부정형
 * (hideTimeZone) 은 칩 켜짐 = 보임 = false 저장, On/Off enum (autoCorrect) 은 "on"/"off" 문자열.
 */
describe("GenericFieldRenderer — boolean 칩 묶음 쓰기", () => {
  const chip = (container: HTMLElement, text: string) =>
    [
      ...container.querySelectorAll(".property-chips .react-aria-ToggleButton"),
    ].find((b) => b.textContent === text) as HTMLElement;

  it("Disabled 칩을 켜면 isDisabled=true, 다시 누르면 false", () => {
    ownerColumnsMock.mockReturnValue(null);
    const update = vi.fn();
    const { container } = renderWithI18n(
      <GenericFieldRenderer
        fields={[boolField("isDisabled", false), boolField("isRequired", true)]}
        onSemanticUpdate={update}
        onStyleUpdate={vi.fn()}
        elementId="text-1"
      />,
    );
    // 기본 묶음은 legend 가 없다 — 섹션 제목이 그룹 이름 (2026-10-14 「options도 여러 section에」)
    expect(labels(container)).not.toContain("Options");
    expect(
      container
        .querySelector(".property-chips .react-aria-ToggleButtonGroup")
        ?.getAttribute("aria-label"),
    ).toBeTruthy();
    fireEvent.click(chip(container, "isDisabled"));
    expect(update).toHaveBeenCalledWith("isDisabled", true);
    expect(update).not.toHaveBeenCalledWith("isRequired", expect.anything());
  });

  it("부정형 hideTimeZone 은 Show 그룹 「Time Zone」 — 끄면 true 저장", () => {
    ownerColumnsMock.mockReturnValue(null);
    const update = vi.fn();
    const field: ResolvedField = {
      ...boolField("hideTimeZone", false),
      label: "Hide time zone",
      section: "locale",
    };
    const { container } = renderWithI18n(
      <GenericFieldRenderer
        fields={[field]}
        onSemanticUpdate={update}
        onStyleUpdate={vi.fn()}
        elementId="date-1"
      />,
    );
    expect(labels(container)).toContain("Show");
    const c = chip(container, "Time zone");
    expect(c.getAttribute("aria-pressed")).toBe("true"); // hideTimeZone=false → 보임
    fireEvent.click(c);
    expect(update).toHaveBeenCalledWith("hideTimeZone", true);
  });

  /**
   * 기본값 없는 boolean (overlay `isOpen` — `OVERLAY_OPEN_PROPS`, 구획 머리줄 단추) 은 기준값이 없다 (= 꺼짐 표시).
   * 켰다 끄면 `false` 가 아니라 자기 값 제거 — `false` 는 기준 (없음) 과 달라 instance Overrides 에
   * 남았다 (사용자 보고 2026-11-11). 기준이 `true` 면 끄기는 그대로 `false`.
   */
  it.each([
    [undefined, undefined],
    [true, false],
  ])("기준값 %s 인 isOpen 을 켠 뒤 끄면 %s 저장", (baseValue, written) => {
    ownerColumnsMock.mockReturnValue(null);
    const update = vi.fn();
    const field: ResolvedField = {
      ...boolField("isOpen", true),
      label: "Open",
      baseValue,
    };
    const onSource: FieldValueSource = {
      ...STUB_FIELD_VALUE_SOURCE,
      useValue: () => true,
      useValuesSnapshot: () => JSON.stringify([true]),
    };
    const { container } = renderWithI18n(
      <FieldValueSourceContext.Provider value={onSource}>
        <GenericFieldRenderer
          fields={[field]}
          onSemanticUpdate={update}
          onStyleUpdate={vi.fn()}
          elementId="trigger-1"
        />
      </FieldValueSourceContext.Provider>,
    );
    // 열림은 팝업 구획 머리줄의 켜짐 · 꺼짐 단추다 (사용자 결정 2026-12-12 — 칩 아님).
    const c = container.querySelector<HTMLElement>(
      ".section-actions [aria-label='Open']",
    )!;
    expect(c.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(c);
    expect(update).toHaveBeenCalledWith("isOpen", written);
  });

  it('On/Off enum autoCorrect 는 칩 — 켜면 "on", 끄면 "off"', () => {
    ownerColumnsMock.mockReturnValue(null);
    const update = vi.fn();
    const field: ResolvedField = {
      ...enumField("autoCorrect", "off"),
      label: "Auto correct",
      options: [
        { value: "on", label: "On" },
        { value: "off", label: "Off" },
      ],
    };
    const { container } = renderWithI18n(
      <GenericFieldRenderer
        fields={[field]}
        onSemanticUpdate={update}
        onStyleUpdate={vi.fn()}
        elementId="text-1"
      />,
    );
    const c = chip(container, "Auto correct");
    expect(c.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(c);
    expect(update).toHaveBeenCalledWith("autoCorrect", "on");
  });
});

/**
 * ADR-284 G8 후속 — 「검색 추가」 가 놓은 컨트롤의 상태 prop 은 변수를 읽는다 (`{ kind: "var" }`).
 * 패널 편집기가 그 값을 숫자 · 글자로 바꾸면 Slider 는 NaN 으로 무한 렌더 (사용자 보고 2026-10-27),
 * 다른 편집기는 쓰는 순간 변수 연결을 끊는다 — 편집기 대신 따르는 변수를 보여 준다.
 */
describe("GenericFieldRenderer — 변수를 따르는 prop", () => {
  // (The stub source reads a field's `baseValue` — the stored prop goes there.)
  const stored = (fields: ResolvedField[], value: unknown) =>
    fields.map((f) => ({ ...f, baseValue: value }));
  const sliderFields = (value: unknown): ResolvedField[] =>
    resolveEditContract({
      id: "slider-1",
      type: "Slider",
      props: { value, minValue: 18, maxValue: 60 },
    } as never).fields.filter((f) => f.key === "value");
  const AGE = { kind: "var", ref: "!var.v-age" };

  it("Slider value 가 변수면 편집기 없이 변수 이름 (무한 렌더 없음)", () => {
    ownerColumnsMock.mockReturnValue(null);
    const fields = stored(sliderFields(AGE), AGE);
    expect(fields).toHaveLength(1);
    const { container } = renderFields(fields);
    expect(container.querySelector(".react-aria-Slider")).toBeNull();
    expect(container.textContent).toContain("age");
  });

  it("Switch isSelected 가 변수면 스위치 대신 변수 이름", () => {
    ownerColumnsMock.mockReturnValue(null);
    const fields = stored(
      resolveEditContract({
        id: "switch-1",
        type: "Switch",
        props: { isSelected: AGE },
      } as never).fields.filter((f) => f.key === "isSelected"),
      AGE,
    );
    expect(fields).toHaveLength(1);
    const { container } = renderFields(fields);
    expect(container.querySelector("[aria-pressed], input")).toBeNull();
    expect(container.textContent).toContain("age");
  });
});

/**
 * 2026-12-28 — a group's selection field shows the keys the group reads, in its mode's shape
 * (`valueFromBase`): the raw prop kept the other mode's (one key in multiple, a list in single) and
 * the field showed 「—」, its next pick dropping what was chosen.
 */
describe("a group's selection field — the group's reading over the raw prop", () => {
  const options = [
    { value: "cat", label: "Cat" },
    { value: "dog", label: "Dog" },
  ];
  it.each([
    ["selection-keys", "cat", ["cat"]],
    ["enum", ["cat", "dog"], "cat"],
  ] as const)("%s: stored %j", (kind, stored, read) => {
    ownerColumnsMock.mockReturnValue(null);
    const field = {
      key: "value",
      kind,
      label: "Value",
      section: "selection",
      origin: "semantic",
      isOverridden: true,
      baseValue: read,
      currentValue: read,
      options,
      optionsFromData: true,
      valueFromBase: true,
    } as unknown as ResolvedField;
    const { container } = renderWithI18n(
      <FieldValueSourceContext.Provider
        value={{ ...STUB_FIELD_VALUE_SOURCE, useValue: () => stored }}
      >
        <GenericFieldRenderer
          fields={[field]}
          onSemanticUpdate={vi.fn()}
          onStyleUpdate={vi.fn()}
          elementId="select-1"
        />
      </FieldValueSourceContext.Provider>,
    );
    expect(
      container.querySelector(".react-aria-SelectValue")?.textContent,
    ).toBe("Cat");
  });
});
