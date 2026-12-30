import { catalogFontCss } from "../../../../packages/shared/src/catalog/runtime/fontDefaults";

const BUILTIN_FONT_STYLE_ID = "composition-builtin-fonts";

export function resolveFontUrl(path: string): string {
  const baseUrl = import.meta.env.BASE_URL || "/";
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}${path.replace(/^\/+/, "")}`;
}

export function injectBuiltinFontStyle(targetDoc: Document = document): void {
  const existing = targetDoc.getElementById(BUILTIN_FONT_STYLE_ID);
  const css = catalogFontCss(resolveFontUrl(""));

  if (existing) {
    existing.textContent = css;
    return;
  }

  const styleEl = targetDoc.createElement("style");
  styleEl.id = BUILTIN_FONT_STYLE_ID;
  styleEl.textContent = css;
  targetDoc.head.appendChild(styleEl);
}
