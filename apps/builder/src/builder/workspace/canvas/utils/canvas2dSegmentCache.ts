/**
 * Canvas 2D Segment Cache — ADR-051
 *
 * Pretext 원리(Canvas 2D measureText + 세그먼트 캐시 + greedy line-breaking)를
 * composition 내부에 직접 구현. 외부 의존 0.
 *
 * 3-Tier 정밀도 전략:
 *   Tier 1 — lineFitEpsilon: 서브픽셀 줄 끝 허용 오차 (Pretext 검증)
 *   Tier 2 — Line-level Verification: full-line 측정으로 보정 (safety net)
 *   Tier 3 — Semantic Preprocessing: 구두점 병합 + CJK 금칙처리 (근본 해결)
 *
 * 파이프라인:
 *   tokenize → preprocessTokens (Tier 3) → getOrMeasureWidth (캐시)
 *   → computeLines (Tier 1) → verifyLines (Tier 2) → buildHintedText
 *
 * @since 2026-04-05
 * @see docs/adr/051-pretext-text-measurement-integration.md
 * @see docs/adr/design/051-canvas2d-text-measurement-breakdown.md
 */

import type { TextMeasureStyle } from "./textMeasure";
import { applyCanvasTextLocale } from "./canvasTextLocale";
import {
  applyFontVariantCaps,
  normalizeFontVariantCaps,
} from "./smallCapsSynthesis";

// USE_CANVAS2D_MEASURE 게이트는 wasm-bindings/featureFlags.ts (단일 registry) 로 이동.

// ============================================
// Tier 1: lineFitEpsilon
// ============================================

/**
 * 서브픽셀 줄 끝 허용 오차
 *
 * Canvas 2D measureText().width와 CSS DOM의 서브픽셀 반올림 차이로
 * 줄바꿈 경계에서 1px 미만 오차가 발생한다.
 * Pretext 검증: Chrome 0.005px, Safari 1/64px ≈ 0.015625px
 */
const LINE_FIT_EPSILON = 0.015;

// ============================================
// Tier 3: Semantic Preprocessing — CJK 금칙 테이블
// ============================================

/** 행두 금칙 — 줄 시작에 올 수 없는 문자 (CJK 구두점, 작은 가나) */
const KINSOKU_HEAD = new Set([
  // CJK 구두점
  "\u3001", // 、
  "\u3002", // 。
  "\uFF0C", // ，
  "\uFF0E", // ．
  "\uFF1A", // ：
  "\uFF1B", // ；
  "\uFF01", // ！
  "\uFF1F", // ？
  // 닫는 괄호/따옴표
  "\u300D", // 」
  "\u300F", // 』
  "\uFF09", // ）
  "\u3011", // 】
  "\u3009", // 〉
  "\u300B", // 》
  "\u3015", // 〕
  "\uFF5D", // ｝
  "\u3019", // 〙
  "\u301B", // 〛
  // 말줄임/장음
  "\u2026", // …
  "\u2025", // ‥
  "\u30FC", // ー
  "\u301C", // 〜
  // 작은 가나 (일본어)
  "\u3063", // っ
  "\u30C3", // ッ
  "\u3083", // ゃ
  "\u30E3", // ャ
  "\u3085", // ゅ
  "\u30E5", // ュ
  "\u3087", // ょ
  "\u30E7", // ョ
]);

/**
 * forward-sticky — 줄 끝에 남을 수 없는 문자 (여는 괄호/따옴표)
 *
 * upstream pretext 의 `kinsokuEnd` + `forwardStickyGlue` 를 합친 표.
 * CJK 여는 괄호만 있던 구 `KINSOKU_TAIL` 을 라틴 여는 괄호·따옴표·
 * 아포스트로피까지 확장했다 (EXTERNAL_PATTERN_DELTA_2026-09 §B4-1).
 */
const FORWARD_STICKY = new Set([
  // 라틴 여는 괄호/따옴표
  '"',
  "(",
  "[",
  "{",
  "'",
  "\u00A1", // ¡
  "\u00BF", // ¿
  "\u201C", // “
  "\u2018", // ‘
  "\u201A", // ‚
  "\u201E", // „
  "\u00AB", // «
  "\u2039", // ‹
  "\u2E18", // ⸘
  "\u2019", // ’
  // CJK 여는 괄호
  "\u300C", // 「
  "\u300E", // 『
  "\uFF08", // （
  "\u3010", // 【
  "\u3008", // 〈
  "\u300A", // 《
  "\u3014", // 〔
  "\uFF5B", // ｛
  "\u3018", // 〘
  "\u301A", // 〚
]);

/**
 * numeric affix — UAX #14 PR (prefix) 클래스 일부. 후속 토큰에 병합 (`$100`)
 *
 * upstream 은 표 전체 (약 70 코드포인트) 를 쓰지만 통화·부호만으로 builder
 * 텍스트 범위를 덮는다.
 */
const NUMERIC_PREFIX =
  /^[$+\\\u00A2\u00A3\u00A4\u00A5\u20AC\u20A9\u20B9\u20BD\u2212\u00B1]$/u;

/**
 * 라틴 trailing 구두점 — 선행 단어에 병합
 *
 * UAX #14 PO (postfix) 클래스 `% ‰ °` 와 말줄임 `…` 포함 (§B4-2).
 */
const LATIN_TRAILING_PUNCT = /^[.,;:!?)\]'"}\u2019\u201D%\u2030\u00B0\u2026]$/u;

/**
 * ASCII 기호 run — `-` 제외 (하이픈 뒤 break 는 브라우저도 허용)
 *
 * upstream `canJoinNoSpaceWordBoundary` 축약 (§B4-3).
 */
const SYMBOL_RUN = /^[!-/:-@[-`{-~]+$/;

function isSymbolRun(text: string): boolean {
  return SYMBOL_RUN.test(text) && !text.includes("-");
}

/** 「?」 뒤에서도 줄을 나누지 않는 다음 글자 (닫는 구두점). */
const NO_BREAK_AFTER_QUESTION = /^[!"'),./:;?\]}]/;
/** 여는 괄호 앞에서 줄을 나눌 수 있는 앞 글자 (여는 괄호 · 「$」 · 「\'」 · 「/」 등은 아니다). */
const BREAKS_BEFORE_BRACKET = /[!"#%&)*+,\-.:;=>?\\\]|}~]$/;

/**
 * 공백 없이 이어진 ASCII 기호 사이의 줄 나눔 자리 — Chromium 에서 기호 94 × 94 쌍을 폭 1px 상자로
 * 잰 표 (2026-12-29). 브라우저는 주소를 「?」 뒤에서 나누고 (`segment?` / `query=…`), 닫는 기호 뒤의
 * 여는 괄호 앞에서 나눈다 (`baz[0]` / `{x}`). 「/」 · 「&」 · 「=」 뒤에서는 나누지 않는다. 「-」 뒤는
 * no-space chain 이 따로 연다.
 */
function breaksBetween(before: string, after: string): boolean {
  return (
    (before.endsWith("?") && !NO_BREAK_AFTER_QUESTION.test(after)) ||
    (/^[(<[{]/.test(after) && BREAKS_BEFORE_BRACKET.test(before))
  );
}

/**
 * 공백 판별 — NBSP 제외
 *
 * CSS 에서 NBSP 는 glue 라 hang 되지 않는다. `\s` 는 NBSP 를 포함하므로 쓰지 않는다.
 */
function isWhitespaceToken(text: string): boolean {
  return text.length > 0 && /^[ \t\n\r\f\v\u2028\u2029]+$/.test(text);
}

function containsCJK(text: string): boolean {
  for (const ch of text) {
    if (isCJKCodePoint(ch.codePointAt(0) ?? 0)) return true;
  }
  return false;
}

// ============================================
// Tokenizer (Intl.Segmenter 기반)
// ============================================

export interface Token {
  text: string;
  /** true = word-like (줄바꿈 가능), false = space/punctuation */
  breakable: boolean;
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

/**
 * CJK Unified Ideographs, Hiragana, Katakana, Hangul, Fullwidth 판별
 */
function isCJKCodePoint(cp: number): boolean {
  return (
    (cp >= 0x4e00 && cp <= 0x9fff) || // CJK Unified
    (cp >= 0x3040 && cp <= 0x309f) || // Hiragana
    (cp >= 0x30a0 && cp <= 0x30ff) || // Katakana
    (cp >= 0xac00 && cp <= 0xd7af) || // Hangul Syllables
    (cp >= 0x3400 && cp <= 0x4dbf) || // CJK Extension A
    (cp >= 0x20000 && cp <= 0x2a6df) || // CJK Extension B
    (cp >= 0xff00 && cp <= 0xffef) // Fullwidth Forms
  );
}

/**
 * Intl.Segmenter 기반 토큰화
 *
 * - word-break: normal → CJK 문자 사이 줄바꿈 허용 (각 문자 개별 토큰)
 * - word-break: keep-all → CJK도 단어 단위 유지 (분할하지 않음)
 */
export function tokenize(text: string, wordBreak: string = "normal"): Token[] {
  const segments = [...segmenter.segment(text)];
  const tokens: Token[] = [];
  for (const seg of segments) {
    if (!seg.isWordLike) {
      if (EMOJI_HINT.test(seg.segment)) {
        // 이모지는 UAX #14 ID/EB 류 — CJK 문자처럼 **앞뒤 모두** break 기회다 (Chrome 실측
        // 2026-09-07: `Hello😀World` → 3줄, `Hi 😀 ok` 좁은 폭 → `Hi` / `😀` / `ok`). 종전엔
        // `isWordLike: false` 라 구두점처럼 이전 줄에 부착돼 이모지 앞에서 끊지 못했다.
        // grapheme 단위 (국기 RI 쌍 · 피부톤 · ZWJ 시퀀스는 한 토큰) 로 낸다.
        for (const g of segmentGraphemes(seg.segment)) {
          tokens.push({ text: g, breakable: EMOJI_GRAPHEME.test(g) });
        }
      } else {
        tokens.push({ text: seg.segment, breakable: false });
      }
    } else if (
      isCJKCodePoint(seg.segment.codePointAt(0) ?? 0) &&
      wordBreak !== "keep-all"
    ) {
      // CJK word-break:normal — 각 문자 사이 줄바꿈 허용
      for (const char of seg.segment) {
        tokens.push({ text: char, breakable: true });
      }
    } else {
      tokens.push({ text: seg.segment, breakable: true });
    }
  }
  return tokens;
}

// ============================================
// Tier 3: Semantic Preprocessing
// ============================================

/**
 * 토큰 병합 전처리 — CSS 렌더링과 동일한 측정 단위 생성
 *
 * 4개의 선형 패스 (EXTERNAL_PATTERN_DELTA_2026-09 §B4-10):
 *   ① left-sticky   — 행두 금칙 + 라틴 trailing 구두점 (`%` `‰` `°` `…` 포함) → 선행 토큰
 *   ② forward-sticky — 여는 괄호·따옴표·아포스트로피 + numeric prefix (`$100`) → 후속 토큰
 *   ③ no-space chain — 공백 없이 이어진 `[word][symbol][word]` 는 한 단위 (이메일·경로·URL).
 *                     브라우저가 나누는 기호 사이 (`breaksBetween` — 「?」 뒤 · 닫는 기호 뒤 여는 괄호) 는 새 단위
 *   ④ keep-all      — 공백 경계 없이 이어진 breakable 그룹에 CJK 가 있으면 한 단위
 *
 * ② 는 구 `KINSOKU_TAIL` 분기를 대체한다. 구 분기는 `token.breakable` 을 요구했지만
 * `Intl.Segmenter` 는 괄호·따옴표를 `isWordLike: false` 로 내므로 실경로에서 한 번도
 * 동작하지 않았다 (dead — §B3 G/H).
 *
 * Pretext 원리: "local semantic preprocessing > clever runtime correction"
 */
export function preprocessTokens(
  tokens: Token[],
  wordBreak: string = "normal",
): Token[] {
  // ① left-sticky — 행두 금칙 · 라틴 trailing 구두점
  const leftSticky: Token[] = [];
  for (const token of tokens) {
    const prev = leftSticky[leftSticky.length - 1];
    const isKinsokuHead =
      !token.breakable &&
      token.text.length === 1 &&
      KINSOKU_HEAD.has(token.text) &&
      prev !== undefined;
    const isTrailingPunct =
      !token.breakable &&
      token.text.length === 1 &&
      LATIN_TRAILING_PUNCT.test(token.text) &&
      prev !== undefined &&
      prev.breakable;
    if (isKinsokuHead || isTrailingPunct) {
      leftSticky[leftSticky.length - 1] = {
        text: prev.text + token.text,
        breakable: prev.breakable,
      };
      continue;
    }
    leftSticky.push({ ...token });
  }

  // ② forward-sticky — 역방향 패스 (연속 `("` 도 한 번에 carry)
  const forward: Token[] = [];
  for (let i = leftSticky.length - 1; i >= 0; i--) {
    const token = leftSticky[i];
    // 오른쪽의 살아남은 토큰 — 역방향이므로 forward 의 마지막 원소
    const next = forward[forward.length - 1];
    const isForwardSticky =
      !token.breakable &&
      !isWhitespaceToken(token.text) &&
      next !== undefined &&
      !isWhitespaceToken(next.text) &&
      Array.from(token.text).every(
        (ch) => FORWARD_STICKY.has(ch) || NUMERIC_PREFIX.test(ch),
      );
    if (isForwardSticky) {
      // 병합된 토큰의 breakable 은 후속 토큰 것을 따른다 (`「こん` 은 breakable)
      next.text = token.text + next.text;
      continue;
    }
    forward.push({ ...token });
  }
  forward.reverse();

  // ③ no-space chain — 이메일 · 경로 · URL · 식별자
  const chained: Token[] = [];
  for (const token of forward) {
    const prev = chained[chained.length - 1];
    const opens = prev !== undefined && breaksBetween(prev.text, token.text);
    const joinable =
      prev !== undefined &&
      !isWhitespaceToken(prev.text) &&
      !isWhitespaceToken(token.text) &&
      !containsCJK(prev.text) &&
      !containsCJK(token.text) &&
      !opens &&
      // word + symbol | symbol + word (`-` 뒤는 break 허용 — 전화번호·하이픈)
      ((!token.breakable && isSymbolRun(token.text)) ||
        // ② 가 다음 단어에 붙인 여는 괄호 · 통화 (`foo` + `(bar)` · `a` + `$100`) — 앞에 틈이 없다
        (token.breakable && isSymbolRun(token.text.slice(0, 1))) ||
        (token.breakable &&
          isSymbolRun(prev.text.slice(-1)) &&
          prev.text.slice(-1) !== "-"));
    if (joinable) {
      prev.text += token.text;
      prev.breakable = prev.breakable || token.breakable;
      continue;
    }
    chained.push(opens ? { ...token, breakable: true } : { ...token });
  }

  if (wordBreak !== "keep-all") return chained;

  // ④ keep-all — 공백/구두점 경계 없이 이어진 breakable 그룹에 CJK 가 있으면 한 단위
  const merged: Token[] = [];
  for (const token of chained) {
    const prev = merged[merged.length - 1];
    if (
      prev !== undefined &&
      prev.breakable &&
      token.breakable &&
      (containsCJK(prev.text) || containsCJK(token.text))
    ) {
      prev.text += token.text;
      continue;
    }
    merged.push({ ...token });
  }
  return merged;
}

// ============================================
// Segment Width Cache (SoA 패턴)
// ============================================

/** Map<fontKey, Map<tokenText, width>> */
const segmentCaches = new Map<string, Map<string, number>>();
const pendingFontLoads = new Map<string, Promise<void>>();

// ============================================
// 이모지 canvas 폭 보정 (upstream `getEmojiCorrection`, Chromium #489494015)
// ============================================
//
// Chrome (macOS · DPR 2) 은 컬러 이모지의 `measureText` 폭을 DOM 보다 크게 낸다 — 실측
// (2026-09-07, Chrome 152, 사용자 환경): 이모지 grapheme 당 +3 / +4 / +4 / +2 px
// (12 / 14 / 16 / 20px), 24px 이상 0. 얼굴 · VS16 하트 · 피부톤 modifier · 국기 전부 같은
// 값이고 폰트 (Arial · Pretendard · system-ui · Helvetica) 무관, ASCII 는 0. 보정 없이는
// 이모지 포함 텍스트가 CSS 보다 이른 줄에서 접힌다 (EXTERNAL_PATTERN_DELTA §B3 emoji).
//
// 보정값은 **폰트 문자열당 1회** DOM span 대조로 얻어 캐시한다 (DOM read 는 렌더 hot path
// 밖 — `measureWithCanvas2D` 는 paragraph 캐시 miss 경로에서만 돈다). 폰트 로드 이벤트에서
// 세그먼트 캐시와 같이 비운다 (fallback 폰트로 잰 보정값 제거). headless DPR 1 에서는 차이가
// 0 이라 보정도 0 — 환경이 결정하지 코드가 가정하지 않는다.

const EMOJI_PROBE = "\u{1F600}";
/** 이모지 가능성 사전검사 — 통과한 텍스트만 grapheme 을 센다 (텍스트당 ~0.5 µs). */
const EMOJI_HINT = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F/u;
/** grapheme 단위 판정 — 국기 (RI 쌍) · 피부톤 · ZWJ 시퀀스는 Segmenter 가 한 grapheme 으로 준다. */
const EMOJI_GRAPHEME = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u;
const EMOJI_COUNT_CACHE_MAX = 4096;
/** fontString → 이모지 grapheme 당 보정 px */
const emojiCorrectionCache = new Map<string, number>();
/** token → 이모지 grapheme 수 (폰트 무관, 상한 있음) */
const emojiCountCache = new Map<string, number>();
let graphemeSegmenter: Intl.Segmenter | null = null;

export function segmentGraphemes(text: string): string[] {
  if (!graphemeSegmenter) {
    graphemeSegmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
  }
  const out: string[] = [];
  for (const seg of graphemeSegmenter.segment(text)) out.push(seg.segment);
  return out;
}

/** 텍스트 안 이모지 grapheme 수. 이모지가 없으면 0 (regex 사전검사만 비용). */
export function countEmojiGraphemes(text: string): number {
  if (!EMOJI_HINT.test(text)) return 0;
  const cached = emojiCountCache.get(text);
  if (cached !== undefined) return cached;
  let n = 0;
  for (const g of segmentGraphemes(text)) {
    if (EMOJI_GRAPHEME.test(g)) n++;
  }
  if (emojiCountCache.size >= EMOJI_COUNT_CACHE_MAX) emojiCountCache.clear();
  emojiCountCache.set(text, n);
  return n;
}

/**
 * 폰트 문자열당 이모지 grapheme 1개의 canvas − DOM 폭 차이 (px). 차이가 0.5 미만이거나 DOM 을
 * 잴 수 없으면 0. 폰트가 로드된 상태에서만 캐시한다 (미로드 시 fallback 폰트 값이 굳는 것 방지).
 *
 * 공유 ctx 의 font / letterSpacing 을 바꾸므로 호출자는 **자기 측정 전에** 부른다.
 */
export function getEmojiCorrection(fontString: string): number {
  const hit = emojiCorrectionCache.get(fontString);
  if (hit !== undefined) return hit;
  if (
    typeof document === "undefined" ||
    typeof document.createElement !== "function" ||
    !document.body
  ) {
    return 0;
  }
  let correction = 0;
  try {
    const ctx = getCtx();
    ctx.font = fontString;
    applyLetterSpacing(ctx, 0);
    const canvasW = ctx.measureText(EMOJI_PROBE).width;
    const span = document.createElement("span");
    span.style.cssText = `font:${fontString};display:inline-block;position:absolute;visibility:hidden;white-space:pre;letter-spacing:0`;
    span.textContent = EMOJI_PROBE;
    document.body.appendChild(span);
    const domW = span.getBoundingClientRect().width;
    span.remove();
    if (domW > 0 && canvasW - domW > 0.5) correction = canvasW - domW;
  } catch {
    correction = 0;
  }
  const loaded = document.fonts
    ? document.fonts.check(fontString, EMOJI_PROBE)
    : fontsReady;
  if (loaded) emojiCorrectionCache.set(fontString, correction);
  return correction;
}

/** 텍스트에 이모지가 있으면 `개수 × 보정`, 없으면 0 — 측정 폭에서 차감할 값. */
function emojiWidthFix(text: string, fontString: string): number {
  const n = countEmojiGraphemes(text);
  return n === 0 ? 0 : n * getEmojiCorrection(fontString);
}

let sharedCtx:
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;

let fontsReady = false;

function onFontsReady(): void {
  fontsReady = true;
  // 새 폰트 로드 시 fallback 측정 결과만 제거한다. 이모지 개수는 폰트와 무관하다.
  segmentCaches.clear();
  emojiCorrectionCache.clear();
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("composition:fonts-ready"));
}

function queueFontLoad(fontString: string, sampleText: string): void {
  if (typeof document === "undefined" || !document.fonts) return;
  if (pendingFontLoads.has(fontString)) return;

  const loadPromise = document.fonts
    .load(fontString, sampleText)
    .then(onFontsReady)
    .catch(() => {
      // 브라우저가 로드를 거부하거나 폰트가 없으면 다음 측정에서 다시 시도한다.
    })
    .finally(() => {
      pendingFontLoads.delete(fontString);
    });

  pendingFontLoads.set(fontString, loadPromise);
}

// 폰트 로딩 상태 추적
if (typeof document !== "undefined" && document.fonts) {
  document.fonts.ready.then(onFontsReady);
  document.fonts.addEventListener("loadingdone", onFontsReady);
}

function getCtx():
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  if (!sharedCtx) {
    if (typeof OffscreenCanvas !== "undefined") {
      sharedCtx = new OffscreenCanvas(1, 1).getContext("2d")!;
    } else if (typeof document !== "undefined") {
      sharedCtx = document.createElement("canvas").getContext("2d")!;
    } else {
      throw new Error("Canvas 2D not available");
    }
  }
  applyCanvasTextLocale(sharedCtx, activeLocale);
  return sharedCtx;
}

/**
 * `ctx.letterSpacing` 지원 여부 (Chrome 99+ · Safari 17.4+ · Firefox 126+).
 *
 * 지원하면 letter-spacing 을 **브라우저 셰이퍼가** 반영한 폭을 그대로 받는다 —
 * grapheme 수를 세어 산술 가산할 필요가 없다 (그 경로는 텍스트당 49 µs 라 캐시 없이는
 * 파이프라인의 4배, §B4-13). 미지원 브라우저는 종전대로 CanvasKit 로 폴백한다.
 *
 * Chrome 152 실측 (2026-09-05, 16px Arial): DOM `getBoundingClientRect` 와
 * `ctx.letterSpacing` 이 일치하고, 둘 다 **마지막 글자 뒤 간격을 폭에 포함**한다
 * ("abc" · 2px → base + 6). 줄바꿈 판정도 그 폭 그대로다 (이분 탐색으로 확인 —
 * 1줄이 되는 최소 폭 == trailing 포함 폭).
 */
function supportsCanvasLetterSpacing(): boolean {
  try {
    return typeof getCtx().letterSpacing === "string";
  } catch {
    return false;
  }
}

/**
 * 파이프라인이 재는 동안의 font-variant-caps — `ctx.font =` 가 caps 를 normal 로 되돌리므로 font 세팅
 * 직후마다 (applyLetterSpacing) 다시 싣는다. `measureWithCanvas2D` 가 진입 시 style 에서 잡고 나갈 때
 * 되돌린다; 캐시 분리는 `buildFontKey` 의 fontVariant 가 담당한다. Chrome 실측 (2026-09-20): ctx
 * `fontVariantCaps` 폭 == DOM `font-variant` 폭 (all-small-caps "Bye 12345 가나" 76.05 / 76.06).
 */
let activeFontVariantCaps = "normal";
let activeLocale: string | undefined;

/** 공유 ctx 에 letter-spacing · font-variant-caps 를 세팅한다 — 값이 남아 다음 측정을 오염시키지 않게 항상 명시. */
function applyLetterSpacing(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  letterSpacing: number,
): void {
  applyFontVariantCaps(ctx, activeFontVariantCaps);
  if (!("letterSpacing" in ctx)) return;
  const next = `${letterSpacing || 0}px`;
  if (ctx.letterSpacing !== next) ctx.letterSpacing = next;
}

/**
 * 세그먼트 폭 측정 + 캐시
 *
 * 폰트 미로드 시 캐싱 스킵 (fallback 폰트 결과 캐시 방지).
 *
 * `letterSpacing` 은 `fontKey` 에 이미 들어 있다 (`buildFontKey`) — 캐시 분리는
 * 그 키가 담당하고, 이 인자는 ctx 세팅용이다.
 */
export function getOrMeasureWidth(
  token: string,
  fontKey: string,
  fontString: string,
  letterSpacing: number = 0,
): number {
  const ctx = getCtx();
  const isFontLoaded =
    typeof document !== "undefined" && document.fonts
      ? document.fonts.check(fontString, token)
      : fontsReady;

  // 폰트 미로드 → 캐싱 없이 직접 측정하고 비동기 로드 트리거
  if (!isFontLoaded) {
    queueFontLoad(fontString, token);
    const fix = emojiWidthFix(token, fontString); // ctx 를 바꾸므로 측정 전에
    ctx.font = fontString;
    applyLetterSpacing(ctx, letterSpacing);
    return ctx.measureText(token).width - fix;
  }

  let cache = segmentCaches.get(fontKey);
  if (!cache) {
    cache = new Map();
    segmentCaches.set(fontKey, cache);
  }

  const cached = cache.get(token);
  if (cached !== undefined) return cached;

  // 이모지 보정은 캐시에 **반영된 값**으로 저장한다 — 보정 캐시와 세그먼트 캐시는 같은
  // 폰트 이벤트에서 함께 비워지므로 어긋나지 않는다.
  const fix = emojiWidthFix(token, fontString);
  ctx.font = fontString;
  applyLetterSpacing(ctx, letterSpacing);
  const width = ctx.measureText(token).width - fix;
  cache.set(token, width);
  return width;
}

/** 전체 캐시 클리어 */
export function clearSegmentCaches(): void {
  segmentCaches.clear();
  emojiCorrectionCache.clear();
  emojiCountCache.clear();
}

// ============================================
// Font Key/String 생성
// ============================================

/**
 * 캐시 키 생성 — 텍스트 제외, 스타일만으로 구성
 */
export function buildFontKey(style: TextMeasureStyle): string {
  return [
    style.fontSize,
    style.fontFamily,
    style.fontWeight ?? 400,
    style.fontStyle ?? 0,
    style.fontVariant ?? "",
    style.locale ?? "",
    // letter-spacing 은 세그먼트 폭을 바꾼다 — 키에 없으면 spacing 다른 결과가 섞인다.
    style.letterSpacing ?? 0,
  ].join("\0");
}

/**
 * Canvas 2D ctx.font 문자열 생성
 *
 * CSS font shorthand: [font-style] [font-weight] font-size font-family
 */
export function buildFontString(style: TextMeasureStyle): string {
  const fs =
    style.fontStyle === 1 || style.fontStyle === "italic"
      ? "italic "
      : style.fontStyle === 2 || style.fontStyle === "oblique"
        ? "oblique "
        : "";
  // font-variant: small-caps — Canvas 2D 도 Chrome DOM 과 같은 합성 (대문자 × 0.7) 으로 잰다
  //   (smallCapsSynthesis.ts). shorthand 가 받는 값은 `small-caps` 뿐 — 다른 caps 값은
  //   `applyFontVariantCaps` (ctx.fontVariantCaps) 가 font 세팅 뒤에 싣는다.
  const fv =
    normalizeFontVariantCaps(style.fontVariant) === "small-caps"
      ? "small-caps "
      : "";
  return `${fs}${fv}${style.fontWeight ?? 400} ${style.fontSize}px ${style.fontFamily}`;
}

// ============================================
// needsFallback — CanvasKit fallback 경계
// ============================================

/**
 * Canvas 2D 측정이 부적합한 스타일 판별
 *
 * true → 기존 CanvasKit Paragraph 경로 유지
 * false → Canvas 2D 세그먼트 캐시 경로 사용
 *
 * Canvas 2D measureText()는 letterSpacing, wordSpacing을 반영하지 않으며,
 * white-space: nowrap/pre-wrap 등의 특수 줄바꿈 규칙도 처리하지 않는다.
 */
export function needsFallback(style: TextMeasureStyle): boolean {
  // letterSpacing: `ctx.letterSpacing` 을 지원하면 Canvas 2D 로 정확히 잰다.
  // 미지원 브라우저에서만 CanvasKit 폴백 (§B4-7).
  if (
    style.letterSpacing &&
    style.letterSpacing !== 0 &&
    !supportsCanvasLetterSpacing()
  )
    return true;
  // wordSpacing: `ctx.measureText` 에 미반영 — upstream 도 미지원이라 폴백 유지.
  if (style.wordSpacing && style.wordSpacing !== 0) return true;
  // white-space: nowrap · pre 는 soft wrap 이 없다 (줄바꿈 힌트 대상 아님) → 종전 CanvasKit 경로.
  //   pre-wrap · pre-line 은 `\n` 이 hard break 일 뿐 그 사이 조각은 normal 과 같은 UAX #14 규칙으로
  //   접는다 — measureWithCanvas2D 가 조각마다 돈다 (2026-09-20: 종전엔 여기서 폴백돼 CanvasKit
  //   `cssNormalBreakProcess` 의 공백 split 이 한글 음절 사이를 못 끊어 "가나다라마바사" 가 상자 밖).
  if (style.whiteSpace === "nowrap" || style.whiteSpace === "pre") return true;
  // break-all: 문자 단위 분할 — CanvasKit ZWS 삽입 방식이 더 정확
  if (style.wordBreak === "break-all") return true;
  // fontVariant (small-caps 등): 측정은 ctx.fontVariantCaps (Chrome DOM 과 같은 합성 폭), 렌더는
  //   smallCapsSynthesis 가 run 으로 합성한다 (2026-09-20) — 폴백 사유가 아니다.
  return false;
}

// ============================================
// Greedy Line-Breaking (Pending Space 패턴)
// ============================================

export interface ComputedLines {
  lineCount: number;
  lines: string[][];
  maxLineWidth: number;
  /**
   * The lines (indexes of `lines`) a word broken inside starts — `overflow-wrap: break-word` ·
   * `anywhere`: the word begins a line of its own, so nothing of it joins the line before.
   */
  brokenWordStarts: ReadonlySet<number>;
}

/**
 * Greedy line-breaking with Pending Space pattern
 *
 * CSS trailing whitespace는 hangable — 줄 끝 공백은 overflow에 포함하지 않는다.
 * 공백 폭을 pendingSpace에 보류하고, 다음 단어 추가 시에만 확정한다.
 * hangable 은 **공백뿐** — 구두점·기호(non-breakable)는 즉시 줄 폭에 가산한다.
 *
 * Tier 1: lineFitEpsilon 적용 — maxWidth + ε 으로 서브픽셀 경계 흡수.
 */
export function computeLines(
  tokens: Token[],
  widths: number[],
  maxWidth: number,
  overflowWrap: string,
  fontKey: string,
  fontString: string,
  letterSpacing: number = 0,
): ComputedLines {
  const lines: string[][] = [[]];
  const brokenWordStarts = new Set<number>();
  let lineW = 0;
  let maxLineW = 0;
  let pendingSpace = 0;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const w = widths[i];

    if (isWhitespaceToken(token.text)) {
      // 공백만 hangable — 보류 (lineW에 즉시 더하지 않음). 연속 공백은 누적한다.
      pendingSpace += w;
      lines[lines.length - 1].push(token.text);
      continue;
    }

    if (!token.breakable) {
      // 구두점·기호는 break 기회가 없을 뿐 폭은 즉시 줄에 들어간다.
      // 구 코드는 이들도 `pendingSpace = w` 로 덮어써 `Save / Cancel` 의 "/" 와
      // 공백 하나가 폭에서 사라졌다 (§B4-5 · D 케이스).
      lineW += pendingSpace + w;
      pendingSpace = 0;
      lines[lines.length - 1].push(token.text);
      continue;
    }

    // overflow-wrap: break-word · anywhere — maxWidth 초과 단어는 grapheme 분할 (CSS Text 3 §5.5:
    //   줄 처음이어도 넘치면 단어 안에서 끊는다). 종전엔 `lineW > 0` 분기 안에만 있어 줄 첫 단어
    //   ("ABCDEFG" 60px 상자) 는 안 끊겼다 — Chrome 2줄 / Canvas 1줄 (2026-09-20 sweep).
    if (
      (overflowWrap === "break-word" || overflowWrap === "anywhere") &&
      w > maxWidth + LINE_FIT_EPSILON
    ) {
      if (lineW > 0) {
        maxLineW = Math.max(maxLineW, lineW);
        lines.push([]);
        lineW = 0;
      }
      brokenWordStarts.add(lines.length - 1);
      pendingSpace = 0;
      const graphemes = Array.from(token.text);
      for (const g of graphemes) {
        const gw = getOrMeasureWidth(g, fontKey, fontString, letterSpacing);
        if (lineW > 0 && lineW + gw > maxWidth + LINE_FIT_EPSILON) {
          maxLineW = Math.max(maxLineW, lineW);
          lines.push([]);
          lineW = 0;
        }
        lines[lines.length - 1].push(g);
        lineW += gw;
      }
      continue;
    }

    if (lineW > 0 && lineW + pendingSpace + w > maxWidth + LINE_FIT_EPSILON) {
      // 새 줄 → 보류된 공백 폐기 (CSS: trailing space hang)
      maxLineW = Math.max(maxLineW, lineW);
      lines.push([]);
      lineW = w;
      pendingSpace = 0;
    } else {
      // 같은 줄 → 보류된 공백 확정
      lineW += pendingSpace + w;
      pendingSpace = 0;
    }

    lines[lines.length - 1].push(token.text);
  }

  maxLineW = Math.max(maxLineW, lineW);
  return {
    lineCount: lines.length,
    lines,
    maxLineWidth: maxLineW,
    brokenWordStarts,
  };
}

// ============================================
// Tier 2: Line-level Verification (Safety Net)
// ============================================

/**
 * computeLines 결과를 full-line 측정으로 검증하고 보정한다.
 *
 * Pass 1(greedy)의 토큰별 폭 합산은 서브픽셀 누적 오차로
 * 줄바꿈 경계에서 CSS와 다른 결과를 낼 수 있다.
 *
 * Pass 2: 각 줄의 full text를 ctx.measureText()로 재측정하여:
 *   - overflow → 마지막 토큰을 다음 줄로 이동
 *   - 여유 → 다음 줄 첫 토큰 당겨오기 (pull)
 *
 * Tier 3(Semantic Preprocessing)가 성숙하면 이 단계 제거 가능.
 * Pretext는 preprocessing 성숙 후 이 전략을 명시적으로 기각했다.
 *
 * 비용: 줄 수만큼 추가 measureText 호출 (~0.035ms / 20줄)
 *
 * `brokenWordStarts` (`computeLines`): a line a word broken inside starts keeps its start — its
 * first letter is not pulled into the room left on the line before, and a token carried off that
 * line stands on a line of its own (CSS breaks inside a word only where it does not fit a line of
 * its own: 「Alpha / antidis…」, not 「Alpha a / ntidis…」 — 2026-12-24).
 *
 * `sticky`: the tokens that give no break before them (a hyphen · a symbol — the ones
 * `computeLines` keeps on their line). A line is cut only before a token that does, and a word is
 * pulled up with the sticky tokens that follow it or not at all: moved by the token, a hyphen
 * started a line — 「state-of / -the-art」 for the browser's 「state- / of-the-art」, a URL's
 * 「…/getting / -started」 (독립 확인 2026-12-24).
 */
export function verifyLines(
  lines: string[][],
  maxWidth: number,
  fontString: string,
  letterSpacing: number = 0,
  brokenWordStarts?: ReadonlySet<number>,
  sticky?: ReadonlySet<string>,
): string[][] {
  if (lines.length <= 1) return lines;

  const ctx = getCtx();
  // 줄 단위 재측정도 세그먼트와 같은 이모지 보정을 받는다 — 아니면 Tier 2 가 보정 전 폭으로
  // 줄을 다시 밀어 Tier 3 결과를 되돌린다. 보정 조회는 ctx 를 바꾸므로 font 세팅 전에.
  const perEmoji = getEmojiCorrection(fontString);
  const measureLine = (text: string): number => {
    const w = ctx.measureText(text).width;
    return perEmoji === 0 ? w : w - countEmojiGraphemes(text) * perEmoji;
  };
  ctx.font = fontString;
  applyLetterSpacing(ctx, letterSpacing);
  const verified: string[][] = [];
  let carry: string[] = [];

  // 가변 배열 — 당겨오기 시 다음 줄 수정
  const mutableLines = lines.map((l) => l.slice());

  for (let i = 0; i < mutableLines.length; i++) {
    if (carry.length > 0 && brokenWordStarts?.has(i)) {
      verified.push(carry);
      carry = [];
    }
    const lineTokens = [...carry, ...mutableLines[i]];
    carry = [];

    if (lineTokens.length === 0) continue;

    const lineText = lineTokens.join("");
    const actualW = measureLine(lineText);

    if (actualW <= maxWidth + LINE_FIT_EPSILON || lineTokens.length <= 1) {
      // 줄이 fit하면, 다음 줄 첫 토큰도 들어가는지 시도 (pull)
      if (
        i + 1 < mutableLines.length &&
        mutableLines[i + 1].length > 0 &&
        !brokenWordStarts?.has(i + 1)
      ) {
        // (The first token with the sticky ones after it — one unit between two break chances.)
        const next = mutableLines[i + 1];
        let unit = 1;
        while (unit < next.length && sticky?.has(next[unit])) unit++;
        const tryText = lineText + next.slice(0, unit).join("");
        if (measureLine(tryText) <= maxWidth + LINE_FIT_EPSILON) {
          lineTokens.push(...next.slice(0, unit));
          mutableLines[i + 1] = next.slice(unit);
        }
      }
      verified.push(lineTokens);
    } else {
      // Overflow → 끝의 토큰들을 다음 줄로 이동 — break 기회 (sticky 가 아닌 토큰) 앞에서만 자른다.
      let fit = -1;
      for (let cut = lineTokens.length - 1; cut >= 1; cut--) {
        if (sticky?.has(lineTokens[cut])) continue;
        fit = cut;
        if (
          measureLine(lineTokens.slice(0, cut).join("")) <=
          maxWidth + LINE_FIT_EPSILON
        )
          break;
      }
      // (Nowhere to break: the line overflows whole — a long token with its hyphen.)
      if (fit < 0) {
        verified.push(lineTokens);
        continue;
      }
      // CSS trailing space hang: carry에 공백만 남으면 이전 줄에 붙임
      const kept = lineTokens.slice(0, fit);
      const rest = lineTokens.slice(fit);
      // 공백 토큰들을 kept 줄 끝에 유지 (줄바꿈에 기여하지 않음)
      while (rest.length > 0 && /^\s+$/.test(rest[0])) {
        kept.push(rest.shift()!);
      }
      verified.push(kept);
      carry = rest;
    }
  }

  if (carry.length > 0) {
    verified.push(carry);
  }

  return verified;
}

// ============================================
// Break Hint Builder
// ============================================

/**
 * 줄 배열을 \n 삽입된 텍스트로 변환
 *
 * Canvas 2D가 결정한 줄바꿈을 CanvasKit에 강제하는 메커니즘.
 * CanvasKit은 \n을 hard break로 처리하므로 측정-렌더링 일치 보장.
 */
export function buildHintedText(lines: string[][]): string {
  return lines.map((line) => line.join("")).join("\n");
}

// ============================================
// 통합 파이프라인
// ============================================

export interface Canvas2DMeasureResult {
  width: number;
  height: number;
  lineCount: number;
  hintedText: string;
}

/**
 * Canvas 2D 3-Tier 텍스트 측정 통합 파이프라인
 *
 * tokenize → preprocessTokens (Tier 3) → getOrMeasureWidth (캐시)
 * → computeLines (Tier 1) → verifyLines (Tier 2) → result
 */
export function measureWithCanvas2D(
  text: string,
  style: TextMeasureStyle,
  maxWidth: number,
): Canvas2DMeasureResult {
  const lineHeight = style.lineHeight ?? style.fontSize * 1.2;

  if (!text || maxWidth <= 0) {
    return { width: 0, height: lineHeight, lineCount: 1, hintedText: text };
  }

  const prevCaps = activeFontVariantCaps;
  const previousLocale = activeLocale;
  activeLocale = style.locale;
  activeFontVariantCaps = normalizeFontVariantCaps(style.fontVariant);
  try {
    return measureWithCanvas2DInner(text, style, maxWidth);
  } finally {
    activeFontVariantCaps = prevCaps;
    activeLocale = previousLocale;
  }
}

function measureWithCanvas2DInner(
  text: string,
  style: TextMeasureStyle,
  maxWidth: number,
): Canvas2DMeasureResult {
  const lineHeight = style.lineHeight ?? style.fontSize * 1.2;

  // `\n` 은 hard break (pre 계열 — normal 은 호출 전에 공백으로 접힌다). 조각마다 접고 `\n` 으로
  //   다시 잇는다 — 빈 조각은 빈 줄 하나. 힌트 `\n` 과 원문 `\n` 은 CanvasKit 에 같은 hard break 다.
  if (text.includes("\n")) {
    const parts: string[] = [];
    let width = 0;
    let height = 0;
    let lineCount = 0;
    const effectiveLineHeight = Math.max(lineHeight, style.fontSize * 1.2);
    for (const segment of text.split("\n")) {
      if (!segment) {
        parts.push("");
        height += effectiveLineHeight;
        lineCount += 1;
        continue;
      }
      const r = measureWithCanvas2DInner(segment, style, maxWidth);
      parts.push(r.hintedText);
      width = Math.max(width, r.width);
      height += r.height;
      lineCount += r.lineCount;
    }
    return { width, height, lineCount, hintedText: parts.join("\n") };
  }

  // Tier 3: Semantic Preprocessing
  const wordBreak = style.wordBreak ?? "normal";
  const rawTokens = tokenize(text, wordBreak);
  const tokens = preprocessTokens(rawTokens, wordBreak);

  // Segment width cache
  const fontKey = buildFontKey(style);
  const fontString = buildFontString(style);
  const letterSpacing = style.letterSpacing ?? 0;
  const widths = tokens.map((t) =>
    getOrMeasureWidth(t.text, fontKey, fontString, letterSpacing),
  );

  // Tier 1: Greedy line-breaking with lineFitEpsilon
  const { lines, maxLineWidth, brokenWordStarts } = computeLines(
    tokens,
    widths,
    maxWidth,
    style.overflowWrap ?? "normal",
    fontKey,
    fontString,
    letterSpacing,
  );

  // Tier 2: Line-level Verification (safety net)
  const verified = verifyLines(
    lines,
    maxWidth,
    fontString,
    letterSpacing,
    brokenWordStarts,
    new Set(
      tokens
        .filter((token) => !token.breakable && !isWhitespaceToken(token.text))
        .map((token) => token.text),
    ),
  );

  const hintedText = buildHintedText(verified);
  const effectiveLineHeight = Math.max(lineHeight, style.fontSize * 1.2);

  return {
    width: maxLineWidth,
    height: verified.length * effectiveLineHeight,
    lineCount: verified.length,
    hintedText,
  };
}

// ============================================
// HMR Cleanup
// ============================================

if (import.meta.hot) {
  import.meta.hot.dispose(clearSegmentCaches);
}
