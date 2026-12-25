/**
 * CSS Generator
 *
 * ComponentSpec에서 CSS 파일 내용 생성
 *
 * ADR-036 Phase 2-pre: Archetype별 base styles 분기
 * ADR-036 Phase 2a: Level 1 확장 (lineHeight, fontWeight, borderWidth 등)
 *
 * @packageDocumentation
 */

import type {
  ComponentSpec,
  ArchetypeId,
  SizeSpec,
  IndicatorSpec,
  ContainerStylesSchema,
} from "../types";
import type { ShadowTokenRef, TokenRef } from "../types/token.types";
import {
  tokenToCSSVar,
  tokenToCSSLength,
  borderWidthToCSS,
} from "./utils/tokenResolver";
import { controlPaddingCss, s2ControlPaddingY } from "./utils/controlPadding";
import {
  lengthPinVar,
  ruleLengthCss,
  ruleSizeLengthRef,
} from "./utils/ruleLength";
import { CHART_OTHERS_FALLBACK_TOKEN } from "../chart/budget";
import { CHART_REFERENCE_FALLBACK_TOKEN } from "../chart/marks/referenceLine";
import { deriveAutoDelegationVariables } from "../runtime/deriveAutoDelegationVariables";
// ADR-912 Δ7: layout token table 단일 source — generator-private layout 매핑 상수를 대체.
import { layoutTokenToCssLines, type LayoutToken } from "./layoutTokens";
import { catalogCompositionUsesVariantPaint } from "../../../shared/src/catalog/rule/compositionPaint";
import {
  CATALOG_TOKEN_VAR_PREFIX,
  withCatalogTokenVars,
} from "../tokens/catalogTokenVars";
export {
  CATALOG_TOKEN_VAR_PREFIX,
  withCatalogTokenVars,
} from "../tokens/catalogTokenVars";

// ─── variant 휴지 칠 한 줄 ────────────────────────────────────────────────────

type ColorKind = "background" | "text" | "border";

const COLOR_PROPS: Record<ColorKind, string> = {
  background: "background",
  text: "color",
  border: "border-color",
};

function emitColorLine(
  kind: ColorKind,
  tokenRef: string,
  indent: string = "  ",
): string {
  return `${indent}${COLOR_PROPS[kind]}: ${tokenRef};`;
}

// ─── Archetype별 base styles ────────────────────────────────────────────────

/** Button archetype's icon-only geometry, consumed by CSS and catalog box projection. */
export const BUTTON_ICON_ONLY_STYLES = { padding: 0, aspectRatio: 1 } as const;

export const ARCHETYPE_BASE_STYLES: Record<ArchetypeId, string[]> = {
  simple: [
    `    display: inline-flex;`,
    `    align-items: center;`,
    `    box-sizing: border-box;`,
  ],
  text: [
    `    display: block;`,
    `    width: 100%;`,
    `    box-sizing: border-box;`,
  ],
  // 레이아웃 컨테이너 (Section · Nav, 2026-09-17) — 그리고 ADR-223 (2026-09-18) 부터 archetype 미지정의
  //   기본값이기도 하다. 종전 미지정 기본값의 버튼 어법 (inline-flex · align/justify center · cursor pointer)
  //   을 물려받으면 사용자가 display:flex 로 바꿨을 때 DOM 만 가운데 정렬된다 (Skia 는 archetype 을 안
  //   읽어 flex-start). 배치는 inline style 이 정하고 CSS 는 상자 (padding · gap · height · 색) 만 준다.
  container: [
    `    display: block;`,
    `    box-sizing: border-box;`,
    `    font-family: var(--font-sans);`,
  ],
  button: [
    `    display: inline-flex;`,
    `    align-items: center;`,
    `    justify-content: center;`,
    `    width: fit-content;`,
    `    box-sizing: border-box;`,
    `    cursor: pointer;`,
    `    user-select: none;`,
    `    transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;`,
    `    font-family: var(--font-sans);`,
  ],
  "input-base": [
    `    display: flex;`,
    `    align-items: center;`,
    `    box-sizing: border-box;`,
    `    font-family: var(--font-sans);`,
  ],
  "toggle-indicator": [
    `    display: inline-flex;`,
    `    align-items: center;`,
    `    cursor: pointer;`,
    `    box-sizing: border-box;`,
    `    user-select: none;`,
  ],
  progress: [
    `    display: grid;`,
    `    grid-template-areas: "label value" "track track";`,
    `    grid-template-columns: 1fr auto;`,
    `    box-sizing: border-box;`,
    ``,
    `    .react-aria-Label { grid-area: label; }`,
    `    [slot="value"] { grid-area: value; }`,
    `    .bar { grid-area: track; }`,
  ],
  // S2 1.8.2 `Slider.tsx` (2026-11-18): the `field()` grid — the label container (label row · value
  //   text), then the field input (track · side value text). They take the `label` · `input` cells
  //   in order (one column on top, two at the side — the rule's `label-position` block), so no
  //   `grid-area`: a named area would hold the base rows on the Canvas (its lines are compiled
  //   from the top areas).
  slider: [
    `    display: grid;`,
    `    grid-template-areas: "label" "input";`,
    `    grid-template-columns: 1fr;`,
    `    box-sizing: border-box;`,
    ``,
    // S2 1.8.2 `Slider.tsx` (2026-11-18): the track is the row, its bar the SliderTrackBar node (its
    //   rule), the fill RAC's SliderFill in the bar (its rule), the thumb RAC's SliderThumb (here —
    //   its size per owner size from `generateSliderSizeMetrics`). Thumb colors = the SliderThumb
    //   rule's tree (the Canvas `slider_thumb`): `gray-25` (--bg) · 2px `gray-800` border (--fg),
    //   `gray-900` hovered · dragged, `disabled` border while disabled; no emphasized look (S2).
    `    .react-aria-SliderThumb {`,
    `      top: 50%;`,
    `      border-radius: var(--radius-full);`,
    `      background: var(--bg);`,
    `      border: 2px solid var(--fg);`,
    `      box-sizing: border-box;`,
    `    }`,
    `    .react-aria-SliderThumb:is([data-hovered], [data-dragging]) { border-color: var(--neutral-content-hover); }`,
    `    .react-aria-SliderThumb[data-disabled] { border-color: var(--border-disabled); }`,
  ],
  "tabs-indicator": [
    `    display: flex;`,
    `    position: relative;`,
    `    box-sizing: border-box;`,
  ],
  collection: [
    `    display: flex;`,
    `    flex-direction: column;`,
    `    box-sizing: border-box;`,
  ],
  overlay: [`    position: fixed;`, `    box-sizing: border-box;`],
  calendar: [`    display: grid;`, `    box-sizing: border-box;`],
  alert: [
    `    display: flex;`,
    `    flex-direction: column;`,
    `    align-items: flex-start;`,
    `    box-sizing: border-box;`,
    `    width: 100%;`,
    `    font-family: var(--font-sans);`,
  ],
};

/** `ArchetypeId` 판정 — 표의 키가 union 과 1:1 (Record 가 컴파일 강제). catalog `"default"` 는 미지정. */
export function isArchetypeId(value: string): value is ArchetypeId {
  return Object.prototype.hasOwnProperty.call(ARCHETYPE_BASE_STYLES, value);
}

// archetype 미지정 (catalog `"default"` · 잔존 spec 미선언) 의 base = `container` 와 같은 중립 상자
//   (ADR-223, 2026-09-18). 종전 버튼 어법 (inline-flex · align/justify center · cursor pointer ·
//   user-select none · transition) 은 Skia 가 읽지 않는 DOM 전용 채널이라 정렬 발산의 원천이었다.
//   DOM interaction 이 필요한 entry 는 `composition.rootSelectors["&"]` 에 명시한다 (Card · Tab).
const DEFAULT_BASE_STYLES = ARCHETYPE_BASE_STYLES.container;

/** archetype → base 선언. 미지정·비-ArchetypeId 문자열 (catalog `"default"`) 은 중립 상자. */
function archetypeBaseStyles(archetype: string | undefined): readonly string[] {
  return archetype && isArchetypeId(archetype)
    ? ARCHETYPE_BASE_STYLES[archetype]
    : DEFAULT_BASE_STYLES;
}

/**
 * ADR-141: composition 이 컨테이너 box (layout / composition.containerStyles /
 * containerVariants) 를 소유하는 "layout-composite" spec 인지 판정.
 *
 * true → variant CSS 블록 / sizes 의 height·padding emit 을 skip (자식 또는
 * containerVariants 가 색상·치수 관리).
 * false → staticSelectors / rootSelectors / animations 전용 composition
 * (예: Disclosure chevron, Link underline, DropZone drop-target) — layout-composite
 * 가 아니므로 variant 블록과 sizes height/padding 을 정상 emit.
 */
function compositionOwnsContainerBox<Props>(
  spec: ComponentSpec<Props>,
): boolean {
  return (
    !!spec.composition &&
    (!!spec.composition.layout ||
      !!spec.composition.containerStyles ||
      (!spec.composition.containerVariantsOverride &&
        containerVariantsStyleRoot(spec.composition.containerVariants)))
  );
}

/**
 * Whether container variant blocks style the root (AvatarGroup's start padding) — blocks that only
 * place children (`nested` — InlineAlert's title clear of its icon, 2026-10-13) leave the box to
 * the variant · size blocks. The Canvas reads the same judgement
 * (`catalogCompositionOwnsContainerBox` — shared `resolveCatalogRuleCanvasBox.ts`).
 */
function containerVariantsStyleRoot(variants: unknown): boolean {
  if (!variants || typeof variants !== "object") return false;
  return Object.values(variants as Record<string, unknown>).some(
    (axis) =>
      !!axis &&
      typeof axis === "object" &&
      Object.values(axis as Record<string, { styles?: object }>).some(
        (block) => !!block?.styles && Object.keys(block.styles).length > 0,
      ),
  );
}

/**
 * progress/slider archetype 의 sizes.height CSS emit 을 skip 할지 판정 (컨테이너 height=auto).
 *
 * - **progress**: 기존 동작 보존 — 전체 skip. ProgressBar/Meter 컨테이너 + Track/Value 모두
 *   progress archetype 이고, 이들의 sizes.height 는 컨테이너 전체 높이가 아니므로(컨테이너 grid
 *   행 합 / Track·Value 는 부모 grid 가 배치) 모두 skip 이 정상 (회귀 0 검증됨).
 * - **slider**: Slider(grid 컨테이너)와 SliderTrack(트랙 leaf)이 같은 archetype 이라 세분 필요.
 *   Slider 는 containerStyles.gridTemplateAreas(label/output/track) 보유 → 컨테이너 height
 *   skip(auto). SliderTrack 은 gridTemplateAreas 없음(display:grid 만) → grid track 행을
 *   채우려면 height(트랙 높이) 필요하므로 emit (skip 시 track 행 0px 회귀).
 */
function isTrackOwningGridContainer<Props>(
  spec: ComponentSpec<Props>,
): boolean {
  if (spec.archetype === "progress") return true; // 기존 동작 보존 (전체 skip)
  if (spec.archetype === "slider") {
    // Slider 컨테이너(gridTemplateAreas 보유)만 skip, SliderTrack leaf 는 height 유지.
    return !!spec.containerStyles?.gridTemplateAreas;
  }
  return false;
}

// ─── Main Generator ─────────────────────────────────────────────────────────

/**
 * ComponentSpec에서 CSS 파일 내용 생성
 */
export function generateCSS<Props>(
  spec: ComponentSpec<Props>,
  /**
   * ADR-297 Phase 3 — the variants' paint compiled from their condition trees (`generate-css.ts`
   * `variantPaintCssFor`) — every variant · state block of the sheet. Without it the sheet has no variant blocks.
   */
  _variantPaintCss?: readonly string[],
  /**
   * ADR-297 Phase 3b — the root's state styles compiled from `structure.stateStyles` (`generate-css.ts`
   * `stateStylesCssFor`): focus ring · disabled dim · pressed scale … in the tree order.
   */
  _stateStylesCss?: readonly string[],
  /**
   * ADR-297 후속 ⑤ — the variants' text color alone (`variantPaintCssFor(name, {color})`): a box the
   * composition owns paints no variant background · border (Phase 3 closure), but its tree's text color
   * is still the rule's — the Canvas paints it (an unselected Tab's S2 `neutral-subdued` label).
   */
  _variantColorCss?: readonly string[],
): string | null {
  // Container/Composite 컴포넌트: 수동 CSS가 구조 담당, Spec은 Skia용 — 상태 트리가 있으면 그 블록만
  //   (ADR-297 Phase 3g: 수동 sheet 의 selected · focus 규칙을 rule 트리로 옮긴 자리).
  if (spec.skipCSSGeneration) {
    // ADR-345: a skip rule's `rootSelectors` are emitted too — a type whose manual sheet moved into its rule
    //   states its root class' blocks there (the box itself — base · size blocks — stays the sheet's, so no base
    //   `display` · `font-family` lands on it). `staticSelectors` · `sizeSelectors` stay the sheet's (a Label's
    //   carry unresolved tokens).
    const rootRules = generateRootSelectorRules(spec);
    if (!_stateStylesCss?.length && rootRules.length === 0) return null;
    return (
      [
        `/* ============================================================`,
        ` * AUTO-GENERATED from catalog ${spec.name} — DO NOT EDIT MANUALLY`,
        ` * Source: packages/shared/src/catalog/generated/componentRulesTable.ts`,
        rootRules.length > 0
          ? ` * State styles · root selectors only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)`
          : ` * State styles only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)`,
        ` * ============================================================ */`,
        "",
        "@layer components {",
        "",
        ...(_stateStylesCss ?? []),
        ...(rootRules.length > 0 ? ["", ...rootRules] : []),
        "",
        "} /* @layer components */",
      ]
        .join("\n")
        // (a length ref — `scaledLengthRef(n)` — is its formula over the device variables, as in a generated sheet)
        .replace(/\{length\.[^{}]+\}/g, (ref) => ruleLengthCss(ref) ?? ref)
    );
  }

  const archetype = spec.archetype;

  const lines: string[] = [];

  {
    // 파일 헤더
    lines.push(
      `/* ============================================================`,
    );
    lines.push(
      ` * AUTO-GENERATED from catalog ${spec.name} — DO NOT EDIT MANUALLY`,
    );
    lines.push(
      ` * Source: packages/shared/src/catalog/generated/componentRulesTable.ts`,
    );
    lines.push(` * Archetype: ${archetype ?? "default"}`);
    lines.push(
      ` * ============================================================ */`,
    );
    lines.push("");
    lines.push("@layer components {");
    lines.push("");
  }

  // 기본 스타일
  lines.push(`.react-aria-${spec.name} {`);
  lines.push(...generateBaseStyles(spec));
  lines.push("}");
  lines.push("");

  // Variant 스타일 — 다음 경우 skip:
  // - Composite 컨테이너 — composition 이 layout/containerStyles/containerVariants 소유 (자식이 색상 관리)
  // - containerStyles 에 color 필드(background/text/border) 선언 (ADR-071 Menu 패턴 — 단일 variant 색상 SSOT)
  // - variants 없는 Spec (ADR-062 Field 계열)
  // - skipVariantCss:true (escape hatch, 현재 사용처 0)
  // ADR-083 Phase 1: Layout primitive only containerStyles(display/flex/width 등)는
  //   variants 색상을 여전히 emit — InlineAlert 5-variant 케이스 지원.
  const containerHasColors = !!(
    spec.containerStyles?.background ||
    spec.containerStyles?.text ||
    spec.containerStyles?.border
  );
  if (!containerHasColors && spec.variants != null && !spec.skipVariantCss) {
    if (
      catalogCompositionUsesVariantPaint(
        spec.composition,
        compositionOwnsContainerBox(spec),
      )
    ) {
      if (_variantPaintCss) lines.push(..._variantPaintCss);
    } else if (_variantColorCss) lines.push(..._variantColorCss);
  }

  // icon-only 지원 (archetype: button에만)
  if (spec.archetype === "button") {
    lines.push(`.react-aria-${spec.name}[data-icon-only] {`);
    lines.push(`  padding: ${BUTTON_ICON_ONLY_STYLES.padding};`);
    lines.push(`  aspect-ratio: ${BUTTON_ICON_ONLY_STYLES.aspectRatio};`);
    lines.push("}");
    lines.push("");
  }

  // ─── ADR-194: 차트 팔레트 CSS 변수 ───
  const chartVars = generateChartVariables(spec);
  if (chartVars.length > 0) {
    lines.push("");
    lines.push(...chartVars);
  }

  // Size 스타일
  // ADR-141: composition 이 컨테이너 box 를 소유할 때만 sizes 경로 height/padding skip.
  const ownsContainerBox = compositionOwnsContainerBox(spec);
  const hasContainerStylesOuter = !!spec.containerStyles;
  // progress/slider grid 컨테이너(ProgressBar/Meter/Slider): sizes.height 는 bar/track 행
  //   높이이며 grid 컨테이너 전체 height 가 아님 (컨테이너 = label 행 + gap + track 행, auto).
  //   컨테이너 height 로 emit 하면 DOM 이 8px 로 강제되어 selection bounds(32/42)와 불일치 →
  //   skip (height:auto). 단 트랙 leaf(SliderTrack/ProgressBarTrack — gridTemplateAreas 없음)는
  //   height(=트랙 높이)가 grid track 행을 차지해야 하므로 유지. 판정 = grid 컨테이너 여부
  //   (containerStyles.gridTemplateAreas 보유). specPresetResolver.TRACK_HEIGHT_ARCHETYPES 정합.
  const skipHeight =
    ownsContainerBox ||
    isTrackOwningGridContainer(spec) ||
    spec.containerStyles?.height != null;
  // ADR-071: containerStyles 에 padding/borderRadius/gap/border 정의 시 sizes 경로 skip (이중 emit 방지)
  const skipPaddingOuter =
    ownsContainerBox || containerDeclaresPadding(spec.containerStyles);
  const skipBorderRadiusOuter =
    hasContainerStylesOuter && spec.containerStyles?.borderRadius != null;
  const skipGapOuter =
    hasContainerStylesOuter && spec.containerStyles?.gap != null;
  const skipBorderWidthOuter =
    hasContainerStylesOuter && spec.containerStyles?.border != null;
  // size 가 defaultSize 하나뿐이면 per-size 블록은 base 의 `/* Default size */` 와 선언이 같다
  //   (skip 기준 동일) — 중복 emit 을 생략한다. DOM 은 `data-size` 를 항상 붙이지만 base 가 같은
  //   값을 이미 실으므로 computed style 은 불변 (2026-09-18, 팔레트 전수 digest 오라클로 확인).
  const sizeEntries = Object.entries(spec.sizes);
  const singleDefaultSize =
    sizeEntries.length === 1 && sizeEntries[0][0] === spec.defaultSize;
  for (const [sizeName, sizeSpec] of sizeEntries) {
    if (singleDefaultSize) break;
    lines.push(`.react-aria-${spec.name}[data-size="${sizeName}"] {`);
    lines.push(
      ...generateSizeStyles(sizeSpec, {
        iconPin: iconPinVar(spec.name, sizeName),
        lengthPin: (key) => lengthPinVar(spec.name, key, sizeName),
        skipHeight,
        skipPadding: skipPaddingOuter,
        skipBorderRadius: skipBorderRadiusOuter,
        skipGap: skipGapOuter,
        skipBorderWidth: skipBorderWidthOuter,
      }),
    );
    lines.push("}");
    lines.push("");
  }

  // 상태 스타일 — ADR-297 Phase 3b: rule 의 상태 트리를 compile 한 블록 (트리가 없는 rule 은 상태 블록 없음 —
  //   ADR-258 skipStateStyles 의 rule 은 rootSelectors 가 정본).
  if (_stateStylesCss) lines.push(..._stateStylesCss);

  // ─── Phase 3a: Tier 2 Composite CSS (CompositionSpec) ───
  if (spec.composition) {
    lines.push("");
    lines.push(`/* ── Tier 2: Composite Delegation ── */`);
    lines.push("");
    lines.push(...generateCompositionCSS(spec));
  }

  // ─── ADR-059 B5: Indicator Mode ───
  if (spec.indicatorMode) {
    lines.push("");
    lines.push(`/* ── Indicator Mode ── */`);
    lines.push(...generateIndicatorModeCSS(spec));
  }

  // ─── Phase 3b: @media 공통 패턴 ───
  lines.push("");
  lines.push(...generateMediaQueries(spec));

  // ─── Phase 4-infra2: Static selectors (@layer 내부, size selector 앞) ───
  const staticRules = generateStaticSelectorRules(spec);
  if (staticRules.length > 0) {
    lines.push("");
    lines.push(...staticRules);
  }

  // ─── Phase 4-infra2 0-D.9: Size selectors (@layer 내부) ───
  const sizeSelectorRules = generateSizeSelectorRules(spec);
  if (sizeSelectorRules.length > 0) {
    lines.push("");
    lines.push(...sizeSelectorRules);
  }

  // ─── ADR-912: slider archetype size별 thumb 크기 (Skia 동일 값 source) ───
  //   size.indicator.thumbSize 에서 생성 — `.react-aria-SliderThumb` width/height = thumbSize.
  //   (트랙 높이는 SliderTrack rule 의 size — ADR-256 Phase 7c 부터 트랙 · 채움이 각자 노드.)
  const sliderSizeRules = generateSliderSizeMetrics(spec);
  if (sliderSizeRules.length > 0) {
    lines.push("");
    lines.push(...sliderSizeRules);
  }

  // ─── Phase 4.5a 0-D.10: Root selectors (@layer 내부) ───
  const rootSelectorRules = generateRootSelectorRules(spec);
  if (rootSelectorRules.length > 0) {
    lines.push("");
    lines.push(...rootSelectorRules);
  }

  lines.push("");
  lines.push("} /* @layer components */");

  // ─── Phase 4-infra: Animation at-rules (@layer 바깥) ───
  const atRules = generateAnimationAtRules(spec);
  if (atRules.length > 0) {
    lines.push("");
    lines.push(...atRules);
  }

  // ADR-295 후속: a length ref in a rule's CSS string (`scaled(n)` → `{length.size.unit*n/1}` — a `.bar`
  //   thickness, a ColorArea side) is its formula over the device variables.
  let css = withCatalogTokenVars(
    lines
      .join("\n")
      .replace(/\{length\.[^{}]+\}/g, (ref) => ruleLengthCss(ref) ?? ref),
  );
  for (const [part, aliases] of Object.entries(spec.partAliases ?? {}))
    css = withPartAliases(css, part, aliases);
  // ADR-253: a spec that also styles another RAC class as its root (`classAliases`).
  if (!spec.classAliases?.length) return css;
  const root = `.react-aria-${spec.name}`;
  const aliased = `:is(${[root, ...spec.classAliases.map((alias) => `.react-aria-${alias}`)].join(", ")})`;
  return css.replace(
    new RegExp(`${root.replace(/[.]/g, "\\.")}(?![\\w-])`, "g"),
    aliased,
  );
}

export function catalogTokenVarName(chromeName: string): string {
  return `${CATALOG_TOKEN_VAR_PREFIX}${chromeName.replace(/^--/, "")}`;
}

/**
 * ADR-259 Phase 3 — every `.react-aria-{part}` selector of a sheet also matches the aliases
 * (`partAliases`): `:is(.part, .alias)`, or the aliases appended where the token already sits in a
 * selector list (`:not(…)` · `:is(…)` · `:where(…)`).
 */
function withPartAliases(
  css: string,
  part: string,
  aliases: readonly string[],
): string {
  const token = `.react-aria-${part}`;
  const all = [token, ...aliases.map((alias) => `.react-aria-${alias}`)];
  const pattern = new RegExp(`${token.replace(/[.]/g, "\\.")}(?![\\w-])`, "g");
  return css.replace(pattern, (_match, offset: number) => {
    // The innermost open parenthesis in this selector (back to the last `{` · `}` · `;`).
    let depth = 0;
    for (let i = offset - 1; i >= 0; i--) {
      const char = css[i];
      if (char === "{" || char === "}" || char === ";") break;
      if (char === ")") depth++;
      else if (char === "(") {
        if (depth > 0) depth--;
        else
          return /:(not|is|where)$/.test(css.slice(Math.max(0, i - 6), i))
            ? all.join(", ")
            : `:is(${all.join(", ")})`;
      }
    }
    return `:is(${all.join(", ")})`;
  });
}

// ─── Base Styles (Archetype 분기) ───────────────────────────────────────────

// Composite layout → CSS display 매핑은 ADR-912 Δ7 로 `./layoutTokens` 단일 source 로 이전.
//   `layoutTokenToCssLines(token)` 가 과거 generator-private 배열과 byte 동일한 라인 생성.

function generateBaseStyles<Props>(spec: ComponentSpec<Props>): string[] {
  const archetype = spec.archetype;

  // Composite는 composition.layout에서 base styles 파생
  // ADR-059 v2 Pre-Phase 0-D.5: layout 생략 시 archetype base fallback
  let baseStyles: string[];
  if (spec.composition) {
    if (spec.composition.layout) {
      baseStyles = layoutTokenToCssLines(
        spec.composition.layout as LayoutToken,
      );
    } else {
      baseStyles = [...archetypeBaseStyles(archetype)];
    }
    // ADR-059 v2 Pre-Phase 0-D.3: containerStyles 병합
    if (spec.composition.containerStyles) {
      for (const [prop, value] of Object.entries(
        spec.composition.containerStyles,
      )) {
        baseStyles.push(`    ${prop}: ${value};`);
      }
    }
  } else {
    baseStyles = [...archetypeBaseStyles(archetype)];
  }

  const defaultVariant =
    spec.variants != null && spec.defaultVariant != null
      ? spec.variants[spec.defaultVariant]
      : undefined;
  const defaultSize = spec.sizes[spec.defaultSize];

  const lines = [`  /* Base styles — archetype: ${archetype ?? "default"} */`];
  lines.push(...baseStyles);

  // ADR-071 S3 + ADR-083 Phase 1: containerStyles 에 color 필드(background/text/border)
  //   선언 시 defaultVariant 색상 주입 skip (ADR-071 Menu 패턴). Layout primitive only
  //   containerStyles (display/flex/width 등) 는 defaultVariant 색상 emit 보장.
  const baseContainerHasColors = !!(
    spec.containerStyles?.background ||
    spec.containerStyles?.text ||
    spec.containerStyles?.border
  );
  if (spec.containerStyles) {
    lines.push("");
    lines.push("  /* Container styles (ADR-071 + ADR-083 Phase 1) */");
    lines.push(...emitContainerStyles(spec.containerStyles));
  }
  if (
    !baseContainerHasColors &&
    defaultVariant &&
    catalogCompositionUsesVariantPaint(
      spec.composition,
      compositionOwnsContainerBox(spec),
    )
  ) {
    // default variant 휴지 칠 — Composite 컨테이너는 자식이 관리하므로 skip
    lines.push("");
    lines.push("  /* Default variant */");
    // toggle-indicator: the variant background is the indicator box's (Skia — Checkbox · Radio box,
    //   the DOM's `partStateStyles` rest), as the border below — the container paints none (ADR-297 후속 ②:
    //   a white box behind the whole Checkbox in the Preview only).
    //   A rule without a resting background (Keyboard · Step …) writes none — `tokenToCSSVar`
    //   would turn the missing value into the string "undefined".
    if (spec.archetype !== "toggle-indicator" && defaultVariant.background)
      lines.push(
        emitColorLine(
          "background",
          tokenToCSSVar(defaultVariant.background as TokenRef),
        ),
      );
    lines.push(emitColorLine("text", tokenToCSSVar(defaultVariant.text)));
    // toggle-indicator: border 는 indicator box 전용(Skia) → 컨테이너는 border: none(ADR-142 B2).
    const omitContainerBorder = spec.archetype === "toggle-indicator";
    if (defaultVariant.border && !omitContainerBorder) {
      // ADR-227 P3: 숫자 → px · `{border.width.*}` → var · 미지정 → thin 변수 (종전 `?? 1`)
      const bw = borderWidthToCSS(defaultSize?.borderWidth);
      if (spec.defaultBorderColorOnly) {
        lines.push(
          emitColorLine("border", tokenToCSSVar(defaultVariant.border)),
        );
      } else {
        lines.push(
          `  border: ${bw} ${defaultVariant.borderStyle ?? "solid"} ${tokenToCSSVar(defaultVariant.border)};`,
        );
      }
    } else {
      lines.push("  border: none;");
    }
  }

  // default size 속성 (있으면)
  if (defaultSize) {
    // ADR-141: composition 이 컨테이너 box 를 소유할 때만 skip (위 per-size 블록과 동일 기준).
    const ownsContainerBox = compositionOwnsContainerBox(spec);
    const hasContainerStyles = !!spec.containerStyles;
    // per-size 블록(skipHeight)과 동일 기준 — grid 컨테이너만 height skip(컨테이너 auto),
    //   트랙 leaf(SliderTrack/ProgressBarTrack)는 height 유지(track 행 높이).
    const skipDefaultHeight =
      ownsContainerBox ||
      isTrackOwningGridContainer(spec) ||
      spec.containerStyles?.height != null;
    // ADR-071: containerStyles 에 padding/borderRadius/gap/border 정의 시 sizes 경로 skip (이중 emit 방지)
    const skipPadding =
      ownsContainerBox || containerDeclaresPadding(spec.containerStyles);
    const skipBorderRadius =
      hasContainerStyles && spec.containerStyles?.borderRadius != null;
    const skipGap = hasContainerStyles && spec.containerStyles?.gap != null;
    const skipBorderWidth =
      hasContainerStyles && spec.containerStyles?.border != null;
    lines.push("");
    lines.push("  /* Default size */");
    lines.push(
      ...generateSizeStyles(defaultSize, {
        // (S2 `Text` — `inheritsFont`: no font of its own; a record without a size takes its parent's.)
        skipFont: spec.inheritsFont,
        iconPin: iconPinVar(spec.name, spec.defaultSize),
        lengthPin: (key) => lengthPinVar(spec.name, key, spec.defaultSize!),
        skipHeight: skipDefaultHeight,
        skipPadding,
        skipBorderRadius,
        skipGap,
        skipBorderWidth,
      }),
    );
  }

  return lines;
}

// ─── ADR-071: containerStyles emit 헬퍼 ─────────────────────────────────────

/**
 * `ContainerStylesSchema` 를 CSS line 배열로 변환.
 * TokenRef(`{...}`) 는 tokenToCSSVar 경유, CSS 값은 그대로 emit.
 * border 는 borderWidth(기본 1) + color 조합.
 */
export function emitContainerStyles(c: ContainerStylesSchema): string[] {
  const lines: string[] = [];

  if (c.background) lines.push(`  background: ${tokenToCSSVar(c.background)};`);
  if (c.text) lines.push(`  color: ${tokenToCSSVar(c.text)};`);
  if (c.border) {
    const bw = borderWidthToCSS(c.borderWidth);
    lines.push(`  border: ${bw} solid ${tokenToCSSVar(c.border)};`);
  }
  if (c.borderRadius != null) {
    const v =
      typeof c.borderRadius === "string" && c.borderRadius.startsWith("{")
        ? tokenToCSSVar(c.borderRadius as TokenRef)
        : c.borderRadius;
    lines.push(`  border-radius: ${v};`);
  }
  if (c.padding != null) {
    const v =
      // (a length ref stays for the sheet's `ruleLengthCss` pass — it is not a token name)
      typeof c.padding === "string" &&
      c.padding.startsWith("{") &&
      !c.padding.startsWith("{length.")
        ? tokenToCSSVar(c.padding as TokenRef)
        : c.padding;
    lines.push(`  padding: ${v};`);
  }
  if (c.gap != null) {
    const v =
      typeof c.gap === "string" &&
      c.gap.startsWith("{") &&
      !c.gap.startsWith("{length.")
        ? tokenToCSSVar(c.gap as TokenRef)
        : c.gap;
    lines.push(`  gap: ${v};`);
  }
  // 컨테이너 root elevation — states / indicatorMode 와 동일하게 토큰 해석을 거친다
  //   (ADR-166 Phase 2). `{shadow.md}` → `var(--shadow-md)`, raw CSS 는 그대로 통과.
  if (c.boxShadow) {
    lines.push(`  box-shadow: ${resolveBoxShadow(c.boxShadow)};`);
  }
  if (c.width) lines.push(`  width: ${c.width};`);
  if (c.height) lines.push(`  height: ${c.height};`);
  if (c.maxWidth) lines.push(`  max-width: ${c.maxWidth};`);
  if (c.minWidth) lines.push(`  min-width: ${c.minWidth};`);
  if (c.aspectRatio) lines.push(`  aspect-ratio: ${c.aspectRatio};`);
  // (`minHeight: 0` is a value — a flex child's `min-height: auto` floor off, TabPanel 7f76a6ee8.)
  if (c.minHeight !== undefined && c.minHeight !== null && c.minHeight !== "")
    lines.push(
      `  min-height: ${typeof c.minHeight === "number" ? `${c.minHeight}px` : c.minHeight};`,
    );
  if (c.maxHeight) lines.push(`  max-height: ${c.maxHeight};`);
  if (c.overflow) lines.push(`  overflow: ${c.overflow};`);
  if (c.outline) lines.push(`  outline: ${c.outline};`);

  // ADR-078: layout primitive override — archetype base 의 display/flex-direction 을 override.
  //   containerStyles 이 우선이어야 Spec SSOT 관점에서 display/direction 선언이 명시적.
  if (c.display) lines.push(`  display: ${c.display};`);
  if (c.flexDirection) lines.push(`  flex-direction: ${c.flexDirection};`);
  if (c.flexShrink != null) lines.push(`  flex-shrink: ${c.flexShrink};`);
  // ADR-084: flex-wrap override — Breadcrumbs 등 수평 레이아웃의 줄바꿈 제어.
  if (c.flexWrap) lines.push(`  flex-wrap: ${c.flexWrap};`);
  // ADR-079: align-items / justify-content override — archetype base 의 교차축/주축 정렬 override.
  if (c.alignItems) lines.push(`  align-items: ${c.alignItems};`);
  if (c.alignSelf) lines.push(`  align-self: ${c.alignSelf};`);
  if (c.justifyContent) lines.push(`  justify-content: ${c.justifyContent};`);
  // ADR-085: grid-template override — `display: grid` 동반 시 트랙/영역 정의.
  //   Meter/ProgressBar 등이 legacy composition.containerStyles 에 수동 emit 하던 값을
  //   정식 containerStyles 로 이관해 CSS/Skia/Taffy 3경로 SSOT 확보.
  if (c.gridTemplateAreas)
    lines.push(`  grid-template-areas: ${c.gridTemplateAreas};`);
  if (c.gridTemplateColumns)
    lines.push(`  grid-template-columns: ${c.gridTemplateColumns};`);
  if (c.gridTemplateRows)
    lines.push(`  grid-template-rows: ${c.gridTemplateRows};`);
  // ADR-089: position — 자식 absolute 배치 기준 형성. SliderTrack position:relative 리프팅.
  if (c.position) lines.push(`  position: ${c.position};`);
  // An inline-level root's place on its line (Button `middle`) — the engine reads the same value.
  if (c.verticalAlign) lines.push(`  vertical-align: ${c.verticalAlign};`);

  // Every other declared key, as written (a `{token}` as its variable, a custom property as is):
  // a rule value has no consumer that may drop it. **Why (2026-11-13)**: this list used to end
  // here, and a key without a line above vanished from the DOM only — SideNav `min-width: 160px`,
  // Toast padding, ActionButton `border-style: none` …
  for (const [key, value] of Object.entries(c)) {
    if (CONTAINER_STYLE_LINE_KEYS.has(key) || value == null || value === "")
      continue;
    const text = String(value);
    lines.push(
      // (A length ref — `scaledLengthRef(n)` — stays for the sheet's `ruleLengthCss` pass: its device formula.)
      `  ${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`)}: ${text.startsWith("{") && !text.startsWith("{length.") ? tokenToCSSVar(text as TokenRef) : text};`,
    );
  }

  return lines;
}

/**
 * The container box declares its padding — the shorthand or a side (SideNavHeader `paddingLeft` ·
 * Toast's four sides): the size axis then writes none, as the Canvas rule box keeps a declared
 * side over the size's (`resolveCatalogRuleCanvasBox`). **Why (2026-11-13)**: only the shorthand
 * counted, so the size block's `padding: 0px 0px` overrode a declared side in the DOM alone.
 */
function containerDeclaresPadding(
  c: ContainerStylesSchema | undefined,
): boolean {
  return (
    c != null &&
    (
      [
        "padding",
        "paddingTop",
        "paddingRight",
        "paddingBottom",
        "paddingLeft",
      ] as const
    ).some((key) => (c as Record<string, unknown>)[key] != null)
  );
}

/**
 * Keys `emitContainerStyles` writes a line of its own for — or folds into another (`borderWidth`
 * into the `border` shorthand; without one the size axis owns the width).
 */
const CONTAINER_STYLE_LINE_KEYS: ReadonlySet<string> = new Set([
  "background",
  "text",
  "border",
  "borderWidth",
  "borderRadius",
  "padding",
  "gap",
  "boxShadow",
  "width",
  "height",
  "maxWidth",
  "minWidth",
  "aspectRatio",
  "minHeight",
  "maxHeight",
  "overflow",
  "outline",
  "display",
  "flexDirection",
  "flexShrink",
  "flexWrap",
  "alignItems",
  "alignSelf",
  "justifyContent",
  "gridTemplateAreas",
  "gridTemplateColumns",
  "gridTemplateRows",
  "position",
  "verticalAlign",
]);

// ─── Size Styles (Level 1 확장) ─────────────────────────────────────────────

/**
 * ADR-295 Phase 3 — S2 control 상자의 위아래 padding. 높이가 `{size.height.<S>}` 인 상자 (minHeight 토큰 ·
 * 글자 · 행간 토큰 · 숫자 paddingY) 는 S2 처럼 글자를 높이 가운데에 둔다: padding = (높이 − 글자 × 행간 −
 * 테두리 × 2) / 2. DOM 은 그 식을 변수로 내서 기기 벌 (터치 40 = 22 + 8 × 2 + 2) 과 빌더 root 고정값 (295 전
 * 4px — Decision 8) 에서 각자 풀리고, Canvas 정의는 같은 식을 설치된 맵에서 푼다 (`s2ControlPaddingY`). rule
 * 의 숫자 paddingY 는 desktop 결과다 — 숫자를 읽는 소비자 (부품 상자 · 패널) 를 위해 남기고, 식과 갈리면 생성을
 * 멈춘다 (숫자를 손으로 고치고 식을 잊는 drift).
 */
/**
 * ADR-295 Phase 3b — a component's icon pin variable (`--catalog-token-date-range-picker-icon-size-M`):
 * nothing declares it now (ADR-305 — the Builder document no longer loads generated sheets; its widget
 * copy has the resolved px), so the Preview · Publish read the step fallback.
 */
export function iconPinVar(component: string, size: string): string {
  const name = component.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return `--catalog-token-${name}-icon-size-${size}`;
}

/**
 * ADR-295 Phase 3c-3 — a size block's length as CSS: a relative form (`ofHeight` · `em` — the rule's length
 * ref) is its formula over the device variables behind the component's pin, a number its px.
 */
export function sizeLengthCss(
  size: SizeSpec,
  key: string,
  pin?: (key: string) => string,
): string {
  const ref = size.lengthRefs?.[key];
  const css = ref ? ruleLengthCss(ref) : undefined;
  if (!css)
    return plainLengthCss((size as unknown as Record<string, unknown>)[key]);
  return pin ? `var(${pin(key)}, ${css})` : css;
}

/**
 * A size length that is not a relative form: px for a number, a spacing step (`{spacing.md}` — ADR-345, a row's
 * padding that follows the theme's spacing axis as the manual sheet's `var(--spacing-md)` did) as its variable.
 */
function plainLengthCss(value: unknown): string {
  return typeof value === "string" && /^\{spacing\.[\w-]+\}$/.test(value)
    ? tokenToCSSVar(value as TokenRef)
    : `${value}px`;
}

/** A size block's vertical padding: a length ref is its device formula (as the horizontal one), else its px. */
function paddingYCss(size: SizeSpec, pin?: (key: string) => string): string {
  return sizeLengthCss(size, "paddingY", pin);
}

function controlPaddingBlock(size: SizeSpec): string | undefined {
  const desktop = s2ControlPaddingY(size);
  if (desktop === undefined) return undefined;
  // (ADR-345 §3.1 — a design system set's sizes state `center` (`controlPaddingY`): the formula is the
  //   value, and their number is not compared — only the default set's inferred number is.)
  if (size.controlPaddingY === undefined && desktop !== size.paddingY)
    throw new Error(
      `ADR-295 control padding drift: ${size.minHeight} paddingY ${size.paddingY} ≠ ${desktop} (height − line − border×2) / 2`,
    );
  return controlPaddingCss(size, borderWidthToCSS(size.borderWidth));
}

function generateSizeStyles(
  size: SizeSpec,
  options?: {
    skipHeight?: boolean;
    skipPadding?: boolean;
    skipBorderRadius?: boolean;
    skipGap?: boolean;
    skipBorderWidth?: boolean;
    /** No font size · line height (a rule's `inheritsFont` base block). */
    skipFont?: boolean;
    /** ADR-295 Phase 3b: the per-component pin of a `{size.icon.<S>}` icon (`iconPinVar`). */
    iconPin?: string;
    /** ADR-295 Phase 3c-3: the per-component pin of a relative padding · gap (`lengthPinVar`). */
    lengthPin?: (key: string) => string;
  },
): string[] {
  const lines: string[] = [];

  // height — Composite 컨테이너는 자식이 높이를 결정하므로 skip
  if (!options?.skipHeight) {
    // (ADR-295 후속: a `scaled(n)` height is its device formula — `sizeLengthCss`.)
    const heightValue =
      typeof size.height === "number" && size.height > 0
        ? sizeLengthCss(size, "height")
        : "auto";
    lines.push(`  height: ${heightValue};`);
  }

  // padding — Composite 컨테이너는 자식이 패딩을 관리하므로 skip
  if (options?.skipPadding) {
    // padding 출력 건너뜀 — 아래 padding 블록 대신 여기서 조기 분기
  } else if (
    size.paddingLeft !== undefined ||
    size.paddingRight !== undefined
  ) {
    // padding (비대칭 지원)
    const pl =
      size.paddingLeft !== undefined
        ? `${size.paddingLeft}px`
        : sizeLengthCss(size, "paddingX", options?.lengthPin);
    const pr =
      size.paddingRight !== undefined
        ? `${size.paddingRight}px`
        : sizeLengthCss(size, "paddingX", options?.lengthPin);
    // (ADR-345 §3.1 — a set's stated centring takes this path too; the default set keeps its numbers.)
    const y =
      (size.controlPaddingY === "center" && controlPaddingBlock(size)) ||
      paddingYCss(size, options?.lengthPin);
    lines.push(`  padding: ${y} ${pr} ${y} ${pl};`);
  } else {
    const block = controlPaddingBlock(size);
    lines.push(
      `  padding: ${block ?? paddingYCss(size, options?.lengthPin)} ${sizeLengthCss(size, "paddingX", options?.lengthPin)};`,
    );
  }

  // font-size — a size without one (Avatar · Meter fill …) declares none, not an empty `font-size: ;`
  //   (2026-11-09 — `generate-css.ts` fills a missing field with "").
  if (size.fontSize && !options?.skipFont)
    lines.push(`  font-size: ${tokenToCSSVar(size.fontSize)};`);

  // border-radius — ADR-071: containerStyles.borderRadius 존재 시 skip (이중 emit 방지)
  if (!options?.skipBorderRadius) {
    // (A px number — 2026-10-30 field box S 7 · M 8 · L 9 · XL 10 — carries its unit.)
    const radiusValue =
      typeof size.borderRadius === "number" && size.borderRadius !== 0
        ? `${size.borderRadius}px`
        : tokenToCSSVar(size.borderRadius);
    // (ADR-348 — a size that states none writes no empty `border-radius: ;`, a declaration the browser drops)
    if (radiusValue)
      lines.push(
        `  border-radius: ${radiusValue === "0" ? "0" : radiusValue};`,
      );
  }

  // ─── Phase 2a Level 1 확장 필드 ───

  // line-height
  if (size.lineHeight !== undefined && !options?.skipFont) {
    if (typeof size.lineHeight === "number") {
      // (a set's line stated as a device length — a Token chip's — is its formula)
      lines.push(`  line-height: ${sizeLengthCss(size, "lineHeight")};`);
    } else {
      lines.push(`  line-height: ${tokenToCSSVar(size.lineHeight)};`);
    }
  }

  // font-weight
  if (size.fontWeight !== undefined) {
    lines.push(`  font-weight: ${size.fontWeight};`);
  }

  // letter-spacing
  if (size.letterSpacing !== undefined) {
    lines.push(`  letter-spacing: ${size.letterSpacing}px;`);
  }

  // border-width — ADR-071: containerStyles.border 존재 시 skip (border shorthand 이중 emit 방지)
  if (size.borderWidth !== undefined && !options?.skipBorderWidth) {
    lines.push(`  border-width: ${borderWidthToCSS(size.borderWidth)};`);
  }

  if (size.width !== undefined) {
    lines.push(`  width: ${sizeLengthCss(size, "width")};`);
  }

  // min-width / min-height
  if (size.minWidth !== undefined) {
    // ADR-295 Phase 3c-2: `{size.bar.min-width}` → `var(--catalog-token-size-bar-min-width)` (기기 두 벌).
    lines.push(
      `  min-width: ${typeof size.minWidth === "number" ? sizeLengthCss(size, "minWidth") : tokenToCSSVar(size.minWidth)};`,
    );
  }
  if (size.minHeight !== undefined) {
    // ADR-295 Phase 3: `{size.height.<S>}` → `var(--catalog-token-size-height-<S>)` (기기 두 벌).
    lines.push(
      `  min-height: ${typeof size.minHeight === "number" ? sizeLengthCss(size, "minHeight") : tokenToCSSVar(size.minHeight)};`,
    );
  }
  if (size.maxWidth !== undefined) {
    lines.push(`  max-width: ${sizeLengthCss(size, "maxWidth")};`);
  }

  // gap — ADR-071: containerStyles.gap 존재 시 skip (이중 emit 방지)
  // (ADR-345 §4.2 — a declared 0 is written for a set's replaced rule; the default set skips it.)
  if ((size.gap || size.declared?.has("gap")) && !options?.skipGap) {
    lines.push(`  gap: ${sizeLengthCss(size, "gap", options?.lengthPin)};`);
  }

  // column-gap — ADR-088: `gap` shorthand 뒤에 emit 하여 column 축만 override.
  //   row-gap 과 column-gap 이 다른 값을 가져야 하는 경우 (예: Slider — row 4 / column 16~20).
  if (size.columnGap != null) {
    lines.push(
      `  column-gap: ${sizeLengthCss(size, "columnGap", options?.lengthPin)};`,
    );
  }

  // icon-size (CSS 변수로 출력)
  if (typeof size.iconSize === "string") {
    // ADR-295 Phase 3b: an S2 icon step (`{size.icon.<S>}` — the device variable), behind the
    //   component's own pin: nothing declares the pin (ADR-305 — the Builder document no longer reads
    //   this sheet), so the step is the value.
    //   (Phase 3c: a line-height ref — S2 `1lh` — is the font × the ratio, `tokenToCSSLength`.)
    const step = tokenToCSSLength(size.iconSize as TokenRef);
    lines.push(
      `  --icon-size: ${options?.iconPin ? `var(${options.iconPin}, ${step})` : step};`,
    );
  } else if (size.iconSize !== undefined) {
    // (ADR-295 후속: a `scaled(n)` icon side is its device formula.)
    lines.push(`  --icon-size: ${sizeLengthCss(size, "iconSize")};`);
  }

  // icon-gap (CSS 변수로 출력)
  if (size.iconGap !== undefined) {
    lines.push(
      `  --icon-gap: ${sizeLengthCss(size, "iconGap", options?.lengthPin)};`,
    );
  }

  return lines;
}

// ─── Chart Variables (ADR-194) ───────────────────────────────────────────────

/**
 * 차트 팔레트를 CSS custom property 로 낸다.
 *
 * DOM 렌더러는 `var(--chart-series-N)` 을 읽고 Skia 는 같은 `rule.chart` 를 토큰으로
 * 해소한다 — scene 에는 인덱스만 실려 있으므로 두 경로가 같은 표를 각자 푼다.
 * 1-based 번호를 쓰는 이유는 shadcn 의 `--chart-1..5` 관례와 맞추기 위해서다.
 */
function generateChartVariables<Props>(spec: ComponentSpec<Props>): string[] {
  const chart = spec.chart;
  if (!chart) return [];

  const lines: string[] = [`.react-aria-${spec.name} {`];
  chart.series.forEach((token, index) => {
    lines.push(
      `  --chart-series-${index + 1}: ${tokenToCSSVar(token as TokenRef)};`,
    );
  });
  lines.push(`  --chart-axis: ${tokenToCSSVar(chart.axis as TokenRef)};`);
  lines.push(`  --chart-grid: ${tokenToCSSVar(chart.grid as TokenRef)};`);
  // ADR-211 — others 범주 토큰 (Skia 는 `chart.others` 를 같은 자리에서 읽는다).
  lines.push(
    `  --chart-others: ${tokenToCSSVar((chart.others ?? CHART_OTHERS_FALLBACK_TOKEN) as TokenRef)};`,
  );
  // ADR-217 — 기준선 토큰 (Skia 는 `chart.reference` 를 같은 자리에서 읽는다).
  lines.push(
    `  --chart-reference: ${tokenToCSSVar((chart.reference ?? CHART_REFERENCE_FALLBACK_TOKEN) as TokenRef)};`,
  );
  // ADR-306 — paint 역할 (Skia 는 `chartPaintToken` 으로 같은 rule 키를 읽는다). rule 이 paint 를
  //   선언할 때만 낸다 (미보유 rule 의 CSS diff 0).
  for (const [role, token] of Object.entries(chart.paint ?? {}))
    lines.push(`  --chart-paint-${role}: ${tokenToCSSVar(token as TokenRef)};`);
  if (chart.strokeWidth !== undefined) {
    lines.push(`  --chart-stroke-width: ${chart.strokeWidth}px;`);
  }
  if (chart.tooltipBackground) {
    lines.push(
      `  --chart-tooltip-bg: ${tokenToCSSVar(chart.tooltipBackground as TokenRef)};`,
    );
  }
  if (chart.tooltipBorder) {
    lines.push(
      `  --chart-tooltip-border: ${tokenToCSSVar(chart.tooltipBorder as TokenRef)};`,
    );
  }
  // ADR-215 — 대안 팔레트: `[data-palette="id"]` 가 같은 `--chart-series-N` 을 덮는다.
  //   DOM 은 `data-palette` 속성만 바꾸고, Skia 는 `resolveChartPalette` 로 같은 배열을 읽는다.
  const paletteBlocks: string[] = [];
  for (const [id, tokens] of Object.entries(chart.palettes ?? {})) {
    paletteBlocks.push(
      `.react-aria-${spec.name}[data-palette="${id}"] {`,
      ...tokens.map(
        (token, index) =>
          `  --chart-series-${index + 1}: ${tokenToCSSVar(token as TokenRef)};`,
      ),
      "}",
      "",
    );
  }
  if (chart.tooltipText) {
    lines.push(
      `  --chart-tooltip-text: ${tokenToCSSVar(chart.tooltipText as TokenRef)};`,
    );
  }
  // S2 §4.1 — 툴팁 모양 (S2 Tooltip 값). length ref 는 시트 끝의 `ruleLengthCss` 치환이, `--radius-*` ·
  //   `--text-*` 는 `withCatalogTokenVars` 가 사용자 컴포넌트 변수로 바꾼다.
  if (chart.tooltipRadius)
    lines.push(
      `  --chart-tooltip-radius: ${tokenToCSSVar(chart.tooltipRadius as TokenRef)};`,
    );
  if (chart.tooltipPaddingX && chart.tooltipPaddingY)
    lines.push(
      `  --chart-tooltip-padding: ${chart.tooltipPaddingY} ${chart.tooltipPaddingX};`,
    );
  if (chart.tooltipFontSize)
    lines.push(
      `  --chart-tooltip-font-size: ${tokenToCSSVar(chart.tooltipFontSize as TokenRef)};`,
    );
  if (chart.tooltipLineHeight)
    lines.push(
      `  --chart-tooltip-line-height: ${tokenToCSSVar(chart.tooltipLineHeight as TokenRef)};`,
    );
  if (chart.tooltipTitleFontSize)
    lines.push(
      `  --chart-tooltip-title-font-size: ${tokenToCSSVar(chart.tooltipTitleFontSize as TokenRef)};`,
    );
  if (chart.tooltipTitleLineHeight)
    lines.push(
      `  --chart-tooltip-title-line-height: ${tokenToCSSVar(chart.tooltipTitleLineHeight as TokenRef)};`,
    );
  // ADR-352 Phase 1-C — 범주 배지 (가리킴 강조) 의 표면. rule 이 선언한 키만 낸다 (미보유 rule 의 CSS diff 0).
  for (const [key, name] of [
    ["pillBackground", "bg"],
    ["pillText", "text"],
    ["pillRadius", "radius"],
    ["pillHeight", "height"],
    ["pillPaddingX", "padding-x"],
    ["pillPaddingY", "padding-y"],
    ["pillFontSize", "font-size"],
    ["pillLineHeight", "line-height"],
    ["pillShadow", "shadow"],
  ] as const) {
    const token = chart[key];
    if (!token) continue;
    // (length ref 는 툴팁 여백과 같이 원문으로 낸다 — 시트 끝의 `ruleLengthCss` 치환이 푼다.)
    const value = token.startsWith("{length.")
      ? token
      : tokenToCSSVar(token as TokenRef);
    lines.push(`  --chart-pill-${name}: ${value};`);
  }
  // 가리킴 강조의 막대 값 끝 점 테두리 (차트 바탕색) — 선언한 rule 만.
  if (chart.spotlightRing)
    lines.push(
      `  --chart-spotlight-ring: ${tokenToCSSVar(chart.spotlightRing as TokenRef)};`,
    );
  lines.push("}");
  lines.push("", ...paletteBlocks);
  return lines;
}

// ─── Child Font Styles (heading/description) ─────────────────────────────────

// ─── State Styles ───────────────────────────────────────────────────────────

/**
 * boxShadow 값 해석 (토큰 또는 CSS 문자열)
 */
function resolveBoxShadow(
  value: string | ShadowTokenRef | undefined,
): string | undefined {
  if (!value) return undefined;
  if (value.startsWith("{shadow.")) {
    const name = value.slice(8, -1);
    return `var(--shadow-${name})`;
  }
  return value;
}

// ─── Phase 3a: Tier 2 Composite CSS Generation ─────────────────────────────

function generateCompositionCSS<Props>(spec: ComponentSpec<Props>): string[] {
  const comp = spec.composition;
  if (!comp) return [];

  const sel = `.react-aria-${spec.name}`;
  const lines: string[] = [];

  // delegation: size별 자식 변수 override
  for (const delegation of comp.delegation) {
    const { childSelector } = delegation;

    // ADR-059 v2 0-C: "auto" 선언 시 spec.sizes 에서 파생
    const variables =
      delegation.variables === "auto"
        ? deriveAutoDelegationVariables(spec, delegation)
        : (delegation.variables ?? {});

    for (const [sizeName, vars] of Object.entries(variables)) {
      const entries = Object.entries(vars);
      if (entries.length === 0) continue;

      // ADR-923 Phase 5 후속 착수 10 (2026-09-04): size 변수는 **parent scope** 로 emit 한다.
      //   종전에는 `${sel}[data-size] ${childSelector}` 로 그 자식에만 선언돼, **다른 자식의 bridge 가
      //   같은 변수를 읽을 때 해소되지 않았다** — field 12 종의 `[slot="description"]` 이
      //   `font-size: var(--{prefix}-hint-size)` 를 읽는데 그 변수는 `.react-aria-FieldError` 에만
      //   선언돼 있어 declaration 이 무효가 되고 description 글자 크기가 **상속값으로 떨어졌다**
      //   (실측: DateField md 16 · TextField md 14 — 카탈로그가 정한 12/14 가 아니다).
      //   parent scope 선언은 가시성만 넓힌다 (자식은 상속으로 그대로 읽는다). 변수명이 entry 별
      //   `prefix` 로 갈려 있어 rule 안에서 다른 childSelector 가 같은 이름을 선언하는 경우는 0 이다
      //   (전수 확인). bridge (generic 이름 재노출) 는 그대로 자식 scope 에 남는다.
      lines.push(`${sel}[data-size="${sizeName}"] {`);
      for (const [varName, value] of entries) {
        // ADR-295 Phase 3c-3b: a length ref (`{length.…}` — a field button's room, a SearchField's
        //   text start) is its formula over the device variables.
        const css =
          typeof value === "string" && /^\{length\.[^{}]+\}$/.test(value)
            ? ruleLengthCss(value)
            : undefined;
        lines.push(`  ${varName}: ${css ?? value};`);
      }
      lines.push("}");
      lines.push("");
    }

    // ADR-059 v2 Pre-Phase 0-D.1: Bridge 변수 (size 비분기)
    // ※ states 보다 먼저 emit — 동일 specificity 에서 state 가 cascade 로 override 하도록
    if (delegation.bridges) {
      const bridgeEntries = Object.entries(delegation.bridges);
      if (bridgeEntries.length > 0) {
        lines.push(`${sel} ${childSelector} {`);
        for (const [varName, value] of bridgeEntries) {
          lines.push(`  ${varName}: ${value};`);
        }
        lines.push("}");
        lines.push("");
      }
    }

    // ADR-059 v2 Pre-Phase 0-D.4: 자식 상태 selector
    if (delegation.states) {
      for (const [stateSel, rawStyles] of Object.entries(delegation.states)) {
        if (Object.keys(rawStyles).length === 0) continue;
        const styles = rewriteAnimationNames(rawStyles, spec);
        lines.push(`${sel} ${childSelector}:where(${stateSel}) {`);
        for (const [prop, value] of Object.entries(styles)) {
          lines.push(`  ${prop}: ${value};`);
        }
        lines.push("}");
        lines.push("");
      }
    }
  }

  // ADR-059 v2 Pre-Phase 0-D.6: externalStyles (portal 등 root 외부 selector)
  if (comp.externalStyles) {
    for (const ext of comp.externalStyles) {
      if (ext.styles && Object.keys(ext.styles).length > 0) {
        const extStyles = rewriteAnimationNames(ext.styles, spec);
        lines.push(`${ext.selector} {`);
        for (const [prop, value] of Object.entries(extStyles)) {
          lines.push(`  ${prop}: ${value};`);
        }
        lines.push("}");
        lines.push("");
      }
      if (ext.nested) {
        for (const n of ext.nested) {
          if (Object.keys(n.styles).length === 0) continue;
          const nestedExtStyles = rewriteAnimationNames(n.styles, spec);
          lines.push(`${ext.selector} ${n.selector} {`);
          for (const [prop, value] of Object.entries(nestedExtStyles)) {
            lines.push(`  ${prop}: ${value};`);
          }
          lines.push("}");
          lines.push("");
        }
      }
    }
  }

  // ADR-059 v2 Pre-Phase 0-D.3: containerVariants
  if (comp.containerVariants) {
    for (const [dataAttr, valueMap] of Object.entries(comp.containerVariants)) {
      for (const [attrValue, variant] of Object.entries(valueMap)) {
        const variantSel = `${sel}[data-${dataAttr}="${attrValue}"]`;

        if (variant.styles && Object.keys(variant.styles).length > 0) {
          const variantStyles = rewriteAnimationNames(variant.styles, spec);
          lines.push(`${variantSel} {`);
          for (const [prop, value] of Object.entries(variantStyles)) {
            lines.push(`  ${prop}: ${value};`);
          }
          lines.push("}");
          lines.push("");
        }

        if (variant.nested) {
          for (const nested of variant.nested) {
            if (Object.keys(nested.styles).length === 0) continue;
            // `&` prefix → compound (동일 요소 결합, 공백 없음)
            // 예: `&:has(...) .child` → `{variantSel}:has(...) .child`
            const combined = nested.selector.startsWith("&")
              ? `${variantSel}${nested.selector.slice(1)}`
              : `${variantSel} ${nested.selector}`;
            const nestedStyles = rewriteAnimationNames(nested.styles, spec);
            lines.push(`${combined} {`);
            for (const [prop, value] of Object.entries(nestedStyles)) {
              lines.push(`  ${prop}: ${value};`);
            }
            lines.push("}");
            lines.push("");
          }
        }
      }
    }
  }

  return lines;
}

// ─── ADR-059 B5: Indicator Mode CSS ─────────────────────────────────────────

function generateIndicatorModeCSS<Props>(spec: ComponentSpec<Props>): string[] {
  const im = spec.indicatorMode;
  if (!im) return [];
  const base = `.react-aria-${spec.name}[data-indicator="true"]`;
  const shadow = im.boxShadow
    ? (resolveBoxShadow(im.boxShadow as string | ShadowTokenRef) ??
      "var(--shadow-sm)")
    : "var(--shadow-sm)";
  const transition = im.transitionMs ?? 200;
  const lines: string[] = [];

  // Group: bg-muted 배경 (via .button-base)
  lines.push(`${base} {`);
  lines.push(`  --button-color: var(--bg-muted);`);
  lines.push("}");
  lines.push("");

  // SelectionIndicator — pill의 위치/크기만 담당.
  // 색상(--button-color/--button-text/--button-border)은 parent ToggleButton의 variant CSS에서 상속:
  //   [data-variant="default"][data-selected]        → --button-color: var(--fg)    (dark pill)
  //   [data-variant="default"][data-emphasized][data-selected] → --button-color: var(--accent) (accent pill)
  // 이것이 standalone selected ToggleButton과 동일한 시각을 보장.
  lines.push(
    `${base} .react-aria-ToggleButton .react-aria-SelectionIndicator {`,
  );
  lines.push(`  position: absolute;`);
  lines.push(`  inset: 0;`);
  lines.push(`  z-index: -1;`);
  lines.push(`  border-radius: var(--btn-border-radius);`);
  lines.push(`  box-shadow: ${shadow};`);
  lines.push(`  pointer-events: none;`);
  // SelectionIndicator는 data-selected가 하드코딩되어 있으므로 parent ToggleButton 선택 상태로 visibility 제어
  lines.push(`  opacity: 0;`);
  lines.push(
    `  transition: opacity ${transition}ms cubic-bezier(0.16, 1, 0.3, 1), translate ${transition}ms cubic-bezier(0.16, 1, 0.3, 1), width ${transition}ms cubic-bezier(0.16, 1, 0.3, 1), height ${transition}ms cubic-bezier(0.16, 1, 0.3, 1);`,
  );
  lines.push("}");
  lines.push("");

  // Parent ToggleButton[data-selected]일 때만 SelectionIndicator 표시
  lines.push(
    `${base} .react-aria-ToggleButton[data-selected] .react-aria-SelectionIndicator {`,
  );
  lines.push(`  opacity: 1;`);
  lines.push("}");
  lines.push("");

  // ToggleButton 컨테이너 — 투명, 색상은 parent variant CSS의 --button-text 상속
  lines.push(`${base} .react-aria-ToggleButton {`);
  lines.push(`  position: relative;`);
  lines.push(`  z-index: 0;`);
  lines.push(`  background: transparent;`);
  lines.push(`  border-color: transparent;`);
  lines.push(`  border-width: 0;`);
  lines.push(`  color: var(--button-text);`);
  lines.push("}");
  lines.push("");

  // ADR-908 Phase 3-B: IndicatorModeSpec fill dual-read seam
  const imFill = im.fill;
  if (imFill.pressed) {
    lines.push(
      `${base} .react-aria-ToggleButton[data-pressed]:not([data-selected]) {`,
    );
    lines.push(`  background: ${tokenToCSSVar(imFill.pressed)};`);
    lines.push("}");
    lines.push("");
  }

  lines.push(`@media (prefers-reduced-motion: reduce) {`);
  lines.push(
    `  ${base} .react-aria-ToggleButton .react-aria-SelectionIndicator {`,
  );
  lines.push(`    transition: none;`);
  lines.push(`  }`);
  lines.push("}");
  lines.push("");

  return lines;
}

// ─── Phase 3b: @media 공통 패턴 ─────────────────────────────────────────────

function generateMediaQueries<Props>(spec: ComponentSpec<Props>): string[] {
  const sel = `.react-aria-${spec.name}`;
  const lines: string[] = [];

  // forced-colors (접근성)
  lines.push("@media (forced-colors: active) {");
  lines.push(`  ${sel} {`);
  lines.push("    forced-color-adjust: auto;");
  lines.push("  }");
  lines.push("}");
  lines.push("");

  // prefers-reduced-motion (transition 있는 컴포넌트만)
  const hasTransition =
    spec.archetype === "button" ||
    spec.archetype === "toggle-indicator" ||
    spec.archetype === "overlay" ||
    spec.archetype === "progress";

  if (hasTransition) {
    lines.push("@media (prefers-reduced-motion: reduce) {");
    lines.push(`  ${sel} {`);
    lines.push("    transition-duration: 0s !important;");
    lines.push("  }");
    lines.push("}");
  }

  return lines;
}

// ─── Phase 4.5a 0-D.10: Selector Validation ───────────────────────────────────

const FORBIDDEN_SELECTOR_CHARS = /[{};@]/;

function validateRootSelectorKey(key: string, specName: string): void {
  if (!key.startsWith("&")) {
    throw new Error(
      `[CSSGenerator] ${specName}: rootSelectors key must start with "&". Got: ${JSON.stringify(key)}`,
    );
  }
  if (FORBIDDEN_SELECTOR_CHARS.test(key)) {
    throw new Error(
      `[CSSGenerator] ${specName}: rootSelectors key contains forbidden chars ({};@). Got: ${JSON.stringify(key)}`,
    );
  }
}

function validateNestedSelectorKey(
  key: string,
  specName: string,
  context: string,
): void {
  if (FORBIDDEN_SELECTOR_CHARS.test(key)) {
    throw new Error(
      `[CSSGenerator] ${specName}: ${context} selector contains forbidden chars ({};@). Got: ${JSON.stringify(key)}`,
    );
  }
}

// ─── Phase 4-infra2: Animation Name Rewrite ────────────────────────────────

/**
 * style 값 내부 animation/animation-name 을 `{specName}-{animName}` 으로 rewrite.
 * spec.composition.animations 에 선언된 이름만 치환. 외부 이름은 보존.
 *
 * - `animation-name: foo` → `animation-name: ProgressBar-foo`
 * - `animation: foo 1.5s ease` → `animation: ProgressBar-foo 1.5s ease`
 * - `animation: other 1s` (animations 미선언) → 그대로
 */
function rewriteAnimationNames<Props>(
  styles: Record<string, string>,
  spec: ComponentSpec<Props>,
): Record<string, string> {
  const animations = spec.composition?.animations;
  if (!animations) return styles;
  const declaredNames = new Set(Object.keys(animations));
  if (declaredNames.size === 0) return styles;

  const prefix = (name: string): string =>
    declaredNames.has(name) ? `${spec.name}-${name}` : name;

  const result: Record<string, string> = {};
  for (const [prop, value] of Object.entries(styles)) {
    if (prop === "animation-name") {
      result[prop] = prefix(value.trim());
    } else if (prop === "animation") {
      const trimmed = value.trim();
      const firstSpace = trimmed.indexOf(" ");
      if (firstSpace === -1) {
        result[prop] = prefix(trimmed);
      } else {
        const firstToken = trimmed.slice(0, firstSpace);
        const rest = trimmed.slice(firstSpace);
        result[prop] = `${prefix(firstToken)}${rest}`;
      }
    } else {
      result[prop] = value;
    }
  }
  return result;
}

// ─── Phase 4-infra2: Static Selectors ───────────────────────────────────────

/**
 * `composition.staticSelectors` → root 하위 고정 자식 selector rules emit.
 * variant 와 무관한 slot (`.bar`, `.fill` 등). Skia consumer 무시.
 * `@layer components` 내부에 emit. 미선언 시 빈 배열 → 출력 변화 0.
 */
function generateStaticSelectorRules<Props>(
  spec: ComponentSpec<Props>,
): string[] {
  const staticSelectors = spec.composition?.staticSelectors;
  if (!staticSelectors) return [];

  const lines: string[] = [];
  const rootSel = `.react-aria-${spec.name}`;

  for (const [selector, rawStyles] of Object.entries(staticSelectors)) {
    validateNestedSelectorKey(selector, spec.name, "staticSelectors");
    const styles = rewriteAnimationNames(rawStyles, spec);
    // A key starting with `&` qualifies the root itself (`&[data-indicator="true"] …`): a
    // descendant `${rootSel} &…` is `:scope` at the top level and never matches (2026-11-09 — the
    // ToggleButtonGroup indicator press rules reached nothing in Preview · Publish).
    const full = selector.startsWith("&")
      ? `${rootSel}${selector.slice(1)}`
      : `${rootSel} ${selector}`;
    lines.push(`  ${full} {`);
    for (const [prop, value] of Object.entries(styles)) {
      lines.push(`    ${prop}: ${value};`);
    }
    lines.push(`  }`);
    lines.push("");
  }

  return lines;
}

// ─── Phase 4-infra2 0-D.9: Size Selectors ──────────────────────────────────

/**
 * `composition.sizeSelectors` → per-size child selector rules emit.
 * `@layer components` 내부에 emit. 미선언 시 빈 배열 반환 → 출력 변화 0.
 */
function generateSizeSelectorRules<Props>(
  spec: ComponentSpec<Props>,
): string[] {
  const sizeSelectors = spec.composition?.sizeSelectors;
  if (!sizeSelectors) return [];

  const lines: string[] = [];
  const rootSel = `.react-aria-${spec.name}`;

  for (const [sizeKey, selectors] of Object.entries(sizeSelectors)) {
    for (const [selector, rawStyles] of Object.entries(selectors)) {
      const styles = rewriteAnimationNames(rawStyles, spec);
      const fullSel = `${rootSel}[data-size="${sizeKey}"] ${selector}`;
      lines.push(`  ${fullSel} {`);
      for (const [prop, value] of Object.entries(styles)) {
        lines.push(`    ${prop}: ${value};`);
      }
      lines.push(`  }`);
      lines.push("");
    }
  }

  return lines;
}

/**
 * ADR-912 — slider archetype 의 size별 thumb 크기 CSS 생성 (RAC `SliderThumb` 노드).
 *
 * `spec.sizes[size].indicator.thumbSize` 에서 `.react-aria-SliderThumb` width/height 를 생성한다 —
 * Skia 와 동일 값 source. 트랙 · 채움은 ADR-256 Phase 7c 부터 SliderTrack · SliderFill 노드의 rule.
 */
function generateSliderSizeMetrics<Props>(
  spec: ComponentSpec<Props>,
): string[] {
  if (spec.archetype !== "slider") return [];

  const lines: string[] = [];
  const rootSel = `.react-aria-${spec.name}`;

  for (const [sizeKey, sizeSpec] of Object.entries(spec.sizes)) {
    const indicator = (sizeSpec as { indicator?: IndicatorSpec }).indicator;
    const trackHeight = indicator?.trackHeight;
    const thumbSize = indicator?.thumbSize;
    if (trackHeight == null && thumbSize == null) continue;

    const sel = `${rootSel}[data-size="${sizeKey}"]`;
    // (ADR-295 후속: an S2 `scaled(n)` thumb is its device formula.)
    const thumbRef = indicator
      ? ruleSizeLengthRef(indicator, "thumbSize")
      : undefined;
    const thumbCss = (thumbRef && ruleLengthCss(thumbRef)) ?? `${thumbSize}px`;
    if (thumbSize != null) {
      lines.push(
        `  ${sel} .react-aria-SliderThumb { width: ${thumbCss}; height: ${thumbCss}; }`,
      );
    }
    lines.push("");
  }

  return lines;
}

// ─── Phase 4.5a 0-D.10: Root Selectors ─────────────────────────────────────

/**
 * `composition.rootSelectors` → root pseudo selector rules emit.
 * raw selector 의 `&` 를 `.react-aria-{Name}` 으로 치환.
 * `@layer components` 내부. 미선언 시 빈 배열 → 출력 변화 0.
 */
function generateRootSelectorRules<Props>(
  spec: ComponentSpec<Props>,
): string[] {
  const rootSelectors = spec.composition?.rootSelectors;
  if (!rootSelectors) return [];

  const lines: string[] = [];
  const rootSel = `.react-aria-${spec.name}`;

  for (const [key, entry] of Object.entries(rootSelectors)) {
    validateRootSelectorKey(key, spec.name);
    const fullSel = rootSel + key.slice(1); // strip leading `&`

    const styles = entry.styles
      ? rewriteAnimationNames(entry.styles, spec)
      : null;

    if (styles && Object.keys(styles).length > 0) {
      lines.push(`  ${fullSel} {`);
      for (const [prop, value] of Object.entries(styles)) {
        lines.push(`    ${prop}: ${value};`);
      }
      lines.push(`  }`);
      lines.push("");
    }

    if (entry.nested) {
      for (const [nestedKey, rawNestedStyles] of Object.entries(entry.nested)) {
        validateNestedSelectorKey(nestedKey, spec.name, "rootSelectors.nested");
        const nestedStyles = rewriteAnimationNames(rawNestedStyles, spec);
        lines.push(`  ${fullSel} ${nestedKey} {`);
        for (const [prop, value] of Object.entries(nestedStyles)) {
          lines.push(`    ${prop}: ${value};`);
        }
        lines.push(`  }`);
        lines.push("");
      }
    }
    const reducedStyles = entry.reducedMotion
      ? rewriteAnimationNames(entry.reducedMotion, spec)
      : null;
    pushMediaBlock(
      lines,
      "(prefers-reduced-motion: reduce)",
      fullSel,
      reducedStyles,
    );
    pushMediaBlock(
      lines,
      "(forced-colors: active)",
      fullSel,
      entry.forcedColors,
    );
  }

  return lines;
}

/** A root selector's styles under one `@media` query (nothing when it has none). */
function pushMediaBlock(
  lines: string[],
  query: string,
  selector: string,
  styles: Readonly<Record<string, string>> | null | undefined,
): void {
  if (!styles || Object.keys(styles).length === 0) return;
  lines.push(`  @media ${query} {`);
  lines.push(`    ${selector} {`);
  for (const [prop, value] of Object.entries(styles)) {
    lines.push(`      ${prop}: ${value};`);
  }
  lines.push("    }");
  lines.push("  }");
  lines.push("");
}

// ─── Phase 4-infra 0-D.7/0-D.8: Animation At-Rules ──────────────────────────

/**
 * `composition.animations` → `@keyframes` + `@media (prefers-reduced-motion)` emit.
 * @layer components **바깥**에 배치하여 cascade 영향 없음.
 * animations 미선언 시 빈 배열 반환 → 기존 출력 변화 0.
 */
function generateAnimationAtRules<Props>(spec: ComponentSpec<Props>): string[] {
  const animations = spec.composition?.animations;
  if (!animations) return [];

  const lines: string[] = [];
  const rootSel = `.react-aria-${spec.name}`;

  for (const [animName, animDef] of Object.entries(animations)) {
    const keyframeName = `${spec.name}-${animName}`;
    lines.push(`@keyframes ${keyframeName} {`);
    for (const [stop, props] of Object.entries(animDef.keyframes)) {
      lines.push(`  ${stop} {`);
      for (const [prop, value] of Object.entries(
        props as Record<string, string>,
      )) {
        lines.push(`    ${prop}: ${value};`);
      }
      lines.push(`  }`);
    }
    lines.push(`}`);
    lines.push("");
  }

  const reducedBlocks: string[] = [];
  for (const animDef of Object.values(animations)) {
    if (!animDef.reducedMotion) continue;
    for (const [prop, value] of Object.entries(animDef.reducedMotion)) {
      reducedBlocks.push(`    ${prop}: ${value};`);
    }
  }
  if (reducedBlocks.length > 0) {
    lines.push(`@media (prefers-reduced-motion: reduce) {`);
    lines.push(`  ${rootSel} {`);
    lines.push(...reducedBlocks);
    lines.push(`  }`);
    lines.push(`}`);
    lines.push("");
  }

  return lines;
}
