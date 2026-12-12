import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.resetModules());
afterEach(() => vi.restoreAllMocks());

describe("ADR-344 locale 기본 서체 조회", () => {
  it("600개 Text가 읽는 동일 locale의 Intl.Locale를 한 번만 만든다", async () => {
    const { spectrumLocaleFont } = await import("../spectrumLocaleFonts");
    const parse = vi.spyOn(Intl, "Locale");
    for (let i = 0; i < 600; i++) {
      expect(spectrumLocaleFont("ja-JP")?.family).toBe(
        "adobe-clean-han-japanese",
      );
      expect(spectrumLocaleFont("ko-KR")).toBeUndefined();
      expect(spectrumLocaleFont("en-US")).toBeUndefined();
    }
    expect(parse).toHaveBeenCalledTimes(3);
  });

  it("CJK region·script 우선순위와 비대상·무효 locale 결과를 보존한다", async () => {
    const { spectrumLocaleFont } = await import("../spectrumLocaleFonts");
    const cases = [
      ["ja-JP", "adobe-clean-han-japanese"],
      ["ja-JP-u-ca-japanese", "adobe-clean-han-japanese"],
      ["zh-HK", "adobe-clean-han-hong-kong"],
      ["zh-Hans-HK", "adobe-clean-han-hong-kong"],
      ["zh-Hans", "adobe-clean-han-simplified-c"],
      ["zh-CN", "adobe-clean-han-simplified-c"],
      ["zh-SG", "adobe-clean-han-simplified-c"],
      ["zh-Hant-CN", "adobe-clean-han-simplified-c"],
      ["zh-Hans-TW", "adobe-clean-han-simplified-c"],
      ["zh-Hant", "adobe-clean-han-traditional"],
      ["zh-TW", "adobe-clean-han-traditional"],
      ["zh-Hant-TW-u-nu-hanidec", "adobe-clean-han-traditional"],
      ["zh", "adobe-clean-han-traditional"],
      ["ko-KR", undefined],
      ["en-US", undefined],
      ["en_US", undefined],
      ["", undefined],
      [undefined, undefined],
    ] as const;
    for (let pass = 0; pass < 2; pass++)
      for (const [locale, family] of cases)
        expect(spectrumLocaleFont(locale)?.family).toBe(family);
  });

  it("무효 locale의 실패도 재사용하고 빈 입력은 파싱하지 않는다", async () => {
    const { spectrumLocaleFont } = await import("../spectrumLocaleFonts");
    const parse = vi.spyOn(Intl, "Locale");
    for (let i = 0; i < 600; i++) {
      expect(spectrumLocaleFont(undefined)).toBeUndefined();
      expect(spectrumLocaleFont("")).toBeUndefined();
      expect(spectrumLocaleFont("en_US")).toBeUndefined();
    }
    expect(parse).toHaveBeenCalledTimes(1);
  });

  it("64개를 넘는 서로 다른 locale은 오래된 항목을 내보내고 다시 정확히 해석한다", async () => {
    const { spectrumLocaleFont } = await import("../spectrumLocaleFonts");
    const parse = vi.spyOn(Intl, "Locale");
    for (let i = 0; i < 80; i++)
      expect(spectrumLocaleFont(`ja-JP-x-case${i}`)?.family).toBe(
        "adobe-clean-han-japanese",
      );
    expect(parse).toHaveBeenCalledTimes(80);
    expect(spectrumLocaleFont("ja-JP-x-case79")?.family).toBe(
      "adobe-clean-han-japanese",
    );
    expect(parse).toHaveBeenCalledTimes(80);
    expect(spectrumLocaleFont("ja-JP-x-case0")?.family).toBe(
      "adobe-clean-han-japanese",
    );
    expect(parse).toHaveBeenCalledTimes(81);
  });
});
