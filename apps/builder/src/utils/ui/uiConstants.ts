/**
 * UI 관련 상수들을 모아둔 파일
 */

/**
 * 기본 아이콘 속성
 * 대부분의 UI 아이콘에 적용되는 기본 스타일
 */
export const iconProps = {
    color: 'var(--color-gray-400)',
    strokeWidth: 1,
    size: 16
};

/**
 * 편집 아이콘 속성
 * 편집 관련 아이콘에 적용되는 스타일
 */
export const iconEditProps = {
    color: 'var(--color-gray-300)',
    strokeWidth: 1,
    size: 14
};

/**
 * 작은 아이콘 속성
 * 작은 버튼, 인라인 아이콘에 적용되는 스타일
 */
export const iconSmall = {
    color: 'var(--color-gray-500)',
    strokeWidth: 1,
    size: 12
};

/**
 * 앱 아이콘 (`public/appIcon.svg`) URL — 배포 base (production `/composition/`) 를 붙인다.
 * JS 에서 루트 절대 경로로 적으면 production 에서 404 다 (`appIcon.static.test.ts` 가 막는다).
 */
export const APP_ICON_URL = `${import.meta.env.BASE_URL}appIcon.svg`;
