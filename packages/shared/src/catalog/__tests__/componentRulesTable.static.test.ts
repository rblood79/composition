/**
 * ADR-295 G3 — rule 치수 리터럴 분류 (breakdown Phase 3 · 3b · 3c-3b ③).
 *
 * D3 값의 정본은 S2 설치본이고 rule 은 토큰 이름 (`{radius.*}` · `{typography.*}` · `{size.height.*}` ·
 * `{size.icon.*}`) 이나 값의 형 (`ofHeight` · `em` · `centerPadding` · `scaled` — `{length.…}`) 으로 참조한다. 아래 키의
 * px 숫자는 셋 중 하나다:
 * - 스스로 분류되는 값 — height 0 (내용 높이), padding · gap 이 S2 spacing 단 위 (`S2_SPACING_SCALE` — S2 가
 *   `padding: 12` 로 쓰는 고정 값), paddingY 가 control 의 centerPadding (`s2ControlPaddingY` — 생성기가 식과 대조);
 * - `INTENTIONAL_LITERAL` — 사유와 함께 둔 값 (S2 대응 없음 · S2 값 그대로인 상자);
 * - `S2_PENDING_LITERAL` — S2 와 다르거나 아직 대조하지 않은 값 (S2 쪽 값 · 출처와 함께 — 값 대조 대기).
 * 등재 없는 리터럴 · 값이 바뀐 리터럴 · 쓰이지 않는 등재 모두 FAIL — 두 목록은 줄기만 한다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  controlRadiusToken,
  controlRadiusVar,
  resolveToken,
  ruleSizeLengthRef,
  s2ControlPaddingY,
  S2_SPACING_SCALE,
  type TokenRef,
} from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { resolveRadiusTokens } from "../runtime/radiusScaleToSkia";
import { REUSABLE_ORIGIN_TEMPLATES } from "../document/generated/reusableOriginLibrary";
import { SEGMENTED_INDICATOR_VISUAL } from "../rule/segmentedControl";
import { CATALOG_SLIDER_THICK_TRACK } from "../runtime/presence";
import {
  CONDITIONS,
  DOM_CONDITIONS,
  VALUE_CONDITIONS,
  conditionTreeKeys,
} from "../rule/conditionTree";

const STRICT_KEYS = [
  "fontSize",
  "borderRadius",
  "lineHeight",
  "minHeight",
  "iconSize",
  "minWidth",
  "height",
  "paddingX",
  "paddingY",
  "gap",
  "iconGap",
] as const;

const UI_ICON_REASON =
  "lucide 글리프로 그리는 S2 ui-icon 자리 (chevron · 지우기 · 구분자) — S2 ui-icon 표 (Chevron S 10 · M 10 · L 12 · XL 14 …) 는 여백 없는 전용 글리프의 상자라 lucide 24 격자 글리프에 옮기지 않는다";

interface IntentionalLiteral {
  readonly component: string;
  readonly key: (typeof STRICT_KEYS)[number];
  /** rule 안 경로 (`sizes` 의 size 이름, 또는 `chart.metrics`) → 값 */
  readonly values: Readonly<Record<string, number>>;
  readonly reason: string;
}

const sizes = (
  component: string,
  key: IntentionalLiteral["key"],
  values: Readonly<Record<string, number>>,
  reason: string,
): IntentionalLiteral => ({ component, key, values, reason });

export const INTENTIONAL_LITERAL: readonly IntentionalLiteral[] = [
  // ADR-321 — S2 설치본에 StepList 가 없다. 값은 spectrum-design-data `steplist` (dataset 4.7.0 —
  //   `fixtures/adr321-design-data.json`, `adr321StepListDesignData.static.test.ts` 가 대조).
  sizes(
    "Step",
    "iconSize",
    { S: 8, M: 16, L: 24, XL: 32 },
    "S2 에 StepList 가 없다 — design-data `steplist-visual-size-small · medium · large · extra-large` (표식 지름, 기기 배율 없음 — mobile 값도 같다)",
  ),
  sizes(
    "Step",
    "iconGap",
    { M: 6, L: 6, XL: 6 },
    "S2 에 StepList 가 없다 — design-data `base-gap-medium · large · extra-large` (글자와 표식 간격 6 — S 의 4 는 spacing 단 위). 글자 상대 형 `text-to-visual` (6/14 em) 은 M 에서만 같은 값이라 쓰지 않는다",
  ),
  // ADR-323 Phase 2 — S2 · design-data · v3 에 Timeline 이 없다 (Phase 0). 표식 지름은 Step 표식과
  //   같은 단 (8 · 12 · 16 — Step 의 S 8 · M 16 사이에 M 12, 글자 행간 안에 든다).
  sizes(
    "TimelineItem",
    "iconSize",
    { S: 8, M: 12, L: 16 },
    "S2 · design-data 에 Timeline 이 없다 — 표식 지름은 글자 행간 (text-xs · sm · base 의 18 · 21 · 24) 안에 드는 Step 표식 단 (ADR-323 breakdown §9 Phase 2)",
  ),
  // ADR-321 Phase 4 — S2 설치본에 Rating 이 없다. 값은 design-data `rating` (`adr321Rating.test.ts` 가 대조).
  sizes(
    "Rating",
    "height",
    { S: 24, M: 32 },
    "S2 에 Rating 이 없다 — design-data 에 높이 토큰이 없어 별 (`workflow-icon-small · medium` 16 · 18) + 세로 padding (`base-padding-vertical-small · medium` 4 · 7) × 2. 별은 기기 배율을 받지 않아 control 높이 토큰 (`{size.height.*}`) 을 쓰지 않는다",
  ),
  sizes(
    "Rating",
    "borderRadius",
    { S: 7 },
    "S2 에 Rating 이 없다 — design-data `corner-radius-medium-size-small` 7 (저장소 radius 단 2 · 4 · 8 · 10 에 없음, M 8 은 `{radius.md}`)",
  ),
  sizes(
    "FilterChip",
    "paddingY",
    { S: 1, M: 3, L: 3 },
    "ADR-320: S2 에 필터 칩이 없다 — 칩 상자 = 막대의 control 높이 (S 24 · M 32 · L 40) 안에 한 단계 작은 버튼 (XS 20 · S 24 · M 32) 과 테두리 1 — (높이 − 버튼 − 2) / 2",
  ),
  sizes(
    "SegmentedControlItem",
    "gap",
    { "originSpacing.component-segmentedcontrolitem__content": 6 },
    "S2 SegmentedControlItem 의 글리프 ↔ 글자 6 — 원본 template 이 들던 값을 rule 로 옮긴 것 (ADR-345 `originSpacing`, 디자인 시스템 한 벌이 바꾸는 칸)",
  ),
  sizes(
    "SegmentedControlItem",
    "lineHeight",
    {
      "localeTypography.ja": 1.5,
      "localeTypography.ko": 1.5,
      "localeTypography.zh": 1.5,
    },
    "S2 1.8.2 controlFont의 CJK 행간은 크기·서체와 무관한 단위 없는 1.5 비율이다",
  ),
  ...["ActionButtonGroup", "ToggleButtonGroup", "Toolbar", "Pagination"].map(
    (component): IntentionalLiteral => ({
      component,
      key: "borderRadius",
      values: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
      reason:
        "S2 ActionButtonGroup · ToggleButtonGroup 은 상자 모양이 없다 — 연결 모서리는 자식 rule 의 compact rootSelectors (`ACTION_GROUP_SIZES`, 3ca03f661). Toolbar · Pagination 도 같은 묶음 값 (2026-11-14)",
    }),
  ),
  sizes(
    "Sheet",
    "borderRadius",
    { M: 16 },
    "S2 에 Sheet 가 없다 — 같은 계열 Modal `borderRadius: 'xl'` 16 (`Modal.tsx`, ADR-303) · Dialog 와 같은 이유로 `{radius.xl}` 대신 숫자",
  ),
  sizes(
    "TokenField",
    "borderRadius",
    { S: 0, M: 0, L: 0, XL: 0 },
    "S2 에 TokenField 가 없다 (RAC 전용 · d2Provenance composition) — S2 TextArea 처럼 바깥 묶음은 상자 모양이 없고 control Group (S2 `FieldGroup`) 이 Input rule 의 상자를 그린다 (S2 체크리스트 §4.1, 2026-11-22)",
  ),
  sizes(
    "TokenInput",
    "borderRadius",
    { S: 0, M: 0, L: 0, XL: 0 },
    "S2 에 TokenField 가 없다 (RAC 전용) — TokenInput 은 상자 Group 안에서 자기 상자를 내려놓는다 (S2 TextArea 의 `<textarea>` 처럼, S2 체크리스트 §4.1, 2026-11-22)",
  ),
  sizes(
    "Token",
    "paddingX",
    { S: 5, M: 6, L: 7 },
    "S2 에 TokenField 가 없다 — design-data `tag-field` 의 토큰 = S2 Tag 를 줄 안 inline 칩으로 (사용자 결정 2026-11-23): 좌우 여백 = S2 `text-to-visual` (글자 × 6/14 — 12 · 14 · 16px 글자에서 5.1 · 6 · 6.9 를 px 로 반올림, XL 8 은 spacing 단) · Canvas 측정 · 칩이 같은 값 (`runtime/tokenChip.ts`)",
  ),
  sizes(
    "Label",
    "lineHeight",
    {
      "localeTypography.ja": 1.5,
      "localeTypography.ko": 1.5,
      "localeTypography.zh": 1.5,
    },
    "S2 1.8.2 controlFont의 CJK 행간은 크기·서체와 무관한 단위 없는 1.5 비율이다 (px 아님 — `runtime/localeTypography.ts` `catalogLocaleLineHeight` 가 배율로 읽는다, SegmentedControlItem 이 같은 표를 공유)",
  ),
  {
    component: "Dialog",
    key: "borderRadius",
    values: { XS: 16, S: 16, M: 16, L: 16, XL: 16 },
    reason:
      "S2 xl 16 — 빌더 chrome 이 Dialog 생성 시트를 같이 읽어 `{radius.xl}` 이면 빌더 고정값 12 로 풀린다 (Decision 8 · 9)",
  },
  {
    component: "Table",
    key: "borderRadius",
    values: { M: 6 },
    reason:
      "S2 TableView `table` style `borderRadius: '[6px]'` — 임의 px (scale 무관), 저장소 radius 토큰 단에 6 이 없다 (ADR-295 후속 C1)",
  },
  {
    component: "Tree",
    key: "iconSize",
    values: { S: 14, M: 16, L: 20 },
    reason: UI_ICON_REASON,
  },
  {
    component: "TreeItem",
    key: "iconSize",
    values: { S: 13, M: 16, L: 18 },
    reason: UI_ICON_REASON,
  },
  {
    component: "Tag",
    key: "iconSize",
    values: { XS: 14, S: 14, M: 14, L: 14, XL: 14 },
    reason: UI_ICON_REASON,
  },
  ...["Calendar", "CalendarGrid", "CalendarHeader", "RangeCalendar"].map(
    (component): IntentionalLiteral => ({
      component,
      key: "iconSize",
      values: { M: 26 },
      reason: "달력 칸 폭 (`iconSize + 4`) — 아이콘 상자가 아니다",
    }),
  ),
  ...[
    ["ColorArea", { S: 14, M: 18, L: 22 }],
    ["ColorWheel", { S: 14, M: 18, L: 22 }],
  ].map(([component, values]): IntentionalLiteral => ({
    component: component as string,
    key: "iconSize",
    values: values as Record<string, number>,
    reason:
      "Color 조작기의 swatch · thumb 치수 — 아이콘이 아니다 (3c 에서 S2 ColorSwatch · ColorThumb 와 대조)",
  })),
  // (DropZone: 2026-11-18 its picture is the S2 IllustratedMessage's Illustration — no rule glyph.)
  // (Toast: 295 후속 C9 — size 축을 지우고 아이콘은 S2 Icon M `{size.icon.M}` 토큰.)
  {
    component: "ListBoxItem",
    key: "iconSize",
    values: { XS: 16, S: 16, M: 16, L: 16, XL: 16 },
    reason:
      "목록 항목 icon slot (`--lb-icon-size` 16) — 수동 ListBox.css 와 같은 값",
  },
  {
    component: "ListBoxItem",
    key: "gap",
    values: { XS: 1, S: 1, M: 1, L: 1, XL: 1 },
    reason:
      "S2 값 그대로 — `ComboBox.tsx` `listboxItem` 의 `rowGap: space(1)` (label ↔ description, spacing 단 밖의 1px)",
  },
  {
    component: "GridListItem",
    key: "minHeight",
    values: { M: 40 },
    reason:
      "S2 값 그대로 — `ListView.tsx` `listitem` 행 최소 높이 40 (옛 수동 `GridList.css` 의 `min-height: 40px` — 터치에서 그대로)",
  },
  {
    component: "Slot",
    key: "minHeight",
    values: { S: 40, M: 60, L: 80 },
    reason: "빌더 placeholder (빈 slot 틀) — S2 대응 없음",
  },
  {
    component: "TabPanel",
    key: "minHeight",
    values: { "structure.containerStyles": 0 },
    reason:
      "S2 값 그대로 — `Tabs.tsx` `tabPanel` 의 `flexGrow: 1` · `minHeight: 0` (세로 flex 에서 패널이 줄어들 수 있게 하는 값, 치수 단이 아님)",
  },
  sizes(
    "Keyboard",
    "height",
    { M: 18 },
    "S2 Menu keyboard 글자 `ui` 의 행간 18 (`Menu.tsx` — 높이 지정 없이 한 줄)",
  ),
  ...(["MeterValue", "ProgressBarValue", "SliderOutput"] as const).map(
    (component) =>
      sizes(
        component,
        "height",
        { S: 16, M: 18, L: 20, XL: 22 },
        "S2 값 글자 한 줄 = controlFont 행간 16 · 18 · 20 · 22 (`fieldLabel()` · Slider output — 높이 지정 없음)",
      ),
  ),
  sizes(
    "Icon",
    "height",
    { XS: 14, S: 16, M: 18, L: 20, XL: 22 },
    "S2 iconStyle XS 14 · S 16 · M 18 · L 20 · XL 22 (`style/index.ts`) = `{size.icon.<S>}` — catalog Icon 은 글리프 크기 (iconSize) 로 그려 이 높이는 catalog 밖 Icon 의 생성 CSS 만",
  ),
  sizes(
    "SelectValue",
    "height",
    { XS: 14, S: 16, M: 18, L: 20, XL: 22 },
    "S2 Picker 값 글자 한 줄 = controlFont 행간 (`Picker.tsx` — 높이는 버튼 100%) · 읽는 곳 없음 (manual omit)",
  ),
  sizes(
    "TagGroup",
    "height",
    { S: 24, M: 32, L: 40 },
    "S2 Tag 높이 = control 높이 S 24 · M 32 · L 40 (`TagGroup.tsx`) 그대로 · 읽는 곳 없음 (top-level containerStyles)",
  ),
  sizes(
    "TreeItem",
    "gap",
    { "variants.default.leadingIcon": 6 },
    "S2 TreeView 아이콘 `marginEnd: text-to-visual` = 6 (ui 14) — 옛 항목 (TreeItemContent 없음) 의 Skia 글자 밀기만",
  ),
  sizes(
    "CalendarHeader",
    "height",
    { M: 32 },
    "S2 Calendar 머리 = 이전 · 다음 quiet ActionButton M 32 (`Calendar.tsx`) · 읽는 곳 없음 (manual replace)",
  ),
  sizes(
    "Breadcrumb",
    "height",
    { S: 24, M: 32, L: 40 },
    "S2 Breadcrumbs 항목 `height: controlSize()` (`Breadcrumbs.tsx` — S 는 control S) · 옛 Skia `breadcrumb_crumb` 조각만 읽는다 (상자는 Breadcrumbs 의 최소 높이 토큰)",
  ),
  sizes(
    "Header",
    "paddingX",
    { S: 9, L: 15, XL: 18 },
    "S2 Menu sectionHeader 좌우 `edgeToText` 9 · 12 · 15 · 18 (rem — 터치에서 그대로, M 12 는 spacing 단)",
  ),
  sizes(
    "Cell",
    "paddingY",
    {
      M: 11,
      "densities.compact": 7,
      "densities.regular": 11,
      "densities.spacious": 15,
    },
    "S2 TableView 행 compact 32 · regular 40 · spacious 48 (`TableView.tsx` — 칸은 minHeight + 가운데) = 칸 행간 18 (S2 cell controlFont 14) + 2 × 여백",
  ),
  sizes(
    "Column",
    "paddingY",
    { M: 6.5 },
    "S2 TableView 머리글 32 (`DEFAULT_HEADER_HEIGHT` — density 무관) = 행간 18 + 2 × 여백 + 아래 선 1 · Skia 글자 밀기만 (상자 여백은 top-level containerStyles 의 같은 6.5px)",
  ),
  sizes(
    "Avatar",
    "height",
    {
      ...Object.fromEntries(
        [16, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 80, 96, 112].map((px) => [
          String(px),
          px,
        ]),
      ),
      XS: 24,
      S: 28,
      M: 32,
      L: 40,
      XL: 48,
    },
    "S2 Avatar 는 `size` 가 숫자 px (기본 24) — 숫자 프리셋 16 ~ 112 (`AVATAR_SIZE_PRESETS`, 792815efc) 은 높이 그대로 · XS~XL 은 옛 이름이 고르는 숫자",
  ),
  sizes(
    "Code",
    "height",
    { XS: 18, S: 22, M: 26, L: 32 },
    "S2 대응 없음 — composition 코드 글자 상자",
  ),
  sizes(
    "Code",
    "paddingX",
    { S: 6, L: 10 },
    "S2 대응 없음 — composition 코드 글자 상자",
  ),
  sizes("Field", "height", { M: 32 }, "S2 대응 없음 — composition 묶음 상자"),
  sizes(
    "Image",
    "height",
    { S: 120, M: 200, L: 320 },
    "S2 Image 는 size 축이 없다 — composition size 의 자리 높이",
  ),
  sizes(
    "Kbd",
    "height",
    { XS: 18, S: 22, M: 26, L: 32 },
    "S2 대응 없음 — composition 키 글자 상자",
  ),
  sizes(
    "Kbd",
    "paddingX",
    { S: 6, L: 10 },
    "S2 대응 없음 — composition 키 글자 상자",
  ),
  sizes(
    "Separator",
    "height",
    { S: 1, M: 2, L: 4 },
    "S2 Divider 두께 S 1 · M 2 · L 4 (`Divider.tsx`) 그대로",
  ),
];

/**
 * S2 와 다르거나 아직 대조하지 않은 리터럴 — `s2` 는 S2 쪽 값과 출처 (「대조 전」 = 설치본을 아직 읽지 않음).
 * 값 대조 (Phase 4 전 후속) 가 rule 을 S2 형 · 토큰으로 바꾸며 이 목록을 지운다. 새 항목 추가 금지.
 */
interface PendingLiteral extends IntentionalLiteral {
  readonly s2: string;
}

// (3c-3c ③ 에서 비었다 — 45 자리 모두 S2 값 · 형으로 옮겼다.)
export const S2_PENDING_LITERAL: readonly PendingLiteral[] = [];

interface Literal {
  component: string;
  key: string;
  place: string;
  value: number;
}

/**
 * rule 의 치수 숫자 — 값의 형 (`ofHeight` · `em` · `centerPadding` — size 블록의 getter, `ruleSizeLengthRef`) 은
 * 숫자로 읽혀도 리터럴이 아니다.
 */
function literals(): Literal[] {
  const out: Literal[] = [];
  const walk = (node: unknown, component: string, path: string[]) => {
    if (!node || typeof node !== "object") return;
    const inSizes = path[0] === "sizes" && path.length === 2;
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "number") {
        // (A form's getter — size blocks, their part blocks and density blocks.)
        if (ruleSizeLengthRef(node, key)) continue;
        // (`sizes.<S>.key` → place `<S>`; anything else keeps its path.)
        const place = inSizes ? path[1]! : path.join(".");
        out.push({ component, key, place, value });
      } else walk(value, component, [...path, key]);
    }
  };
  for (const [component, rule] of Object.entries(
    COMPONENT_RULES_TABLE as Record<string, unknown>,
  ))
    walk(rule, component, []);
  return out;
}

const SPACING_KEYS = new Set(["paddingX", "paddingY", "gap", "iconGap"]);

/** 스스로 분류되는 리터럴 — 내용 높이 · S2 spacing 단 · control centerPadding. */
function selfClassified(literal: Literal): boolean {
  if (literal.key === "height" && literal.value === 0) return true;
  if (SPACING_KEYS.has(literal.key) && S2_SPACING_SCALE.includes(literal.value))
    return true;
  if (literal.key !== "paddingY") return false;
  const block = (
    COMPONENT_RULES_TABLE as unknown as Record<
      string,
      { sizes?: Record<string, Record<string, unknown>> }
    >
  )[literal.component]?.sizes?.[literal.place];
  return block !== undefined && s2ControlPaddingY(block) === literal.value;
}

const LISTED = [...INTENTIONAL_LITERAL, ...S2_PENDING_LITERAL];

describe("ADR-295 G3 — rule 치수 리터럴", () => {
  const all = literals();

  it.each(STRICT_KEYS)(
    "%s: px 리터럴은 스스로 분류되거나 두 목록의 값 그대로다 (등재 없음 · 값 drift 0)",
    (key) => {
      const unlisted = all
        .filter((literal) => literal.key === key && !selfClassified(literal))
        .filter(
          (literal) =>
            LISTED.find(
              (entry) =>
                entry.component === literal.component && entry.key === key,
            )?.values[literal.place] !== literal.value,
        )
        .map((l) => `${l.component}.${l.place}.${key} = ${l.value}`);
      expect(unlisted).toEqual([]);
    },
  );

  it("두 목록의 모든 값이 rule 에 그대로 있다 (낡은 등재 0) · 한 자리는 한 목록에만", () => {
    const stale: string[] = [];
    const seen = new Set<string>();
    for (const entry of LISTED) {
      expect(entry.reason.length).toBeGreaterThan(10);
      const id = `${entry.component}.${entry.key}`;
      expect([id, seen.has(id)]).toEqual([id, false]);
      seen.add(id);
      for (const [place, value] of Object.entries(entry.values))
        if (
          !all.some(
            (literal) =>
              literal.component === entry.component &&
              literal.key === entry.key &&
              literal.place === place &&
              literal.value === value,
          )
        )
          stale.push(`${entry.component}.${place}.${entry.key} = ${value}`);
    }
    expect(stale).toEqual([]);
  });

  it("S2 값 대조 대기는 줄기만 한다 (3c-3b ③ 45 → 3c-3c ① 32 → ②a 16 → ②b-1 11 → ②b-2 6 → ②c Tab 5 → Slider 3 → ③ MenuItem 0)", () => {
    expect(S2_PENDING_LITERAL.length).toBeLessThanOrEqual(0);
  });
});

/**
 * ADR-297 G3 (Phase 2 분) — variant 의 상태 칠은 조건 트리 (`paint`) 하나다. 옛 방식 ① (`fill.<style>.<state>`) ·
 * ② (`colors` 접미사 키) 의 칸이 다시 생기면 RED, 트리 조건 키가 어휘 (`CONDITIONS` ∪ `DOM_CONDITIONS` ∪ 값 조건)
 * 밖이면 순회가 `CONDITION_TREE_UNKNOWN_KEY` 로 RED. (③ `structure.states` · ④ `rootSelectors` · ⑤ variant 이름은
 * Phase 3 — breakdown §6.4.)
 */
describe("ADR-297 G3 — variant 칠 = 조건 트리 하나", () => {
  const variants = Object.entries(COMPONENT_RULES_TABLE).flatMap(
    ([type, rule]) =>
      Object.entries(rule.variants).map(
        ([name, variant]) => [`${type}.${name}`, variant] as const,
      ),
  );

  // (Phase 3d: 190 → 187 — Tag `selected` · `selectedEmphasized` and ColorSwatch `selected` became `isSelected` branches)
  it("옛 fill · colors 칸 0 (187 variant 전부 paint)", () => {
    expect(variants.length).toBeGreaterThanOrEqual(187);
    const legacy = variants
      .filter(([, v]) => "fill" in v || "colors" in v || !v.paint)
      .map(([id]) => id);
    expect(legacy).toEqual([]);
  });

  it("트리 조건 키는 어휘 안 (Canvas 조건 · DOM 전용 조건 · 값 조건)", () => {
    const keys = new Set<string>();
    for (const [, v] of variants)
      for (const tree of Object.values(v.paint))
        for (const key of conditionTreeKeys(tree)) keys.add(key);
    const vocabulary = new Set<string>([
      ...CONDITIONS,
      ...DOM_CONDITIONS,
      ...VALUE_CONDITIONS,
    ]);
    expect([...keys].filter((k) => !vocabulary.has(k))).toEqual([]);
    expect(keys.size).toBeGreaterThan(0);
  });
});

/**
 * ADR-297 G3 (Phase 3b 분) — 루트의 상태 스타일 (칠 밖) 은 `structure.stateStyles` 조건 트리다. 옛 방식 ③
 * (`structure.states` 상태별 맵) 이 다시 생기면 RED, 트리 조건 키가 어휘 밖이면 RED.
 */
describe("ADR-297 G3 — 상태 스타일 = 조건 트리 (3b)", () => {
  const rules = Object.entries(COMPONENT_RULES_TABLE);

  it("옛 structure.states 0", () => {
    expect(
      rules
        .filter(([, rule]) => rule.structure && "states" in rule.structure)
        .map(([type]) => type),
    ).toEqual([]);
  });

  it("상태 트리 조건 키는 어휘 안", () => {
    const vocabulary = new Set<string>([
      ...CONDITIONS,
      ...DOM_CONDITIONS,
      ...VALUE_CONDITIONS,
    ]);
    const keys = new Set<string>();
    for (const [, rule] of rules)
      for (const tree of Object.values(rule.structure?.stateStyles ?? {}))
        for (const key of conditionTreeKeys(tree)) keys.add(key);
    expect([...keys].filter((k) => !vocabulary.has(k))).toEqual([]);
    expect(keys.has("isDisabled") && keys.has("isFocusVisible")).toBe(true);
  });

  // (Phase 3g) the parts' trees — the old manual sheets' selected · focus — speak the same vocabulary, and a
  //   template names the root (`&`) at most one condition anchor (`%`).
  it("부품 상태 트리 (partStateStyles) 도 어휘 안 · 틀은 `&` 하나 · `%` 하나 이하", () => {
    const vocabulary = new Set<string>([
      ...CONDITIONS,
      ...DOM_CONDITIONS,
      ...VALUE_CONDITIONS,
    ]);
    const keys = new Set<string>();
    const badTemplates: string[] = [];
    for (const [type, rule] of rules)
      for (const [template, trees] of Object.entries(
        rule.partStateStyles ?? {},
      )) {
        if (template.split("&").length !== 2 || template.split("%").length > 2)
          badTemplates.push(`${type}: ${template}`);
        for (const tree of Object.values(trees))
          for (const key of conditionTreeKeys(tree)) keys.add(key);
      }
    expect(badTemplates).toEqual([]);
    expect([...keys].filter((k) => !vocabulary.has(k))).toEqual([]);
    expect(keys.has("isSelected") && keys.has("isFocusVisible")).toBe(true);
  });
});

/**
 * ADR-297 G3 (e) (Phase 3c 분) — `composition.rootSelectors` 에 `&` 자신의 상태를 고르는 키 (`&[data-*]` · `&:is(…)` ·
 * `&:not(…)` — 결합자 · `::` 없음) 가 선언을 가지면 RED. 그 상태 분기는 `structure.stateStyles` 의 조건 어휘로 적는다.
 * 남는 것: 맨 `&` (쉴 때 값) 와 자손 · 형제 · pseudo 대상 (`nested` · `& .x` · `&::before`).
 */
describe("ADR-297 G3 (e) — & 자신의 상태 분기 = 상태 트리 (3c)", () => {
  // (⑤ — ADR-297 Phase 3d: a variant named `selected` · `selectedEmphasized` is selection written as a variant;
  //  it is the `isSelected` · `isEmphasized` branch of the tree.)
  it("variant 이름 selected · selectedEmphasized 0 (3d)", () => {
    expect(
      Object.entries(COMPONENT_RULES_TABLE).flatMap(([type, rule]) =>
        Object.keys(rule.variants)
          .filter((name) => /^selected/.test(name))
          .map((name) => `${type}.${name}`),
      ),
    ).toEqual([]);
  });

  /**
   * 확정 예외 — 조건 어휘에 없는 문맥 · 위치 (그룹 안 · 맞춤 폭 · 방향 · density · 처음 · 끝 자식) 와 CSS 변수
   * (`--action-corner`) 라 상태 트리 (`stateStyles`) 로 적을 수 없는 `&` 키. 목록 = ratchet (사라지면 RED).
   */
  const ACTION_GROUP_CHILD_SELF_KEYS = [
    "&[data-in-group]",
    "&[data-justified]",
    '&[data-in-group][data-orientation="vertical"]',
    '&[data-density="compact"]',
    '&[data-density="compact"]:first-child',
    '&[data-density="compact"]:last-child',
    '&[data-density="compact"][data-orientation="horizontal"]:first-child',
    '&[data-density="compact"][data-orientation="vertical"]:last-child',
    '&[data-density="compact"][data-orientation="horizontal"]:last-child',
    '&[data-density="compact"][data-orientation="vertical"]:first-child',
    ...["XS", "S", "M", "L", "XL"].map((size) => `&[data-size="${size}"]`),
  ];
  const SELF_STYLES_EXCEPTIONS: Readonly<
    Record<string, { keys: readonly string[]; reason: string }>
  > = {
    ...Object.fromEntries(
      ["ActionButton", "ToggleButton"].map((type) => [
        type,
        {
          keys: ACTION_GROUP_CHILD_SELF_KEYS,
          reason:
            "S2 1.8.2 ActionButton · ToggleButton 의 그룹 배치 · compact 연결 모서리 (`ACTION_GROUP_BUTTON_COMPOSITION`, 3ca03f661) — 그룹 context · 위치 · CSS 변수라 어휘 밖 (`&[data-size]` 는 `size` 값 조건이 있으나 값이 CSS 변수)",
        },
      ]),
    ),
    ...Object.fromEntries(
      (
        [
          ["SheetBackdrop", "&[data-entering]", "열 때 250"],
          [
            "SheetOverlay",
            "&[data-exiting]",
            "닫을 때 130 — RAC 는 overlay 자신의 애니메이션만 기다린다",
          ],
        ] as const
      ).map(([type, key, what]) => [
        type,
        {
          keys: [key],
          reason: `S2 Modal · ModalOverlay fade, ${what} (사용자 결정 2026-11-22 「S2 값 그대로」) — RAC 여닫힘 표시 \`data-entering\` · \`data-exiting\` 은 상태 어휘 밖이고 Canvas 에 대응 없는 DOM 전환 (ADR-223 의 transition 과 같은 부류, Canvas 는 열린 상태만 그린다)`,
        },
      ]),
    ),
    Badge: {
      keys: [
        "&[data-badge]:not([data-dot])",
        '&[data-badge][data-overflow-mode="wrap"]',
        '&[data-badge][data-overflow-mode="truncate"]',
        "&[data-badge][data-dot]",
        ...["XS", "S", "M", "L", "XL"].map(
          (size) => `&[data-badge][data-dot][data-size="${size}"]`,
        ),
        "&[data-badge][data-pulsing]",
      ],
      reason:
        "ADR-345 2e-2 — `Badge.css` 에서 옮긴 DOM 값. `isDot` · `isPulsing` · `overflowMode` 는 상태 어휘에 없는 composition prop 이고 (Canvas 는 dot 의 상자를 같은 블록에서 읽어 (`manualBoxRules` Badge) `skiaPrimitive dot` 으로 채우고 pulse · 전환은 그리지 않는다), `white-space` 는 같은 `containerVariants` 블록에서 파생해 Canvas 와 한 값을 읽는다 (DOM 만 전환 · 애니메이션 — ADR-223 의 transition 과 같은 부류)",
    },
    Input: {
      keys: ["&:is(input)", "&:is(textarea)"],
      reason:
        "한 줄 입력칸의 말줄임 (S2 `Field.tsx` Input `truncate`, 2026-12-22) · `<textarea>` 의 자르기와 `resize: none` (S2 `TextField.tsx` TextArea, 2026-12-24) — 상태가 아니라 요소 종류다: 같은 sheet 가 그리는 다른 요소 · 상자 Group (`classAliases`) 을 뺀다. Canvas 는 같은 선언을 읽는다 (`canvasBinding.ts` `inputTruncates` · `inputClips`)",
    },
    CalendarGrid: {
      keys: ["&:where([data-catalog-id])"],
      reason:
        "ADR-345 — 수동 `CalendarCommon.css` 에서 옮긴 달력 표의 상자 (칸 7개 폭 · table-layout). 상태가 아니라 문서 노드만 고르는 선택자다 (일정의 RAC grid 는 제외) — Canvas 는 같은 폭을 `manualBoxRules` CalendarGrid 로 읽는다",
    },
    Rating: {
      keys: ["&:has(.rating-thumb[data-focus-visible])"],
      reason:
        "ADR-321 Phase 5 — Rating 의 focus ring (design-data `focus-indicator` 2 · 간격 2). RAC Slider 의 root 는 focus 표시가 없고 (focus 는 SliderThumb 의 range input) ring 은 별 줄 상자에 그린다 — Canvas 는 focus 를 그리지 않는다 (실행 상태)",
    },
    GridListItem: {
      keys: ["&[data-dragging]", "&[data-href]"],
      reason:
        "ADR-345 — `GridList.css` 에서 옮긴 행의 끌리는 상태 `opacity: 0.6` 과 링크 행의 `cursor: pointer`. 상태 어휘에 `isDragging` 이 없고, `isLink` 는 `[href]` 인데 RAC GridListItem 은 `div` 에 `data-href` 를 단다. Canvas 는 끌기 · 링크 이동을 그리지 않는다 (DOM 만 — 실행 상태)",
    },
    ListBoxItem: {
      keys: ["&[data-dragging]"],
      reason:
        "ADR-345 — `ListBox.css` 에서 옮긴 끌리는 항목의 `opacity: 0.6`. 상태 어휘에 `isDragging` 이 없고 (drop 쪽 `isDropTarget` 만 있다), Canvas 는 끌기를 그리지 않는다 (DOM 만 — 실행 상태)",
    },
    Popover: {
      keys: [
        "&[data-entering]",
        "&[data-exiting]",
        "&[data-open]",
        '&[data-placement="top"]',
        '&[data-placement="bottom"]',
        '&[data-placement="right"]',
        '&[data-placement="left"]',
        '&[data-placement="top"]:has(.react-aria-OverlayArrow)',
        '&[data-placement="bottom"]:has(.react-aria-OverlayArrow)',
        '&[data-placement="right"]:has(.react-aria-OverlayArrow)',
        '&[data-placement="left"]:has(.react-aria-OverlayArrow)',
        '&[data-size="S"]',
        '&[data-size="M"]',
        '&[data-size="L"]',
        "&[data-catalog-id]",
        "&[data-catalog-id][data-entering]",
        "&[data-catalog-id][data-exiting]",
        '&[data-catalog-id][data-placement="top"]',
        '&[data-catalog-id][data-placement="bottom"]',
        '&[data-catalog-id][data-placement="left"]',
        '&[data-catalog-id][data-placement="right"]',
        '&[data-catalog-id][data-trigger="SubmenuTrigger"]',
      ],
      reason:
        "ADR-345 — `Popover.css` 에서 옮긴 오버레이의 열림 · 닫힘 · 자리 (`data-entering` · `data-exiting` · `data-placement` …) 의 전환 · origin · 여백 (DOM 만 — 상태 어휘에 없는 실행 상태라 Canvas 는 그리지 않는다). `data-size` 의 글자 크기는 실행 상태가 아니라 옛 시트에서 그대로 옮긴 DOM 전용 값이다 (Canvas 는 읽지 않는다 — S2 `Popover` 에는 글자 값이 없다, 남은 차이)",
    },
    Tooltip: {
      keys: [
        "&[data-entering]",
        "&[data-exiting]",
        '&[data-placement="top"]',
        '&[data-placement="bottom"]',
        '&[data-placement="right"]',
        '&[data-placement="left"]',
      ],
      reason:
        "ADR-345 — `Tooltip.css` 에서 옮긴 열림 · 닫힘 · 자리의 전환 · origin · trigger 와의 거리 (DOM 만 — 상태 어휘에 없는 실행 상태라 Canvas 는 그리지 않는다)",
    },
    ...Object.fromEntries(
      ["ProgressBar", "Meter"].map((type) => [
        type,
        {
          keys: [
            '&[data-static-color="white"]',
            '&[data-static-color="black"]',
          ],
          reason:
            "ADR-345 — `ProgressBar.css` 에서 옮긴 S2 static color 의 fill · track 변수 (`--fill-color` · `--track-color` 는 칠 조건 트리의 어휘가 아니다). Canvas 는 같은 값을 rule `staticAlpha` 로 그린다",
        },
      ]),
    ),
    SegmentedControlItem: {
      keys: ["&[data-selected]"],
      reason:
        "선택 항목의 쌓임 순서 `z-index: 0` (5745593c4) — `isSelected` 는 어휘에 있어 `stateStyles.zIndex` 로 옮길 후보 (production 후속)",
    },
  };

  it("& 대상 rootSelectors 키의 styles 0", () => {
    const offenders: string[] = [];
    for (const [type, rule] of Object.entries(COMPONENT_RULES_TABLE)) {
      const selectors = (
        rule.structure?.composition as
          { rootSelectors?: Record<string, { styles?: object }> } | undefined
      )?.rootSelectors;
      for (const [key, entry] of Object.entries(selectors ?? {})) {
        if (key === "&" || !key.startsWith("&")) continue;
        const flat = key
          .slice(1)
          .replace(/:(is|not|where)\([^)]*\)/g, "")
          .replace(/\[[^\]]*\]/g, "");
        const self = !/[\s>+~]|::/.test(flat);
        if (self && entry.styles && Object.keys(entry.styles).length > 0)
          offenders.push(`${type} ${key}`);
      }
    }
    const registered = Object.entries(SELF_STYLES_EXCEPTIONS).flatMap(
      ([type, { keys, reason }]) => {
        expect(reason.length).toBeGreaterThan(10);
        return keys.map((key) => `${type} ${key}`);
      },
    );
    expect(offenders.filter((o) => !registered.includes(o))).toEqual([]);
    // (낡은 등재 0 — 옮기면 목록에서 뺀다.)
    expect(registered.filter((r) => !offenders.includes(r))).toEqual([]);
  });
});

/**
 * static 색 (`staticColor` white · black) 은 상수 토큰이다 — S2 `transparent-overlay-N` 의 α 는
 * `{color.static-white-N}` · `{color.static-black-N}`, 불투명은 `{color.white}` · `{color.black}`. rule 에 α 를
 * 다시 적지 않는다 (2026-12-05 — 같은 α 표가 Button · ActionButton · Separator · Meter · 수동 ProgressBar.css
 * 다섯 군데에 따로 있었다). 값과 설치본의 대조는 `d3S2Alignment.static.test.ts`.
 */
describe("static 색 = 상수 토큰", () => {
  it("staticColor 가지에 hex · rgb() 리터럴 0 · 흑백 hex 리터럴 0", () => {
    const offenders: string[] = [];
    const check = (value: string, component: string, path: string[]) => {
      const literal = /#[0-9a-f]{3,8}\b|rgba?\(/i.test(value);
      if (
        (literal && path.includes("staticColor")) ||
        /^#(?:fff|ffffff|000|000000)$/i.test(value)
      )
        offenders.push(`${component} ${path.join(".")} = ${value}`);
    };
    const walk = (node: unknown, component: string, path: string[]) => {
      if (typeof node === "string") return check(node, component, path);
      if (!node || typeof node !== "object") return;
      for (const [key, value] of Object.entries(node))
        walk(value, component, [...path, key]);
    };
    for (const [component, rule] of Object.entries(
      COMPONENT_RULES_TABLE as Record<string, unknown>,
    ))
      walk(rule, component, []);
    expect(offenders).toEqual([]);
  });
});

/**
 * 2026-12-05 — S2 control 모서리 (`controlBorderRadius` — field 상자 · field 버튼 · ActionButton ·
 * ToggleButton · Badge · ToggleButtonGroup · Checkbox 상자) 는 숫자가 아니라 `{radius.control-*}` 토큰이다:
 * 테마 Radius 배율 (none · sm · md · lg · xl) 을 다른 radius 단과 같이 받는다 (사용자 결정). 토큰 값과
 * 설치본의 대조는 `d3S2Alignment.static.test.ts`.
 */
describe("control 모서리 = 토큰 (테마 Radius 배율)", () => {
  const rules = COMPONENT_RULES_TABLE as unknown as Record<
    string,
    {
      sizes: Record<string, Record<string, unknown>>;
    }
  >;
  const FIELD_CORNER = [
    "ColorField",
    "ComboBox",
    "DateInput",
    "DatePicker",
    "DateRangePicker",
    "Input",
    "NumberField",
    "Select",
    "Cascader",
    "TextArea",
    "TextField",
    "Badge",
    "ActionButton",
    "ToggleButton",
    "SegmentedControlItem",
  ];

  it.each(FIELD_CORNER)(
    "%s: sizes S · M · L · XL 의 모서리 = `{radius.control-<S>}`",
    (type) => {
      for (const size of ["S", "M", "L", "XL"] as const)
        if (rules[type]!.sizes[size])
          expect(
            rules[type]!.sizes[size]!.borderRadius,
            `${type} ${size}`,
          ).toBe(controlRadiusToken(size));
    },
  );

  it("ActionButton · ToggleButton XS = `{radius.control-xs}` · Checkbox 상자 = `{radius.control-sm-<S>}`", () => {
    for (const type of ["ActionButton", "ToggleButton"])
      expect(rules[type]!.sizes.XS!.borderRadius).toBe(
        controlRadiusToken("XS"),
      );
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(
        (rules.Checkbox!.sizes[size]!.indicator as { boxRadius?: unknown })
          .boxRadius,
      ).toBe(controlRadiusToken(size, "sm"));
  });

  it("ToggleButtonGroup 연결 모서리 변수 = control 모서리 토큰", () => {
    const found: Record<string, unknown> = {};
    const walk = (value: unknown) => {
      if (!value || typeof value !== "object") return;
      for (const [key, child] of Object.entries(value)) {
        if (
          /^(S|M|L|XL)$/.test(key) &&
          child &&
          typeof child === "object" &&
          "--btn-border-radius" in child
        )
          found[key] = (child as Record<string, unknown>)[
            "--btn-border-radius"
          ];
        walk(child);
      }
    };
    walk(rules.ToggleButtonGroup);
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(found[size], size).toBe(controlRadiusVar(size));
  });

  it("NumberField 증감 · FieldButton 은 모서리를 작성하지 않는다 — Button rule 의 `sm-<크기>` (S2 `controlBorderRadius('sm')`)", () => {
    // (사용자 결정 2026-12-05 「작은 차이 전부 S2」: template 의 M 모서리 하나가 모든 크기에서 이겼다 — S2 는
    //  4 · 4 · 5 · 5. 크기별 값은 `fieldButton` 이 `sm-<크기>` 인 Button rule 블록이 준다.)
    const corners = REUSABLE_ORIGIN_TEMPLATES.filter((node) =>
      [
        "lib:template:component-numberfield__2_2",
        "lib:template:component-numberfield__2_3",
        "lib:template:component-fieldbutton",
      ].includes(node.id),
    ).map((node) => (node.visual as { radius?: unknown } | undefined)?.radius);
    expect(corners).toEqual([undefined, undefined, undefined]);
    const variants = (
      COMPONENT_RULES_TABLE.Button as unknown as {
        containerVariants: Record<
          string,
          Record<string, { styles: Record<string, string> }>
        >;
      }
    ).containerVariants["field-button"]!;
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(variants[`sm-${size}`]?.styles["border-radius"], size).toBe(
        controlRadiusVar(size, "sm"),
      );
  });

  it("SegmentedControl 선택 표시 = `{radius.lg}` (S2 `borderRadius: 'lg'`) — Canvas part · DOM 블록", () => {
    expect(SEGMENTED_INDICATOR_VISUAL.radius).toBe("{radius.lg}");
    expect(
      stringLiterals().find(
        (l) =>
          l.component === "SegmentedControlItem" &&
          l.path.endsWith("& .react-aria-SelectionIndicator.styles") &&
          l.key === "border-radius",
      )?.value,
    ).toBe("var(--radius-lg)");
  });

  it("테마 Radius 배율이 control 모서리에도 닿는다 (반은 올림)", () => {
    expect(resolveRadiusTokens("md")["control-s"]).toBe(7);
    expect(resolveRadiusTokens("sm")["control-s"]).toBe(4); // 3.5
    expect(resolveRadiusTokens("sm")["control-l"]).toBe(5); // 4.5
    expect(resolveRadiusTokens("lg")["control-xl"]).toBe(15);
    expect(resolveRadiusTokens("none")["control-m"]).toBe(0);
    expect(resolveRadiusTokens("xl")["control-sm-xl"]).toBe(10);
  });
});

/**
 * 기존 토큰으로 옮긴 문자열 리터럴 (2026-12-05 사용자 「1번 묶음」) — 값이 그대로인 토큰 · 변수가 있는 px 글자는
 * 그 이름으로 쓴다: `9999px` → `var(--radius-full)`, focus ring `2px` → `var(--focus-ring-width)`, ring 위치
 * `2px` · `-2px` → `var(--focus-ring-offset)` · `var(--focus-ring-inset-offset)`, gap · margin 의 spacing 단
 * (2 · 4 · 8 · 12 · 16 · 24 · 32) → `var(--spacing-*)` (S2 gap · margin 은 rem — 터치에서도 html 글자 크기는
 * 16 그대로, `page.css`). 남은 글자는 아래 목록의 사유로만 — 목록은 줄기만 한다.
 */
interface StringLiteral {
  component: string;
  path: string;
  key: string;
  value: string;
}

function stringLiterals(): StringLiteral[] {
  const out: StringLiteral[] = [];
  const walk = (node: unknown, component: string, path: string[]) => {
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string")
        out.push({ component, path: path.join("."), key, value: value.trim() });
      else walk(value, component, [...path, key]);
    }
  };
  for (const [component, rule] of Object.entries(
    COMPONENT_RULES_TABLE as Record<string, unknown>,
  ))
    walk(rule, component, []);
  return out;
}

const SPACING_STEP_PX = new Set([
  "2px",
  "4px",
  "8px",
  "12px",
  "16px",
  "24px",
  "32px",
]);
const SPACING_KEY = /gap|margin/i;

/** `containerStyles` 의 camelCase 값은 library 정의의 layout 으로 복사되고 px 만 받는다. */
const DEFINITION_LAYOUT =
  "camelCase containerStyles — library 정의 layout 이 px 만 받는다 (`library.definition.layout.*`)";

const CALENDAR_HEADER_SPACING =
  "달력 머리 행 — 월 묶음 사이 24 (template 의 월 grid frame `gap: 24` 와 짝) · 묶음 안 4. Canvas (`manualBoxRules` CalendarHeader · CalendarMonth) 와 Toolbar 의 기간 머리 (`CalendarCommon.css`) 가 같은 글자를 읽어 테마 간격 축을 따르지 않는다";

const SPACING_LITERAL_ALLOWED: Readonly<Record<string, string>> = {
  Calendar: CALENDAR_HEADER_SPACING,
  RangeCalendar: CALENDAR_HEADER_SPACING,
  Form: "S2 와 일부러 다르게 둔 값 — field 사이 12 · 16 · 20 · 24 (S2 `Form.tsx` rowGap 16 · 20 · 24 · 32 · 40). 사용자 결정 2026-12-05 「지금 값 유지」",
  SideNav:
    "구획 margin-top 24 — Canvas 가 이 글자를 px 로 읽는다 (`runtime/sideNav.ts` SideNavSection 자리)",
  TabPanel: DEFINITION_LAYOUT,
  SideNavHeader: DEFINITION_LAYOUT,
  TimelineItem: DEFINITION_LAYOUT,
  Rating: DEFINITION_LAYOUT,
  Tooltip:
    "열린 Tooltip 과 trigger 사이 8 (ADR-345 — 수동 `Tooltip.css` 의 배치 거리 그대로. 테마 간격 축을 따르지 않는다)",
};

describe("D3 문자열 리터럴 — 기존 토큰 · 변수가 있는 px 는 그 이름으로", () => {
  const all = stringLiterals();

  it("radius `4px` 0 — S2 `'sm'` 자리 · S2 대응 없는 그리기 모서리 모두 테마 Radius 의 sm (Slider 굵은 트랙 · 끌기 손잡이 · 일정 칩 · Resizable 손잡이)", () => {
    // (S2 에 없는 모양 — ResizableHandle grip (reui) · EventCalendar 일정 칩 (Gantt 막대와 같은 모양) 도 테마
    //  Radius 를 따른다: 사용자 결정 2026-12-06, Gantt 막대와 함께 — `themeRadius.ts`.)
    expect(
      all
        .filter(
          (l) => /radius/i.test(`${l.path}.${l.key}`) && l.value === "4px",
        )
        .map((l) => `${l.component} ${l.path}.${l.key}`),
    ).toEqual([]);
    expect(
      all
        .filter(
          (l) =>
            /radius/i.test(`${l.path}.${l.key}`) &&
            l.value === "var(--catalog-token-radius-sm)",
        )
        .map((l) => `${l.component} ${l.path}.${l.key}`),
    ).toEqual(
      expect.arrayContaining([
        "EventCalendarView structure.composition.rootSelectors.& .schedule-band.styles.border-radius",
        "EventCalendarView structure.composition.rootSelectors.& .schedule-time-event.styles.border-radius",
        "ResizableHandle structure.composition.rootSelectors.& > .resizable-grip.styles.border-radius",
      ]),
    );
    expect(CATALOG_SLIDER_THICK_TRACK.radius).toBe("var(--radius-sm)");
  });

  it("SegmentedControl 선택 표시 테두리 = 테마 thick 폭 (S2 `borderWidth: 2`) — Canvas part · DOM 같은 축", () => {
    expect(SEGMENTED_INDICATOR_VISUAL.borderWidth).toBe("{border.width.thick}");
    expect(
      all.find(
        (l) =>
          l.component === "SegmentedControlItem" &&
          l.path.endsWith("& .react-aria-SelectionIndicator.styles") &&
          l.key === "border-width",
      )?.value,
    ).toBe("var(--border-width-thick)");
  });

  it("radius `9999px` 0 (`var(--radius-full)`)", () => {
    expect(
      all
        .filter((l) => l.value === "9999px")
        .map((l) => `${l.component} ${l.path}.${l.key}`),
    ).toEqual([]);
  });

  it("focus ring 은 `var(--focus-ring-width) solid var(--focus-ring)` — `2px solid …` · accent 색 ring 0", () => {
    // (S2 의 focus ring 은 전부 `focus-ring` 색이다 — `focusRing()`. drop target 의 S2 `blue-800` 도
    //  기본 테마의 accent 800 = focus-ring 단이다 — 사용자 결정 2026-12-05 「작은 차이 전부 S2」.)
    expect(
      all
        .filter(
          (l) =>
            /outline/i.test(`${l.path}.${l.key}`) &&
            (/(^|\s)2px solid /.test(l.value) ||
              /solid var\(--accent\)/.test(l.value)),
        )
        .map((l) => `${l.component} ${l.path}.${l.key} = ${l.value}`),
    ).toEqual([]);
  });

  it("focus ring 위치 `2px` · `-2px` 0 (`var(--focus-ring-offset)` · `var(--focus-ring-inset-offset)`)", () => {
    expect(
      all
        .filter(
          (l) =>
            /outline-?offset/i.test(`${l.path}.${l.key}`) &&
            (l.value === "2px" || l.value === "-2px"),
        )
        .map((l) => `${l.component} ${l.value}`),
    ).toEqual([]);
  });

  it("gap · margin 의 spacing 단 px 는 `var(--spacing-*)` — 남은 글자는 사유 목록의 컴포넌트뿐", () => {
    const left = all.filter(
      (l) => SPACING_KEY.test(l.key) && SPACING_STEP_PX.has(l.value),
    );
    expect(
      left
        .filter((l) => !(l.component in SPACING_LITERAL_ALLOWED))
        .map((l) => `${l.component} ${l.path}.${l.key} = ${l.value}`),
    ).toEqual([]);
    // (낡은 등재 0 — 목록의 컴포넌트마다 남은 글자가 있다.)
    expect(
      Object.keys(SPACING_LITERAL_ALLOWED).filter(
        (component) => !left.some((l) => l.component === component),
      ),
    ).toEqual([]);
  });
});

describe("S2 값으로 맞춘 자리 (4단계 — 사용자 결정 2026-12-05 「작은 차이 전부 S2」)", () => {
  const all = stringLiterals();
  const at = (component: string, path: string, key: string) =>
    all.find(
      (l) => l.component === component && l.path === path && l.key === key,
    )?.value;

  it("Table 루트 focus 는 바깥 (S2 `focusRing()` +2) · Tree 루트는 안쪽 (S2 `outlineOffset: -2`)", () => {
    expect(
      at("Table", "partStateStyles.&%.outlineOffset", "isFocusVisible"),
    ).toBe("var(--focus-ring-offset)");
    expect(
      at("Tree", "partStateStyles.&%.outlineOffset", "isFocusVisible"),
    ).toBe("var(--focus-ring-inset-offset)");
  });

  it("Tree 항목 hover · 누름 = `gray-25` 에 `gray-900` 7% (S2 `TreeView.tsx` `rowBackgroundColor`)", () => {
    const path = "partStateStyles.& .react-aria-TreeItem%.background";
    const s2 = "color-mix(in srgb, var(--fg-emphasis) 7%, var(--bg))";
    expect([
      at("Tree", path, "isHovered"),
      at("Tree", path, "isPressed"),
    ]).toEqual([s2, s2]);
  });

  it("Card footer gap 8 · DateRangePicker 대시 좌우 2", () => {
    expect(
      all.find(
        (l) =>
          l.component === "Card" &&
          l.path.endsWith("> .react-aria-Footer") &&
          l.key === "gap",
      )?.value,
    ).toBe("var(--spacing-sm)");
    expect(
      all.some(
        (l) =>
          l.component === "DateRangePicker" &&
          l.path.endsWith("bridges") &&
          l.key === "padding" &&
          l.value === "0 2px",
      ),
    ).toBe(true);
  });
});

describe("S2 값으로 맞춘 자리 (4단계 3번 묶음 — 사용자 결정 2026-12-05)", () => {
  type Composition = {
    containerStyles: Record<string, string>;
    containerVariants: {
      size: Record<string, { styles: Record<string, string> }>;
      orientation: Record<
        string,
        {
          styles?: Record<string, string>;
          nested?: { selector: string; styles: Record<string, string> }[];
        }
      >;
    };
  };
  const composition = (type: string) =>
    (
      COMPONENT_RULES_TABLE as unknown as Record<
        string,
        { structure: { composition: Composition } }
      >
    )[type].structure.composition;
  const px = (value: string) => resolveToken(value as TokenRef);

  it.each([
    ["CheckboxGroup", "--cb-items-gap", ".checkbox-items"],
    ["RadioGroup", "--radio-items-gap", ".radio-items"],
  ])(
    "%s 항목 세로 gap = control 높이 − 항목 글자 줄 (8 · 14 · 20 · 26) · 가로 16",
    (type, variable, items) => {
      const c = composition(type);
      const bySize = {
        M: c.containerStyles[variable],
        ...Object.fromEntries(
          Object.entries(c.containerVariants.size).map(([size, v]) => [
            size,
            v.styles[variable],
          ]),
        ),
      };
      expect(
        Object.fromEntries(
          Object.entries(bySize).map(([size, v]) => [size, px(v)]),
        ),
      ).toEqual({
        S: 8,
        M: 14,
        L: 20,
        XL: 26,
      });
      const gapOf = (orientation: string) =>
        c.containerVariants.orientation[orientation].nested?.find(
          (n) => n.selector === items,
        )?.styles.gap;
      expect(gapOf("vertical")).toBe(`var(${variable})`);
      const horizontal =
        c.containerVariants.orientation.horizontal.nested?.find(
          (n) => n.selector === items,
        )?.styles;
      expect(gapOf("horizontal")).toBeUndefined();
      // (S2 가로: 줄바꿈 · 줄 사이 `--field-gap` · 항목 사이 16.)
      expect(horizontal?.["flex-wrap"]).toBe("wrap");
      expect(horizontal?.["row-gap"]).toBe(`var(${variable})`);
      expect(horizontal?.["column-gap"]).toBe("var(--spacing-lg)");
    },
  );

  it("Toast 닫기 버튼 hover · 누름 · focus 바탕 = S2 `CloseButton` static `transparent-overlay-200`", () => {
    const rules = COMPONENT_RULES_TABLE as unknown as Record<
      string,
      { structure: Record<string, any> }
    >;
    const selectors = rules.Toast.structure.composition.rootSelectors as Record<
      string,
      { styles: Record<string, string> }
    >;
    expect(
      selectors[
        "& > .toast-close-button:is([data-hovered], [data-pressed], [data-focus-visible])"
      ]?.styles.background,
    ).toBe("var(--static-white-200)");
    expect(
      selectors["& > .toast-close-button:is([data-hovered], [data-pressed])"],
    ).toBeUndefined();
  });

  it("Tag 지우기 버튼 focus 위치 = S2 `ClearButton` −4 — catalog 가 그리는 `Button[slot=remove]` 에", () => {
    const rules = COMPONENT_RULES_TABLE as unknown as Record<string, any>;
    const part =
      rules.TagGroup.partStateStyles[
        "& .react-aria-Tag .react-aria-Button[slot=remove]%"
      ];
    expect(part?.outlineOffset).toEqual({ isFocusVisible: "-4px" });
  });

  it("Link hover 밑줄 두께 · 위치 없음 (S2 `Link.tsx` 는 `textDecoration` 만 — 2026-12-06)", () => {
    const rules = COMPONENT_RULES_TABLE as unknown as Record<
      string,
      { structure: Record<string, any> }
    >;
    expect(
      rules.Link.structure.stateStyles.textDecorationThickness,
    ).toBeUndefined();
    // (The Link rule's own sheet must not set them either — the old manual `Link.css` is gone, ADR-345.)
    const sheet = readFileSync(
      resolve(__dirname, "../../components/styles/generated/Link.css"),
      "utf8",
    );
    expect(sheet).not.toMatch(
      /text-decoration-thickness|text-underline-offset/,
    );
  });

  it("SideNav 행 아이콘 뒤 = `text-to-visual` 6 · 헤더 시작 여백 = `edge-to-text` 6", () => {
    const rules = COMPONENT_RULES_TABLE as unknown as Record<
      string,
      { structure: Record<string, any> }
    >;
    const row =
      rules.SideNavItem.structure.composition.rootSelectors[
        "& > [role=gridcell] > .react-aria-Icon"
      ].styles["margin-inline-end"];
    const link =
      rules.SideNavItemLink.structure.composition.staticSelectors[
        "> .react-aria-Icon"
      ]["margin-inline-end"];
    expect([px(row), px(link)]).toEqual([6, 6]);
    expect(px(rules.SideNavHeader.structure.containerStyles.paddingLeft)).toBe(
      6,
    );
  });

  it("세로 Tab 최소 높이 regular 48 · compact 32 (S2 `Tabs.tsx` `minHeight`)", () => {
    // (S2 sizing numbers — the scaled length ref: desktop 48 · 32, touch × 1.25.)
    const vertical = composition("Tab").containerVariants.orientation.vertical;
    expect(px(vertical.styles?.["min-height"] ?? "")).toBe(48);
    expect(
      px(
        vertical.nested?.find((n) => n.selector === '&[data-density="compact"]')
          ?.styles["min-height"] ?? "",
      ),
    ).toBe(32);
    expect(vertical.styles?.["min-height"]).toMatch(
      /^\{length\.size\.unit\*48\/1\}$/,
    );
  });
});

describe("S2 배율 형 최대 폭은 화면 상한과 같이 (3단계 — 2026-12-06)", () => {
  it("Menu · 하위 메뉴 팝오버: S2 `menu` 320 (터치 × 1.25) 과 S2 Popover `calc(100vw - 24px)` 둘 다", () => {
    // (Touch 400 on a 360 phone would leave the viewport — Codex 종료 리뷰 2026-12-06.)
    const menu = COMPONENT_RULES_TABLE.Menu as unknown as {
      structure: {
        composition: {
          externalStyles: Array<{
            selector: string;
            styles: Record<string, string>;
          }>;
        };
      };
    };
    const popovers = menu.structure.composition.externalStyles.filter((entry) =>
      /data-trigger="(Sub)?[Mm]enuTrigger"/.test(entry.selector),
    );
    expect(popovers.length).toBe(2);
    for (const popover of popovers)
      expect(popover.styles["max-width"]).toBe(
        "min({length.size.unit*320/1}, calc(100vw - 24px))",
      );
  });
});
