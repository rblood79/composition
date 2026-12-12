/** S2 1.8.2 Fonts.tsx + spectrum-theme.ts의 locale별 기본 서체. 한국어는 기본 서체(Pretendard)가 맡는다. */
const CJK = {
  ja: {
    family: "adobe-clean-han-japanese",
    kit: "pyb4hbv",
    stack:
      "adobe-clean-han-japanese, 'Hiragino Kaku Gothic ProN', 'ヒラギノ角ゴ ProN W3', Osaka, YuGothic, 'Yu Gothic', 'メイリオ', Meiryo, 'ＭＳ Ｐゴシック', 'MS PGothic', sans-serif",
  },
  zh: {
    family: "adobe-clean-han-traditional",
    kit: "twr1oiz",
    stack:
      "adobe-clean-han-traditional, source-han-traditional, 'MingLiu', 'Heiti TC Light', sans-serif",
  },
  "zh-Hant": {
    family: "adobe-clean-han-traditional",
    kit: "twr1oiz",
    stack:
      "adobe-clean-han-traditional, source-han-traditional, 'MingLiu', 'Microsoft JhengHei UI', 'Microsoft JhengHei', 'Heiti TC Light', sans-serif",
  },
  "zh-HK": {
    family: "adobe-clean-han-hong-kong",
    kit: "wrf0dsa",
    stack:
      "adobe-clean-han-hong-kong, source-han-hong-kong, 'MingLiu', 'Microsoft JhengHei UI', 'Microsoft JhengHei', 'Heiti TC Light', sans-serif",
  },
  "zh-Hans": {
    family: "adobe-clean-han-simplified-c",
    kit: "qwy0qqd",
    stack:
      "adobe-clean-han-simplified-c, source-han-simplified-c, 'SimSun', 'Heiti SC Light', sans-serif",
  },
} as const;

type LocaleFont = (typeof CJK)[keyof typeof CJK];
// This lookup reads only its locale, never a document or theme. Keep negative/invalid lookups too:
// hundreds of inherited Text records usually read the same non-CJK locale.
const localeFonts = new Map<string, LocaleFont | undefined>();
const LOCALE_FONT_CACHE_LIMIT = 64;

export function spectrumLocaleFont(
  locale: string | undefined,
): LocaleFont | undefined {
  if (!locale) return undefined;
  if (localeFonts.has(locale)) return localeFonts.get(locale);
  const font = resolveLocaleFont(locale);
  if (localeFonts.size === LOCALE_FONT_CACHE_LIMIT)
    localeFonts.delete(localeFonts.keys().next().value!);
  localeFonts.set(locale, font);
  return font;
}

function resolveLocaleFont(locale: string): LocaleFont | undefined {
  try {
    const value = new Intl.Locale(locale);
    const tag = value.baseName;
    if (value.language === "ja") return CJK.ja;
    if (value.language !== "zh") return undefined;
    if (value.region === "HK") return CJK["zh-HK"];
    if (
      value.script === "Hans" ||
      value.region === "CN" ||
      value.region === "SG"
    )
      return CJK["zh-Hans"];
    if (tag.toLowerCase().startsWith("zh-hant")) return CJK["zh-Hant"];
    return CJK.zh;
  } catch {
    return undefined;
  }
}

export const SPECTRUM_LOCALE_FONT_CSS = (
  [
    ["ja", CJK.ja],
    ["zh", CJK.zh],
    ["zh-Hant", CJK["zh-Hant"]],
    ["zh-HK", CJK["zh-HK"]],
    ["zh-Hans, zh-CN, zh-SG", CJK["zh-Hans"]],
  ] as const
)
  .map(
    ([lang, font]) =>
      `:root:lang(${lang}) { --catalog-default-font-family: ${font.stack}; }\n` +
      // (S2 `Provider` `locale` — a part of another language (a frame's `lang`) takes that
      //  language's face while the document keeps the default font; an authored font wins inline.)
      `:root[data-catalog-default-font] :where([lang]:lang(${lang})) { --catalog-default-font-family: ${font.stack}; --font-sans: ${font.stack}; font-family: ${font.stack}; }`,
  )
  .join("\n");
