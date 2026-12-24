import { describe, expect, it } from "vitest";

import type { CatalogFillLayer } from "../../catalog/document/types";
import { codeViewFillsCss, codeViewFillsOf } from "../files/styles";

/**
 * An image fill's address in the page's CSS file (2026-12-24): written as a quoted `url("…")` with
 * its `"` and `\` escaped, and read back to the address the document stores. Unescaped, a `"` in the
 * address ended the string early — the declaration was no fill, and the read gave the escape back.
 */
const image = (url: string): CatalogFillLayer => ({
  id: "fill-1",
  kind: "image",
  enabled: true,
  opacity: 1,
  blendMode: "normal",
  url,
  mode: "fill",
});

describe("code view: an image fill's address", () => {
  it.each([
    "https://cdn.example.com/a.png",
    "https://cdn.example.com/it's (1).png?sig=a,b",
    'https://cdn.example.com/say "hi".png',
    "https://cdn.example.com/back\\slash.png",
    "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 4'/>",
  ])("%s is written quoted and read back as stored", (url) => {
    const css = codeViewFillsCss([image(url)])!;
    expect(css.startsWith('url("')).toBe(true);
    expect(codeViewFillsOf(css, ["fill-1"])).toEqual([image(url)]);
  });

  it("escapes the quote that would end the string", () => {
    expect(codeViewFillsCss([image('a"b.png')])).toBe(
      'url("a\\"b.png") center / cover no-repeat',
    );
  });
});
