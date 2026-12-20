import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  buildVirtualSpecs,
  stateOnlySheets,
  stateStylesCssFor,
  variantPaintCssFor,
} from "../scripts/generate-css";
import { generateCSS } from "../src/renderers/CSSGenerator";
import { COMPONENT_RULES_TABLE } from "../../shared/src/catalog/generated/componentRulesTable";

// (2026-10-07 ADR-255: TooltipTrigger +1.)
it("catalog 단독 생성 CSS가 배포 CSS 154개와 byte-identical이다", () => {
  let count = 0;
  for (const input of buildVirtualSpecs()) {
    const css = generateCSS(
      input,
      variantPaintCssFor(input.name),
      stateStylesCssFor(input.name),
      variantPaintCssFor(input.name, new Set(["color"])),
    );
    if (css === null) continue;
    count++;
    expect(css, input.name).toBe(
      readFileSync(
        new URL(
          `../../shared/src/components/styles/generated/${input.name}.css`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
  }
  expect(count).toBe(154); // 2026-12-20: + CalendarGrid (ADR-345 — X 의 달력 식, `b97d546780`) · 2026-12-18: + Carousel · CarouselSlide · CarouselTrack · ImageCropper · OtpInput (ADR-349) · 2026-12-04: + Gantt (ADR-334 — 전용 type, `4960768a3`) · 2026-11-28: + Timeline · TimelineItem (ADR-323 Phase 2) · + CascaderList (ADR-326 — Cascader 의 단계 목록 상자) · 2026-11-26 ~ 27: + 12 (ADR-318 ResizablePanelGroup · ResizablePanel · ResizableHandle · ADR-320 FilterBar · FilterChip · ADR-321 StepList · Step · Stepper · StepPanel · Rating · ADR-322 Cascader · CascaderItem) · 2026-11-24: − Section (컴포넌트 삭제 — frame 의 HTML tag 칸) · 2026-11-24: + ColorSwatchPicker (S2 체크리스트 §9.1 — structure: flex · wrap · density gap; 전에는 상태 블록 sheet) · 2026-11-18: + SliderTrackBar · SliderLabelContainer · SliderFieldInput (S2 Slider divs) · 2026-11-18: + DisclosureHeader (S2 title row) · 2026-11-09: + 새 컴포넌트 22 (ActionBar · ActionButton · ActionButtonGroup · LabeledValue · LinkButton · RangeSlider · SegmentedControl · SegmentedControlItem · SelectBox · SelectBoxGroup · Sheet · SheetBackdrop · SheetContent · SideNav · SideNavHeader · SideNavItem · SideNavItemLink · SideNavPanel · SideNavSection · Token · TokenField · TokenInput) · DisclosureGroup → Accordion 개명 · ADR-297 Phase 3g: + Row (skipCSSGeneration — 상태 블록만) · ADR-277: − 옛 둘째 표 type 의 생성 sheet (표는 Table 하나) · ADR-259 Phase 3: + FieldLabel · ADR-258 Phase 2: + ColorArea · ColorSlider · ColorWheel · ColorThumb · ADR-256 G5: − DialogTrigger · MenuTrigger · TooltipTrigger (RAC triggers have no element — `display: contents`) · Phase 10: − CardHeader · CardContent · CardFooter + Content · Footer · 5g: + Keyboard · 7a: + ProgressBarFill · 7b: + MeterFill · 7c: + SliderFill · 8e: − DisclosureHeader · 후속 4: + MenuTrigger · 2026-10-09: + Illustration · − FormField · TailSwatch
});

// 2026-11-28: a rule whose default variant has no background (Keyboard · Step · SideNavHeader …)
//   got `background: undefined;` — `tokenToCSSVar(undefined)` is the string "undefined".
it("생성 CSS 에 값이 undefined 인 선언이 없다", () => {
  for (const input of buildVirtualSpecs()) {
    const css = generateCSS(
      input,
      variantPaintCssFor(input.name),
      stateStylesCssFor(input.name),
      variantPaintCssFor(input.name, new Set(["color"])),
    );
    if (css === null) continue;
    expect(css, input.name).not.toMatch(/:\s*undefined\s*;/);
  }
});

it("structure 없는 rule 의 상태 블록 sheet 4개가 배포 CSS 와 byte-identical이다 (ADR-297 Phase 3g · 2026-11-24 ColorSwatchPicker 는 structure 를 가짐)", () => {
  const sheets = stateOnlySheets();
  expect(sheets.map((sheet) => sheet.name).sort()).toEqual([
    "GridList",
    "Table",
    "TagGroup",
    "Tree",
  ]);
  for (const { name, css } of sheets)
    expect(css, name).toBe(
      readFileSync(
        new URL(
          `../../shared/src/components/styles/generated/${name}.css`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
});

it("native Frame/Group은 CSS 생성을 생략하고 Slot의 최소 높이 계약을 보존한다", () => {
  expect(COMPONENT_RULES_TABLE.frame.structure?.skipCSSGeneration).toBe(true);
  expect(COMPONENT_RULES_TABLE.Group.structure?.skipCSSGeneration).toBe(true);
  for (const [size, height] of [
    ["S", 40],
    ["M", 60],
    ["L", 80],
  ] as const) {
    expect(COMPONENT_RULES_TABLE.Slot.sizes[size].minHeight).toBe(height);
    expect(COMPONENT_RULES_TABLE.Slot.sizes[size].height).toBeUndefined();
  }
});
