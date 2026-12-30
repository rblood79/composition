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
  FontCollection,
  Paragraph,
  ParagraphStyle,
} from "canvaskit-wasm";
import {
  preprocessTokens,
  segmentGraphemes,
  tokenize,
} from "./canvas2dSegmentCache";

// ============================================
// CanvasKit 단어 폭 측정 헬퍼
// ============================================

/**
 * CanvasKit ParagraphBuilder로 단일 토큰(단어/문자)의 폭을 측정한다.
 *
 * @param ck - CanvasKit 인스턴스
 * @param paraStyle - ParagraphStyle 객체
 * @param fonts - 공유 FontCollection (그리는 문단과 같은 글꼴)
 * @param token - 측정할 텍스트 토큰
 * @returns 토큰의 intrinsic width (px)
 */
export function measureTokenWidth(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fonts: FontCollection,
  token: string,
): number {
  const b = ck.ParagraphBuilder.MakeFromFontCollection(paraStyle, fonts);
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
 * @param fonts - 공유 FontCollection (그리는 문단과 같은 글꼴)
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @returns 줄바꿈 삽입된 텍스트와 effectiveWidth
 */
export function cssNormalBreakProcess(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fonts: FontCollection,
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
      const r = cssNormalBreakProcess(ck, paraStyle, fonts, segment, maxWidth);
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
  const fb = ck.ParagraphBuilder.MakeFromFontCollection(paraStyle, fonts);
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
    let w = measureTokenWidth(ck, paraStyle, fonts, t.text);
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
 * @param fonts - 공유 FontCollection (그리는 문단과 같은 글꼴)
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @param allowOverflowBreak - true면 단어가 maxWidth 초과 시 CanvasKit 기본 분할 허용
 * @returns effectiveWidth (px)
 */
export function computeKeepAllWidth(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fonts: FontCollection,
  text: string,
  maxWidth: number,
  allowOverflowBreak: boolean,
): number {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return maxWidth;

  let maxWordWidth = 0;
  for (const word of words) {
    const ww = measureTokenWidth(ck, paraStyle, fonts, word);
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
 * @param fonts - 공유 FontCollection (그리는 문단과 같은 글꼴)
 * @param text - 원본 텍스트
 * @param maxWidth - 컨테이너 최대 너비 (px)
 * @returns ZWS/\n 전처리된 텍스트
 */
export function preprocessBreakWordText(
  ck: CanvasKit,
  paraStyle: ParagraphStyle,
  fonts: FontCollection,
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
    const ww = measureTokenWidth(ck, paraStyle, fonts, token);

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

/** `[start, end)` of a text. */
interface TextSpan {
  readonly start: number;
  readonly end: number;
}
/** What a line break goes around: white space, or a word with the tokens that stick to it. */
interface LineUnit extends TextSpan {
  readonly space: boolean;
  /** Whether a line may break before it. */
  readonly breakable: boolean;
}

const isSpace = (text: string): boolean =>
  /^\s+$/.test(text) && ![...text].some((char) => NO_BREAK_SPACES.has(char));

/**
 * A text's line units by the hints' tokens (`computeLines`): a token that is no break opportunity
 * stays with the one before (a word with its hyphen — "ko-" goes down whole where "ko" alone would
 * have fitted, 독립 확인 2026-12-24), and so does what follows a no-break space. An `atom` (a token
 * chip — `white-space: nowrap`) is never broken: every token it touches is one unit.
 */
export function lineUnits(
  text: string,
  atoms: readonly TextSpan[] = [],
  breakAll = false,
): LineUnit[] {
  const units: LineUnit[] = [];
  let start = 0;
  for (const token of preprocessTokens(tokenize(text, "normal"), "normal")) {
    if (!token.text) continue;
    const end = start + token.text.length;
    const space = isSpace(token.text);
    const last = units[units.length - 1];
    const inAtom =
      !!last && atoms.some((atom) => atom.start < start && atom.end > start);
    if (
      last &&
      (inAtom ||
        (!space &&
          !last.space &&
          (!token.breakable || NO_BREAK_SPACES.has(text[start - 1]!))))
    )
      units[units.length - 1] = {
        start: last.start,
        end,
        space: last.space && space,
        breakable: last.breakable || (last.space && !space),
      };
    else units.push({ start, end, space, breakable: token.breakable });
    start = end;
  }
  // (Tokens that do not add up to the text: its indices are not the tokens'.)
  if (start !== text.length) return [];
  return breakAll
    ? units.flatMap((unit) => breakAllUnits(text, unit, atoms))
    : units;
}

/** Marks no `break-all` break stands before · after · on either side of (measured in Chrome, 2026-12-30). */
const CLOSING_MARK = /^[/.,:;!?)\]}%…、。，．！？）」』】》〉]/u;
const OPENING_MARK = /^[([{$€£₩¥（「『【《〈]/u;
const QUOTE_MARK = /^['"–‘’“”]/u;

/**
 * `word-break: break-all` (CSS Text 3 §5.2): letters and digits break as ideographs do — between any two
 * characters but the marks' own rules: "devices." goes down as "s.", never as "." alone, and "2/3" breaks after
 * its slash. The engine's inline flow has the same table (`inline.rs` `break_all_sides`).
 */
function breakAllUnits(
  text: string,
  unit: LineUnit,
  atoms: readonly TextSpan[],
): LineUnit[] {
  if (unit.space) return [unit];
  const pieces: LineUnit[] = [];
  let start = unit.start;
  let from = unit.start;
  let before = "";
  for (const end of characterEnds(text, unit, atoms)) {
    const character = text.slice(from, end);
    if (
      before &&
      !QUOTE_MARK.test(before) &&
      !QUOTE_MARK.test(character) &&
      !OPENING_MARK.test(before) &&
      !CLOSING_MARK.test(character)
    ) {
      pieces.push({ ...unit, start, end: from, breakable: true });
      start = from;
    }
    before = character;
    from = end;
  }
  pieces.push({ ...unit, start, breakable: true });
  // (The first piece breaks where the word did.)
  pieces[0] = { ...pieces[0]!, breakable: unit.breakable };
  return pieces;
}

/**
 * Whether a paragraph broke a line where CSS has no break opportunity — inside one of the text's
 * words. SkParagraph (ICU) breaks a URL · a path after its "/" where the browser, and the
 * hints' tokens, keep it whole; and it breaks a word too long for the box where it stands, in the
 * room left on its line, where CSS first moves the word to a line of its own. (A word is a line
 * unit, its hyphen with it: in a box just as wide as "Save-" the paragraph, whose width is floored,
 * put the "-" on the next line, 2026-12-29.)
 *
 * `lineStarts` are the paragraph's line starts as indices of `text`.
 */
export function breaksInsideWord(
  text: string,
  lineStarts: readonly number[],
): boolean {
  // (Most lines start after white space: those texts are not tokenized.)
  const inside = lineStarts.filter(
    (at) => at > 0 && at < text.length && !/\s/.test(text[at - 1]!),
  );
  if (!inside.length) return false;
  return lineUnits(text).some((unit) =>
    inside.some((at) => at > unit.start && at < unit.end),
  );
}

/**
 * The units of a text with token chips as its DOM wraps them: RAC's TokenField puts a zero width space on
 * each side of a chip, outside its `nowrap` box. It takes no room, but it stands on a line — after a line
 * already full, and after a chip wider than the box, it is a line of its own (S2 M at 60: "Hello" · ​ ·
 * the chip · ​, four lines). An empty unit is one: the text has no such character.
 */
function chipLineUnits(
  text: string,
  atoms: readonly TextSpan[],
  breakAll: boolean,
): LineUnit[] {
  const units: LineUnit[] = [];
  /** The words of `text[from, to)`, between two chips. */
  const words = (from: number, to: number): boolean => {
    if (from >= to) return true;
    const own = lineUnits(text.slice(from, to), [], breakAll);
    for (const unit of own)
      units.push({ ...unit, start: unit.start + from, end: unit.end + from });
    return own.length > 0;
  };
  const zero = (at: number, breakable: boolean): LineUnit => ({
    start: at,
    end: at,
    space: false,
    breakable,
  });
  let at = 0;
  for (const atom of [...atoms].sort((a, b) => a.start - b.start)) {
    const start = Math.max(at, atom.start);
    const end = Math.min(text.length, atom.end);
    if (!words(at, start)) return [];
    // (No break between a word and the zero width space right after it — UAX #14 LB7.)
    units.push(
      zero(start, start === 0 || isSpace(text[start - 1]!)),
      { start, end, space: false, breakable: true },
      zero(end, true),
    );
    at = end;
  }
  return words(at, text.length) ? units : [];
}

interface TellLinesOptions {
  /** `overflow-wrap: break-word | anywhere`: a word wider than the box breaks between characters. */
  readonly breaksWords?: boolean;
  /** `word-break: break-all`: between any two letters. */
  readonly breakAll?: boolean;
  /** Ranges a line never breaks inside (token chips). */
  readonly atoms?: readonly TextSpan[];
}

/**
 * The CSS lines of `text` in a box `fit` wide, told as `\n`. A paragraph has one width for all its
 * lines — laid out wide enough for a word longer than the box it breaks every line that wide (four
 * lines of 166 ~ 181 in a box of 100, 수리 검증 2026-12-24) — so the lines are told and the paragraph
 * is laid out at no less than its widest (`layoutToldLines`). `widthOf(start, end)` is the width of
 * `text[start, end)` by the paragraph that draws it, laid out unbroken.
 *
 * White space hangs at a line's end and a line breaks only before a unit that gives a break
 * (`lineUnits`). A word wider than the box starts a line of its own; it is let out of the box, or
 * with `breaksWords` fills each line with the characters that fit and the text goes on after its
 * last piece.
 *
 * The break takes the place of the white space's last character, so a text that breaks at white
 * space keeps its indices (styled runs over it — `alignTextRuns`); a break inside a word is inserted.
 */
export function tellLines(
  text: string,
  fit: number,
  widthOf: (start: number, end: number) => number,
  { breaksWords = false, breakAll = false, atoms = [] }: TellLinesOptions = {},
): string | undefined {
  const told: string[] = [];
  let offset = 0;
  // (`\n` is a hard break — each piece wraps on its own, as `cssNormalBreakProcess`.)
  for (const segment of text.split("\n")) {
    const own = atoms
      .map((atom) => ({ start: atom.start - offset, end: atom.end - offset }))
      .filter((atom) => atom.end > 0 && atom.start < segment.length);
    const units = own.length
      ? chipLineUnits(segment, own, breakAll)
      : lineUnits(segment, own, breakAll);
    if (segment && !units.length) return undefined;
    const lines: string[] = [""];
    let lineWidth = 0;
    // (A line may hold a unit of no width — `chipLineUnits`.)
    let filled = false;
    let pending: LineUnit | undefined;
    const add = (part: string, width: number) => {
      lines[lines.length - 1] += part;
      lineWidth += width;
      filled = true;
    };
    /** Next line: the hanging white space's last character is the break. */
    const breakLine = () => {
      if (pending)
        lines[lines.length - 1] += segment.slice(
          pending.start,
          pending.end - 1,
        );
      pending = undefined;
      lines.push("");
      lineWidth = 0;
      filled = false;
    };
    for (const unit of units) {
      if (unit.space) {
        pending = unit;
        continue;
      }
      const width =
        unit.end > unit.start
          ? widthOf(offset + unit.start, offset + unit.end)
          : 0;
      const hung = pending
        ? widthOf(offset + pending.start, offset + pending.end)
        : 0;
      if (unit.breakable && filled && lineWidth + hung + width > fit)
        breakLine();
      if (pending) add(segment.slice(pending.start, pending.end), hung);
      pending = undefined;
      if (!breaksWords || width <= fit) {
        add(segment.slice(unit.start, unit.end), width);
        continue;
      }
      // Fill each line with the characters that fit (one at least), a chip as one of them.
      const ends = characterEnds(segment, unit, own);
      let from = unit.start;
      for (let index = 0; index < ends.length;) {
        const room = fit - lineWidth;
        let low = index;
        let high = ends.length - 1;
        if (widthOf(offset + from, offset + ends[low]!) > room && lineWidth > 0)
          breakLine();
        else {
          while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (widthOf(offset + from, offset + ends[middle]!) <= room)
              low = middle;
            else high = middle - 1;
          }
          const end = ends[low]!;
          add(segment.slice(from, end), widthOf(offset + from, offset + end));
          from = end;
          index = low + 1;
          if (index < ends.length) breakLine();
        }
      }
    }
    if (pending)
      lines[lines.length - 1] += segment.slice(pending.start, pending.end);
    told.push(lines.join("\n"));
    offset += segment.length + 1;
  }
  return told.join("\n");
}

/** Where each character (grapheme) of `span` ends; an atom is one character. */
function characterEnds(
  text: string,
  span: TextSpan,
  atoms: readonly TextSpan[],
): number[] {
  const ends: number[] = [];
  let at = span.start;
  for (const grapheme of segmentGraphemes(text.slice(span.start, span.end))) {
    at += grapheme.length;
    if (!atoms.some((atom) => at > atom.start && at < atom.end)) ends.push(at);
  }
  return ends;
}

/** A width no line wraps at. */
const UNWRAPPED_WIDTH = 100000;

/**
 * The CSS lines of a shaped paragraph's text where its own are not CSS's, told as `\n` —
 * `undefined`: its own lines stand. The layout measure (`catalogTextMeasure`) and the paint of a
 * range-formatted text (`nodeRendererText` — it has no Canvas 2D hints) ask this one question, so
 * the box is as tall as the lines drawn in it.
 *
 * Asked when a word is wider than the box or the paragraph broke inside one (`breaksInsideWord`).
 * `indices` maps an index of `text` to the paragraph's where they differ (a chip is one
 * placeholder — `chipParagraphIndices`). The paragraph is left laid out at another width; the told
 * text's paragraph is laid out by `layoutToldLines`.
 */
export function tellParagraphLines(
  ck: CanvasKit,
  paragraph: Paragraph,
  text: string,
  fit: number,
  options: TellLinesOptions & { readonly indices?: ArrayLike<number> } = {},
): string | undefined {
  const { indices, ...rules } = options;
  // (A chip wider than the box: the zero width spaces around it take lines — `chipLineUnits`. Its
  //  paragraph holds it as one placeholder, whose width no layout changes.)
  const chipPastBox = (rules.atoms ?? []).some(
    (atom) =>
      paragraphRangeWidth(
        ck,
        paragraph,
        indices ? indices[atom.start]! : atom.start,
        (indices ? indices[atom.end - 1]! : atom.end - 1) + 1,
      ) > fit,
  );
  if (rules.breakAll) {
    if (paragraph.getMaxIntrinsicWidth() <= fit) return undefined;
  } else if (rules.breaksWords || paragraph.getMinIntrinsicWidth() <= fit) {
    paragraph.layout(fit);
    const starts = paragraph.getLineMetrics().map((line) => line.startIndex);
    if (indices) {
      let at = 0;
      for (const [line, start] of starts.entries()) {
        while (at < text.length && indices[at]! < start) at++;
        starts[line] = at;
      }
    }
    if (!breaksInsideWord(text, starts) && !chipPastBox) return undefined;
  }
  paragraph.layout(UNWRAPPED_WIDTH);
  return tellLines(
    text,
    fit,
    (start, end) =>
      indices
        ? paragraphRangeWidth(
            ck,
            paragraph,
            indices[start]!,
            indices[end - 1]! + 1,
          )
        : paragraphRangeWidth(ck, paragraph, start, end),
    rules,
  );
}

/**
 * CSS min-content width of a shaped paragraph's text, laid out unbroken: its widest line unit (under
 * `breakAll` a letter with its marks; `anywhere` — `overflow-wrap: anywhere`, the legacy
 * `word-break: break-word` — its widest character). SkParagraph's own `getMinIntrinsicWidth` is right only where every break is
 * white space or between letters it breaks as CSS does: a text without white space it answers with
 * its whole width ("가나다라" · a URL · "aaaa-bbbb" — the box never wrapped it,
 * 2026-12-29), and it breaks after "/" · "|" · "!" where the browser does not. `undefined` where its
 * answer stands. `atoms` · `indices` as `tellParagraphLines`.
 */
export function cssMinContentWidth(
  ck: CanvasKit,
  paragraph: Paragraph,
  text: string,
  options: {
    readonly atoms?: readonly TextSpan[];
    readonly indices?: ArrayLike<number>;
    readonly breakAll?: boolean;
    readonly anywhere?: boolean;
  } = {},
): number | undefined {
  const { atoms = [], indices, breakAll = false, anywhere = false } = options;
  // (One word of letters and digits is its own width, as SkParagraph says.)
  if (
    !breakAll &&
    !anywhere &&
    (/\s/.test(text) ? !/\S[/|!]\S/.test(text) : /^[\w.,:;]*$/.test(text))
  )
    return undefined;
  let units: readonly LineUnit[] = lineUnits(text, atoms, breakAll);
  if (anywhere)
    units = units.flatMap((unit) => {
      let start = unit.start;
      return characterEnds(text, unit, atoms).map((end) => {
        const piece = { ...unit, start, end };
        start = end;
        return piece;
      });
    });
  let width = 0;
  for (const unit of units)
    if (!unit.space)
      width = Math.max(
        width,
        indices
          ? paragraphRangeWidth(
              ck,
              paragraph,
              indices[unit.start]!,
              indices[unit.end - 1]! + 1,
            )
          : paragraphRangeWidth(ck, paragraph, unit.start, unit.end),
      );
  return width || undefined;
}

/**
 * Lay a paragraph of told lines out at no less than its widest: whole px above it — SkParagraph
 * floors the width it is laid out at, and a line a fraction wider than that lost its last letter to
 * a line of its own. Returns the width.
 */
export function layoutToldLines(paragraph: Paragraph, fit: number): number {
  paragraph.layout(UNWRAPPED_WIDTH);
  let width = fit;
  for (const line of paragraph.getLineMetrics())
    width = Math.max(width, Math.ceil(line.width) + 1);
  paragraph.layout(width);
  return width;
}
