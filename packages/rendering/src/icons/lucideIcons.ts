/**
 * Lucide 아이콘 전체 — 이 파일을 import 하면 전체 path 데이터가 등록부에 설치된다.
 *
 * Builder (Canvas 는 동기 조회 · 아이콘 고르기 패널) · Preview · 테스트가 쓴다. Publish 가 닿는
 * 코드 (`packages/shared` · `apps/publish` · 이 패키지의 barrel) 는 import 하지 않는다 — 전체
 * (gzip 98 kB) 가 방문자 첫 로드에 실린다 (게이트 `publishIconData.static.test.ts`). 조회는
 * `./iconRegistry` 의 `getIconData` 하나다.
 *
 * 전체 아이콘 데이터는 lucideIconData.generated.ts에서 자동 생성됨.
 * 빌드 스크립트: packages/rendering/scripts/extract-lucide-icons.mjs
 *
 * @see https://lucide.dev/icons
 */

import {
  LUCIDE_ICON_DATA,
  LUCIDE_ALIASES,
  LUCIDE_ICON_NAMES,
} from "./lucideIconData.generated";
import { installAllIconData } from "./iconRegistry";
import { SPECTRUM_ICON_NAMES } from "./spectrumIcons";

installAllIconData(LUCIDE_ICON_DATA, LUCIDE_ALIASES);

export { getIconData } from "./iconRegistry";
export type { LucideIconData } from "./iconRegistry";

/**
 * 전체 아이콘 이름 목록 (검색/UI용)
 */
export { LUCIDE_ICON_NAMES, LUCIDE_ALIASES };

/** 편집기 검색에서 제공하는 Lucide 및 S2 공통 glyph. */
export const ICON_NAMES: readonly string[] = [
  ...LUCIDE_ICON_NAMES,
  ...SPECTRUM_ICON_NAMES,
];
