/**
 * ADR-142 #5 — generic box+text 시각 생성기 (component-agnostic).
 *
 * **정본 범위 (사용자 정정 2026-05-31)**: 모든 frame 이 공유하는 **보편 box+text 시각**만
 * generic 처리한다 — bg roundRect + border + text. 색은 variant 조건 트리를 평가한 `paint`
 * (ADR-297 — `resolveCatalogPaint`), 크기/형태는 `sizes[size]` + `props.style` 에서 읽되, **컴포넌트 식별
 * 분기를 두지 않는다**.
 *
 * **비-DOM-trivial primitive(원/선/아이콘 등)는 본 함수가 그리지 않는다** —
 * `PrimitiveBinding.skiaPrimitive` draw module(`renderers/skiaPrimitives.ts`)이 담당하고,
 * dispatch(buildSpecNodeData)가 `binding.skiaPrimitive` 유무로 갈린다. `if (isDot)/if (divider)/
 * if (iconName)` 같은 컴포넌트 식별 분기를 본 함수에 인라인하면 컴포넌트 N++ 복제가 된다(금지).
 *
 * 설계: docs/adr/design/142-starter-spec-component-system-cutover-breakdown.md §"#5 Skia backend" + §3 skiaPrimitive
 */

import {
  parseBorderWidth,
  parsePxValue,
  TABLE_HIGHLIGHT_ROW,
  tableHighlightLine,
} from "../primitives";
import { fontFamily } from "../primitives/typography";
import type {
  BorderStyleValue,
  ColorValue,
  Shape,
  SizeSpec,
  TokenRef,
} from "../types";
import type { CatalogResolvedPaint } from "./catalogPaint";
import {
  resolveSpecFontSize,
  resolveSpecIconSize,
} from "./utils/resolveSpecFontSize";
import { resolveBorderWidthPx } from "./utils/tokenResolver";
import { resolveTextSourceText } from "./utils/textSource";
import { measureSpecTextWidth } from "./utils/measureText";
import type { ComponentVisualRule } from "./utils/resolveComponentVisual";

/**
 * tree depth 들여쓰기 offset(px) — ADR-912 R1 후속 TreeItem catalog cutover.
 *
 * `_treeLevel`(buildSpecNodeData 가 parent 체인으로 주입, 1-based) × `size.indentPerLevel`.
 * text(buildCatalogShapes)와 leading icon(`leading_icon` skiaPrimitive) 양쪽이 **동일 helper**
 * 를 호출해 들여쓰기를 일치시킨다(컴포넌트별 if 아님 — `_treeLevel`/`indentPerLevel` 데이터 유무로만
 * 분기, ADR-142 §3). TreeItem 외 type 은 `_treeLevel`/`indentPerLevel` 미주입 → 0 반환(무영향).
 */
export function resolveTreeIndent(
  props: Record<string, unknown>,
  size: SizeSpec,
): number {
  const level = props._treeLevel;
  const indentPerLevel = size.indentPerLevel;
  if (
    typeof level !== "number" ||
    level <= 1 ||
    typeof indentPerLevel !== "number" ||
    indentPerLevel <= 0
  ) {
    return 0;
  }
  return (level - 1) * indentPerLevel;
}

/**
 * segmented control four-corner radius — ToggleButtonGroup 안 ToggleButton 의 위치별
 * 코너 radius 산출 (reference react-aria-starter ToggleButtonGroup.css:32-67 동형).
 *
 * `props._groupPosition`({ orientation, isFirst, isLast, isOnly }) 데이터 키 유무로만 분기
 * (ADR-142 §3 — 컴포넌트 식별 `if(type==="ToggleButton")` 금지, `resolveTreeIndent` 의 `_treeLevel`
 * 동형). `_groupPosition` 은 buildSpecNodeData.resolveToggleGroupContext 가 주입.
 *
 * **density=regular 은 대상이 아니다 (2026-08-21)**: Spectrum ActionGroup 규정상 버튼이
 * 연결되는 것은 **compact density 의 성질**이고(`"The action buttons also become connected"`),
 * regular 은 버튼이 분리돼 각자 균등 radius 를 유지한다. 그래서 regular 이면 `isOnly` 와
 * 같이 null 을 반환한다 — DOM 축의 `[data-density="compact"]` gate 와 같은 판정
 * (generated ToggleButtonGroup.css: regular 에는 코너 override 규칙이 emit 되지 않는다).
 *
 * 위치별 코너(reference 공식, [tl, tr, br, bl]):
 * - isOnly / density=regular(또는 미주입): null 반환 → caller 가 균등 radius 유지.
 * - horizontal: first=[r,0,0,r] / last=[0,r,r,0] / middle=[0,0,0,0].
 * - vertical:   first=[r,r,0,0] / last=[0,0,r,r] / middle=[0,0,0,0].
 *
 * CSS 경로(generated ToggleButtonGroup.css [data-orientation] > .react-aria-ToggleButton)와
 * 시각 대칭. r = caller 의 균등 borderRadius(size별, --btn-border-radius 와 동일 값).
 *
 * `radius` 는 number 또는 TokenRef string(`"{radius.md}"`) 모두 허용한다. ToggleButton catalog
 * sizes[*].borderRadius 는 TokenRef 이므로(ruleSizeToSizeSpec 값 변환 없이 cast) number 로
 * 강제하면 segmented 분배가 skip 된다(2026-06-27 버그). TokenRef 는 위치별 배열에 그대로 배치하고,
 * builder specShapeConverter.resolveRadius 가 배열 각 요소(TokenRef 포함)를 런타임 number 해소한다.
 * radius 자리에 0(직각)은 항상 number — TokenRef 가 아닌 코너는 0 으로 둔다.
 */
export function resolveSegmentedRadius(
  props: Record<string, unknown>,
  radius: number | string,
): [number | string, number | string, number | string, number | string] | null {
  const pos = props._groupPosition as
    | {
        orientation?: string;
        isFirst?: boolean;
        isLast?: boolean;
        isOnly?: boolean;
        density?: string;
      }
    | undefined;
  if (!pos || pos.isOnly) return null;
  // density 미주입(구 데이터/미배선 경로)은 종전 동작인 연결 유지 — 명시적으로 regular 일
  //   때만 분리한다. 신규 주입 경로는 항상 값을 싣는다(buildSpecNodeData).
  if (pos.density === "regular") return null;

  const vertical = pos.orientation === "vertical";
  if (pos.isFirst) {
    return vertical ? [radius, radius, 0, 0] : [radius, 0, 0, radius];
  }
  if (pos.isLast) {
    return vertical ? [0, 0, radius, radius] : [0, radius, radius, 0];
  }
  return [0, 0, 0, 0]; // middle — 전부 직각
}

/**
 * leading icon glyph 이름 해석 — rule 의 정적 `name` 과 행 데이터 `nameProp` 을 합성한다.
 *
 * `nameProp` 이 있으면 `props[nameProp]`(예: Tag chip 의 `icon`)이 우선이고, 값이 없으면
 * rule 의 `name` 으로 폴백한다. 둘 다 없으면 **아이콘 없음** — 호출부는 glyph 도 그리지 않고
 * text shift 도 하지 않아야 한다(아이콘 없는 항목의 폭이 커지는 것을 막는다).
 *
 * 컴포넌트 식별 분기가 아니라 rule 데이터 기반 게이팅이다 (ADR-142 §3, trailingIcon 의
 * `showProp` 과 같은 idiom). buildCatalogShapes(폭 shift)와 `leading_icon` skiaPrimitive
 * (glyph)가 **같은 함수**를 써야 둘이 어긋나지 않는다.
 */
export function resolveLeadingIconName(
  leadingIcon:
    | { name?: string; nameProp?: string; gap?: number; color?: TokenRef }
    | undefined,
  props: Record<string, unknown>,
): string | null {
  if (!leadingIcon) return null;
  if (leadingIcon.nameProp) {
    const fromProps = props[leadingIcon.nameProp];
    if (typeof fromProps === "string" && fromProps.length > 0) return fromProps;
  }
  return leadingIcon.name && leadingIcon.name.length > 0
    ? leadingIcon.name
    : null;
}

/** 좌측 슬롯 해석 결과 — icon(폰트 glyph) 또는 avatar(원형 이미지) 중 하나. */
export type LeadingSlotResolution =
  | {
      kind: "icon";
      /** lucide glyph 이름 */
      name: string;
      /** glyph 크기(px) */
      size: number;
      /** slot ↔ text 간격(px) */
      gap: number;
      /** text 우측 shift 폭 = size + gap */
      width: number;
    }
  | {
      kind: "avatar";
      /** 이미지 URL */
      src: string;
      /** 원 지름(px) */
      size: number;
      gap: number;
      width: number;
      /** 이미지 로드 전/실패 시 원 배경 */
      fallbackFill: TokenRef | undefined;
    };

/**
 * 텍스트 **좌측 슬롯** 단일 판정 — avatar(이미지) > icon(glyph) > 없음.
 *
 * 좌측 슬롯은 하나뿐이라 두 채널이 동시에 그려지면 폭·시각이 모두 어긋난다. 판정을 여기
 * 한 곳에 모아 두 소비자가 같은 결론을 공유한다:
 *   - `buildCatalogShapes` — text x shift 폭
 *   - `leading_icon` / `leading_avatar` skiaPrimitive — 실제 glyph/이미지 생성
 * 갈리면 "폭은 밀렸는데 아무것도 안 그려진다"(또는 반대)가 된다 — Tag icon 슬라이스에서
 * stale dist 로 실제 재현된 증상.
 *
 * 두 채널 모두 **행 데이터 게이팅**(`nameProp`/`srcProp`)을 지원한다: 값이 비면 그 항목은
 * 슬롯이 없는 것으로 보고 shift 도 하지 않는다(컴포넌트 식별 분기 아님 — ADR-142 §3).
 *
 * `props._leadingSlotSize` (ADR-229 Phase 1): builder projection 이 item template origin 의 leading
 * slot 자식 style (icon `fontSize` · avatar `width`) 에서 주입한 크기 — 있으면 rule 의 지름/glyph
 * 크기를 덮는다. DOM `renderTagLeadingSlot` 이 같은 숫자를 inline 으로 읽어 두 leg 가 같은 폭.
 */
export function resolveLeadingSlot(
  visual: ComponentVisualRule | undefined,
  props: Record<string, unknown>,
  size: SizeSpec,
  fontSize: number,
): LeadingSlotResolution | null {
  const injectedSize =
    typeof props._leadingSlotSize === "number" && props._leadingSlotSize > 0
      ? props._leadingSlotSize
      : undefined;
  const la = visual?.leadingAvatar;
  if (la) {
    let src: string | null = null;
    if (la.srcProp) {
      const fromProps = props[la.srcProp];
      if (typeof fromProps === "string" && fromProps.length > 0)
        src = fromProps;
    }
    if (!src && la.src && la.src.length > 0) src = la.src;
    if (src) {
      const diameter =
        injectedSize ??
        resolveSpecIconSize(size.leadingAvatarSize) ??
        la.size ??
        16;
      const gap = resolveSpecIconSize(size.leadingGap) ?? la.gap ?? 4;
      return {
        kind: "avatar",
        src,
        size: diameter,
        gap,
        width: diameter + gap,
        fallbackFill: la.fallbackFill,
      };
    }
  }

  const iconName = resolveLeadingIconName(visual?.leadingIcon, props);
  if (!iconName) return null;
  const iconSize =
    injectedSize ??
    resolveSpecIconSize(size.leadingIconSize) ??
    ((resolveSpecIconSize(size.iconSize) ?? 0) > 0
      ? resolveSpecIconSize(size.iconSize)!
      : Math.round(fontSize * 1.1));
  const gap =
    resolveSpecIconSize(size.leadingGap) ?? visual!.leadingIcon!.gap ?? 6;
  return {
    kind: "icon",
    name: iconName,
    size: iconSize,
    gap,
    width: iconSize + gap,
  };
}

/**
 * generic box+text 시각 생성기 (ADR-142 G2(b) B — spec-free).
 *
 * **데이터 소스 (B swap)**: 더 이상 `spec` 을 읽지 않는다. variant 색상(`visual`) + size(`size`)
 * + text-decoration(`textDecoration`)을 caller(builder buildSpecNodeData)가 rule 테이블
 * (`resolveComponentRule`)에서 해소해 주입한다. 패키지 경계(`rendering ← shared`)상 본 함수(rendering)는
 * shared rule 테이블을 import 못 하므로 builder 가 주입 책임을 진다. spec runtime 참조 0(#8).
 *
 * @param visual variant 시각 규칙(rule.variants[v] 투영). variant 없는 컨테이너 shell 은 undefined.
 * @param textDecoration underline 등 D3 text-decoration 메타(Link). 미지정 시 미적용.
 */
export function buildCatalogShapes(
  visual: ComponentVisualRule | undefined,
  paint: CatalogResolvedPaint,
  props: Record<string, unknown>,
  size: SizeSpec,
  textDecoration?: string,
  /**
   * ADR-923 r15m1 — 노드 canonical type. 텍스트 원천 순서는 타입별 계약 (`resolveTextSourceText`,
   * Preview · 레이아웃과 같은 단일 지점) 이라 type 이 필요하다. 미전달 시 기본 군 (`children`).
   */
  nodeType?: string,
): Shape[] {
  const style = props.style as Record<string, unknown> | undefined;

  const scalarRadius = parsePxValue<string>(
    style?.borderRadius,
    size.borderRadius as string,
  );
  // segmented control(ToggleButtonGroup 안 ToggleButton): _groupPosition 데이터 키가 있으면
  //   위치별 four-corner radius 로 치환(reference 동형, CSS [data-orientation] segmented 와 대칭).
  //   없으면(단독/타 컴포넌트) 균등 scalar 유지. ADR-142 §3 — 데이터 키 분기(컴포넌트 식별 아님).
  //   scalarRadius 는 number 또는 TokenRef("{radius.md}") — 둘 다 segmented 분배 대상.
  //   ToggleButton catalog borderRadius 는 TokenRef 라, number 게이트가 있으면 분배가 skip 되어
  //   Skia segmented 가 균등 radius 로 발산했다(2026-06-27 fix). TokenRef 요소는 배열에 보존되고
  //   specShapeConverter.resolveRadius 가 런타임 해소한다.
  const segmentedRadius = resolveSegmentedRadius(props, scalarRadius);
  // Two selected rows that touch in the drawn order (a Tree's — the Tree rule's
  //   `[data-selected]:has(+ [data-selected])` · `[data-selected] + [data-selected]`;
  //   `_joinPrevious` · `_joinNext` are the resolver's, `catalogFlatRowJoins` — a row with a radius
  //   written on it comes without them, `rulePaint`): the corners between the two are square.
  const joinPrevious = props._joinPrevious === true;
  const joinNext = props._joinNext === true;
  const joinedRadius =
    joinPrevious || joinNext
      ? [
          joinPrevious ? 0 : scalarRadius,
          joinPrevious ? 0 : scalarRadius,
          joinNext ? 0 : scalarRadius,
          joinNext ? 0 : scalarRadius,
        ]
      : undefined;
  // shape.radius 타입은 number | [4] (TokenRef 미허용) — TokenRef 는 specShapeConverter.resolveRadius
  //   가 런타임 해소하므로 cast(기존 `as unknown` 패턴 동형). 배열(TokenRef 요소 포함)은 보존.
  const borderRadius = (joinedRadius ??
    segmentedRadius ??
    scalarRadius) as unknown as number | [number, number, number, number];
  // border-width: 사용자 style 우선, 없으면 size.borderWidth(보편 D3 속성), 최종 fallback 1.
  const borderWidth = parseBorderWidth(
    style?.borderWidth,
    resolveBorderWidthPx(size.borderWidth),
  );

  // ADR-912 후속 Phase 2: root paint의 상태/우선순위는 shared `resolveCatalogPaint`
  // 단일 owner가 계산한다. Specs renderer는 주입된 symbolic paint를 shape 필드로만 투영한다.
  const {
    backgroundColor: bgColor,
    color: textColor,
    borderColor,
    backgroundAlpha,
    hasVisibleBoxPaint,
    hasOpaqueCatalogBackground,
  } = paint;

  // ADR-923 r15m1 — 텍스트 원천은 타입별 계약 단일 지점 (`renderers/utils/textSource.ts`) 에 위임.
  //   round 14 까지 여기서 `label || children || text || placeholder` 를 모든 타입에 적용해 Preview
  //   (Text/Button/Column 은 children 우선) 와 갈렸고, AI `create_element` 의 열린 props 가 그 차이에
  //   도달했다 (`{children: "Text", label: "AI Label"}` → Skia "AI Label" / Preview "Text"). 순서·
  //   문자열화 규칙 (배열은 string/number 항목 이어붙임) 은 계약 모듈이 정본이다.
  const resolvedText = resolveTextSourceText(nodeType, props);
  const text = resolvedText !== "" ? resolvedText : undefined;

  // 비-DOM-trivial primitive(원/선/아이콘 등 box+text 로 표현 안 되는 도형)는 여기서
  // 그리지 않는다 — `PrimitiveBinding.skiaPrimitive` draw module(renderers/skiaPrimitives.ts)이
  // 담당한다. dispatch(buildSpecNodeData)가 binding.skiaPrimitive 유무로 갈라, 있으면 그
  // draw module 로, 없으면 본 함수(box+text 보편 frame)로 보낸다. 컴포넌트 식별 분기(isDot/
  // divider/iconName)를 본 함수 안에 인라인하지 않는다(정본: 데이터 분기, ADR-142 §3 skiaPrimitive).

  // 보이지 않는 배경 생략 (Link 류 text-only leaf / variant 없는 컨테이너 shell):
  //   채울 배경색(bgColor)도 테두리(borderColor)도 없으면 그릴 box 가 없으므로 생략한다.
  //   - Link: fill.alpha===0 → bgColor 가 transparent 가 아니어도 alpha 0 이면 투명 box 무의미.
  //   - field/Slider 등 variant 없는 컨테이너: variant 없음 → fill/bgColor undefined →
  //     `_hasChildren` 자식이 배경 담당, 부모는 빈 shell(legacy render.shapes 빈 배열 parity).
  //   backgroundColor 가 명시되면 사용자 의도이므로 box 를 그린다.
  // Background(fills) 합성 alpha (hex alpha × fill.opacity) — builder
  // (buildSpecNodeData)가 hex6 backgroundColor + `_fillBgAlpha` 로 분해 주입.
  // 색 문자열 채널은 hex6 전용(hex8 은 hexStringToNumber 채널 시프트가 어긋남)
  // 이라 alpha 는 본 데이터 키로만 운반된다 (ADR-142 §3 데이터 분기).
  const fillBgAlpha =
    typeof props._fillBgAlpha === "number" ? props._fillBgAlpha : 1;
  const presentationOpacityMultiplier = backgroundAlpha;

  const shapes: Shape[] = [];
  if (hasVisibleBoxPaint) {
    shapes.push({
      id: "bg",
      presentationRole: "background-fill",
      presentationOpacityMultiplier,
      type: "roundRect",
      x: 0,
      y: 0,
      width: "auto",
      height: "auto" as unknown as number,
      radius: borderRadius,
      fill: bgColor,
      // staticTrackWash: value-fill track 의 static bg 25% (위 §2-F 분기 주석 참조).
      fillAlpha: presentationOpacityMultiplier * fillBgAlpha,
    });
    // ADR-297 후속 ⑥: the variant's gradient over the background color (S2 premium · genai Button — CSS
    //   `background-image` over `background-color`, covering the border box).
    if (paint.backgroundImage)
      shapes.push({
        type: "gradient",
        x: 0,
        y: 0,
        width: "auto",
        height: "auto",
        radius: borderRadius,
        gradient: {
          type: "linear",
          to: paint.backgroundImage.to,
          stops: paint.backgroundImage.stops.map(([color, percent]) => ({
            offset: percent / 100,
            color: color as ColorValue,
          })),
        },
      });
    // border-style 은 보편 D3 속성(CSS border-style 동형). 3경로 공통 우선순위:
    //   사용자 style.borderStyle → catalog visual.borderStyle → (미지정 시)
    //   specShapeConverter 가 "solid" fallback(style 키 생략 → solid).
    //   "none" 은 테두리 숨김 의도 — border shape 자체를 생성하지 않는다(DOM border-style:none 대칭).
    const borderStyle =
      (style?.borderStyle as string | undefined) ?? visual?.borderStyle;
    if (
      borderColor &&
      borderColor !== "{color.transparent}" &&
      borderColor !== "transparent" &&
      borderStyle !== "none"
    ) {
      // (The record's side widths — `rulePaint` `borderSideWidths`: a Table's pinned column has a
      //  line on one side only, and its words start at the cell's padding, not 1px in.)
      const sideWidths = style?.borderSideWidths;
      shapes.push({
        type: "border",
        target: "bg",
        borderWidth,
        color: borderColor,
        radius: borderRadius,
        ...(borderStyle ? { style: borderStyle as BorderStyleValue } : {}),
        ...(Array.isArray(sideWidths) && sideWidths.length === 4
          ? {
              sideWidths: sideWidths.map((width) => Number(width) || 0) as [
                number,
                number,
                number,
                number,
              ],
            }
          : {}),
      });
    }
  }

  // A 「Selection style」 highlight Table's selected row (`_selectionHighlight` — the Table rule's
  //   `[data-selection-style="highlight"] .react-aria-Row` inset shadows): a 1px accent line on
  //   its sides, and on its top · bottom unless the row there is selected too. Inside the row's
  //   box and above its own bottom line, as an inset shadow is inside the border.
  const rowWidth = Number(style?.width);
  const rowHeight = Number(style?.height);
  if (
    props._selectionHighlight === true &&
    Number.isFinite(rowWidth) &&
    Number.isFinite(rowHeight)
  ) {
    // (the theme's thin border width — the sheet's `--border-width-thin`)
    const line = tableHighlightLine();
    const sides = Array.isArray(style?.borderSideWidths)
      ? (style.borderSideWidths as unknown[]).map((side) => Number(side) || 0)
      : [0, 0, 0, 0];
    const inner = rowHeight - sides[0]! - sides[2]!;
    const edge = (x: number, y: number, width: number, height: number) =>
      shapes.push({
        type: "rect",
        x,
        y,
        width,
        height,
        fill: TABLE_HIGHLIGHT_ROW.accent as ColorValue,
      });
    edge(sides[3]!, sides[0]!, line, inner);
    edge(rowWidth - sides[1]! - line, sides[0]!, line, inner);
    if (!joinPrevious)
      edge(sides[3]!, sides[0]!, rowWidth - sides[3]! - sides[1]!, line);
    if (!joinNext)
      edge(
        sides[3]!,
        rowHeight - sides[2]! - line,
        rowWidth - sides[3]! - sides[1]!,
        line,
      );
  }

  // Child Composition: 자식 Element 가 있으면 shell(box) 만 반환
  if (props._hasChildren) return shapes;

  if (text) {
    // ADR-912 paddingX 데이터 갭 (2026-06-05): `size.paddingX ?? 0` — text-bearing box type
    //   (Button/ToggleButton/Badge 등)은 componentRulesTable.sizes.paddingX 가 의도된 x 를 제공하고,
    //   inline text leaf(Text/Heading/Label/Description, paddingX 의미상 0)는 rule 에 paddingX 미정의 →
    //   `?? 0` 으로 left 정렬 x=0 확정. **Why**: 미정의 시 parsePxValue 가 undefined 반환 → 하류
    //   nodeRendererText `paddingLeft + textIndent` 가 NaN 전파 → drawX=NaN → 텍스트 미표시.
    //   본 `?? 0` 은 NaN 방지 안전장치이며 데이터 보강(rule paddingX)을 대체하지 않는다 — box type 의
    //   비-0 paddingX 는 rule 데이터가 제공하고, 0 fallback 은 inline text 의 올바른 값일 뿐.
    const paddingX =
      parsePxValue(
        style?.paddingLeft ?? style?.paddingRight ?? style?.padding,
        size.paddingX ?? 0,
      ) + resolveTreeIndent(props, size);
    const fontSize = resolveSpecFontSize(
      (style?.fontSize as string | number | undefined) ?? size.fontSize,
      16,
    );
    // leading icon (ADR-912 (B+icon)): visual.leadingIcon 존재 시 text 를 icon 폭 + gap 만큼
    //   우측 shift (icon 은 leading_icon skiaPrimitive 가 좌측 paddingX 에 그림 — text 중복 없음).
    //   컴포넌트별 if 아님 — visual.leadingIcon 데이터 유무로만 분기(ADR-142 §3). icon glyph 크기 =
    //   size.iconSize(rule, size 별). 미정의 시 fontSize*1.1 fallback(leading_icon module 과 동형).
    //   `nameProp`(행 데이터 게이팅, 2026-08-21): glyph 이름을 props 에서 읽는 rule 은 그 값이
    //   비어 있으면 **shift 도 하지 않는다** — 아이콘 없는 chip 까지 좌측 여백이 생기면 폭이
    //   어긋난다(Tag chip 은 fit-content 라 폭 = 시각). leading_icon module 의 게이팅과 동일 식.
    //   `leadingAvatar`(2026-08-21): 같은 좌측 슬롯의 이미지 표현. avatar 가 우선이고
    //   폭도 avatar 기준(지름 + gap) — 판정은 `resolveLeadingSlot` 단일 helper.
    const leadingSlot = resolveLeadingSlot(visual, props, size, fontSize);
    const leadingIconWidth = leadingSlot?.width ?? 0;
    const textX = paddingX + leadingIconWidth;
    // 우측 안쪽 여백 — 줄바꿈 폭의 우측 경계 (converter 가 `containerWidth − x − paddingRight`). 우선순위는
    //   paddingX 와 같다 (인라인 style → rule size.paddingX → 0).
    const textPaddingRight = parsePxValue(
      style?.paddingRight ?? style?.padding,
      size.paddingX ?? 0,
    );
    // font-weight: 사용자 style 우선, 다음 rule size 의 fontWeight (생성 CSS 의 size 블록
    // `font-weight` 와 같은 값), 없으면 visual.textWeight(variant 시각 — DropZone 400 등), 최종
    // fallback 500. **Why (2026-11-02)**: size 값을 건너뛰어 Badge (sizes 600) 가 Canvas 만 500 이었다.
    const fwRaw = style?.fontWeight;
    const sizeWeight = (size as { fontWeight?: number | string }).fontWeight;
    const fw =
      fwRaw != null
        ? typeof fwRaw === "number"
          ? fwRaw
          : parseInt(String(fwRaw), 10) || 500
        : sizeWeight != null
          ? Number(sizeWeight) || 500
          : (visual?.textWeight ?? 500);
    // font-family: 사용자 style 우선, 없으면 visual.fontFamily(variant 시각 — Code/Kbd mono),
    // 최종 fallback sans. fontFamily 는 보편 D3 속성(CSS font-family 동형, textWeight 와 동형 패턴).
    const ff =
      (style?.fontFamily as string) || visual?.fontFamily || fontFamily.sans;

    // inline text leaf (size.height===0, 예: Link/TEXT_LEAF/Label) 는 top/left, box 는 middle/center.
    // ADR-912 선행-6(2026-06-04): align/baseline 판정은 **보이는(opaque) 배경** 기준이어야 한다.
    //   `hasVisibleBoxPaint`(box 그리기 게이트)는 `{color.transparent}` fill 도 true(레이아웃 box 보존)
    //   라서, 그대로 쓰면 transparent-fill inline text leaf(TEXT_LEAF/Label)가 box 로 오판되어
    //   align center/baseline middle drift(spec render.shapes 는 left/top|middle). bgColor 가
    //   transparent 토큰이거나 fill.alpha===0 이면 시각상 배경 없음 → inline 으로 간주.
    //   box 그리기 자체는 미변경 → transparent 레이아웃 box(컨테이너) 회귀 0.
    // box archetype 판정은 resolver의 **rule 기반** opaque capability로 한다 — 사용자가 inline text
    //   leaf(Text/Heading/Label 등, size.height===0)에 추가한 배경(fills → style.backgroundColor)은
    //   box archetype 신호가 아니다. DOM `<span>` 에 background 를 줘도 inline flow 라 text-align
    //   left / vertical top 을 유지하므로 Skia 도 동일해야 parity(2026-07-21 사용자 보고: Text 에
    //   배경색 추가 시 텍스트가 center/middle 로 오정렬). box archetype(Button/Badge 등)은 rule
    //   변형 fill 이 opaque이거나 border를 가져 그대로 center/middle로 가고, height>0 box는
    //   아래 size.height 조건이 이미 center로 보낸다.
    const isInlineText = size.height === 0 && !hasOpaqueCatalogBackground;
    // 정렬 우선순위: 사용자 명시 style.textAlign > rule 명시 visual.textAlign > leadingIcon left >
    //   input field placeholder left > inline/box 기본.
    // - leading icon (ADR-912 (B+icon)): icon 옆 text 는 항상 left-align(box 기본 center 가 아님).
    //   DisclosureHeader 처럼 transparent box(height>0) 라도 leading icon 동반 text 는 좌측 정렬.
    // - visual.textAlign (2026-06-18): rule entry 가 명시적으로 정렬을 줄 수 있는 경로(미래 확장 대비).
    //   resolveSkiaVisualRule:56 이 v.textAlign 을 visual 로 전달 — 본 우선순위 추가가 소비 경로 연결.
    // - props.placeholder (2026-06-18): input field value/placeholder text(Input/SelectValue/TextField/
    //   SearchField/TextArea/Select/ComboBox/DatePicker)는 box(height>0 + opaque bg/border 또는
    //   variant 없는 shell)라 isInlineText=false → 기본 center 로 오정렬됐다. DOM `<input>`/
    //   `.react-aria-SelectValue`(starter Select.css `text-align: start`)는 좌측 정렬이 parity.
    //   `props.placeholder != null` = "사용자 입력값을 표시하는 field leaf" 의 데이터 신호 — placeholder
    //   는 정확히 input field 군 binding 만 accepts(Button/Badge/Tag/CalendarHeader/Pagination 등 center
    //   가 맞는 box 는 placeholder 미보유 → 오염 0). 컴포넌트 식별 if 아님(ADR-142 §3 — 데이터 분기).
    //   TextField 는 variants:{} 라 visual=undefined → visual.textAlign 경로로는 못 잡음, placeholder
    //   신호가 단일 진입점.
    const textAlign =
      (style?.textAlign as "left" | "center" | "right") ||
      visual?.textAlign ||
      (leadingSlot
        ? "left"
        : props.placeholder != null
          ? "left"
          : isInlineText
            ? "left"
            : "center");

    // underline 등 text-decoration 은 caller 가 rule 메타로 주입(Link.spec composition
    // rootSelectors text-decoration 의 거울). spec 직접 읽기 제거(#8).

    // line-height: rule size.lineHeight(TokenRef 또는 px) 를 그대로 전달 — Skia 경로는
    //   specShapeConverter, layout 측정 경로는 resolveShapeLineHeight 가 resolve.
    //   **TEXT_LEAF(height=0) catalog 전환 필수**: 미전달 시 measure 가 fontSize*1.5 fallback
    //   으로 떨어져 size 별 typography lineHeight 와 drift(예: text-base 24 vs 16*1.5=24 우연
    //   일치, text-xs 16 vs 18 drift). render.shapes 의 `lineHeight: size.lineHeight` 와 동형.
    //   box형(height>0)은 TEXT_LEAF_TAGS 비멤버라 measure 경로 비진입 → 측정 무영향(Skia 정렬만 동일).
    const lineHeightVal = (size as { lineHeight?: unknown }).lineHeight;

    // 세로 정렬: 사용자 명시 `style.verticalAlign: "top"` (textAlign 과 같은 데이터 분기) 이면 box 텍스트를
    //   상자 위 — y = size.paddingY (DOM 의 padding-top) · baseline top. 그 외는 inline top / box middle.
    //   TextArea 의 Input 자식 (rows 줄 상자, DOM `<textarea>` 는 위) 은 Skia sub-part 투영이 이 값을 넣는다
    //   (ADR-923 Phase 5 후속 착수 2, 2026-09-03). specShapeConverter 는 baseline top 이면 paddingTop = y.
    const textTop = style?.verticalAlign === "top";
    // 위에 붙는 텍스트 (verticalAlign top · inline leaf) 의 y = 사용자 padding-top (paddingX 와 같은 우선순위:
    //   인라인 style → rule size.paddingY → 0). 종전엔 rule paddingY 만 읽어 Text 에 padding-top 24 를 줘도
    //   Skia 는 0 이었다 (사용자 live 2026-09-20 — DOM 은 padding-top 만큼 내려간다).
    const textTopY = parsePxValue(
      style?.paddingTop ?? style?.padding,
      typeof (size as { paddingY?: unknown }).paddingY === "number"
        ? ((size as { paddingY?: number }).paddingY as number)
        : 0,
    );

    // (A box whose top · bottom lines differ — the record's side widths, `rulePaint`
    //  `borderSideWidths`: a Table cell carrying its row's line. Its middle words sit between the
    //  lines, as the DOM's content box — in the whole box they were half a pixel low, 2026-12-24.)
    const lines = Array.isArray(style?.borderSideWidths)
      ? (style.borderSideWidths as unknown[]).map((side) => Number(side) || 0)
      : undefined;
    const unevenLines =
      !textTop && !isInlineText && lines?.length === 4 && lines[0] !== lines[2];

    shapes.push({
      type: "text",
      x: textX,
      y: textTop || isInlineText ? textTopY : 0,
      text,
      fontSize,
      fontFamily: ff,
      fontWeight: fw,
      fill: textColor,
      align: textAlign,
      paddingRight: textPaddingRight,
      baseline: textTop ? "top" : isInlineText ? "top" : "middle",
      ...(unevenLines ? { contentInsetY: [lines![0]!, lines![2]!] } : {}),
      ...(lineHeightVal != null
        ? { lineHeight: lineHeightVal as unknown as number }
        : {}),
      ...(textDecoration ? { textDecoration } : {}),
    });

    // trailing icon (ADR-912 영역 B (A) Tag remove X): visual.trailingIcon 데이터로 text 우측에
    //   icon_font glyph 를 덧그린다 (Tag.spec 의 X line×2 직접 그리기를 Lucide "x" glyph 로 교체 —
    //   SearchField clear / DOM Button slot=remove 와 동일 icon 데이터). 컴포넌트별 if 아님 — 가시성
    //   조건도 데이터(ti.showProp: 어떤 boolean prop 이 true 일 때 그릴지)로 표현 → generic 렌더러는
    //   Tag 전용 prop 이름("allowsRemoving")을 모름(ADR-142 §3 — 컴포넌트 식별 분기 금지). showProp
    //   미지정 시 항상 그림(leading_icon 동형). 위치: _containerWidth(CONTAINER_DIMENSION 주입) 우측
    //   절대 배치 — 미주입(non-CONTAINER_DIMENSION_TAGS) 시 text 우측 측정 fallback.
    const ti = visual?.trailingIcon;
    if (ti && (!ti.showProp || props[ti.showProp] === true)) {
      const tiGap = ti.gap ?? 2;
      const iconSize =
        (resolveSpecIconSize(size.iconSize) ?? 0) > 0
          ? resolveSpecIconSize(size.iconSize)!
          : Math.round(fontSize * 0.75);
      const containerWidth =
        typeof props._containerWidth === "number" ? props._containerWidth : 0;
      const containerHeight =
        typeof props._containerHeight === "number"
          ? props._containerHeight
          : typeof size.height === "number" && size.height > 0
            ? size.height
            : fontSize + 8;
      // trailing icon 우측 여백 = **paddingY + insetRight**. trailing icon 이 chip 우측을 차지하는
      //   컴포넌트(Tag remove X)는 CSS 실측(md chip 94px)상 icon 우측 → chip 경계 = 7px =
      //   paddingY(4) + remove버튼 padding(2) + chip border(1). paddingY 는 상하 여백과 대칭이고,
      //   나머지 3px(remove버튼 padding + border)은 rule 데이터 `trailingIcon.insetRight` 로 표현
      //   (Tag=3). 구 `size.paddingX`(md 12)는 X 를 안쪽으로 당겨 label 침범, paddingY(4) 단독은
      //   CSS 7px 보다 작아 X 가 우측 경계에 붙음(사용자 관찰 2026-07-02). 사용자 명시 style.paddingRight
      //   는 존중. 컴포넌트 식별 if 아님 — trailingIcon 데이터로 진입한 블록의 우측 여백 규칙(ADR-142 §3).
      const insetRight = typeof ti.insetRight === "number" ? ti.insetRight : 0;
      const paddingRight =
        parsePxValue(
          style?.paddingRight ?? style?.padding,
          size.paddingY ?? size.paddingX ?? 0,
        ) + (style?.paddingRight != null ? 0 : insetRight);
      // icon 중앙 x: container width 있으면 우측 절대(우측 여백 = paddingY + insetRight), 없으면
      //   text 우측(측정 기반) fallback. 두 경로 모두 layout 모델(text | iconGap | glyph | 우측여백)과 정합.
      const iconCx =
        containerWidth > 0
          ? containerWidth - paddingRight - iconSize / 2
          : textX +
            measureSpecTextWidth(text, fontSize, ff) +
            tiGap +
            iconSize / 2;
      shapes.push({
        type: "icon_font",
        iconName: ti.name,
        x: iconCx,
        y: containerHeight / 2,
        fontSize: iconSize,
        fill: ti.color ?? textColor,
        strokeWidth: 2,
      });
    }
  }

  return shapes;
}
