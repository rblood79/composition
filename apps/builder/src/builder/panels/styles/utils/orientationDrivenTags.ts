/**
 * "그룹 자체 축을 prop 으로 derive 하는 컨테이너" 단일 소스
 *
 * 일부 컨테이너는 그룹 root 의 flexDirection SSOT 가 `props.style.flexDirection`
 * 이 아니라 별도 layout prop 이다. 렌더 derive 경로(catalog 해석 / CSS generated)가 그 prop → flexDirection 을 단방향 도출한다. 인라인
 * style.flexDirection 이 있으면 두 경로 모두 인라인이 이긴다 (DOM cascade · Canvas 도 같게,
 * 2026-09-25) — 그래서 이 토글과 정렬 토글은 인라인 방향을 쓰지 않는다. Style 패널 Direction 토글은:
 *  1) 편집 입력을 style 이 아닌 해당 prop 으로 번역해야 양방향 동기화 + 화면 반영이
 *     된다(이중 저장 아님 — 단일 SSOT 유지).
 *  2) `block` 은 이 모델들에 없는 상태이므로 토글에서 disable.
 *
 * 그룹 축을 결정하는 prop 이 두 종류다 (2026-06-30 전수조사):
 *  - **orientation 축** (ToggleButtonGroup, Toolbar):
 *    `props.orientation` (commit d9ef79bcb). vertical→column / horizontal→row.
 *  - **labelPosition 축** (RadioGroup, CheckboxGroup, field 8종, TagGroup):
 *    `props.labelPosition`. top→column(label 위) / side→row(label 옆).
 *
 * labelPosition 축의 렌더 derive SSOT 는 **모두 동일하게 catalog
 * `containerVariants["label-position"].side.styles`(flex-row)** 다
 * (implicitStyles `resolveActiveContainerVariants` → `hasResolvedSideLabelVariant`
 * → sideMode → flexDirection row/column). RadioGroup/CheckboxGroup 도 prop 직접이
 * 아니라 이 catalog 데이터 경유 (implicitStyles:1109-1208). 따라서 Direction 토글을
 * `props.labelPosition` 으로 번역하면 → catalog variant 매칭이 바뀌고 → 렌더가
 * 따라온다 (이중 저장 아님 — 단일 catalog SSOT 유지).
 *
 * 적용 대상 = catalog label-position variant + binding accepts **양쪽 모두** 보유:
 *  - RadioGroup, CheckboxGroup (orientation 직교 — items-wrapper 축)
 *  - field 8종: TextField, TextArea, NumberField, SearchField, ColorField,
 *    DateField, TimeField, DatePicker (단일 컨트롤 — orientation 축 없음,
 *    side→row 는 Label↔Input 옆배치)
 *  - TagGroup (Direction 토글 = labelPosition. chip 배치는 항상 row+wrap —
 *    orientation prop 은 RAC/RSP 미규정 non-standard 라 2026-07-01 제거)
 *  - ComboBox, Select, DateRangePicker (field 동형 — combobox/select/searchfield
 *    공통 분기 + datepicker/daterangepicker 공통 분기. catalog side variant 는
 *    `structure.composition.containerVariants` 에 이미 존재(top-level 아님 — derive
 *    `resolveCatalogContainerVariants` 가 structure 경유 read). binding labelPosition
 *    accepts 를 후속 추가하여 Properties dropdown 편집 진입점 확보).
 *  - Meter, ProgressBar, Slider (2026-09-25 — top 은 grid · side 는 label-track-value 한 줄.
 *    implicitStyles 가 labelPosition 으로 side 를 판정하고 인라인 flexDirection 을 덮으므로,
 *    종전처럼 style 에 쓰면 side 에서 Canvas 는 row 인데 DOM 은 인라인 column 이 이겼다)
 *
 * ⚠️ 제외:
 *  - ButtonGroup: SSOT 가 정반대(style.flexDirection 이 Skia/레이아웃 엔진 직접 read,
 *    orientation 은 CSS/preview 전용 채널)라 포함 시 새 drift.
 *    [[feedback-orientation-ssot-not-uniform-buttongroup-inverse]]
 *  - Form: labelPosition accepts 는 있으나 그룹 root flexDirection derive 아님
 *    (catalog containerVariants[label-position] 없음 + implicitStyles form 분기 없음).
 *    자식 field 상속 hint(data-* 라우팅) — 포함 시 Form 레이아웃 미변경 + 자식 label
 *    만 일괄 변경되는 비직관 동작.
 *
 * element.type 은 PascalCase 저장 → derive 경로(`.toLowerCase()` 비교)와 동일하게
 * 정규화한 소문자 집합으로 둔다.
 */

import {
  getComponentRulesTable,
  getPrimitiveBinding,
} from "@composition/shared";

/**
 * ADR-236 Phase 2 — D2 스키마에서 파생한다: binding `props.accepts` 에 `propKey` 가 있고 catalog
 * containerVariants (top-level 또는 `structure.composition`) 에 `variantKey` 가 있는 타입 (소문자).
 * 위 "적용 대상 = variant + accepts 양쪽 보유" 규칙을 그대로 식으로 옮긴 것이다.
 */
function directionDrivenTypes(
  propKey: string,
  variantKey: string,
  excluded: ReadonlySet<string> = new Set(),
): ReadonlySet<string> {
  const types = new Set<string>();
  for (const [type, rule] of Object.entries(getComponentRulesTable())) {
    const variants =
      rule.containerVariants ??
      (rule.structure?.composition?.containerVariants as
        Record<string, unknown> | undefined);
    if (!variants || !Object.hasOwn(variants, variantKey)) continue;
    const accepts = getPrimitiveBinding(type)?.props?.accepts;
    if (!accepts || !Object.hasOwn(accepts, propKey)) continue;
    const lower = type.toLowerCase();
    if (!excluded.has(lower)) types.add(lower);
  }
  return types;
}

/**
 * 식은 맞지만 Direction 축이 아닌 타입 — S2 Tabs 계열 (7f76a6ee8 이 `orientation` 블록을 더해 식에 걸렸다):
 * Tabs 의 `vertical` 은 `flex-direction: row` (탭 목록이 내용 옆) 라 vertical → column 번역과 반대이고,
 * TabList · Tab 의 `orientation` 은 Tabs 에서 물려받는 값이다 (자기 Direction 이 아니다).
 */
const ORIENTATION_NOT_DRIVEN: ReadonlySet<string> = new Set([
  "tabs",
  "tablist",
  "tab",
]);

/**
 * 방향이 sheet 의 블록이 아니라 `orientation` 의 파생값인 컨테이너 (`catalogResizableLayout` · `catalogStepListLayout`
 * · `catalogTimelineLayout`). `flexDirection` 을 직접 쓰면 손잡이 · 연결선은 옛 축에 남아 1×0 으로 접힌다.
 */
const ORIENTATION_DERIVED_TYPES = [
  "ResizablePanelGroup",
  "StepList",
  "Timeline",
] as const;

/** Direction 토글이 `props.orientation` 으로 번역되는 컨테이너. */
export const ORIENTATION_DRIVEN_TAGS: ReadonlySet<string> = new Set([
  ...directionDrivenTypes("orientation", "orientation", ORIENTATION_NOT_DRIVEN),
  ...ORIENTATION_DERIVED_TYPES.map((type) => type.toLowerCase()),
]);

/**
 * 방향의 유일한 출처가 prop 인 컨테이너 (`ORIENTATION_DERIVED_TYPES`) — record 의 `flexDirection` 은 rule 의 휴지
 * 값이라 그려진 축이 아니다 (파생값은 배치 입력에만 실린다).
 */
export function isOrientationDerivedTag(type: string | undefined): boolean {
  return ORIENTATION_DEFAULTS.has((type ?? "").toLowerCase());
}

/** 값이 없을 때의 `orientation` (binding 기본값 — Timeline 은 vertical). */
const ORIENTATION_DEFAULTS: ReadonlyMap<string, unknown> = new Map(
  ORIENTATION_DERIVED_TYPES.map((type) => [
    type.toLowerCase(),
    getPrimitiveBinding(type)?.props?.accepts?.orientation?.default,
  ]),
);

/**
 * 식은 맞지만 현행 집합에 없는 타입 — Form 은 위 ⚠️ 제외 사유.
 */
const LABEL_POSITION_NOT_DRIVEN: ReadonlySet<string> = new Set(["form"]);

/** Direction 토글이 `props.labelPosition` 으로 번역되는 컨테이너. */
export const LABEL_POSITION_DRIVEN_TAGS: ReadonlySet<string> =
  directionDrivenTypes(
    "labelPosition",
    "label-position",
    LABEL_POSITION_NOT_DRIVEN,
  );

/**
 * 라벨 위치 컨테이너 중 top (기본) 이 grid 인 타입 (소문자) — catalog rule 의 기본
 * `structure.containerStyles.display` 에서 유도한다 (Meter · ProgressBar · Slider: `"label value"
 * "bar bar"` 영역). Display 토글은 이 타입의 top 을 column 이 아니라 grid 로 보인다 — 종전에는
 * prop 고정 규칙 (top = column) 으로 보여 grid 구조가 flex column 으로 표시됐다 (사용자 보고
 * 2026-10-27). side 는 그대로 flex row 다.
 */
export const LABEL_POSITION_GRID_TOP_TAGS: ReadonlySet<string> = new Set(
  Object.entries(getComponentRulesTable())
    .filter(
      ([type, rule]) =>
        LABEL_POSITION_DRIVEN_TAGS.has(type.toLowerCase()) &&
        (rule.structure?.containerStyles as { display?: unknown } | undefined)
          ?.display === "grid",
    )
    .map(([type]) => type.toLowerCase()),
);

/** 선택 요소가 top 이 grid 인 라벨 위치 컨테이너인가 (PascalCase 입력 허용). */
export function isGridTopLabelPositionTag(type: string | undefined): boolean {
  return LABEL_POSITION_GRID_TOP_TAGS.has((type ?? "").toLowerCase());
}

/**
 * ADR-251 — 그룹의 항목 묶음 (RadioItems · CheckboxItems). 묶음의 Direction 은 owner 그룹의
 * `orientation` 이다 (그룹 자신의 Direction = `labelPosition`). 표시는 owner 의 값을 읽고 쓰기는
 * owner target 에 간다 — 묶음 노드에는 prop 이 없다 (catalog Styles host 가 owner 로 옮긴다).
 */
export const OWNER_ORIENTATION_TAGS: ReadonlySet<string> = new Set([
  "radioitems",
  "checkboxitems",
]);

/** 선택 요소의 Direction 이 owner 그룹의 `orientation` 인가 (PascalCase 입력 허용). */
export function isOwnerOrientationTag(type: string | undefined): boolean {
  return OWNER_ORIENTATION_TAGS.has((type ?? "").toLowerCase());
}

/** Direction 토글이 그룹 축 prop 으로 derive 되는 prop key (없으면 일반 style 경로). */
export type DirectionDrivenProp = "orientation" | "labelPosition";

/**
 * 선택 요소의 그룹 축 prop key 를 반환 (PascalCase type 입력 허용).
 * orientation/labelPosition 어느 것도 아니면 undefined → 일반 style.flexDirection 경로.
 */
export function resolveDirectionDrivenProp(
  type: string | undefined,
): DirectionDrivenProp | undefined {
  const normalized = (type ?? "").toLowerCase();
  if (OWNER_ORIENTATION_TAGS.has(normalized)) return "orientation";
  if (ORIENTATION_DRIVEN_TAGS.has(normalized)) return "orientation";
  if (LABEL_POSITION_DRIVEN_TAGS.has(normalized)) return "labelPosition";
  return undefined;
}

/** 선택 요소가 그룹 축 prop derive 컨테이너인지 (block disable 대상). */
export function isDirectionDrivenTag(type: string | undefined): boolean {
  return resolveDirectionDrivenProp(type) !== undefined;
}

/**
 * Direction 토글 값 → 그룹 축 prop 값.
 *  - orientation: column→vertical / row→horizontal
 *  - labelPosition: column→top / row→side
 * block 은 모델에 없어 row 쪽(horizontal / side)으로 흡수.
 */
export function flexDirectionToDrivenValue(
  prop: DirectionDrivenProp,
  value: string,
): string {
  const isColumn = value === "column";
  if (prop === "orientation") return isColumn ? "vertical" : "horizontal";
  // labelPosition
  return isColumn ? "top" : "side";
}

/**
 * 그룹 축 prop 값 → flexDirection (패널 Direction 표시 / SSOT 우선 read).
 * derive 의 역방향. 그룹 축 prop derive 컨테이너의 패널 표시는 stale inline
 * style.flexDirection 보다 이 값을 우선해야 SSOT 와 일치한다(양방향 표시 정합).
 *  - orientation: vertical→column / 그 외→row
 *  - labelPosition: top→column / side→row (top default)
 */
export function drivenValueToFlexDirection(
  prop: DirectionDrivenProp,
  rawValue: unknown,
): "row" | "column" {
  const value = typeof rawValue === "string" ? rawValue : undefined;
  if (prop === "orientation") return value === "vertical" ? "column" : "row";
  // labelPosition: side→row, top(또는 미설정 default)→column
  return value === "side" ? "row" : "column";
}

/**
 * 선택 요소가 그룹 축 prop derive 컨테이너이면 그 prop 값으로 derive 한
 * flexDirection 을, 아니면 undefined 반환(일반 inline/specPreset 경로 fallback).
 * 패널 표시(useResolvedLayoutFields)에서 inline 보다 우선 적용.
 */
export function resolveDrivenFlexDirection(
  type: string | undefined,
  props: Readonly<Record<string, unknown>> | undefined,
): "row" | "column" | undefined {
  const prop = resolveDirectionDrivenProp(type);
  if (!prop) return undefined;
  return drivenValueToFlexDirection(
    prop,
    props?.[prop] ?? ORIENTATION_DEFAULTS.get((type ?? "").toLowerCase()),
  );
}
