/**
 * CSS `url()` 글자 — 쓰기와 읽기 한 쌍.
 *
 * 따옴표 없는 `url(…)` 은 주소에 `'` · `"` · `(` · `)` · 공백이 하나라도 있으면 값 전체가 무효다
 * (bad-url-token) — 브라우저는 그 선언을 버리고 배경을 그리지 않는다. 주소는 사용자가 붙여 넣는 값
 * (서명된 CDN 주소 · data URL) 이라 이 글자들을 가질 수 있으므로 쓰는 쪽은 늘 따옴표로 감싼다.
 */

const NEEDS_ESCAPE = /[\\"\n\r\f]/g;

/** 주소 하나를 CSS 값 `url("…")` 로. `"` · `\` 는 역슬래시로, 줄바꿈은 16진 escape 로 적는다. */
export function cssUrl(url: string): string {
  const escaped = url.replace(NEEDS_ESCAPE, (char) =>
    char === "\\" || char === '"'
      ? `\\${char}`
      : `\\${char.charCodeAt(0).toString(16)} `,
  );
  return `url("${escaped}")`;
}

/** CSS 문자열 안의 escape 를 푼다 (`\"` → `"`, `\a ` → 줄바꿈). */
export function unescapeCssString(text: string): string {
  return text.replace(
    /\\(?:([0-9a-fA-F]{1,6})[ \t\n]?|([\s\S]))/g,
    (_all, hex: string | undefined, char: string | undefined) =>
      hex !== undefined
        ? String.fromCodePoint(parseInt(hex, 16))
        : (char ?? ""),
  );
}

const QUOTED_URL = /^url\(\s*(["'])((?:\\[\s\S]|(?!\1)[^\\])*)\1\s*\)/i;
const BARE_URL = /^url\(\s*([^\s"'()]*)\s*\)/i;

/**
 * CSS 값 맨 앞 `url(…)` 의 주소. 따옴표로 감싼 주소는 닫는 따옴표까지 (다른 종류의 따옴표와
 * 괄호는 주소의 일부), 따옴표 없는 주소는 CSS 가 허용하는 글자까지 읽는다. `url(` 로 시작하지
 * 않거나 주소가 비면 `undefined`.
 */
export function parseCssUrl(value: string): string | undefined {
  const text = value.trimStart();
  const quoted = QUOTED_URL.exec(text);
  if (quoted) return unescapeCssString(quoted[2]!) || undefined;
  const bare = BARE_URL.exec(text);
  return bare ? unescapeCssString(bare[1]!) || undefined : undefined;
}
