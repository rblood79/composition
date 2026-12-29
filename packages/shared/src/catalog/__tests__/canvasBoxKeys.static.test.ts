import { describe, expect, it } from "vitest";
import { typedCanvasBox } from "../document/ruleDefinition";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { CATALOG_CANVAS_BOX_KEYS } from "../resolvers/resolveCatalogRuleCanvasBox";

/**
 * rule `containerStyles` 의 키는 생성 CSS 가 전부 적는다. Canvas 가 읽는 두 목록 (`CATALOG_CANVAS_BOX_KEYS` ·
 * `BOX_LAYOUT_KEYS`) 에 없는 키는 조용히 버려져 Preview 에만 닿는다 — `alignSelf` 가 그랬다 (2026-12-30).
 */
/** 상자의 크기 · 자리를 바꾸지 않는 키 (칠 · 변수) — 칠 경로가 따로 읽는다. */
const NOT_A_BOX = new Set([
  "background",
  "text",
  "border",
  "borderRadius",
  "borderStyle",
  "boxShadow",
]);
/** 엔진의 기본값과 같아 닿지 않아도 되는 선언. */
const SAME_AS_DEFAULT: Readonly<Record<string, unknown>> = {
  margin: 0,
  boxSizing: "border-box",
};
const camel = (key: string) =>
  key.startsWith("--")
    ? key
    : key.replace(/-([a-z])/g, (_match, letter: string) =>
        letter.toUpperCase(),
      );

describe("rule 상자 키 ↔ Canvas 허용 목록", () => {
  it("rule 이 적은 배치 키는 전부 Canvas 상자에 닿는다", () => {
    const dropped: string[] = [];
    for (const [type, rule] of Object.entries(COMPONENT_RULES_TABLE))
      for (const box of [
        rule.structure?.containerStyles,
        (rule as { containerStyles?: object }).containerStyles,
      ])
        for (const [raw, value] of Object.entries(box ?? {})) {
          const key = camel(raw);
          if (
            key.startsWith("--") ||
            NOT_A_BOX.has(key) ||
            (key in SAME_AS_DEFAULT && SAME_AS_DEFAULT[key] === value) ||
            (CATALOG_CANVAS_BOX_KEYS as readonly string[]).includes(key)
          )
            continue;
          dropped.push(`${type}.${raw}: ${String(value)}`);
        }
    expect(dropped).toEqual([]);
  });

  it("Canvas 상자 키는 record 의 layout · visual 로 나뉠 때도 남는다", () => {
    const sample: Readonly<Record<string, string>> = {
      display: "flex",
      flex: "1",
      position: "relative",
    };
    // (`outline` 은 칠 경로가 rule 에서 읽고, 테두리는 생성 CSS 의 테두리를 따른다 — `RootBox.border`. 아래 · 오른쪽
    //  여백은 위 · 왼쪽 값이 축으로 싣는다.)
    const elsewhere = new Set([
      "outline",
      "borderWidth",
      "paddingRight",
      "paddingBottom",
    ]);
    const lost = CATALOG_CANVAS_BOX_KEYS.filter((key) => {
      if (elsewhere.has(key)) return false;
      const { layout, visual } = typedCanvasBox({
        [key]: sample[key] ?? "4px",
      });
      const { display, ...rest } = layout;
      return (
        !Object.keys({ ...rest, ...visual }).length && display !== sample[key]
      );
    });
    expect(lost).toEqual([]);
  });
});
