/**
 * CSS Text Wrapping Utilities (ADR-008)
 *
 * CanvasKit Paragraph API를 사용하여 CSS word-break / overflow-wrap를 에뮬레이션하는
 * 공유 유틸리티. nodeRendererText 의 needsFallback 분기가 사용.
 *
 * @since 2026-03-02
 */

import type {
  CanvasKit,
  FontMgr,
  Paragraph,
  ParagraphStyle,
} from "canvaskit-wasm";
import { preprocessTokens, tokenize } from "./canvas2dSegmentCache";

// ============================================
// CanvasKit 단어 폭 측정 헬퍼
// ============================================

/**
 * CanvasKit ParagraphBuilder로 단일 토큰(단어/문자)의 폭을 측정한다.
 *
 * @param ck - CanvasKit 인스턴스
 * @param paraStyle - ParagraphStyle 객체
 * @param fontMgr - FontManager
 * @param token - 측정할 텍스트 토큰
 * @returns 토큰의 intrinsic width (px)
 */
export function measureTokenWidth(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fontMgr: FontMgr,
  token: string,
): number {
  const b = ck.ParagraphBuilder.Make(paraStyle, fontMgr);
  b.addText(token);
  const p = b.build();
  p.layout(1e6);
  const w = p.getMaxIntrinsicWidth();
  p.delete();
  b.delete();
  return w;
}

// ============================================
// CSS 줄바꿈 에뮬레이션
// ============================================

/**
 * CSS word-break:normal 줄바꿈 시뮬레이션
 *
 * CSS 동작: 단어 경계(공백)에서만 줄바꿈. 긴 단어는 overflow하되 컨테이너 width 유지.
 * CanvasKit 한계: 단일 layout width만 지원 → 긴 단어를 수용하면 모든 줄이 넓어짐.
 *
 * 해결: 단어 폭을 측정하여 CSS 규칙대로 수동 줄바꿈 후, \n 삽입된 텍스트와
 * max(maxWidth, maxWordWidth) 레이아웃 폭을 반환한다.
 * → CanvasKit이 수동 줄바꿈을 유지하면서 긴 단어도 문자 분할 없이 렌더링.
 *
 * @param ck - CanvasKit 인스턴스
 * @param paraStyle - ParagraphStyle 객체
 * @param fontMgr - FontManager
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @returns 줄바꿈 삽입된 텍스트와 effectiveWidth
 */
export function cssNormalBreakProcess(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fontMgr: FontMgr,
  text: string,
  maxWidth: number,
): { text: string; effectiveWidth: number } {
  // `\n` 은 hard break (pre 계열 — normal 은 여기 오기 전에 공백으로 접혔다). 조각마다 따로 접고
  //   `\n` 으로 다시 잇는다 (ADR-027 후속 5, 사용자 live 2026-09-20: pre-wrap Text 의 첫 조각이 폭을
  //   넘자 `/\s+/` split 이 `\n` 을 삼켜 Skia 5줄 ↔ 상자·Preview 8줄).
  if (text.includes("\n")) {
    const parts: string[] = [];
    let effectiveWidth = maxWidth;
    for (const segment of text.split("\n")) {
      if (!segment) {
        parts.push("");
        continue;
      }
      const r = cssNormalBreakProcess(
        ck,
        paraStyle,
        fontMgr,
        segment,
        maxWidth,
      );
      parts.push(r.text);
      effectiveWidth = Math.max(effectiveWidth, r.effectiveWidth);
    }
    return { text: parts.join("\n"), effectiveWidth };
  }

  // 줄바꿈 단위는 Canvas 2D 힌트 경로와 같은 토큰화 (Intl.Segmenter · CJK 문자 사이 break · 금칙)
  //   — 종전 `split(/\s+/)` 은 한글 연속을 한 단어로 봐 (2026-09-20 sweep) 이 폴백 경로 (wordSpacing ·
  //   small-caps · letterSpacing 미지원) 에서만 Chrome 보다 줄이 적었다. 공백 토큰은 줄 끝에서 hang.
  //   호출 조건이 `wordBreak === "normal"` 이라 토큰화도 normal.
  const tokens = preprocessTokens(tokenize(text, "normal"), "normal");
  if (!tokens.some((t) => !/^\s+$/.test(t.text)))
    return { text, effectiveWidth: maxWidth };

  // Early exit: 전체 텍스트의 intrinsic width가 maxWidth 이내이면
  // 수동 줄바꿈 불필요 (개별 단어 합산은 커닝/셰이핑으로 인해 전체보다 넓을 수 있음)
  const fb = ck.ParagraphBuilder.Make(paraStyle, fontMgr);
  fb.addText(text);
  const fp = fb.build();
  fp.layout(1e6);
  const fullIntrinsic = fp.getMaxIntrinsicWidth();
  fp.delete();
  fb.delete();
  if (fullIntrinsic <= maxWidth) {
    return { text, effectiveWidth: maxWidth };
  }

  // 1. 각 토큰 폭 측정. 공백 토큰은 wordSpacing 을 직접 더한다 — skparagraph 는 줄 첫 공백에
  //   wordSpacing 을 안 주므로 낱개 " " paragraph 측정엔 실리지 않는다 (Chrome: 공백마다 가산).
  const wordSpacing =
    (paraStyle as { textStyle?: { wordSpacing?: number } }).textStyle
      ?.wordSpacing ?? 0;
  let maxWordWidth = 0;
  const widths = tokens.map((t) => {
    let w = measureTokenWidth(ck, paraStyle, fontMgr, t.text);
    if (/^\s+$/.test(t.text)) {
      if (wordSpacing) w += wordSpacing * (t.text.match(/ /g) ?? []).length;
    } else if (w > maxWordWidth) {
      maxWordWidth = w;
    }
    return w;
  });

  // 2. CSS 줄바꿈 시뮬레이션 — computeLines (canvas2dSegmentCache) 와 같은 규칙:
  //   공백은 보류 (hang) · 비-breakable (구두점) 은 앞 토큰에 붙고 · breakable 앞에서만 줄을 나눈다.
  const lines: string[] = [""];
  let lineW = 0;
  let pending = "";
  let pendingW = 0;
  for (let i = 0; i < tokens.length; i++) {
    const { text: tt, breakable } = tokens[i];
    const w = widths[i];
    if (/^\s+$/.test(tt)) {
      pending += tt;
      pendingW += w;
      continue;
    }
    if (breakable && lineW > 0 && lineW + pendingW + w > maxWidth) {
      lines.push(tt);
      lineW = w;
    } else {
      lines[lines.length - 1] += pending + tt;
      lineW += pendingW + w;
    }
    pending = "";
    pendingW = 0;
  }
  if (pending) lines[lines.length - 1] += pending;

  return {
    text: lines.join("\n"),
    effectiveWidth: Math.max(maxWidth, Math.ceil(maxWordWidth)),
  };
}

/**
 * CSS word-break:keep-all 에뮬레이션 — effectiveWidth 계산
 *
 * keep-all: CJK 연속 문자열을 하나의 "단어"로 취급하여
 * 공백에서만 분할한다 (CJK 문자 사이 분할 금지).
 *
 * @param ck - CanvasKit 인스턴스
 * @param paraStyle - ParagraphStyle 객체
 * @param fontMgr - FontManager
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @param allowOverflowBreak - true면 단어가 maxWidth 초과 시 CanvasKit 기본 분할 허용
 * @returns effectiveWidth (px)
 */
export function computeKeepAllWidth(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fontMgr: FontMgr,
  text: string,
  maxWidth: number,
  allowOverflowBreak: boolean,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return maxWidth;

  let maxWordWidth = 0;
  for (const word of words) {
    const ww = measureTokenWidth(ck, paraStyle, fontMgr, word);
    if (ww > maxWordWidth) maxWordWidth = ww;
  }

  if (allowOverflowBreak && maxWordWidth > maxWidth) return maxWidth;
  return Math.max(maxWidth, Math.ceil(maxWordWidth));
}

/**
 * CSS overflow-wrap:break-word 전처리
 *
 * maxWidth를 초과하는 단어 앞에 \n을 삽입하여 새 줄로 이동시키고,
 * 내부에 ZWS를 삽입하여 문자 단위 줄바꿈을 허용한다.
 * 이를 통해 CanvasKit이 CSS break-word와 유사하게 렌더링한다.
 *
 * nodeRendererText(렌더링) 가 사용한다.
 *
 * @param ck - CanvasKit 인스턴스
 * @param paraStyle - ParagraphStyle 객체
 * @param fontMgr - FontManager
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @returns ZWS/\n 전처리된 텍스트
 */
export function preprocessBreakWordText(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fontMgr: FontMgr,
  text: string,
  maxWidth: number,
): string {
  // 같은 토큰화 (2026-09-20 sweep) — 한글 연속은 문자마다 토큰이라 폭이 maxWidth 를 넘는 "단어" 가
  //   아니고, CanvasKit 이 힌트 없이도 문자 사이에서 접는다 (라틴 긴 단어만 ZWS 분할).
  const tokens = preprocessTokens(tokenize(text, "normal")).map((t) => t.text);
  const result: string[] = [];
  let hasContentBefore = false;

  for (const token of tokens) {
    if (!token) continue;

    if (/^\s+$/.test(token)) {
      result.push(token);
      continue;
    }

    // 단어 폭 측정
    const ww = measureTokenWidth(ck, paraStyle, fontMgr, token);

    if (ww > maxWidth) {
      // maxWidth 초과 단어: 앞에 \n 삽입하여 새 줄로 이동 + ZWS로 문자 분할
      if (hasContentBefore && result.length > 0) {
        const lastIdx = result.length - 1;
        if (/^\s+$/.test(result[lastIdx])) {
          result[lastIdx] = "\n";
        }
      }
      result.push(Array.from(token).join("\u200B"));
    } else {
      result.push(token);
    }

    hasContentBefore = true;
  }

  return result.join("");
}

/** White space a line never breaks at (NBSP · figure space · narrow NBSP · word joiner). */
const NO_BREAK_SPACES: ReadonlySet<string> = new Set([
  "\u00a0",
  "\u2007",
  "\u202f",
  "\u2060",
]);

/**
 * CSS starts a word it has to break (`overflow-wrap: break-word | anywhere`) on a line of its own:
 * the word first goes to the next line, and breaks there only because it is still too long.
 * SkParagraph breaks it where it stands, in the room left on its line — "Alpha antidis… / …" where
 * the Preview draws "Alpha / antidis…" (a TokenField's value at 240: 5 lines against 7,
 * 2026-12-24). A paragraph of one style is told by its break hints (`preprocessBreakWordText`);
 * one that breaks its own lines (styled runs — ADR-299, and the layout measure) is corrected from
 * its own layout: `lineStarts` are the line starts of the paragraph laid out at the box's width, as
 * indices of `text`.
 *
 * The first word the paragraph split that did not start its line gets the white space before it
 * made a line break — one character for one, so every index of `text` stands (the runs' ranges).
 * `text` itself when no word is so split: lay out and ask again until it comes back unchanged
 * (each turn takes one space, so it ends).
 */
export function breakBeforeSplitWord(
  text: string,
  lineStarts: readonly number[],
): string {
  if (lineStarts.length < 2) return text;
  const tokens = preprocessTokens(tokenize(text, "normal"));
  let length = 0;
  for (const token of tokens) length += token.text.length;
  // (Tokens that do not add up to the text: its indices are not the tokens' — leave it.)
  if (length !== text.length) return text;
  let start = 0;
  for (const token of tokens) {
    const end = start + token.text.length;
    if (
      token.text &&
      !/^\s+$/.test(token.text) &&
      lineStarts.some((line) => line > start && line < end)
    ) {
      let lineStart = 0;
      for (const line of lineStarts)
        if (line <= start && line > lineStart) lineStart = line;
      const before = text[start - 1];
      if (
        before !== undefined &&
        before !== "\n" &&
        /\s/.test(before) &&
        // (A no-break space is no place to break — CSS keeps the word after it on its line.)
        !NO_BREAK_SPACES.has(before) &&
        text.slice(lineStart, start).trim() !== ""
      )
        return `${text.slice(0, start - 1)}\n${text.slice(start)}`;
    }
    start = end;
  }
  return text;
}

/**
 * Whether a hinted text's lines (Canvas 2D's breaks — ADR-051) fit their box by the paragraph's own
 * measure. Canvas 2D measures a line without the font's features (`CATALOG_FONT_FEATURES`), a
 * little narrower than it is drawn: a line that ends within a px of its box kept a word the Preview
 * wraps ("lazy dog and keeps" in 150 — the Preview's "lazy dog and", 2026-12-24), while the layout
 * measure (the paragraph's own) had counted the Preview's lines — the box was a line taller than
 * its text.
 *
 * `widths` are the lines of the paragraph as it was laid out from `hinted`, `fit` the widest line
 * the box takes. Not fitting = the paragraph has other lines than the hints (it broke one again), or
 * a hinted line with more than one word is wider than `fit` (one word has nowhere to go). The
 * caller then lets the paragraph break its own lines, as the layout measure does — once, whatever
 * the text's length (moving a word a turn and shaping the paragraph each time took 31 s for 3,000
 * words — 리뷰 2026-12-24).
 */
export function hintedLinesFit(
  hinted: string,
  widths: readonly number[],
  fit: number,
): boolean {
  const lines = hinted.split("\n");
  if (widths.length !== lines.length) return false;
  return !lines.some((line, index) => {
    if (!(widths[index]! > fit)) return false;
    // (Somewhere to break: a token after the first that gives a break before it. A long word
    //  with its hyphen — a URL's "…/getting-" — is one.)
    return preprocessTokens(tokenize(line, "normal"), "normal")
      .filter((token) => !/^\s*$/.test(token.text))
      .slice(1)
      .some((token) => token.breakable);
  });
}

/** The width of `text[start, end)` on a laid-out paragraph — its boxes' widths, summed. */
export function paragraphRangeWidth(
  ck: CanvasKit,
  paragraph: Paragraph,
  start: number,
  end: number,
): number {
  let width = 0;
  for (const box of paragraph.getRectsForRange(
    start,
    end,
    ck.RectHeightStyle.Tight,
    ck.RectWidthStyle.Tight,
  ))
    width += Math.max(0, box.rect[2]! - box.rect[0]!);
  return width;
}

/**
 * CSS `overflow-wrap: normal` lines of a text with a word wider than its box, told as `\n`: the
 * word overflows on a line of its own and every other line still breaks at the box. A paragraph
 * has one width for all its lines — laid out wide enough for that word it breaks every line that
 * wide (four lines of 166 ~ 181 in a box of 100, where the Preview keeps 99 and lets one word
 * out — 수리 검증 2026-12-24) — so the lines are told and the paragraph is laid out at no less
 * than its widest.
 *
 * `widthOf(start, end)` is the width of `text[start, end)` by the paragraph that draws it (its
 * shaping · features — `paragraphRangeWidth` of the text laid out unbroken; Canvas 2D's hints
 * measure a little narrow). The rules are the hints' (`computeLines`): white space hangs at a line's
 * end, a token that is no break opportunity stays with the one before, and a line breaks only
 * before one that is. `fit` is the widest line the box takes.
 *
 * `undefined` when no word is wider than `fit` — the paragraph breaks its own lines at the box
 * then — or the tokens do not add up to the text.
 */
export function tellNormalLines(
  text: string,
  fit: number,
  widthOf: (start: number, end: number) => number,
): string | undefined {
  let long = false;
  const told: string[] = [];
  let offset = 0;
  // (`\n` is a hard break — each piece wraps on its own, as `cssNormalBreakProcess`.)
  for (const segment of text.split("\n")) {
    const tokens = preprocessTokens(
      tokenize(segment, "normal"),
      "normal",
    ).filter((token) => token.text);
    const widths: number[] = [];
    let at = offset;
    for (const token of tokens) {
      widths.push(widthOf(at, at + token.text.length));
      at += token.text.length;
    }
    if (at !== offset + segment.length) return undefined;
    const lines: string[] = [""];
    let lineWidth = 0;
    let pending = "";
    let pendingWidth = 0;
    for (const [index, token] of tokens.entries()) {
      const width = widths[index]!;
      if (/^\s+$/.test(token.text)) {
        pending += token.text;
        pendingWidth += width;
        continue;
      }
      // (A word fits with the tokens that stick to it — its hyphen: "ko-" goes down whole where
      //  "ko" alone would have fitted, 독립 확인 2026-12-24.)
      let unit = width;
      if (token.breakable)
        for (let next = index + 1; next < tokens.length; next++) {
          const after = tokens[next]!;
          if (after.breakable || /^\s+$/.test(after.text)) break;
          unit += widths[next]!;
        }
      if (unit > fit) long = true;
      if (
        token.breakable &&
        lineWidth > 0 &&
        lineWidth + pendingWidth + unit > fit
      ) {
        lines.push(token.text);
        lineWidth = width;
      } else {
        lines[lines.length - 1] += pending + token.text;
        lineWidth += pendingWidth + width;
      }
      pending = "";
      pendingWidth = 0;
    }
    if (pending) lines[lines.length - 1] += pending;
    told.push(lines.join("\n"));
    offset += segment.length + 1;
  }
  return long ? told.join("\n") : undefined;
}
