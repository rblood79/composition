export interface CustomFontAsset {
  id: string;
  family: string;
  source: string;
  format?:
    "woff2" | "woff" | "truetype" | "opentype" | "embedded-opentype" | "svg";
}

export const CUSTOM_FONT_STORAGE_KEY = "composition.custom-fonts";

export function inferFontFormatFromName(
  fileName: string,
): CustomFontAsset["format"] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".woff2")) return "woff2";
  if (lower.endsWith(".woff")) return "woff";
  if (lower.endsWith(".ttf")) return "truetype";
  if (lower.endsWith(".otf")) return "opentype";
  if (lower.endsWith(".eot")) return "embedded-opentype";
  if (lower.endsWith(".svg")) return "svg";
  return undefined;
}

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "");
}
