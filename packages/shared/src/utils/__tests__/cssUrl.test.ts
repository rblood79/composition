import { describe, expect, it } from "vitest";

import { cssUrl, parseCssUrl, unescapeCssString } from "../cssUrl";

const ADDRESSES = [
  "https://cdn.example.com/a.png",
  "https://cdn.example.com/it's (1).png",
  'https://cdn.example.com/say "hi".png',
  "https://cdn.example.com/a b.png?sig=x'y)z(",
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 4 4'><path d='M0 0h4v4z'/></svg>",
  "https://cdn.example.com/back\\slash.png",
  "blob:http://localhost:5173/1b2c",
];

describe("cssUrl", () => {
  it("quotes every address — an unquoted `'` · `(` · space voids the whole declaration", () => {
    for (const address of ADDRESSES)
      expect(cssUrl(address).startsWith('url("')).toBe(true);
    expect(cssUrl("a.png")).toBe('url("a.png")');
    expect(cssUrl('a"b\\c')).toBe('url("a\\"b\\\\c")');
  });

  it("reads back the address it wrote", () => {
    for (const address of ADDRESSES)
      expect(parseCssUrl(cssUrl(address))).toBe(address);
    expect(parseCssUrl(cssUrl("line\nbreak"))).toBe("line\nbreak");
  });
});

describe("parseCssUrl", () => {
  it("reads a quoted address to its closing quote — the other quote and brackets are part of it", () => {
    expect(parseCssUrl(`url("a'b).png")`)).toBe("a'b).png");
    expect(parseCssUrl(`url('a"b(.png')`)).toBe('a"b(.png');
    expect(parseCssUrl(`url( "a.png" ) center / cover`)).toBe("a.png");
  });

  it("reads a bare address", () => {
    expect(parseCssUrl("url(https://example.com/hero.png)")).toBe(
      "https://example.com/hero.png",
    );
    expect(parseCssUrl("url( a.png )")).toBe("a.png");
  });

  it("is undefined for a value that is not a url", () => {
    expect(parseCssUrl("linear-gradient(red, blue)")).toBeUndefined();
    expect(parseCssUrl('url("")')).toBeUndefined();
    expect(parseCssUrl("none")).toBeUndefined();
  });

  it("undoes CSS escapes", () => {
    expect(unescapeCssString('a\\"b\\\\c')).toBe('a"b\\c');
    expect(unescapeCssString("a\\a b")).toBe("a\nb");
  });
});
