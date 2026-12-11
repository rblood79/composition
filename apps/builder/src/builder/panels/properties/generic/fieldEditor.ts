/**
 * 필드 → 컨트롤 (에디터) 매핑 — Properties 패널 컨트롤 어법 (2026-09-15 사용자 판정).
 *
 * 기준은 옵션 수·글자 폭 (컴포넌트마다 갈렸다) 도 「전부 셀렉트」 도 아닌 **필드의 의미** 다 —
 * 같은 키는 어느 컴포넌트에서든 같은 컨트롤. 표는 builder 측에 둔다 (catalog `PropContract` 의
 * kind·값은 무변경 — D2 경계). 시안: docs/design/properties-panel-inventory (Proposal 페이지).
 *
 * - boolean 전부 → 칩 그룹 (섹션당 하나 · legend Options / Show / Fill · 부정형은 긍정 반전)
 * - On/Off enum (autoCorrect · spellCheck) → 칩
 * - 방향 · 정렬 · 모양 enum → 아이콘 seg / placement → 9-위치 피커
 * - 배타 2~4 짧은 값 enum · fillStyle · 이진 variant → 텍스트 seg (2~3 반폭 · 4 전폭)
 * - size → seg, 최대 5단 (초과 단계는 Styles 패널 font-size 로) · 2~3 반폭 · 4~5 전폭
 * - 의미색 variant ≤4 → seg + 색 점 · 5+ → 셀렉트 + 색 점 · staticColor → 스와치 seg
 * - 상한 있는 number → 슬라이더 (계약의 min · max · step · unit) · 상한 없는 number → 스텝퍼 (NumberField)
 * - 5+ · 긴 라벨 · 도메인 enum → 셀렉트 유지
 */
import type { ResolvedField } from "@composition/shared";
import type { LucideIcon } from "lucide-react";
import type { PropertyUnitPreset } from "../../../components/property/propertyUnitPresets";

/** 칸의 컨트롤을 패널이 정하는 경우 (Chart) — 힌트는 데이터만 (배치 서명에 들어간다). */
export type HintedField = ResolvedField & { editorHint?: FieldEditor };
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChartColumnBig,
  ChartColumnStacked,
  ChartLine,
  ChartSpline,
  Circle,
  LayoutGrid,
  MoveHorizontal,
  MoveVertical,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  Pentagon,
  Percent,
  Rows3,
  StepForward,
  LayoutDashboard,
  Minus,
  Ellipsis,
} from "lucide-react";
import { LineDashed } from "../../../components/icons";

/** 칩 그룹 이름 — 섹션 안에서 같은 이름끼리 한 ToggleButtonGroup. */
export type ChipGroup = "Options" | "Show" | "Fill";

export type FieldEditor =
  /**
   * `grid` — 팝오버가 목록이 아니라 6열 스와치 격자 (Theme 패널 tint-grid 어법). 옵션의 절반
   * 이상이 Spectrum 색 이름인 variant (Badge 25 · StatusLight 19) — 값이 곧 색이라 이름 목록을
   * 읽는 것보다 색을 보고 고르는 게 빠르다 (2026-09-16 사용자 판정 「A 팝오버 grid」). 트리거는
   * 셀렉트 그대로 (색 점 + 이름). 의미 variant (Button primary/secondary …) 는 이름이 정보라
   * 목록 유지. 격자 안 순서는 의미색 → 색 이름 (`gridSections`).
   */
  | { type: "select"; swatch?: boolean; grid?: boolean }
  | {
      type: "seg";
      span: "half" | "wide";
      icons?: Readonly<Record<string, LucideIcon>>;
      swatch?: boolean;
      /** 누른 것을 다시 누르면 쓰는 값 — 그 값은 단추로 내지 않는다 (「없음」 단추가 없는 seg). */
      offValue?: string;
    }
  /** px 길이 — Style 탭과 같은 단위 칸 (단계 목록은 수 그대로 — 차트는 수만 읽는다). */
  | {
      type: "unit";
      span: "half" | "wide";
      presets?: readonly PropertyUnitPreset[];
      placeholder?: string;
      /** 이 수는 「정하지 않음」 (눈금 간격 0 = 자동). */
      emptyValue?: number;
      min?: number;
      max?: number;
    }
  /** 단위 글자를 단 수 칸. */
  | {
      type: "number";
      span: "half" | "wide";
      suffix?: string;
      placeholder?: string;
    }
  /** 한 prop 으로 쓸 수 없는 칸 (범례 위치 = 켬 + 위치) — 컨트롤은 렌더러의 `customEditors`. */
  | { type: "custom"; span: "half" | "wide" }
  | { type: "swatch-seg" }
  | { type: "placement" }
  | { type: "slider"; min: number; max: number; step: number; unit?: string }
  /**
   * 형제 prop 에 묶인 값 — Slider/Meter/ProgressBar 의 `value` 는 minValue~maxValue 안에 있다.
   * 슬라이더 양끝이 곧 min/max (형제가 없으면 0~100), 눈금은 `step` 형제.
   */
  | { type: "slider-bound"; minKey: string; maxKey: string; stepKey: string }
  | { type: "stepper" }
  | {
      type: "chip";
      group: ChipGroup;
      /** 칩 글자 (「Show Axis」 → 「Axis」 · 「Hide Time Zone」 → 「Time Zone」). */
      label: string;
      /** 저장값이 칩 켜짐과 반대 (hideTimeZone: 켜짐 = 보임 = false 저장). */
      negate?: boolean;
      /** enum 을 칩으로 — 켜짐/꺼짐에 쓸 값 (autoCorrect "on"/"off"). 없으면 boolean. */
      onValue?: string;
      offValue?: string;
    }
  | { type: "input" };

/** size seg 상한 — 초과 단계 (Text 의 2XL · 3XL) 는 Styles 패널 font-size 로 편집한다. */
export const SIZE_MAX_STEPS = 5;

/** 아이콘 seg — 키별 옵션값 → 글리프. 여기 없는 enum 은 글자 seg 또는 셀렉트. */
/** Style 탭의 선 모양과 같은 아이콘 (실선 · 파선 · 점선). */
export const LINE_STYLE_ICONS: Readonly<Record<string, LucideIcon>> = {
  solid: Minus,
  dashed: LineDashed as unknown as LucideIcon,
  dotted: Ellipsis,
};

export const ICON_SEG: Readonly<
  Record<string, Readonly<Record<string, LucideIcon>>>
> = {
  orientation: { horizontal: MoveHorizontal, vertical: MoveVertical },
  // (S2 `labelAlign` is start · end — `center` removed 2026-10-14.)
  labelAlign: { start: AlignLeft, end: AlignRight },
  align: { start: AlignLeft, center: AlignCenter, end: AlignRight },
  // labelPosition (Top · Side) 은 글자 seg — 아이콘은 가독성이 떨어진다 (2026-09-16 사용자 판정)
  legendPosition: {
    top: PanelTop,
    bottom: PanelBottom,
    left: PanelLeft,
    right: PanelRight,
  },
  stackType: {
    dodged: ChartColumnBig,
    stacked: ChartColumnStacked,
    expand: Percent,
  },
  curve: { linear: ChartLine, monotone: ChartSpline, step: StepForward },
  gridType: { polygon: Pentagon, circle: Circle },
  layout: { grid: LayoutGrid, waterfall: LayoutDashboard, stack: Rows3 },
};

/**
 * 의미색 variant — 값 → 색 토큰 (패널 점 · 셀렉트 항목 점). 값이 곧 색인 variant 만 (Meter ·
 * InlineAlert · Toast · Tooltip · StatusLight · Badge …). 여기 없는 값은 점 없이 글자만.
 */
export const VARIANT_SWATCH: Readonly<Record<string, string>> = {
  // 상태색 (builder-system.css)
  informative: "var(--informative)",
  info: "var(--informative)",
  positive: "var(--positive)",
  warning: "var(--notice)",
  notice: "var(--notice)",
  critical: "var(--negative)",
  negative: "var(--negative)",
  neutral: "var(--fg-muted)",
  accent: "var(--accent)",
  primary: "var(--fg)",
  secondary: "var(--fg-muted)",
  premium: "var(--hue-purple)",
  genai: "var(--hue-indigo)",
  // Spectrum 색 이름 — Badge · StatusLight 규칙이 쓰는 `--hue-*` (generated/semantic-palette.css)
  gray: "var(--hue-gray)",
  red: "var(--hue-red)",
  orange: "var(--hue-orange)",
  yellow: "var(--hue-yellow)",
  green: "var(--hue-green)",
  blue: "var(--hue-blue)",
  purple: "var(--hue-purple)",
  indigo: "var(--hue-indigo)",
  cyan: "var(--hue-cyan)",
  pink: "var(--hue-pink)",
  turquoise: "var(--hue-turquoise)",
  fuchsia: "var(--hue-fuchsia)",
  magenta: "var(--hue-magenta)",
  chartreuse: "var(--hue-chartreuse)",
  celery: "var(--hue-celery)",
  seafoam: "var(--hue-seafoam)",
  brown: "var(--hue-brown)",
  cinnamon: "var(--hue-cinnamon)",
  silver: "var(--hue-silver)",
};

/** Spectrum 색 이름 — `VARIANT_SWATCH` 의 `--hue-*` 항목 중 의미 별칭 (premium · genai) 을 뺀 것. */
const HUE_ALIASES: ReadonlySet<string> = new Set(["premium", "genai"]);
const HUE_VARIANT_NAMES: ReadonlySet<string> = new Set(
  Object.entries(VARIANT_SWATCH)
    .filter(
      ([name, color]) =>
        color.startsWith("var(--hue-") && !HUE_ALIASES.has(name),
    )
    .map(([name]) => name),
);

/**
 * 격자 셀렉트의 구획 — 의미색 (accent · informative …) 먼저, 구분선, 색 이름. 빈 구획은 뺀다.
 * 옵션 순서는 각 구획 안에서 계약 순서 그대로.
 */
export function variantGridSections(
  options: ReadonlyArray<{ value: string }>,
): readonly (readonly string[])[] {
  const semantic = options
    .filter((o) => !HUE_VARIANT_NAMES.has(o.value))
    .map((o) => o.value);
  const hue = options
    .filter((o) => HUE_VARIANT_NAMES.has(o.value))
    .map((o) => o.value);
  return [semantic, hue].filter((group) => group.length > 0);
}

/** 부정형 boolean — 칩은 긍정형 (켜짐 = 보임). */
const NEGATED: ReadonlySet<string> = new Set(["hideTimeZone", "hideArrow"]);

/** On/Off 값 enum — 칩으로. */
const ON_OFF: ReadonlySet<string> = new Set(["autoCorrect", "spellCheck"]);

/** seg 폭 — 반폭 열 86.5 · 전폭 181 (padding 4 + gap 4 는 칸 계산에서 뺀다). */
const HALF_SEG_WIDTH = 86.5;
const WIDE_SEG_WIDTH = 181;
/** 라벨 전부가 `width` 폭 seg 의 한 칸 (폭 / 옵션 수) 에 들어가는가. */
function fitsSeg(labels: readonly string[], width: number): boolean {
  const cell = (width - 8 - (labels.length - 1) * 4) / labels.length;
  return labels.every((label) => approxTextWidth(label) + 8 <= cell);
}
const fitsHalfSeg = (labels: readonly string[]) =>
  fitsSeg(labels, HALF_SEG_WIDTH);
const fitsWideSeg = (labels: readonly string[]) =>
  fitsSeg(labels, WIDE_SEG_WIDTH);
/**
 * 글자 폭 근사 (seg 글꼴 11px Pretendard) — jsdom 과 브라우저가 같은 답을 내도록 표로 잰다.
 * (렌더러의 `textWidth` 는 canvas 실측 12px — 셀렉트·스텝퍼 legend 판정용, 다른 자.)
 */
function approxTextWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    if (/[A-Z]/.test(ch)) w += 6.9;
    else if (/[ilfjt.' ]/.test(ch)) w += 3.0;
    else if (/[0-9]/.test(ch)) w += 5.8;
    else w += 5.7;
  }
  return w;
}

export function capitalize(s: string): string {
  return s.length > 0 ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function chipLabel(key: string, label: string): string {
  // (「Fill」 is the Fill group's word only for a fill key (`fillStyle` · `fillGrid` …) — ADR-317
  //  Table 「Fill handle」 (`allowsFilling`) is no fill style.)
  const rest = label.replace(
    NEGATED.has(key)
      ? /^Hide\s+/
      : /^fill/.test(key)
        ? /^(Show|Fill|Is|Should)\s+/
        : /^(Show|Is|Should)\s+/,
    "",
  );
  // 라벨은 sentence case 다 (「Hide time zone」) — 접두를 떼면 남은 첫 글자를 다시 세운다 (「Time zone」).
  return rest === label ? label : capitalize(rest);
}
function chipGroup(key: string, label: string): ChipGroup {
  if (NEGATED.has(key)) return "Show";
  if (/^show/.test(key) || /^Show\s/.test(label)) return "Show";
  if (/^fill/.test(key)) return "Fill";
  return "Options";
}

function isBinaryVariant(field: ResolvedField): boolean {
  return field.kind === "variant" && (field.options?.length ?? 0) === 2;
}
/** 옵션의 절반 이상이 Spectrum 색 이름 — 값이 곧 색인 variant (Badge · StatusLight). */
function isHueGridVariant(field: ResolvedField): boolean {
  const options = field.options ?? [];
  if (field.kind !== "variant" || options.length < 5) return false;
  const hues = options.filter((o) => HUE_VARIANT_NAMES.has(o.value)).length;
  return hues * 2 >= options.length;
}
function isSemanticColorVariant(field: ResolvedField): boolean {
  const options = field.options ?? [];
  if (field.kind !== "variant" || options.length < 3) return false;
  const colored = options.filter((o) => VARIANT_SWATCH[o.value] != null).length;
  return colored >= options.length - 1;
}

/**
 * 필드 객체당 1회 — 계약 필드는 불변이라 같은 객체는 같은 답. 렌더러가 폭 판정 · 정렬 · 행 패킹 ·
 * 칩 분리 · dispatch 에서 같은 필드를 여러 번 묻는다 (옵션 라벨 글자마다 정규식이 도는 비용).
 */
const editorCache = new WeakMap<ResolvedField, FieldEditor>();
export function resolveFieldEditor(field: ResolvedField): FieldEditor {
  const cached = editorCache.get(field);
  if (cached) return cached;
  const editor = (field as HintedField).editorHint ?? computeFieldEditor(field);
  editorCache.set(field, editor);
  return editor;
}

function computeFieldEditor(field: ResolvedField): FieldEditor {
  const options = field.options ?? [];
  const labels = options.map((o) => o.label);
  switch (field.kind) {
    case "boolean":
      return {
        type: "chip",
        group: chipGroup(field.key, field.label),
        label: chipLabel(field.key, field.label),
        negate: NEGATED.has(field.key) || undefined,
      };
    case "size": {
      const n = Math.min(options.length, SIZE_MAX_STEPS);
      return { type: "seg", span: n <= 3 ? "half" : "wide" };
    }
    case "fillStyle":
      return { type: "seg", span: fitsHalfSeg(labels) ? "half" : "wide" };
    case "variant": {
      if (isBinaryVariant(field))
        return { type: "seg", span: fitsHalfSeg(labels) ? "half" : "wide" };
      if (isHueGridVariant(field))
        return { type: "select", swatch: true, grid: true };
      if (isSemanticColorVariant(field)) {
        return options.length <= 4
          ? { type: "seg", span: "wide", swatch: true }
          : { type: "select", swatch: true };
      }
      if (options.length <= 4 && fitsWideSeg(labels))
        return { type: "seg", span: fitsHalfSeg(labels) ? "half" : "wide" };
      return {
        type: "select",
        swatch: options.some((o) => VARIANT_SWATCH[o.value] != null),
      };
    }
    case "enum": {
      if (ON_OFF.has(field.key)) {
        return {
          type: "chip",
          group: "Options",
          label: field.label,
          onValue: "on",
          offValue: "off",
        };
      }
      if (field.key === "placement") return { type: "placement" };
      if (field.key === "staticColor") return { type: "swatch-seg" };
      const icons = ICON_SEG[field.key];
      if (icons && options.every((o) => icons[o.value] != null)) {
        return {
          type: "seg",
          span: options.length <= 4 ? "half" : "wide",
          icons,
        };
      }
      if (options.length >= 2 && options.length <= 4 && fitsWideSeg(labels)) {
        return { type: "seg", span: fitsHalfSeg(labels) ? "half" : "wide" };
      }
      return { type: "select" };
    }
    case "number": {
      if (field.key === "value")
        return {
          type: "slider-bound",
          minKey: "minValue",
          maxKey: "maxValue",
          stepKey: "step",
        };
      // 상한 있는 number — 슬라이더. 범위 · 단위는 catalog 계약 (`PropContract` min · max · step · unit).
      if (field.min != null && field.max != null) {
        return {
          type: "slider",
          min: field.min,
          max: field.max,
          step: field.step ?? 1,
          unit: field.unit,
        };
      }
      return { type: "stepper" };
    }
    // icon · binding · items-manager 는 `GenericField` 가 kind 로 고른다 — 폭은 전폭 (input 과 같음)
    default:
      return { type: "input" };
  }
}

/** size 옵션을 상한 (5) 까지 자른다 — 순서 척도의 앞 5단. */
export function sizeSegOptions<T extends { value: string; label: string }>(
  options: readonly T[],
): T[] {
  return options.slice(0, SIZE_MAX_STEPS);
}

/**
 * 연속한 반폭 항목 둘을 한 행으로 묶는다 — 전폭은 행 하나를 혼자 쓴다. Properties 본문 필드 (span
 * 판정) 와 ItemsManager 펼친 행 (boolean 스위치) 이 같은 격자 (`1fr 1fr 28px`) 라 규칙 하나.
 */
export function packHalfRows<T>(
  items: readonly T[],
  isHalf: (item: T) => boolean,
): T[][] {
  const rows: T[][] = [];
  for (const item of items) {
    const last = rows[rows.length - 1];
    if (isHalf(item) && last && last.length === 1 && isHalf(last[0]!)) {
      last.push(item);
    } else {
      rows.push([item]);
    }
  }
  return rows;
}
