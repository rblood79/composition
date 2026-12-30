import {
  catalogAvatarCssSize,
  type AvatarSize,
} from "../catalog/document/avatarSizeValue";
import { useCatalogSlotProps } from "./catalogSlotContexts";
/**
 * Avatar Component — 사용자 아바타 circle bg + image | initials placeholder.
 *
 * **ADR-912 진로 1번 Avatar proof slice (internal leaf catalog 발효, 2026-06-06)**:
 *   Avatar 는 catalog 미등록 상태에서 구 spec.render.shapes(Avatar.spec.ts, 2026-06-16 삭제)가 Skia
 *   시각 source 였고, DOM 은 rendererMap.renderAvatar(LayoutRenderers.tsx:1269) inline 함수가 담당했다. factory
 *   `children: []`(leaf, 자식 Element 아님) + src/alt/initials 는 props → catalog cutover DOM 경로가
 *   INTERNAL_RENDERERS["avatar"] 를 React 컴포넌트로 렌더(StatusLight 선례 동형).
 *
 *   **circle bg 색 + text 색 = rule(DOM/Skia 대칭)**: Avatar circle 배경/이니셜 텍스트 색을
 *   resolveComponentRule("Avatar").variants.default.paint 의 기본 배경 / 글자(TokenRef) → colorTokenToCss
 *   로 변환해 인라인 적용. Skia escape(skiaPrimitives.ts avatar)도 같은 rule 값을 읽으므로 양쪽이
 *   같은 source → 시각 대칭. (legacy renderAvatar 의 var(--bg-muted)/var(--fg) 하드코딩과 동일 값:
 *   {color.neutral-subtle}=var(--bg-muted), {color.neutral}=var(--fg) — drift 0)
 *
 *   **fontSize 는 size→px 맵(spec typography token 대응)**: xs=10/sm=12/md=14/lg=16/xl=18
 *   (Avatar.spec sizes fontSize = text-2xs..text-lg). Skia escape 와 동일 맵 → 이니셜 크기 대칭.
 *   (legacy renderAvatar 의 `size*0.4` 와 다름 — spec typography token 이 정본).
 *
 * D1: composition `<div>` (circle bg + img|initials span, internal source, INTERNAL_RENDERERS 어댑터).
 * D2: src(image URL) + alt + initials(fallback) + size(number/lh/legacy name).
 * D3: circle bg 색 = rule fill base / 이니셜 색 = rule text(theme rule SSOT). Skia escape ↔ DOM 대칭.
 */

import React, { useCallback, useSyncExternalStore } from "react";
import { resolveComponentRule } from "../catalog/resolvers/resolveComponentRule";
import { colorTokenToCss } from "../catalog/resolvers/colorTokenToCss";
import { paintAt } from "../catalog/rule/rulePaintTree";
import { resolveAssetUrl, subscribeAssetUrls } from "../utils/assetRef";
import { tokenToCSSVar } from "@composition/rendering";

export interface AvatarProps {
  slot?: string | null;
  ref?: React.Ref<HTMLDivElement>;
  /** 이미지 URL (있으면 img, 없으면 initials fallback) */
  src?: string;
  /** 대체 텍스트 (img alt, initials 미지정 시 첫 2글자 fallback) */
  alt?: string;
  /** 이니셜 텍스트 (src 없을 때 표시) */
  initials?: string;
  /** 크기 */
  size?: AvatarSize;
  /** S2 `isOverBackground` — 배경색 외곽선 (1px, 숫자 크기 64 이상 2px) */
  isOverBackground?: boolean;
  /** 인라인 style override (cutover 경로의 toReactStyle 결과) */
  style?: React.CSSProperties;
  /** 추가 className */
  className?: string;
  /**
   * cutover 경로(toRacProps propPassthrough)가 함께 emit 하는 `data-*` 속성(예: data-size).
   * root `<div>` 에 passthrough 하여 CSS/debug marker 보존. 크기 계산엔 props.size 사용.
   */
  [dataAttr: `data-${string}`]: string | undefined;
}

// size → 지름 px (rule COMPONENT_RULES_TABLE.Avatar sizes height 와 정합).
const DIAMETER: Record<string, number> = {
  XS: 24,
  S: 28,
  M: 32,
  L: 40,
  XL: 48,
};
// size → 이니셜 fontSize px (rule Avatar sizes fontSize = typography text-2xs..text-lg).
const FONT_SIZE: Record<string, number> = {
  XS: 10,
  S: 12,
  M: 14,
  L: 16,
  XL: 18,
};

/**
 * Avatar — circle bg + image | initials.
 *
 * cutover DOM 경로(renderCatalogDom)가 marker props/style 을 주입하므로,
 * 본 컴포넌트는 src/alt/initials/size/isOverBackground + style/className 만 소비한다.
 * circle bg/이니셜 색은 theme rule(resolveComponentRule)의 variant fill base / text.
 */
export function Avatar(ownProps: AvatarProps): React.ReactElement {
  const [contextProps, ref] = useCatalogSlotProps<AvatarProps, HTMLDivElement>(
    "Avatar",
    ownProps,
    ownProps.ref,
  );
  const {
    ref: _ownRef,
    slot,
    src,
    alt,
    initials,
    size = 24,
    isOverBackground,
    style,
    className,
    ...rest
  } = contextProps;
  // ADR-235 — `asset:` 참조 해석 (준비 전이면 이니셜 — 바이트가 준비되면 다시 그린다)
  const readSrc = useCallback(() => (src ? resolveAssetUrl(src) : null), [src]);
  const resolvedSrc = useSyncExternalStore(
    subscribeAssetUrls,
    readSrc,
    readSrc,
  );
  const sizeKey = String(size).toUpperCase();
  const diameter = catalogAvatarCssSize(size);
  const fontSize = FONT_SIZE[sizeKey] ?? 14;

  // circle bg / 이니셜 색 = rule 칠 트리의 기본 배경 / 글자 (ADR-297). Skia escape 와 같은 source.
  const rule = resolveComponentRule("Avatar");
  const variant = rule?.variants?.default;
  const bgColor = colorTokenToCss(
    paintAt(variant?.paint.backgroundColor),
    "var(--bg-muted)",
  );
  const textColor = colorTokenToCss(paintAt(variant?.paint.color), "var(--fg)");

  const label = initials || alt?.slice(0, 2).toUpperCase() || "?";
  // S2 `isOverBackground`: a solid outline in the background color — 2px at 64px (S2
  // `imageStyles` `isLarge`); the Canvas `avatar` primitive's ring.
  const numericSize = typeof size === "number" ? size : DIAMETER[sizeKey];
  const isLineHeightSize = typeof size === "string" && size.endsWith("lh");
  const outlineWidth = isLineHeightSize
    ? "min(2px, max(1px, calc((((1lh / 64) - 1px) * 9999) + 1px)))"
    : `${numericSize >= 64 ? 2 : 1}px`;
  const outline = isOverBackground
    ? `${outlineWidth} solid var(--bg)`
    : undefined;

  return (
    <div
      {...rest}
      ref={ref}
      slot={slot ?? undefined}
      style={{
        width: diameter,
        height: diameter,
        // (The rule's `full` — a circle while square, a pill when the author sizes one side.)
        borderRadius: tokenToCSSVar("{radius.full}"),
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: bgColor,
        color: textColor,
        ...(!isLineHeightSize ? { fontSize } : {}),
        fontWeight: 500,
        flexShrink: 0,
        ...(outline ? { outline } : {}),
        ...style,
      }}
      className={className}
    >
      {resolvedSrc ? (
        <img
          src={resolvedSrc}
          // S2 Avatar `alt = ''` — decorative unless the author names it.
          alt={alt ?? ""}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <span
          style={
            isLineHeightSize
              ? { fontSize: style?.fontSize ?? fontSize }
              : undefined
          }
        >
          {label}
        </span>
      )}
    </div>
  );
}
