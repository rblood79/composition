/**
 * The product's font files as part of Publish's own build: imported, so the bundler writes them beside its
 * chunks and their addresses follow its base. The runtime's folder is whole by itself — moved or copied
 * elsewhere (ADR-356 결정 2) it still has its fonts. (The licenses: `vite.publish.config.ts`
 * `publishFontLicenses`.)
 */
import {
  BUILTIN_FONT_FACES,
  type FontFileUrl,
} from "../../../packages/rendering/src/primitives/builtinFonts";
import { CODE_FONT_FACE } from "../../../packages/rendering/src/primitives/codeFont";
import interUrl from "../../builder/public/fonts/InterVariable.woff2?url";
import codeUrl from "../../builder/public/fonts/MonoplexKR-Regular.woff2?url";
import pretendardUrl from "../../builder/public/fonts/PretendardVariable.woff2?url";

type ShippedFontFile =
  | (typeof BUILTIN_FONT_FACES)[number]["browserFile"]
  | (typeof CODE_FONT_FACE)["browserFile"];

/** One entry per file a face names — a face added there without its file here does not compile. */
const FILES: Record<ShippedFontFile, string> = {
  "fonts/PretendardVariable.woff2": pretendardUrl,
  "fonts/InterVariable.woff2": interUrl,
  "fonts/MonoplexKR-Regular.woff2": codeUrl,
};

export const publishFontUrl: FontFileUrl = (file) =>
  FILES[file as ShippedFontFile];
