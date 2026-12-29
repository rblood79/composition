/**
 * canvas2dSegmentCache.ts 유닛 테스트
 *
 * 테스트 범위:
 *   - preprocessTokens: 순수 함수, 브라우저 API 불필요
 *   - tokenize: Intl.Segmenter 기반, Node.js에서도 동작
 *   - buildFontKey / buildFontString: 순수 변환 함수
 *   - needsFallback: 순수 판별 함수
 *   - buildHintedText: 순수 변환 함수
 *   - getOrMeasureWidth: Canvas 2D mock 필요
 *   - clearSegmentCaches: 캐시 상태 초기화
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { Token } from "./canvas2dSegmentCache";

// ============================================
// Canvas 2D mock 설정
// ============================================

// Chrome 실측 (2026-09-05, 16px Arial): letter-spacing 은 grapheme 마다 가산되며
// **마지막 글자 뒤 간격도 폭에 포함**된다 (DOM `getBoundingClientRect` == `ctx.letterSpacing`
// 측정, "abc" ls 2px → base+6). mock 도 같은 규칙으로 흉내낸다.
const mockMeasureText = vi.fn((text: string) => {
  const spacing = parseFloat(mockCtx.letterSpacing) || 0;
  return { width: text.length * 8 + spacing * Array.from(text).length };
});
const mockCtx = {
  font: "",
  lang: "inherit",
  letterSpacing: "0px",
  measureText: mockMeasureText,
};

// OffscreenCanvas mock
vi.stubGlobal(
  "OffscreenCanvas",
  class {
    getContext() {
      return mockCtx;
    }
  },
);

// document.fonts mock
const mockFontsCheck = vi.fn(() => true);
const mockFontsLoad = vi.fn(() => Promise.resolve([]));
const mockFontsReadyPromise = Promise.resolve();
const mockFontsAddEventListener = vi.fn();

// 이모지 보정 probe 용 DOM span mock — `mockDomEmojiWidth` 가 DOM 폭, canvas 폭은 mockMeasureText
// ("😀" 는 UTF-16 2 code unit → 16). 기본 12 → 보정 4 (Chrome 152 · DPR 2 · 14~16px 실측값).
let mockDomEmojiWidth = 12;
const mockBodyAppendChild = vi.fn();
Object.defineProperty(globalThis, "document", {
  value: {
    fonts: {
      check: mockFontsCheck,
      load: mockFontsLoad,
      ready: mockFontsReadyPromise,
      addEventListener: mockFontsAddEventListener,
    },
    body: { appendChild: mockBodyAppendChild },
    createElement: vi.fn((tag: string) =>
      tag === "span"
        ? {
            style: { cssText: "" },
            textContent: "",
            remove: vi.fn(),
            getBoundingClientRect: () => ({ width: mockDomEmojiWidth }),
          }
        : { getContext: () => mockCtx },
    ),
  },
  writable: true,
  configurable: true,
});

// window.dispatchEvent mock (notifyFontsReady 내부 사용)
vi.stubGlobal("window", {
  dispatchEvent: vi.fn(),
});

// ============================================
// 모듈 임포트 — mock 설정 후 임포트해야 함
// ============================================

import {
  preprocessTokens,
  tokenize,
  buildFontKey,
  buildFontString,
  needsFallback,
  buildHintedText,
  measureWithCanvas2D,
  getOrMeasureWidth,
  clearSegmentCaches,
  computeLines,
  countEmojiGraphemes,
  getEmojiCorrection,
  verifyLines,
} from "./canvas2dSegmentCache";

// ============================================
// preprocessTokens 테스트
// ============================================

describe("preprocessTokens", () => {
  it("빈 배열 입력 → 빈 배열 반환", () => {
    expect(preprocessTokens([])).toEqual([]);
  });

  it("병합 없는 일반 토큰은 그대로 통과", () => {
    const tokens: Token[] = [
      { text: "Hello", breakable: true },
      { text: " ", breakable: false },
      { text: "World", breakable: true },
    ];
    expect(preprocessTokens(tokens)).toEqual(tokens);
  });

  it("라틴 trailing 구두점(.)은 선행 단어에 병합", () => {
    const tokens: Token[] = [
      { text: "Hello", breakable: true },
      { text: ".", breakable: false },
      { text: " ", breakable: false },
      { text: "World", breakable: true },
    ];
    const result = preprocessTokens(tokens);
    expect(result[0]).toEqual({ text: "Hello.", breakable: true });
    expect(result.length).toBe(3); // "Hello.", " ", "World"
  });

  it("라틴 trailing 구두점(,)은 선행 단어에 병합", () => {
    const tokens: Token[] = [
      { text: "one", breakable: true },
      { text: ",", breakable: false },
      { text: " ", breakable: false },
      { text: "two", breakable: true },
    ];
    const result = preprocessTokens(tokens);
    expect(result[0].text).toBe("one,");
    expect(result[0].breakable).toBe(true);
  });

  it("라틴 trailing 구두점이 첫 토큰이면 병합하지 않음", () => {
    const tokens: Token[] = [{ text: ".", breakable: false }];
    const result = preprocessTokens(tokens);
    expect(result).toEqual([{ text: ".", breakable: false }]);
  });

  it("행두 금칙(。)은 선행 토큰에 병합", () => {
    // 。 = \u3002 는 KINSOKU_HEAD, non-breakable 단일 문자
    const tokens: Token[] = [
      { text: "日本語", breakable: true },
      { text: "\u3002", breakable: false }, // 。
    ];
    const result = preprocessTokens(tokens);
    expect(result.length).toBe(1);
    expect(result[0].text).toBe("日本語\u3002");
    expect(result[0].breakable).toBe(true);
  });

  it("행두 금칙(、)은 선행 토큰에 병합", () => {
    const tokens: Token[] = [
      { text: "text", breakable: true },
      { text: "\u3001", breakable: false }, // 、
      { text: " ", breakable: false },
      { text: "next", breakable: true },
    ];
    const result = preprocessTokens(tokens);
    expect(result[0].text).toBe("text\u3001");
  });

  it("행두 금칙이 첫 토큰이면 병합하지 않고 그대로 출력", () => {
    const tokens: Token[] = [{ text: "\u3002", breakable: false }];
    const result = preprocessTokens(tokens);
    expect(result).toEqual([{ text: "\u3002", breakable: false }]);
  });

  it("forward-sticky(「)는 후속 토큰에 병합 — tokenize 실경로 fixture", () => {
    // 손으로 만든 breakable:true fixture 금지 (§B5-1). Intl.Segmenter 는
    // 「 를 isWordLike:false 로 내므로 구 breakable 조건은 실경로에서 dead 였다.
    const result = preprocessTokens(tokenize("\u300C\u672C\u6587", "keep-all"));
    expect(result.length).toBe(1);
    expect(result[0].text).toBe("\u300C\u672C\u6587");
    expect(result[0].breakable).toBe(true);
  });

  it("forward-sticky 문자가 마지막 토큰이면 병합 대상 없이 그대로", () => {
    const result = preprocessTokens(tokenize("text\u300C"));
    expect(result[result.length - 1].text).toBe("\u300C");
  });

  it("연속 구두점 병합 — 여러 trailing punct 연달아 처리", () => {
    const tokens: Token[] = [
      { text: "word", breakable: true },
      { text: "!", breakable: false },
      { text: "?", breakable: false },
    ];
    const result = preprocessTokens(tokens);
    // "!" → "word!" 병합, "?" → KINSOKU_HEAD에도 있어 추가 병합
    expect(result[0].text).toContain("word");
    // 두 구두점 모두 선행 토큰에 누적
    expect(result[0].text.length).toBeGreaterThanOrEqual(5);
  });

  it("원본 배열을 변경하지 않음 (불변성 보장)", () => {
    const tokens: Token[] = [
      { text: "Hello", breakable: true },
      { text: ".", breakable: false },
    ];
    const original = tokens.map((t) => ({ ...t }));
    preprocessTokens(tokens);
    expect(tokens).toEqual(original);
  });
});

// ============================================
// tokenize 테스트
// ============================================

describe("tokenize", () => {
  it("기본 영문 문장 토큰화", () => {
    const tokens = tokenize("Hello World");
    expect(tokens.length).toBeGreaterThan(0);
    const texts = tokens.map((t) => t.text);
    expect(texts).toContain("Hello");
    expect(texts).toContain("World");
  });

  it("공백은 breakable:false 토큰", () => {
    const tokens = tokenize("a b");
    const space = tokens.find((t) => t.text === " ");
    expect(space).toBeDefined();
    expect(space!.breakable).toBe(false);
  });

  it("단어는 breakable:true 토큰", () => {
    const tokens = tokenize("Hello");
    expect(tokens[0].breakable).toBe(true);
    expect(tokens[0].text).toBe("Hello");
  });

  it("CJK 문자는 word-break:normal에서 개별 토큰으로 분리", () => {
    const tokens = tokenize("한글", "normal");
    // 각 문자 개별 토큰
    expect(tokens.every((t) => t.breakable)).toBe(true);
    // 각 문자 길이 1
    expect(tokens.every((t) => t.text.length === 1)).toBe(true);
  });

  it("CJK 문자는 word-break:keep-all에서 단어 단위 유지", () => {
    const tokens = tokenize("한글", "keep-all");
    // keep-all → 분리하지 않음 → 하나의 토큰
    expect(tokens.length).toBe(1);
    expect(tokens[0].text).toBe("한글");
  });

  it("빈 문자열 → 빈 배열", () => {
    expect(tokenize("")).toEqual([]);
  });
});

// ============================================
// buildFontKey 테스트
// ============================================

describe("buildFontKey", () => {
  it("separates locale-dependent glyph widths and resets the shared context language", () => {
    clearSegmentCaches();
    const original = mockMeasureText.getMockImplementation()!;
    mockMeasureText.mockImplementation((text) => ({
      width: text.length * (mockCtx.lang === "ko-KR" ? 12 : 8),
    }));
    try {
      const font = { fontFamily: "Locale font", fontSize: 14 };
      expect(
        measureWithCanvas2D("ab", { ...font, locale: "ja-JP" }, 1000).width,
      ).toBe(16);
      expect(
        measureWithCanvas2D("ab", { ...font, locale: "ko-KR" }, 1000).width,
      ).toBe(24);
      expect(
        measureWithCanvas2D("ab", { ...font, locale: "ja-JP" }, 1000).width,
      ).toBe(16);
      getOrMeasureWidth("ab", "default-locale", "400 14px Locale font");
      expect(mockCtx.lang).toBe("inherit");
    } finally {
      mockMeasureText.mockImplementation(original);
      clearSegmentCaches();
    }
  });
  it("기본 스타일로 키 생성", () => {
    const key = buildFontKey({
      fontSize: 16,
      fontFamily: "Arial",
    });
    expect(key).toContain("16");
    expect(key).toContain("Arial");
  });

  it("같은 스타일은 동일한 키 생성", () => {
    const style = { fontSize: 14, fontFamily: "sans-serif", fontWeight: 400 };
    expect(buildFontKey(style)).toBe(buildFontKey(style));
  });

  it("다른 fontSize는 다른 키 생성", () => {
    const k1 = buildFontKey({ fontSize: 14, fontFamily: "Arial" });
    const k2 = buildFontKey({ fontSize: 16, fontFamily: "Arial" });
    expect(k1).not.toBe(k2);
  });

  it("다른 fontFamily는 다른 키 생성", () => {
    const k1 = buildFontKey({ fontSize: 14, fontFamily: "Arial" });
    const k2 = buildFontKey({ fontSize: 14, fontFamily: "Georgia" });
    expect(k1).not.toBe(k2);
  });
});

// ============================================
// buildFontString 테스트
// ============================================

describe("buildFontString", () => {
  it("small-caps 는 shorthand 접두어로 (다른 caps 값은 ctx.fontVariantCaps 가 맡는다)", () => {
    expect(
      buildFontString({
        fontSize: 16,
        fontFamily: "Arial",
        fontVariant: "small-caps",
      }),
    ).toBe("small-caps 400 16px Arial");
    expect(
      buildFontString({
        fontSize: 16,
        fontFamily: "Arial",
        fontVariant: "all-small-caps",
      }),
    ).toBe("400 16px Arial");
  });

  it("기본 스타일 → 표준 CSS font shorthand 생성", () => {
    const fs = buildFontString({ fontSize: 16, fontFamily: "Arial" });
    expect(fs).toBe("400 16px Arial");
  });

  it("fontWeight 700 반영", () => {
    const fs = buildFontString({
      fontSize: 16,
      fontFamily: "Arial",
      fontWeight: 700,
    });
    expect(fs).toContain("700");
  });

  it("italic 스타일 반영 (숫자 1)", () => {
    const fs = buildFontString({
      fontSize: 14,
      fontFamily: "Georgia",
      fontStyle: 1,
    });
    expect(fs).toMatch(/^italic /);
  });

  it("italic 스타일 반영 (문자열 'italic')", () => {
    const fs = buildFontString({
      fontSize: 14,
      fontFamily: "Georgia",
      fontStyle: "italic",
    });
    expect(fs).toMatch(/^italic /);
  });

  it("oblique 스타일 반영 (숫자 2)", () => {
    const fs = buildFontString({
      fontSize: 14,
      fontFamily: "Georgia",
      fontStyle: 2,
    });
    expect(fs).toMatch(/^oblique /);
  });
});

// ============================================
// needsFallback 테스트
// ============================================

describe("needsFallback", () => {
  it("기본 스타일은 fallback 불필요", () => {
    expect(needsFallback({ fontSize: 16, fontFamily: "Arial" })).toBe(false);
  });

  it("letterSpacing 은 ctx.letterSpacing 미지원 브라우저에서만 fallback (§B4-7)", () => {
    // 지원 환경 (mock ctx 에 letterSpacing 있음) → Canvas 2D 로 잰다
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", letterSpacing: 2 }),
    ).toBe(false);

    // 미지원 환경 → 종전대로 CanvasKit 폴백
    const saved = mockCtx.letterSpacing;
    delete (mockCtx as { letterSpacing?: string }).letterSpacing;
    try {
      expect(
        needsFallback({ fontSize: 16, fontFamily: "Arial", letterSpacing: 2 }),
      ).toBe(true);
    } finally {
      mockCtx.letterSpacing = saved;
    }
  });

  it("letterSpacing 0이면 fallback 불필요", () => {
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", letterSpacing: 0 }),
    ).toBe(false);
  });

  it("wordSpacing 있으면 fallback 필요", () => {
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", wordSpacing: 4 }),
    ).toBe(true);
  });

  it("whiteSpace: nowrap이면 fallback 필요", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        whiteSpace: "nowrap",
      }),
    ).toBe(true);
  });

  it("whiteSpace: pre-wrap · pre-line 은 fallback 불필요 — 조각은 normal 규칙으로 접는다 (2026-09-20)", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        whiteSpace: "pre-wrap",
      }),
    ).toBe(false);
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        whiteSpace: "pre-line",
      }),
    ).toBe(false);
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", whiteSpace: "pre" }),
    ).toBe(true);
  });

  it("whiteSpace: normal이면 fallback 불필요", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        whiteSpace: "normal",
      }),
    ).toBe(false);
  });

  it("wordBreak: break-all이면 fallback 필요", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        wordBreak: "break-all",
      }),
    ).toBe(true);
  });

  it("fontVariant: small-caps 도 Canvas 2D 로 잰다 (2026-09-20 — ctx.fontVariantCaps 합성 폭 · 렌더는 run 합성)", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        fontVariant: "small-caps",
      }),
    ).toBe(false);
  });

  it("fontVariant: normal이면 fallback 불필요", () => {
    expect(
      needsFallback({
        fontSize: 16,
        fontFamily: "Arial",
        fontVariant: "normal",
      }),
    ).toBe(false);
  });
});

// ============================================
// buildHintedText 테스트
// ============================================

describe("buildHintedText", () => {
  it("단일 줄은 개행 없이 반환", () => {
    expect(buildHintedText([["Hello", " ", "World"]])).toBe("Hello World");
  });

  it("복수 줄은 \\n으로 구분", () => {
    expect(buildHintedText([["Hello"], ["World"]])).toBe("Hello\nWorld");
  });

  it("빈 줄 배열 → 빈 문자열", () => {
    expect(buildHintedText([])).toBe("");
  });

  it("빈 토큰 배열 포함 줄 처리", () => {
    expect(buildHintedText([[], ["text"]])).toBe("\ntext");
  });
});

// 2026-09-20 — pre-wrap · pre-line 조각 (`\n` hard break) 도 이 파이프라인이 접는다.
describe("measureWithCanvas2D — `\\n` hard break 조각", () => {
  const style = { fontSize: 16, fontFamily: "Arial", lineHeight: 20 };

  it("조각마다 접고 `\\n` 으로 다시 잇는다 — 한글은 음절 사이에서 (8px/자 · maxWidth 24)", () => {
    clearSegmentCaches();
    const r = measureWithCanvas2D("AB\n가나다라마바사\nCD", style, 24);
    expect(r.lineCount).toBe(5);
    expect(r.hintedText).toBe("AB\n가나다\n라마바\n사\nCD");
    expect(r.height).toBe(100);
  });

  it("빈 조각은 빈 줄 하나", () => {
    const r = measureWithCanvas2D("A\n\nB", style, 100);
    expect(r.lineCount).toBe(3);
    expect(r.hintedText).toBe("A\n\nB");
  });
});

// 2026-12-24 — a word broken inside (`overflow-wrap: break-word` · `anywhere`) starts its own line.
describe("measureWithCanvas2D — a word wider than the box, after other words", () => {
  const style = {
    fontSize: 16,
    fontFamily: "Arial",
    lineHeight: 20,
    overflowWrap: "break-word",
  } as const;

  it("the word moves to a new line and breaks there — its first letter is not pulled up (8px/자 · maxWidth 80)", () => {
    // (독립 확인 2026-12-24: a TextArea · a 「Break words」 Text drew 「Alpha a / ntidis…」, the
    //  Preview 「Alpha / antidis…」 — the line check pulled the broken word's first letter into the
    //  room left on the line before. CSS breaks inside a word only where it does not fit a line of
    //  its own.)
    clearSegmentCaches();
    const r = measureWithCanvas2D("Alpha abcdefghijklmnop end", style, 80);
    expect(r.hintedText).toBe("Alpha \nabcdefghij\nklmnop end");
    expect(r.lineCount).toBe(3);
  });

  it("`anywhere` the same, and a word that fits a line of its own is not broken", () => {
    clearSegmentCaches();
    expect(
      measureWithCanvas2D(
        "Alpha abcdefghijklmnop end",
        { ...style, overflowWrap: "anywhere" },
        80,
      ).hintedText,
    ).toBe("Alpha \nabcdefghij\nklmnop end");
    expect(
      measureWithCanvas2D("Alpha abcdefghij end", style, 80).hintedText,
    ).toBe("Alpha \nabcdefghij \nend");
  });

  it("verifyLines — a token carried off an overflowing line does not join the broken word's line", () => {
    clearSegmentCaches();
    const letters = Array.from("abcdefghij");
    // (line 0 measures 88 > 80 as a whole: its last word is carried; line 1 starts a broken word)
    const out = verifyLines(
      [["Alpha", " ", "betaX"], letters, ["k"]],
      80,
      "16px Arial",
      0,
      new Set([1]),
    );
    expect(out).toEqual([["Alpha", " "], ["betaX"], letters, ["k"]]);
  });

  // A hyphen · a symbol gives no break before it (the tokens `computeLines` keeps on their line):
  // the line check moved or left one alone at a line's start — "state-of / -the-art" for the
  // Preview's "state- / of-the-art", "…/getting / -started" (독립 확인 2026-12-24).
  it("verifyLines — a word is pulled up with the hyphen that follows it, or not at all", () => {
    clearSegmentCaches();
    const lines = [
      ["a", "-", "known", " ", "state", "-"],
      ["of", "-", "the", "-", "art"],
    ];
    const sticky = new Set(["-"]);
    // "a-known state-" 112 · "…of" 128 · "…of-" 136
    expect(verifyLines(lines, 130, "16px Arial", 0, undefined, sticky)).toEqual(
      lines,
    );
    expect(verifyLines(lines, 136, "16px Arial", 0, undefined, sticky)).toEqual(
      [
        ["a", "-", "known", " ", "state", "-", "of", "-"],
        ["the", "-", "art"],
      ],
    );
  });

  it("verifyLines — an overflowing line is cut before a word, never before its hyphen", () => {
    clearSegmentCaches();
    const sticky = new Set(["-"]);
    // "aa bb-cc-" 72 in 66: "aa bb-cc" (64) fits, but the cut would start the next line with "-"
    expect(
      verifyLines(
        [["aa", " ", "bb", "-", "cc", "-"], ["dd"]],
        66,
        "16px Arial",
        0,
        undefined,
        sticky,
      ),
    ).toEqual([
      ["aa", " ", "bb", "-"],
      ["cc", "-", "dd"],
    ]);
    // a line with nowhere to break stays whole: a long token overflows with its hyphen
    expect(
      verifyLines(
        [["https://x.io/getting", "-"], ["started"]],
        100,
        "16px Arial",
        0,
        undefined,
        sticky,
      ),
    ).toEqual([["https://x.io/getting", "-"], ["started"]]);
  });

  // Chromium 실측 2026-12-29 (폭 1px 상자, `white-space: normal`).
  it.each([
    ["x.io/a/b?q=1&x=2#c", ["x.io/a/b?", "q=1&x=2#c"]],
    ["a?1", ["a?", "1"]],
    ["a??b", ["a??", "b"]],
    ["a?#b", ["a?", "#b"]],
    ["(a?)b", ["(a?)b"]],
    ["foo(bar)baz[0]{x}", ["foo(bar)baz[0]", "{x}"]],
    ["C:/dir/file", ["C:/dir/file"]],
    ["a!b", ["a!b"]],
    ["a$100", ["a$100"]],
    ["a-(b)", ["a-", "(b)"]],
    ["user@mail.com", ["user@mail.com"]],
  ])("%s breaks where the browser breaks it", (text, units) => {
    const out: string[] = [];
    for (const token of preprocessTokens(tokenize(text)))
      if (token.breakable || !out.length) out.push(token.text);
      else out[out.length - 1] += token.text;
    expect(out).toEqual(units);
  });

  it("measureWithCanvas2D — a line the whole-line measure finds too wide gives its last word, hyphen and all", () => {
    clearSegmentCaches();
    // (a line of more than 6 characters measures 3px over the sum of its tokens — kerning the
    //  token widths do not see)
    mockMeasureText.mockImplementation((text: string) => ({
      width: text.length * 8 + (text.length > 6 ? 3 : 0),
    }));
    try {
      const style = { fontSize: 16, fontFamily: "Arial", lineHeight: 20 };
      // tokens: "aaaa" " " "bb" "-" | "cc" — "aaaa bb" is 59 in 60, "aaaa bb-" 67
      expect(measureWithCanvas2D("aaaa bb-cc", style, 60).hintedText).toBe(
        "aaaa \nbb-cc",
      );
    } finally {
      mockMeasureText.mockImplementation((text: string) => {
        const spacing = parseFloat(mockCtx.letterSpacing) || 0;
        return { width: text.length * 8 + spacing * Array.from(text).length };
      });
      clearSegmentCaches();
    }
  });

  it("verifyLines — a broken word's later lines still take the letter that fits", () => {
    clearSegmentCaches();
    const out = verifyLines(
      [Array.from("abcdefghi"), Array.from("jkl")],
      80,
      "16px Arial",
      0,
      new Set([0]),
    );
    expect(out).toEqual([Array.from("abcdefghij"), Array.from("kl")]);
  });
});

// ============================================
// getOrMeasureWidth 테스트
// ============================================

describe("getOrMeasureWidth", () => {
  beforeEach(() => {
    clearSegmentCaches();
    mockMeasureText.mockClear();
    mockFontsCheck.mockReturnValue(true); // 폰트 로드됨 상태
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("기본 측정값 반환 — 텍스트 길이 × 8", () => {
    const width = getOrMeasureWidth("Hi", "Arial\x00400", "400 16px Arial");
    // mockMeasureText: text.length * 8 = 2 * 8 = 16
    expect(width).toBe(16);
  });

  it("동일 토큰 두 번 호출 시 캐시 히트 → measureText 한 번만 호출", () => {
    mockFontsCheck.mockReturnValue(true);
    getOrMeasureWidth("hello", "Arial\x00400", "400 16px Arial");
    getOrMeasureWidth("hello", "Arial\x00400", "400 16px Arial");
    // 두 번째는 캐시에서 반환 → measureText 총 1회
    expect(mockMeasureText).toHaveBeenCalledTimes(1);
  });

  it("다른 fontKey는 별도 캐시 → 각각 measureText 호출", () => {
    mockFontsCheck.mockReturnValue(true);
    getOrMeasureWidth("hello", "Arial\x00400", "400 16px Arial");
    getOrMeasureWidth("hello", "Georgia\x00400", "400 16px Georgia");
    expect(mockMeasureText).toHaveBeenCalledTimes(2);
  });

  it("폰트 미로드 시 캐시 없이 측정 — clearSegmentCaches 후 재측정 가능", () => {
    mockFontsCheck.mockReturnValue(false); // 폰트 미로드
    mockFontsLoad.mockResolvedValue([]);

    getOrMeasureWidth("abc", "Arial\x00400", "400 16px Arial");
    getOrMeasureWidth("abc", "Arial\x00400", "400 16px Arial");
    // 폰트 미로드 → 캐싱 없음 → measureText 2번 호출
    expect(mockMeasureText).toHaveBeenCalledTimes(2);
  });

  it("ctx.font이 fontString으로 설정됨", () => {
    mockFontsCheck.mockReturnValue(true);
    getOrMeasureWidth("x", "key", "700 24px Roboto");
    expect(mockCtx.font).toBe("700 24px Roboto");
  });
});

// ============================================
// Chrome 오라클 16 케이스 — Tier 3 preprocessing + computeLines
//
// EXTERNAL_PATTERN_DELTA_2026-09.md §B3 / §B4-11 이 Chrome 152 (macOS) 의
// Range.getClientRects() 로 추출한 줄 경계를 기대값으로 고정한다.
//
// fixture 는 반드시 tokenize() 실경로로 만든다 — 손으로 만든 breakable:true
// 구두점 fixture 가 행말 금칙 dead 규칙을 5개월간 가렸다 (§B3 G/H).
// 폭은 fake 등폭 (grapheme 당 10px) — "어디서 끊을 수 있는가" 만 보므로 폰트 무관.
// maxWidth = graphemes(접두어) × 10 + 1.5 (§B7 오라클 스크립트와 같은 규약).
// ============================================

const FAKE_GRAPHEME_W = 10;

function simulate(
  text: string,
  prefix: string,
  opts: { wordBreak?: string; delta?: number } = {},
): { lines: string[]; maxLineWidth: number } {
  const wordBreak = opts.wordBreak ?? "normal";
  const tokens = preprocessTokens(tokenize(text, wordBreak), wordBreak);
  const widths = tokens.map((t) => Array.from(t.text).length * FAKE_GRAPHEME_W);
  const maxWidth =
    Array.from(prefix).length * FAKE_GRAPHEME_W + (opts.delta ?? 1.5);
  const { lines, maxLineWidth } = computeLines(
    tokens,
    widths,
    maxWidth,
    "normal",
    "fake\x00400",
    "400 16px Arial",
  );
  // 줄 끝 hang 공백은 CSS 에서 줄 폭에 기여하지 않으므로 비교에서 제외한다.
  return { lines: lines.map((l) => l.join("").trim()), maxLineWidth };
}

describe("Tier 3 — Chrome 오라클 케이스 고정", () => {
  it("A. `$` 는 뒤 숫자에 붙는다 (numeric prefix affix)", () => {
    expect(simulate("Price $100 today", "Price $").lines).toEqual([
      "Price",
      "$100",
      "today",
    ]);
  });

  it("B. `%` 는 앞 숫자에 붙는다 (numeric postfix affix)", () => {
    const { lines, maxLineWidth } = simulate("50% off", "50%");
    expect(lines).toEqual(["50%", "off"]);
    // "50%" 3 grapheme = 30px — `%` 가 hang 되면 20px 로 과소 측정된다
    expect(maxLineWidth).toBe(30);
  });

  it("C. 라틴 여는 괄호는 후속 토큰에 붙는다", () => {
    expect(simulate("call (주)회사 now", "call (").lines).toEqual([
      "call",
      "(주)회사",
      "now",
    ]);
  });

  it("E. 이메일은 공백 없는 한 단위", () => {
    expect(
      simulate("mail support@example.com now", "mail support@").lines,
    ).toEqual(["mail", "support@example.com", "now"]);
  });

  it("F. 경로·식별자는 공백 없는 한 단위", () => {
    expect(simulate("see foo_bar/baz_qux here", "see foo_bar/").lines).toEqual([
      "see",
      "foo_bar/baz_qux",
      "here",
    ]);
  });

  it("F2. URL 은 공백 없는 한 단위", () => {
    expect(
      simulate("go https://example.com/path/to", "go https://example.com/")
        .lines,
    ).toEqual(["go", "https://example.com/path/to"]);
  });

  it("G. CJK 여는 괄호 「 는 줄 끝에 남지 않는다", () => {
    expect(simulate("彼は「こんにちは」と言った", "彼は「").lines).toEqual([
      "彼は",
      "「こん",
      "にち",
      "は」と",
      "言った",
    ]);
  });

  it("H. 전각 여는 괄호 （ 는 줄 끝에 남지 않는다", () => {
    expect(simulate("漢字（注）です", "漢字（").lines).toEqual([
      "漢字",
      "（注）",
      "です",
    ]);
  });

  it("L. 여는 곧은 따옴표는 줄 끝에 남지 않는다", () => {
    expect(simulate('he said "hello world" ok', 'he said "').lines).toEqual([
      "he said",
      '"hello',
      'world" ok',
    ]);
  });

  it("O. 여는 아포스트로피는 줄 끝에 남지 않는다", () => {
    expect(simulate("it's 'quoted' text here", "it's '").lines).toEqual([
      "it's",
      "'quoted'",
      "text",
      "here",
    ]);
  });

  it("N. keep-all — 공백 없이 인접한 CJK 포함 그룹은 한 단위", () => {
    expect(
      simulate("한글abc123 다음", "한글", { wordBreak: "keep-all" }).lines,
    ).toEqual(["한글abc123", "다음"]);
  });

  it("N2. keep-all — CJK+숫자 혼합도 한 단위", () => {
    expect(
      simulate("価格1200円です", "価格1200", { wordBreak: "keep-all" }).lines,
    ).toEqual(["価格1200円です"]);
  });

  it("D. computeLines — 연속 non-breakable 토큰의 폭이 누락되지 않는다", () => {
    // 컨테이너 = 실폭(130) − 0.5 → Chrome 은 줄바꿈. Before 는 "/" 와 공백 하나가
    // pendingSpace 덮어쓰기로 사라져 fits 로 오판했다 (Tier 2 가 가림).
    const { lines, maxLineWidth } = simulate("Save / Cancel", "Save / Cancel", {
      delta: -0.5,
    });
    expect(lines).toEqual(["Save /", "Cancel"]);
    expect(maxLineWidth).toBe(60);
  });

  it("P. `Save /` — SY 앞에서는 공백 뒤에도 끊지 않는다 (폭은 정확)", () => {
    const { lines, maxLineWidth } = simulate("Save /", "Save");
    expect(lines).toEqual(["Save /"]);
    expect(maxLineWidth).toBe(60);
  });

  it("M. 하이픈은 앞에 붙고 뒤에서 끊는다 (전화번호 오적용 방지)", () => {
    expect(simulate("well-known word", "well-").lines).toEqual([
      "well-",
      "known",
      "word",
    ]);
  });

  it("M2. 전화번호는 하이픈 뒤에서만 끊는다", () => {
    expect(simulate("010-1234-5678", "010-1234-").lines).toEqual([
      "010-1234-",
      "5678",
    ]);
  });

  it("Q. `Wait...` 는 한 단위", () => {
    expect(simulate("Wait...", "Wait...").lines).toEqual(["Wait..."]);
  });

  it("R. `(note)` 는 한 단위", () => {
    expect(simulate("(note)", "(note)").lines).toEqual(["(note)"]);
  });
});

// ============================================
// letterSpacing — Canvas 2D 측정 (§B4-7)
// ============================================

describe("letterSpacing", () => {
  beforeEach(() => {
    clearSegmentCaches();
    mockMeasureText.mockClear();
    mockCtx.letterSpacing = "0px";
    mockFontsCheck.mockReturnValue(true);
  });

  it("buildFontKey 가 letterSpacing 을 키에 넣는다 (캐시 오염 방지)", () => {
    const a = buildFontKey({ fontSize: 16, fontFamily: "Arial" });
    const b = buildFontKey({
      fontSize: 16,
      fontFamily: "Arial",
      letterSpacing: 2,
    });
    expect(a).not.toBe(b);
  });

  it("ctx.letterSpacing 을 지원하면 letterSpacing 은 fallback 이 아니다", () => {
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", letterSpacing: 2 }),
    ).toBe(false);
  });

  it("wordSpacing 은 여전히 fallback (upstream 도 미지원)", () => {
    expect(
      needsFallback({ fontSize: 16, fontFamily: "Arial", wordSpacing: 2 }),
    ).toBe(true);
  });

  it("getOrMeasureWidth 가 ctx.letterSpacing 을 적용한다 — 마지막 글자 뒤 간격 포함", () => {
    const w = getOrMeasureWidth(
      "abc",
      "Arial\x00400\x002",
      "400 16px Arial",
      2,
    );
    // base 3×8 = 24, spacing 2 × grapheme 3 = 6 (trailing 포함)
    expect(w).toBe(30);
    expect(mockCtx.letterSpacing).toBe("2px");
  });

  it("letterSpacing 이 다르면 캐시가 분리된다", () => {
    getOrMeasureWidth("abc", "Arial\x00400\x000", "400 16px Arial", 0);
    getOrMeasureWidth("abc", "Arial\x00400\x002", "400 16px Arial", 2);
    expect(mockMeasureText).toHaveBeenCalledTimes(2);
    getOrMeasureWidth("abc", "Arial\x00400\x002", "400 16px Arial", 2);
    expect(mockMeasureText).toHaveBeenCalledTimes(2);
  });

  it("측정 후 ctx.letterSpacing 이 남지 않는다 (다음 측정 오염 방지)", () => {
    getOrMeasureWidth("abc", "Arial\x00400\x002", "400 16px Arial", 2);
    const w = getOrMeasureWidth(
      "abc",
      "Arial\x00400\x000",
      "400 16px Arial",
      0,
    );
    expect(w).toBe(24);
  });

  it("measureWithCanvas2D 가 letterSpacing 을 폭·줄바꿈에 반영한다", () => {
    const style = {
      fontSize: 16,
      fontFamily: "Arial",
      lineHeight: 20,
      letterSpacing: 2,
    };
    // "ab cd": 토큰 ab(2×8+2×2=20) ␠(8+2=10) cd(20) → 한 줄 50
    const fits = measureWithCanvas2D("ab cd", style, 50);
    expect(fits.lineCount).toBe(1);
    expect(fits.width).toBe(50);

    // 폭을 1px 줄이면 두 줄 — trailing 간격이 판정에 들어간다 (Chrome 실측 규칙)
    const wraps = measureWithCanvas2D("ab cd", style, 49);
    expect(wraps.lineCount).toBe(2);
    expect(wraps.hintedText).toBe("ab \ncd");
  });

  it("letterSpacing 0 이면 기존 폭과 같다", () => {
    const style = { fontSize: 16, fontFamily: "Arial", lineHeight: 20 };
    expect(measureWithCanvas2D("ab cd", style, 200).width).toBe(40);
  });
});

// ============================================
// 이모지 canvas 폭 보정 (§B4-6 · Chromium #489494015)
// ============================================
//
// 사용자 Chrome 152 / DPR 2 실측 (2026-09-07): 이모지 grapheme 당 canvas − DOM = +3/+4/+4/+2 px
// (12/14/16/20px), 24px 이상 0, 폰트 무관, ASCII 0. mock 은 canvas 16 / DOM 12 → 보정 4.

describe("이모지 canvas 폭 보정", () => {
  const FONT = "400 16px Arial";
  const KEY = "Arial\x00400\x000";

  beforeEach(() => {
    clearSegmentCaches();
    mockDomEmojiWidth = 12;
    mockMeasureText.mockClear();
  });

  it("countEmojiGraphemes — 얼굴 · VS16 · 피부톤 · 국기 · ZWJ 는 각 1, ASCII 는 0", () => {
    expect(countEmojiGraphemes("abc")).toBe(0);
    expect(countEmojiGraphemes("한글 텍스트")).toBe(0);
    expect(countEmojiGraphemes("\u{1F600}")).toBe(1);
    expect(countEmojiGraphemes("❤️")).toBe(1);
    expect(countEmojiGraphemes("\u{1F44D}\u{1F3FD}")).toBe(1);
    expect(countEmojiGraphemes("\u{1F1F0}\u{1F1F7}")).toBe(1);
    expect(countEmojiGraphemes("\u{1F468}\u200D\u{1F469}\u200D\u{1F467}")).toBe(
      1,
    );
    expect(countEmojiGraphemes("Hi \u{1F600} ok \u{1F600}")).toBe(2);
  });

  it("getEmojiCorrection — 폰트당 1회 DOM 대조, 캐시", () => {
    expect(getEmojiCorrection(FONT)).toBe(4);
    const appended = mockBodyAppendChild.mock.calls.length;
    expect(getEmojiCorrection(FONT)).toBe(4);
    expect(mockBodyAppendChild.mock.calls.length).toBe(appended); // 캐시 hit — DOM read 없음
  });

  it("차이가 0.5 미만이면 보정 0 (headless DPR 1 · 24px 이상)", () => {
    mockDomEmojiWidth = 16;
    expect(getEmojiCorrection("400 24px Arial")).toBe(0);
    expect(
      getOrMeasureWidth(
        "\u{1F600}",
        "Arial\x00400\x000\x0024",
        "400 24px Arial",
      ),
    ).toBe(16);
  });

  it("getOrMeasureWidth — 이모지 토큰은 개수 × 보정 차감, ASCII 는 그대로, 캐시에 반영값 저장", () => {
    expect(getOrMeasureWidth("abc", KEY, FONT)).toBe(24);
    expect(getOrMeasureWidth("\u{1F600}", KEY, FONT)).toBe(12); // 16 − 4
    expect(getOrMeasureWidth("\u{1F600}\u{1F600}", KEY, FONT)).toBe(24); // 32 − 8
    const calls = mockMeasureText.mock.calls.length;
    expect(getOrMeasureWidth("\u{1F600}", KEY, FONT)).toBe(12);
    expect(mockMeasureText.mock.calls.length).toBe(calls); // 세그먼트 캐시 hit
  });

  it("measureWithCanvas2D — 보정 뒤 폭으로 줄바꿈 판정 (보정 없으면 CSS 보다 이른 줄바꿈)", () => {
    const style = { fontSize: 16, fontFamily: "Arial", lineHeight: 20 };
    // "Hi 😀 ok": Hi 16 + ␠ 8 + 😀 (16 − 4 = 12) + ␠ 8 + ok 16 = 60 → 60 에 한 줄
    // (보정 전 64 라 60 에서는 `ok` 가 다음 줄로 밀렸다 — CSS 보다 이른 줄바꿈).
    // 이모지 자체는 tokenizer 가 non-breakable 로 내 이모지 **앞**에서는 끊지 않는다 (별개 축).
    const fits = measureWithCanvas2D("Hi \u{1F600} ok", style, 60);
    expect(fits.lineCount).toBe(1);
    expect(fits.width).toBe(60);
    const wraps = measureWithCanvas2D("Hi \u{1F600} ok", style, 59);
    expect(wraps.lineCount).toBe(2);
    expect(wraps.hintedText).toBe("Hi \u{1F600} \nok");
  });

  it("tokenize — 이모지는 CJK 처럼 앞뒤 break 기회 (Chrome: `Hello😀World` 3줄)", () => {
    expect(tokenize("Hello\u{1F600}World")).toEqual([
      { text: "Hello", breakable: true },
      { text: "\u{1F600}", breakable: true },
      { text: "World", breakable: true },
    ]);
    // 국기 (RI 쌍) 와 ZWJ 시퀀스는 한 토큰
    expect(
      tokenize("\u{1F1F0}\u{1F1F7}\u{1F468}\u200D\u{1F469}").map((t) => t.text),
    ).toEqual(["\u{1F1F0}\u{1F1F7}", "\u{1F468}\u200D\u{1F469}"]);
    // 좁은 폭에서 이모지가 자기 줄을 갖는다 — 종전엔 `Hi ` 뒤에 부착돼 넘쳤다
    const style = { fontSize: 16, fontFamily: "Arial", lineHeight: 20 };
    const r = measureWithCanvas2D("Hi \u{1F600} ok", style, 20);
    expect(r.lineCount).toBe(3);
    expect(r.hintedText).toBe("Hi \n\u{1F600} \nok");
  });

  it("verifyLines — 줄 재측정도 같은 보정 (Tier 2 가 Tier 3 결과를 되돌리지 않는다)", () => {
    // 두 줄 입력, 첫 줄 "Hi 😀" 보정 폭 36 ≤ 36 → 유지, 두 번째 줄 첫 토큰 pull 은 폭 초과라 없음
    const lines = [["Hi", " ", "\u{1F600}"], ["ok"]];
    const out = verifyLines(lines, 36, FONT);
    expect(out).toEqual([["Hi", " ", "\u{1F600}"], ["ok"]]);
    // 보정 없이 (DOM == canvas) 면 첫 줄 40 > 36 → 이모지가 다음 줄로 밀린다
    clearSegmentCaches();
    mockDomEmojiWidth = 16;
    const pushed = verifyLines(lines, 36, FONT);
    expect(pushed[0]).toEqual(["Hi", " "]);
  });
});
