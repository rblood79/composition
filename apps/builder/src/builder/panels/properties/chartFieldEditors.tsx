/**
 * 차트 칸의 컨트롤 (사용자 승인 2026-12-11 시안) — catalog 계약 (kind · 값) 은 그대로 두고 패널의 컨트롤만
 * 정한다: 길이는 px 칸 · 방향 · 정렬은 아이콘 · 켜고 끄는 두 값은 칩. 차트는 수만 읽으므로 단계 목록은 토큰
 * 참조가 아니라 수를 쓴다.
 */
import type { ReactNode } from "react";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  AlignVerticalSpaceBetween,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Lock,
  Sigma,
  MousePointerClick,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  type LucideIcon,
} from "lucide-react";
import {
  CHART_TYPES,
  chartColorStepsMax,
  chartTypesReading,
  type ChartProps,
} from "@composition/rendering";
import {
  useCatalogRevision,
  useCatalogWorkspace,
} from "../../catalogRuntime/react.runtime";
import { useChartRangeEnds } from "./useChartRangeEnds";
import { chartHighlightInput, EMPTY_CHART_ROWS } from "./chartDrawnInput";
import { ChartBarCornersToggle, ChartBarRadiusField } from "./ChartBarCorners";
import { PropertyNumberInput } from "../../components/property/PropertyNumberInput";
import { PropertyChipGroup } from "../../components/property/PropertyChipGroup";
import { evaluateVisibility } from "./generic/evaluateVisibility";
import { PropertySegment } from "../../components/property/PropertySegment";
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import {
  RESET_PRESET,
  type PropertyUnitPreset,
} from "../../components/property/propertyUnitPresets";
import { SwatchIconButton, SwatchIconToggleButton } from "../../components/ui";
import { ACTION_ICONS } from "../../config/actionIcons";
import { iconProps } from "../../../utils/ui/uiConstants";
import { useI18n } from "../../../i18n";
import { useFieldValue } from "./generic/fieldValueSource";
import {
  ICON_SEG,
  LINE_STYLE_ICONS,
  type FieldEditor,
  type HintedField,
} from "./generic/fieldEditor";

/** 합계는 읽고 가운데 글자 (`centerLabel`) 는 읽지 않는 종류 — 합계 버튼이 얹힐 칸이 없다. */
const TOTAL_WITHOUT_LABEL = CHART_TYPES.filter(
  (type) => !chartTypesReading("centerLabel").includes(type),
);

type Patch = (patch: Record<string, unknown>) => void;
const NO_PROPS: Record<string, unknown> = {};

const steps = (
  values: readonly (readonly [string, number])[],
): PropertyUnitPreset[] => [
  RESET_PRESET,
  ...values.map(([label, px]) => ({
    id: label.toLowerCase(),
    label,
    value: `${px}px`,
  })),
];
const SPACING_STEPS = steps([
  ["XS", 4],
  ["S", 8],
  ["M", 12],
  ["L", 16],
  ["XL", 24],
]);
const RADIUS_STEPS = steps([
  ["None", 0],
  ["XS", 2],
  ["S", 4],
  ["M", 8],
  ["L", 10],
  ["XL", 16],
  ["Full", 9999],
]);

const px = (
  extra: Partial<Extract<FieldEditor, { type: "unit" }>> = {},
): FieldEditor => ({ type: "unit", span: "half", ...extra });
const suffixed = (suffix: string): FieldEditor => ({
  type: "number",
  span: "half",
  suffix,
});

const UNIT_HINTS: Readonly<Record<string, FieldEditor>> = {
  barGap: px({ presets: SPACING_STEPS }),
  groupPadding: px({ presets: SPACING_STEPS, placeholder: "Auto" }),
  cornerRadius: px({ span: "wide", presets: RADIUS_STEPS }),
  cellRadius: px({ span: "wide", presets: RADIUS_STEPS }),
  barMinHeight: px(),
  rangeLineWidth: px(),
  lineWidth: px(),
  padRadius: px(),
  tickSpacing: px({ placeholder: "Auto", emptyValue: 0 }),
  glowX: px({ min: -20 }),
  glowY: px({ min: -20 }),
  glowBlur: px(),
  nodeWidth: px(),
  nodePadding: px(),
  tilePadding: px(),
  tilePaddingOuter: px(),
  tilePaddingTop: px(),
  wordPadding: px(),
  // 비우면 차트의 크기 · 표본 · 트리의 깊이에서 정한다 — 슬라이더는 최솟값을 고른 것처럼 보였다.
  hexSize: px({ min: 4, placeholder: "Auto" }),
  arrowLength: px({ min: 4, placeholder: "Auto" }),
  bandwidth: { type: "number", span: "half", placeholder: "Auto" },
  bandwidthY: { type: "number", span: "half", placeholder: "Auto" },
  openDepth: { type: "number", span: "half", placeholder: "All" },
  padAngle: suffixed("°"),
  glowOpacity: suffixed("%"),
  // (글자 단위는 화면 언어를 따른다 — 아래에서 번역한다.)
  ellipsisLength: suffixed("chars"),
  // 손익 색이 갈리는 값 — 비면 0 (`signBaseline`).
  baseline: { type: "number", span: "half", placeholder: "0" },
};

/** 슬라이더에 단위를 보이고 라벨의 「(%)」 를 뗀다. */
const PERCENT_SLIDERS = new Set(["barPadding", "cellPadding", "linkOpacity"]);

const iconSeg = (
  icons: Readonly<Record<string, LucideIcon>>,
  offValue?: string,
): FieldEditor => ({ type: "seg", span: "half", icons, offValue });

/** 값 라벨 · 값 끝 선의 자리는 막대의 방향을 따른다 — 가로 막대의 「위」 는 오른쪽 끝이다. */
const HORIZONTAL_POSITION_LABELS: Readonly<Record<string, string>> = {
  bottom: "Bar start",
  center: "Center",
  top: "Bar end",
};
const HORIZONTAL_ORDER = ["bottom", "center", "top"];

const SEG_HINTS: Readonly<Record<string, FieldEditor>> = {
  xAxisPosition: iconSeg({
    end: AlignEndHorizontal,
    start: AlignStartHorizontal,
    center: AlignCenterHorizontal,
  }),
  yAxisPosition: iconSeg({
    start: AlignStartVertical,
    end: AlignEndVertical,
    center: AlignCenterVertical,
  }),
  sort: iconSeg(
    { descending: ArrowDownWideNarrow, ascending: ArrowUpNarrowWide },
    "none",
  ),
  gridLine: iconSeg(LINE_STYLE_ICONS, "none"),
  stageLabelPosition: iconSeg({
    top: AlignVerticalJustifyStart,
    middle: AlignVerticalJustifyCenter,
    bottom: AlignVerticalJustifyEnd,
    split: AlignVerticalSpaceBetween,
  }),
  tileLabelAlign: iconSeg({
    start: AlignLeft,
    middle: AlignCenter,
    end: AlignRight,
  }),
  nodeAlign: {
    ...iconSeg({
      justify: AlignJustify,
      left: AlignStartVertical,
      center: AlignCenterVertical,
      right: AlignEndVertical,
    }),
    span: "wide",
  } as FieldEditor,
  itemLabelPosition: {
    ...iconSeg(
      {
        top: PanelTop,
        start: PanelLeft,
        end: PanelRight,
        bottom: PanelBottom,
      },
      "none",
    ),
    span: "wide",
  } as FieldEditor,
  itemValuePosition: iconSeg({
    start: PanelLeft,
    end: PanelRight,
    bottom: PanelBottom,
  }),
};

const CHIP_HINTS: Readonly<Record<string, FieldEditor>> = {
  fillPattern: {
    type: "chip",
    group: "Options",
    label: "Hatch",
    onValue: "stripes",
    offValue: "solid",
  },
  fit: {
    type: "chip",
    group: "Options",
    label: "Trend Line",
    onValue: "linear",
    offValue: "none",
  },
};

/** 범례 위치 — 고르면 켜지고 다시 누르면 꺼진다 (`showLegend` + `legendPosition` 한 번에 쓴다). */
function LegendPositionField({
  elementId,
  shown,
  position,
  onPatch,
}: {
  elementId: string;
  shown: HintedField;
  position: HintedField;
  onPatch: Patch;
}) {
  const on = useFieldValue(
    elementId,
    "semantic",
    "showLegend",
    shown.baseValue,
  );
  const at = useFieldValue(
    elementId,
    "semantic",
    "legendPosition",
    position.baseValue,
  );
  return (
    <PropertySegment
      label={position.label}
      value={on ? String(at ?? "bottom") : "off"}
      offValue="off"
      options={(position.options ?? []).map((option) => ({
        value: option.value,
        label: option.label,
        icon: ICON_SEG.legendPosition![option.value],
      }))}
      onChange={(next) =>
        onPatch(
          next === "off"
            ? { showLegend: false }
            : { showLegend: true, legendPosition: next },
        )
      }
    />
  );
}

/** 반대쪽에도 축 — `secondaryAxis` (none · x · y · both) 를 축마다 켜고 끈다. */
function SecondaryAxisAction({
  elementId,
  field,
  xBase,
  yBase,
  onPatch,
}: {
  elementId: string;
  field: HintedField;
  xBase: unknown;
  yBase: unknown;
  onPatch: Patch;
}) {
  const { t } = useI18n();
  const value = String(
    useFieldValue(elementId, "semantic", "secondaryAxis", field.baseValue) ??
      "none",
  );
  const xAt = useFieldValue(elementId, "semantic", "xAxisPosition", xBase);
  const yAt = useFieldValue(elementId, "semantic", "yAxisPosition", yBase);
  const on = {
    x: value === "x" || value === "both",
    y: value === "y" || value === "both",
  };
  const items = (["x", "y"] as const).map((axis) => {
    const at = axis === "x" ? xAt : yAt;
    const label =
      axis === "x"
        ? at === "start"
          ? t("chart.axisAlsoBottom")
          : t("chart.axisAlsoTop")
        : at === "end"
          ? t("chart.axisAlsoLeft")
          : t("chart.axisAlsoRight");
    return {
      id: axis,
      label,
      // 가운데 축은 반대쪽이 없다.
      isDisabled: at === "center",
    };
  });
  return (
    <PropertyRowMenu
      label={t("chart.axisAlso")}
      items={items}
      selection={{
        mode: "multiple",
        ids: (["x", "y"] as const).filter((axis) => on[axis]),
      }}
      onAction={(id) => {
        const next = { ...on, [id]: !on[id as "x" | "y"] };
        onPatch({
          secondaryAxis:
            next.x && next.y ? "both" : next.x ? "x" : next.y ? "y" : "none",
        });
      }}
    />
  );
}

/** 직접 정한 최소 · 최대가 있을 때만 「자동으로」. */
function ResetRangeAction({
  elementId,
  onPatch,
}: {
  elementId: string;
  onPatch: Patch;
}) {
  const { t } = useI18n();
  const min = useFieldValue(elementId, "semantic", "valueMin", undefined);
  const max = useFieldValue(elementId, "semantic", "valueMax", undefined);
  if (min === undefined && max === undefined) return null;
  return (
    <SwatchIconButton
      aria-label={t("chart.resetRange")}
      onPress={() => onPatch({ valueMin: undefined, valueMax: undefined })}
    >
      <ACTION_ICONS.reset
        size={iconProps.size}
        strokeWidth={iconProps.strokeWidth}
      />
    </SwatchIconButton>
  );
}

/** 점 표시 — 「전체」 는 혼자, 「처음」 · 「끝」 은 함께 켤 수 있고 다 끄면 점이 없다. */
function ChartDotsField({
  elementId,
  shown,
  position,
  term,
  onPatch,
}: {
  elementId: string;
  shown: HintedField;
  position: HintedField;
  term: (text: string) => string;
  onPatch: Patch;
}) {
  const on = Boolean(
    useFieldValue(elementId, "semantic", "showDots", shown.baseValue),
  );
  const at = String(
    useFieldValue(elementId, "semantic", "dotPosition", position.baseValue) ??
      "all",
  );
  const first = on && (at === "first" || at === "ends");
  const last = on && (at === "last" || at === "ends");
  const write = (next: { first: boolean; last: boolean }) =>
    onPatch(
      next.first || next.last
        ? {
            showDots: true,
            dotPosition:
              next.first && next.last ? "ends" : next.first ? "first" : "last",
          }
        : { showDots: false },
    );
  return (
    <PropertyChipGroup
      label={term("Show Dots")}
      appearance="seg"
      chips={[
        { key: "all", label: term("All"), selected: on && at === "all" },
        { key: "first", label: term("First"), selected: first },
        { key: "last", label: term("Last"), selected: last },
      ]}
      onToggle={(key, selected) => {
        if (key === "all")
          onPatch(
            selected
              ? { showDots: true, dotPosition: "all" }
              : { showDots: false },
          );
        else write({ first, last, [key]: selected });
      }}
    />
  );
}

/** 최소 · 최대값 — 비면 지금 축의 끝을 자리표시로, 정한 값이 축의 끝이 아니면 그 사정을 적는다. */
function ChartRangeField({
  elementId,
  fieldKey,
  label,
  baseValue,
  end,
  onPatch,
}: {
  elementId: string;
  fieldKey: "valueMin" | "valueMax";
  label: string;
  baseValue: unknown;
  end: 0 | 1;
  onPatch: Patch;
}) {
  const { t } = useI18n();
  const raw = useFieldValue(elementId, "semantic", fieldKey, baseValue);
  const value = typeof raw === "number" ? raw : undefined;
  // 그린 입력은 문서의 모든 값에 달려 있다 (누적 방식 · 데이터 …) — step 마다 다시 읽는다.
  const workspace = useCatalogWorkspace();
  useCatalogRevision(workspace);
  const input = chartHighlightInput(
    workspace,
    elementId,
    NO_PROPS,
    EMPTY_CHART_ROWS,
  );
  const drawn = useChartRangeEnds(
    elementId,
    input.props === NO_PROPS ? null : input.props,
    input.rows,
  )?.[end];
  const ignored = value !== undefined && drawn !== undefined && value !== drawn;
  return (
    <PropertyNumberInput
      label={label}
      value={value}
      placeholder={drawn === undefined ? undefined : String(drawn)}
      description={
        ignored
          ? t(
              fieldKey === "valueMin"
                ? "chart.rangeMinIgnored"
                : "chart.rangeMaxIgnored",
            )
          : undefined
      }
      onChange={(next) => onPatch({ [fieldKey]: next })}
    />
  );
}

/** 칸 옆의 켜고 끄는 행 액션 (boolean 하나). */
function FlagAction({
  elementId,
  field,
  label,
  icon: Icon,
  gate,
  enabledBy,
  onPatch,
}: {
  elementId: string;
  field: HintedField;
  label: string;
  icon: LucideIcon;
  /** 이 값이 `none` 이면 그리지 않는다. */
  gate?: HintedField;
  /** 이 값이 꺼져 있으면 누를 수 없다. */
  enabledBy?: HintedField;
  onPatch: Patch;
}) {
  const on = useFieldValue(elementId, "semantic", field.key, field.baseValue);
  const gated = useFieldValue(
    elementId,
    "semantic",
    gate?.key ?? field.key,
    gate?.baseValue ?? field.baseValue,
  );
  const enabled = useFieldValue(
    elementId,
    "semantic",
    enabledBy?.key ?? field.key,
    enabledBy?.baseValue ?? true,
  );
  if (gate && (gated === undefined || gated === "none")) return null;
  return (
    <SwatchIconToggleButton
      aria-label={label}
      isSelected={Boolean(on)}
      isDisabled={enabledBy !== undefined && !enabled}
      onChange={(next) => onPatch({ [field.key]: next })}
    >
      <Icon size={iconProps.size} strokeWidth={iconProps.strokeWidth} />
    </SwatchIconToggleButton>
  );
}

export interface ChartPanelControls {
  fields: HintedField[];
  customEditors: Record<string, ReactNode>;
  rowActions: Record<string, ReactNode>;
}

/** 계약 필드 → 차트 패널의 칸 (컨트롤 힌트 · 숨김 · 행 액션). */
export function chartPanelControls({
  fields,
  elementId,
  onPatch,
  term,
  t,
  cornersOpen,
  onToggleCorners,
  onPreview,
}: {
  fields: readonly HintedField[];
  elementId: string;
  onPatch: Patch;
  /** 차트의 칸 · 선택지 이름 번역 (`chartTerms`). */
  term: (text: string) => string;
  t: (key: string) => string;
  /** 막대 모서리 네 방향 칸의 펼침 (패널의 상태 — 문서에 쓰지 않는다). */
  cornersOpen: boolean;
  onToggleCorners: (open: boolean) => void;
  /** 끄는 동안의 그림 (`undefined` = 되돌림). */
  onPreview: (patch: Record<string, unknown> | undefined) => void;
}): ChartPanelControls {
  const byKey = new Map(fields.map((field) => [field.key, field]));
  const horizontal = byKey.get("orientation")?.currentValue === "horizontal";
  const rowActions: Record<string, ReactNode> = {};
  const customEditors: Record<string, ReactNode> = {};
  const legendShown = byKey.get("showLegend");
  const legendToggle = byKey.get("legendToggle");
  const secondary = byKey.get("secondaryAxis");
  // 점 자리 칸의 조건은 「그 종류가 읽는다」 + 「점이 켜짐」 — 한 칸에서 켜고 끄므로 앞 조건만 남긴다.
  const dotsReading = byKey.get("dotPosition")?.visibleWhen?.all?.[0];
  const dots =
    dotsReading &&
    evaluateVisibility(dotsReading, {
      chartType: byKey.get("chartType")?.currentValue,
    })
      ? byKey.get("showDots")
      : undefined;

  const hinted = fields.map((field): HintedField => {
    const hint =
      UNIT_HINTS[field.key] ?? SEG_HINTS[field.key] ?? CHIP_HINTS[field.key];
    if (hint) {
      const next = {
        ...field,
        editorHint:
          hint.type === "unit"
            ? {
                ...hint,
                ...(hint.placeholder
                  ? { placeholder: term(hint.placeholder) }
                  : undefined),
                // 계약의 범위로 자른다 — 「Full」 단계는 그 칸의 최대값이 된다.
                max: hint.max ?? field.max,
              }
            : hint.type === "number"
              ? {
                  ...hint,
                  ...(hint.suffix ? { suffix: term(hint.suffix) } : undefined),
                  ...(hint.placeholder
                    ? { placeholder: term(hint.placeholder) }
                    : undefined),
                }
              : hint,
      };
      // Style 탭의 선 모양과 같은 순서 (실선 · 파선).
      if (field.key === "gridLine")
        next.options = [...(field.options ?? [])].sort(
          (a, b) => Number(b.value === "solid") - Number(a.value === "solid"),
        );
      return next;
    }
    // 점 자리를 읽는 종류 (line · area · radial area) 는 「점 표시」 한 칸에서 — 없음 · 전체 · 처음 · 끝 · 처음과 끝.
    if (field.key === "showDots" && dots)
      return { ...field, editorHidden: true };
    if (field.key === "dotPosition" && dots) {
      customEditors[field.key] = (
        <ChartDotsField
          elementId={elementId}
          shown={dots}
          position={field}
          term={term}
          onPatch={onPatch}
        />
      );
      return {
        ...field,
        visibleWhen: dotsReading,
        editorHint: { type: "custom", span: "wide" },
      };
    }
    if (field.key === "valueMin" || field.key === "valueMax") {
      const end: 0 | 1 = field.key === "valueMin" ? 0 : 1;
      customEditors[field.key] = (
        <ChartRangeField
          elementId={elementId}
          fieldKey={field.key as "valueMin" | "valueMax"}
          label={term(field.label ?? "")}
          baseValue={field.baseValue}
          end={end}
          onPatch={onPatch}
        />
      );
      return {
        ...field,
        editorHint: { type: "custom", span: "half" },
      };
    }
    if (field.key === "barRadius") {
      customEditors[field.key] = (
        <ChartBarRadiusField
          elementId={elementId}
          baseValue={field.baseValue}
          label={term(field.label ?? "")}
          presets={RADIUS_STEPS}
          onPatch={onPatch}
          onPreview={onPreview}
        />
      );
      return { ...field, editorHint: { type: "custom", span: "wide" } };
    }
    // 네 방향은 「막대 모서리」 아래에 함께 선다.
    if (/^barRadius(Top|Bottom)/.test(field.key))
      return { ...field, editorHidden: true };
    if (PERCENT_SLIDERS.has(field.key)) return { ...field, unit: "%" };
    // 넘친 저장값 (다른 종류에서 온 단계 수) 도 그림이 쓰는 수로 보인다.
    if (field.key === "colorSteps") {
      const max = chartColorStepsMax(
        byKey.get("chartType")?.currentValue as ChartProps["chartType"],
      );
      const steps = field.currentValue;
      return {
        ...field,
        max,
        ...(typeof steps === "number" && steps > max
          ? { currentValue: max }
          : undefined),
      };
    }
    if (
      field.key === "valueLabelPosition" ||
      field.key === "rangeLinePosition"
    ) {
      const range = field.key === "rangeLinePosition";
      const options = field.options ?? [];
      return {
        ...field,
        options: horizontal
          ? HORIZONTAL_ORDER.flatMap((value) =>
              options
                .filter((option) => option.value === value)
                .map((option) => ({
                  ...option,
                  label: HORIZONTAL_POSITION_LABELS[value]!,
                })),
            )
          : options,
        editorHint: iconSeg(
          horizontal
            ? range
              ? { bottom: PanelLeft, top: PanelRight }
              : {
                  bottom: AlignHorizontalJustifyStart,
                  center: AlignHorizontalJustifyCenter,
                  top: AlignHorizontalJustifyEnd,
                }
            : range
              ? { top: PanelTop, bottom: PanelBottom }
              : {
                  top: AlignVerticalJustifyStart,
                  center: AlignVerticalJustifyCenter,
                  bottom: AlignVerticalJustifyEnd,
                },
        ),
      };
    }
    if (field.key === "legendPosition" && legendShown) {
      customEditors[field.key] = (
        <LegendPositionField
          elementId={elementId}
          shown={legendShown}
          position={{
            ...field,
            label: term(field.label),
            options: field.options?.map((option) => ({
              ...option,
              label: term(option.label),
            })),
          }}
          onPatch={onPatch}
        />
      );
      return {
        ...field,
        // 꺼진 범례도 위치 칸에서 켠다.
        visibleWhen: legendShown.visibleWhen,
        editorHint: { type: "custom", span: "wide" },
      };
    }
    if (
      (field.key === "disallowEmptySelection" && byKey.has("selectionMode")) ||
      field.key === "showLegend" ||
      field.key === "legendToggle" ||
      field.key === "secondaryAxis"
    )
      return { ...field, editorHidden: true };
    // 합계는 가운데 글자 칸의 버튼으로 켠다 — 그 칸이 없는 종류 (radial) 만 자기 칸을 낸다.
    if (field.key === "showTotal" && byKey.has("centerLabel"))
      return {
        ...field,
        visibleWhen: {
          all: [
            ...(field.visibleWhen ? [field.visibleWhen] : []),
            { key: "chartType", oneOf: TOTAL_WITHOUT_LABEL },
          ],
        },
      };
    return field;
  });

  // 이름 번역 — 단위를 칸이 보이므로 라벨의 「(%)」 · 「(deg)」 는 뗀다. 데이터 열 선택지는 번역하지 않는다.
  const mapped = hinted.map((field): HintedField => {
    const chip = field.editorHint?.type === "chip" ? field.editorHint : null;
    return {
      ...field,
      // (행 key 칸의 계약 라벨 「Key」 는 다른 화면의 「키」 와 같은 말이라 여기서 뜻을 적는다.)
      label: term(
        // (계약 라벨 「Baseline」 만으로는 무엇의 기준인지 알 수 없다.)
        field.key === "idKey"
          ? "Row Keys"
          : field.key === "baseline"
            ? "Color Split Value"
            : (field.label ?? ""),
      ).replace(/\s*\((%|deg)\)$/, ""),
      ...(chip
        ? { editorHint: { ...chip, label: term(chip.label) } }
        : undefined),
      ...(field.options && !("optionsFromData" in field)
        ? {
            options: field.options.map((option) => ({
              ...option,
              label: term(option.label),
            })),
          }
        : undefined),
    };
  });

  if (byKey.has("barRadius"))
    rowActions.barRadius = (
      <ChartBarCornersToggle
        elementId={elementId}
        baseValue={byKey.get("barRadius")?.baseValue}
        open={cornersOpen}
        onToggle={onToggleCorners}
      />
    );
  if (legendToggle && byKey.has("legendPosition"))
    rowActions.legendPosition = (
      <FlagAction
        elementId={elementId}
        field={legendToggle}
        enabledBy={legendShown}
        label={t("chart.legendToggleAction")}
        icon={MousePointerClick}
        onPatch={onPatch}
      />
    );
  if (secondary && byKey.has("xAxisPosition"))
    rowActions.xAxisPosition = (
      <SecondaryAxisAction
        elementId={elementId}
        field={secondary}
        xBase={byKey.get("xAxisPosition")?.baseValue}
        yBase={byKey.get("yAxisPosition")?.baseValue}
        onPatch={onPatch}
      />
    );
  if (byKey.has("valueMin"))
    rowActions.valueMin = (
      <ResetRangeAction elementId={elementId} onPatch={onPatch} />
    );
  const lock = byKey.get("disallowEmptySelection");
  if (lock && byKey.has("selectionMode"))
    rowActions.selectionMode = (
      <FlagAction
        elementId={elementId}
        field={lock}
        gate={byKey.get("selectionMode")}
        label={t("chart.noEmptySelection")}
        icon={Lock}
        onPatch={onPatch}
      />
    );
  const total = byKey.get("showTotal");
  // 가운데 글자 칸이 없는 pie (구멍 없음) 는 합계도 그리지 않는다.
  if (total && byKey.has("centerLabel"))
    rowActions.centerLabel = (
      <FlagAction
        elementId={elementId}
        field={total}
        label={t("chart.showTotalAction")}
        icon={Sigma}
        onPatch={onPatch}
      />
    );
  return { fields: mapped, customEditors, rowActions };
}
