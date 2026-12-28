/**
 * UI 관련 상수들을 모아둔 파일
 *
 * 아이콘 색은 놓인 자리의 글자색 (`currentColor`) 을 따른다 — 흐리게 할 자리는 그 자리의 CSS 가
 * `color: var(--fg-muted)` 를 준다. 팔레트 단을 고정하면 테마 · 선택 상태에서 대비가 무너진다.
 */

/**
 * 기본 아이콘 속성
 * 대부분의 UI 아이콘에 적용되는 기본 스타일
 */
export const iconProps = {
  color: "currentColor",
  strokeWidth: 1,
  size: 16,
};

/**
 * 편집 아이콘 속성
 * 편집 관련 아이콘에 적용되는 스타일
 */
export const iconEditProps = {
  color: "currentColor",
  strokeWidth: 1,
  size: 14,
};

/**
 * 작은 아이콘 속성
 * 작은 버튼, 인라인 아이콘에 적용되는 스타일
 */
export const iconSmall = {
  color: "currentColor",
  strokeWidth: 1,
  size: 12,
};

/**
 * 앱 아이콘 (`public/appIcon.svg`) URL — 배포 base (production `/composition/`) 를 붙인다.
 * JS 에서 루트 절대 경로로 적으면 production 에서 404 다 (`appIcon.static.test.ts` 가 막는다).
 */
export const APP_ICON_URL = `${import.meta.env.BASE_URL}appIcon.svg`;
