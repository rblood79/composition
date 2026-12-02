/**
 * Tree Helper Functions & Types
 *
 * 🚀 Performance: 컴포넌트 외부로 추출하여 불필요한 재생성 방지
 */

import type { ElementProps } from "../../../../types/builder/elementProps.types";

// ============================================
// Types
// ============================================

export type WithTag = { type: string };
export type WithProps = { props: ElementProps };

// ============================================
// Icon Props (상수)
// ============================================

export const ICON_EDIT_PROPS = {
  color: "#171717",
  stroke: 1,
  size: 16,
} as const;
