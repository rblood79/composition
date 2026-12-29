import { useCatalogSlotProps } from "./catalogSlotContexts";
/**
 * StatusLight Component — 상태 표시 dot + 라벨 (Spectrum 2 StatusLight).
 *
 * **ADR-912 진로 1번 StatusLight proof slice (internal leaf catalog 발효, 2026-06-06)**:
 *   StatusLight 은 catalog 미등록 상태에서 spec.render.shapes(StatusLight.spec.ts:362-425)가
 *   Skia 시각 source 였고, DOM 은 rendererMap.renderStatusLight 가 담당. factory `children: []`
 *   (자식 Element 아님) + label 은 props.children → catalog cutover DOM 경로가
 *   INTERNAL_RENDERERS["statuslight"] 를 React 컴포넌트로 렌더(IllustratedMessage 선례 동형).
 *
 *   **dot 색 = rule 기반 20 variant (DOM/Skia 대칭)**: StatusLight 은 dot 인디케이터라 generated CSS
 *   (`react-aria-{Type}[data-variant] { background }`, 컨테이너에 칠함)를 쓸 수 없는 outlier
 *   (archetype simple 41 컴포넌트 중 유일 — 나머지는 컨테이너 색이 정확). generated CSS dot redirect 는
 *   CSSGenerator broad-shared rework(41 컴포넌트 공유) 라 격리 회피. 대신 본 컴포넌트가
 *   resolveComponentRule("StatusLight").variants[v].paint.backgroundColor 의 기본 값(TokenRef) → colorTokenToCss 로
 *   dot 에 인라인 색 적용. Skia escape(skiaPrimitives.ts status_light)도 같은 rule fill base 를
 *   읽으므로 양쪽이 같은 source(rule) → 시각 대칭. (사용자 결정 2026-06-06: "DOM 도 rule 기반 20 variant")
 *
 * D1: composition `<div>` (점 svg circle + label span — S2 StatusLight 의 점 모양, 2026-11-18. internal source, INTERNAL_RENDERERS 어댑터).
 * D2: variant(20종: neutral/informative/positive/notice/negative + named color 15) + size(sm/md/lg/xl) + children.
 * D3: dot 색 = rule fill base(theme rule SSOT). Skia escape ↔ DOM 인라인 style 시각 대칭.
 */

import React from "react";
import { resolveComponentRule } from "../catalog/resolvers/resolveComponentRule";
import { colorTokenToCss } from "../catalog/resolvers/colorTokenToCss";
import { paintAt } from "../catalog/rule/rulePaintTree";
import {
  ruleLengthCss,
  ruleSizeLengthRef,
  tokenToCSSVar,
  withCatalogTokenVars,
} from "@composition/rendering";

export interface StatusLightProps {
  slot?: string | null;
  ref?: React.Ref<HTMLDivElement>;
  /** 상태 색 variant (rule table 의 20 variant) */
  variant?: string;
  /** 크기 */
  size?: "S" | "M" | "L" | "XL";
  /** 라벨 텍스트 */
  children?: React.ReactNode;
  /** 인라인 style override (cutover 경로의 toReactStyle 결과) */
  style?: React.CSSProperties;
  /** 추가 className */
  className?: string;
  /**
   * cutover 경로(toRacProps propPassthrough)가 함께 emit 하는 `data-*` 속성(예: data-variant,
   * data-size). root `<div>` 에 passthrough 하여 CSS/debug marker 보존. dot 색 계산엔 props.variant 사용.
   */
  [dataAttr: `data-${string}`]: string | undefined;
}

// size → dot px (rule `indicator.dotSize` 가 없을 때의 폴백).
const DOT_SIZE: Record<string, number> = { S: 8, M: 10, L: 12, XL: 14 };

/**
 * StatusLight — 상태 dot + 라벨.
 *
 * cutover DOM 경로(renderCatalogDom)가 marker props/style 을 주입하므로,
 * 본 컴포넌트는 variant/size/children + style/className 만 소비한다.
 * dot 색은 theme rule(resolveComponentRule)의 variant fill base — 하드코딩 맵 아님(20 variant 대칭).
 */
export function StatusLight(ownProps: StatusLightProps): React.ReactElement {
  const [contextProps, ref] = useCatalogSlotProps<
    StatusLightProps,
    HTMLDivElement
  >("StatusLight", ownProps, ownProps.ref);
  const {
    ref: _ownRef,
    slot,
    variant = "neutral",
    size = "M",
    children,
    style,
    className,
    ...rest
  } = contextProps;
  const sizeKey = String(size).toUpperCase();

  // dot 색 = rule fill base (20 variant) → CSS. Skia escape 와 같은 source.
  const rule = resolveComponentRule("StatusLight");
  // 글자 = rule `sizes[size].fontSize` 토큰의 DOM 변수 (생성 CSS 와 같은 `--catalog-token-*`). px 표를 두면
  //   Preview · Publish 의 터치 벌 (ADR-295 Phase 2) 에서 Canvas 만 커진다.
  const ruleFont = rule?.sizes?.[sizeKey]?.fontSize ?? rule?.sizes?.M?.fontSize;
  const fontSize =
    typeof ruleFont === "string"
      ? withCatalogTokenVars(
          tokenToCSSVar(ruleFont as Parameters<typeof tokenToCSSVar>[0]),
        )
      : undefined;
  // 행 = 글자 한 줄 (S2 wrapper `font: controlFont()` — 높이 지정 없음, ADR-295 후속 B3): rule `lineHeight` 토큰의 DOM 변수.
  const ruleLine =
    rule?.sizes?.[sizeKey]?.lineHeight ?? rule?.sizes?.M?.lineHeight;
  const lineHeight =
    typeof ruleLine === "string"
      ? withCatalogTokenVars(
          tokenToCSSVar(ruleLine as Parameters<typeof tokenToCSSVar>[0]),
        )
      : undefined;
  // dot 지름 = rule sizes[size].indicator.dotSize (Skia · Canvas 폭 계산과 같은 source).
  //   S2 `light` 의 `size` (rem × `--s2-scale`) — rule 의 `scaled(n)` 이라 기기 식으로 (터치 × 1.25, ADR-295 후속).
  const indicator = rule?.sizes?.[sizeKey]?.indicator;
  const dotRef = indicator
    ? ruleSizeLengthRef(indicator, "dotSize")
    : undefined;
  const dotSize =
    (dotRef ? ruleLengthCss(dotRef) : undefined) ??
    indicator?.dotSize ??
    DOT_SIZE[sizeKey] ??
    10;
  const fillBase = paintAt(rule?.variants?.[variant]?.paint.backgroundColor);
  const dotColor = colorTokenToCss(fillBase);
  const textColor = colorTokenToCss(
    paintAt(rule?.variants?.[variant]?.paint.color),
  );

  // catalog sizes[size].height read-through (0 = 글자 줄 — S2, ADR-295 후속 B3. 전 ADR-151 B9 의 고정 높이).
  // 점 ↔ 글자 = rule `sizes[size].gap` — S2 `text-to-visual` 형 (6/14 em, 터치 8/17 em). 그 식을 기기 변수로
  //   (Canvas 는 같은 rule 값의 desktop 숫자 — ADR-295 후속).
  const gapBlock = rule?.sizes?.[sizeKey] ?? rule?.sizes?.M;
  const gapRef = gapBlock ? ruleSizeLengthRef(gapBlock, "gap") : undefined;
  const gap =
    (gapRef ? ruleLengthCss(gapRef) : undefined) ??
    (typeof gapBlock?.gap === "number" ? gapBlock.gap : 8);
  const ruleHeight = rule?.sizes?.[sizeKey]?.height;
  const boxHeight =
    typeof ruleHeight === "number" && ruleHeight > 0 ? ruleHeight : undefined;

  return (
    <div
      {...rest}
      ref={ref}
      slot={slot ?? undefined}
      style={{
        // The rule's `inline-flex` (`COMPONENT_RULES_TABLE.StatusLight` — the Canvas box fits its
        // dot and label; a block `flex` took the parent's width).
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap,
        // (S2 `wrapper` sets the words' font and color itself — a Card's or the page's does not reach
        //  them; an authored value does.)
        fontSize,
        lineHeight,
        color: textColor,
        ...(boxHeight !== undefined ? { height: boxHeight } : {}),
        ...style,
      }}
      className={className}
    >
      {/* 점 = S2 `light` 의 `svg > circle` (fill = 상태 색, overflow visible — iOS 에서 잘리지 않게). */}
      <svg
        aria-hidden="true"
        style={{
          width: dotSize,
          height: dotSize,
          fill: dotColor,
          overflow: "visible",
          flexShrink: 0,
        }}
      >
        <circle r="50%" cx="50%" cy="50%" />
      </svg>
      {children != null && children !== "" && <span>{children}</span>}
    </div>
  );
}
