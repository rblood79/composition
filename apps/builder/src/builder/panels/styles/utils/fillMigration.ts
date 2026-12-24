/**
 * fills가 비어 있으면 backgroundColor에서 편집용 FillItem을 읽는다.
 * 이 모듈의 변환은 저장된 요소를 변경하지 않는다.
 */

import type {
  FillItem,
  ColorFillItem,
  LinearGradientFillItem,
  RadialGradientFillItem,
  AngularGradientFillItem,
  ImageFillItem,
  MeshGradientFillItem,
} from "../../../../types/builder/fill.types";
import {
  FillType,
  createDefaultColorFill,
} from "../../../../types/builder/fill.types";
import { cssUrl } from "@composition/shared";
import { normalizeToHex8, gradientStopsToCss } from "./colorUtils";

export const LEGACY_BACKGROUND_FILL_ID = "__legacy_background_fill__";

export interface FillReadSource {
  fills?: FillItem[] | null;
  props?: {
    style?: {
      backgroundColor?: string | null;
    } | null;
  } | null;
}

/**
 * Element의 backgroundColor CSS string → FillItem[] 변환
 *
 * @param backgroundColor CSS backgroundColor 값 (예: "#FF0000", "rgb(255,0,0)")
 * @returns FillItem[] (빈 값이면 빈 배열)
 */
export function migrateBackgroundColor(
  backgroundColor: string | undefined | null,
): FillItem[] {
  if (
    !backgroundColor ||
    backgroundColor === "transparent" ||
    backgroundColor === ""
  ) {
    return [];
  }

  // CSS 변수 참조는 마이그레이션 불가 — 빈 배열 반환
  if (backgroundColor.startsWith("var(") || backgroundColor.startsWith("$--")) {
    return [];
  }

  const hex8 = normalizeToHex8(backgroundColor);

  return [
    {
      ...createDefaultColorFill(hex8),
      id: LEGACY_BACKGROUND_FILL_ID,
    },
  ];
}

/**
 * Element에서 fills 배열 보장
 * - element.fills가 있으면 그대로 반환
 * - 없으면 backgroundColor에서 마이그레이션
 *
 * @param fills 기존 fills 배열 (있을 수도 없을 수도)
 * @param backgroundColor CSS backgroundColor 값
 * @returns FillItem[] (항상 배열, 빈 배열 가능)
 */
export function ensureFills(
  fills: FillItem[] | undefined | null,
  backgroundColor: string | undefined | null,
): FillItem[] {
  if (fills && fills.length > 0) {
    return fills;
  }
  return migrateBackgroundColor(backgroundColor);
}

export function resolveElementFills(
  element: FillReadSource | undefined | null,
): FillItem[] {
  return ensureFills(element?.fills, element?.props?.style?.backgroundColor);
}

/**
 * fills 배열 → CSS background 속성 변환
 * Color → backgroundColor, Gradient → backgroundImage
 *
 * @param fills FillItem 배열
 * @returns { backgroundColor?, backgroundImage? }
 */
export function fillsToCssBackground(fills: FillItem[]): {
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundSize?: string;
} {
  if (!fills || fills.length === 0) return {};

  for (let i = fills.length - 1; i >= 0; i--) {
    const fill = fills[i];
    if (!fill.enabled) continue;

    switch (fill.type) {
      case FillType.Color: {
        const hex6 = (fill as ColorFillItem).color.slice(0, 7);
        return { backgroundColor: hex6 };
      }
      case FillType.LinearGradient: {
        const lg = fill as LinearGradientFillItem;
        const stops = gradientStopsToCss(lg.stops);
        return {
          backgroundImage: `linear-gradient(${lg.rotation}deg, ${stops})`,
        };
      }
      case FillType.RadialGradient: {
        const rg = fill as RadialGradientFillItem;
        const stops = gradientStopsToCss(rg.stops);
        const cx = Math.round(rg.center.x * 100);
        const cy = Math.round(rg.center.y * 100);
        return {
          backgroundImage: `radial-gradient(circle at ${cx}% ${cy}%, ${stops})`,
        };
      }
      case FillType.AngularGradient: {
        const ag = fill as AngularGradientFillItem;
        const stops = gradientStopsToCss(ag.stops);
        const cx = Math.round(ag.center.x * 100);
        const cy = Math.round(ag.center.y * 100);
        return {
          backgroundImage: `conic-gradient(from ${ag.rotation}deg at ${cx}% ${cy}%, ${stops})`,
        };
      }
      case FillType.Image: {
        const img = fill as ImageFillItem;
        if (!img.url) continue;
        const sizeMap: Record<string, string> = {
          stretch: "100% 100%",
          fill: "cover",
          fit: "contain",
        };
        return {
          backgroundImage: cssUrl(img.url),
          backgroundSize: sizeMap[img.mode] ?? "cover",
        };
      }
      case FillType.MeshGradient: {
        const mg = fill as MeshGradientFillItem;
        if (!mg.points || mg.points.length < 4) continue;
        // SVG mask로 4코너 bilinear interpolation 근사
        // 하단: BL→BR 수평 gradient, 상단: TL→TR 수평 gradient + 수직 mask(위=불투명, 아래=투명)
        const tl = mg.points[0].color.slice(0, 7);
        const tr = mg.points[1].color.slice(0, 7);
        const bl = mg.points[2].color.slice(0, 7);
        const br = mg.points[3].color.slice(0, 7);
        const svg = [
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">',
          "<defs>",
          `<linearGradient id="t"><stop offset="0" stop-color="${tl}"/><stop offset="1" stop-color="${tr}"/></linearGradient>`,
          `<linearGradient id="b"><stop offset="0" stop-color="${bl}"/><stop offset="1" stop-color="${br}"/></linearGradient>`,
          '<linearGradient id="m" x2="0" y2="1"><stop offset="0" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>',
          '<mask id="fade"><rect width="100" height="100" fill="url(#m)"/></mask>',
          "</defs>",
          '<rect width="100" height="100" fill="url(#b)"/>',
          '<rect width="100" height="100" fill="url(#t)" mask="url(#fade)"/>',
          "</svg>",
        ].join("");
        return {
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
          backgroundSize: "100% 100%",
        };
      }
      default:
        continue;
    }
  }

  return {};
}
