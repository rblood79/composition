/** 접기가 결과를 바꿀 수 있는 content — 줄바꿈 · 탭 · 공백 run · 앞뒤 공백 */
const NEEDS_COLLAPSE = /[\r\n\t]| {2}|^\s|\s$/;

/** normal · nowrap 에서 segment break (`\n` · `\r\n` · `\r`) 와 그 주변 공백 → 공백 1개. */
export function transformSegmentBreaks(content: string): string {
  return content.replace(/[ \t]*(?:\r\n|\r|\n)+[ \t]*/g, " ");
}

/** white-space 가 segment break 를 접는가 (normal · nowrap). */
export function collapsesSegmentBreaks(
  whiteSpace: string | undefined,
): boolean {
  return (
    whiteSpace == null || whiteSpace === "normal" || whiteSpace === "nowrap"
  );
}

/**
 * 렌더·측정 입력용 공백 처리.
 * - normal · nowrap: segment break → 공백, 공백 run → 1개, 줄 앞뒤 공백 제거
 * - pre-line: 공백 run → 1개, `\n` 은 hard break 로 보존 (줄 앞뒤 공백 제거)
 * - pre · pre-wrap: 그대로
 */
export function collapseTextWhiteSpace(
  content: string,
  whiteSpace: string | undefined,
): string {
  const ws = whiteSpace ?? "normal";
  if (ws === "pre" || ws === "pre-wrap") return content;
  // 접을 것이 없는 흔한 단일행 content 는 정규식 3회 없이 그대로 (per-node 렌더 경로)
  if (!NEEDS_COLLAPSE.test(content)) return content;
  if (ws === "pre-line") {
    return content
      .replace(/\r\n|\r/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/ ?\n ?/g, "\n");
  }
  return (
    transformSegmentBreaks(content)
      .replace(/[ \t]+/g, " ")
      // CSS collapses ASCII spaces; NBSP is glue in an inline stream, including at span edges.
      .replace(/^ +| +$/g, "")
  );
}
