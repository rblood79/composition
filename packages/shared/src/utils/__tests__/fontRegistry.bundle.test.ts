import { expect, it } from "vitest";
import type { FontFaceAsset } from "../../types/font.types";
import { publishedFontRegistry, sortFontFacesForBundle } from "../fontRegistry";

const face = (family: string, type: string, url: string) =>
  ({ id: family, family, source: { type, url } }) as unknown as FontFaceAsset;

/** ADR-356 R20 — the address decides what a bundle carries, whatever `source.type` says. */
it("sorts faces by their address, not by the type they claim", () => {
  const registry = {
    version: 2 as const,
    faces: [
      face("kept", "project-asset", "asset:a"),
      face("typed-remote", "remote-url", "asset:a"),
      face("no-bytes", "project-asset", "asset:gone"),
      face("lying", "project-asset", "https://fonts.example.com/a.woff2"),
      face("bare", "project-asset", "//fonts.example.com/a.woff2"),
      face("inline", "data-url-temp", "data:font/woff2;base64,AA"),
      face("blob", "project-asset", "blob:http://localhost/1"),
      face("remote", "remote-url", " https://fonts.example.com/b.woff2"),
    ],
  };
  const sorted = sortFontFacesForBundle(registry, (ref) => ref === "asset:a");
  const names = (faces: FontFaceAsset[]) => faces.map((f) => f.family);
  // (a `data:` address holds the bytes itself: nothing is asked for)
  expect(names(sorted.bundled)).toEqual(["kept", "typed-remote", "inline"]);
  expect(names(sorted.missing)).toEqual(["no-bytes"]);
  expect(names(sorted.outside)).toEqual(["lying", "bare", "blob", "remote"]);
});

/** ADR-356 결정 4 — the fonts a site is published with. */
it("sends the faces the content names, leaves out outside ones, and counts removed families", () => {
  const registry = {
    version: 2 as const,
    faces: [
      face("Brand Sans", "project-asset", "asset:a"),
      face("Theme Serif", "data-url-temp", "data:font/woff2;base64,AA"),
      face("Other Project", "project-asset", "asset:b"),
      face("Old CDN", "remote-url", "https://fonts.example.com/a.woff2"),
      face("Unused CDN", "remote-url", "https://fonts.example.com/b.woff2"),
    ],
  };
  const fonts = publishedFontRegistry(registry, {
    document: {
      a: { visual: { fontFamily: { kind: "set", value: "brand sans" } } },
      b: { responsive: { mobile: { fontFamily: '"Old CDN", sans-serif' } } },
      c: { visual: { fontFamily: "adobe-clean-spectrum-vf" } },
      theme: { typography: [{ value: "'Theme Serif', serif" }] },
    },
    designSystem: undefined,
  });
  expect(fonts.registry.faces.map((f) => f.family)).toEqual([
    "Brand Sans",
    "Theme Serif",
  ]);
  expect(fonts.outside).toEqual(["Old CDN"]);
  expect(fonts.removed).toBe(1);
});

it("a text that is a font's name is not reported as a use of it", () => {
  const registry = {
    version: 2 as const,
    faces: [face("Revenue", "remote-url", "https://fonts.example.com/a.woff2")],
  };
  const text = (value: string) => ({ props: { children: { value } } });
  const fonts = publishedFontRegistry(registry, {
    a: text("Revenue"),
    b: text("adobe-clean-spectrum-vf"),
  });
  expect(fonts.outside).toEqual([]);
  expect(fonts.removed).toBe(0);
});

it("a face in another project is not delivered when only ordinary text or data name it", () => {
  for (const url of ["asset:missing", "data:font/woff2;base64,AA"]) {
    const fonts = publishedFontRegistry(
      { version: 2, faces: [face("Revenue", "project-asset", url)] },
      {
        document: {
          entries: {
            n: {
              kind: "node",
              props: { children: { kind: "set", value: "Revenue" } },
              visual: {},
            },
            c: { kind: "collection", mockData: [{ fontFamily: "Revenue" }] },
            v: {
              kind: "projectVariable",
              name: "font",
              defaultValue: "Revenue",
            },
          },
        },
      },
    );
    expect(fonts.registry.faces).toEqual([]);
  }
});

it("retains font-family writes, their referenced tokens, and the theme's named type tokens", () => {
  const names = ["Revenue", "Display", "Body", "Code", "Unused"];
  const fonts = publishedFontRegistry(
    {
      version: 2,
      faces: names.map((family) =>
        face(family, "project-asset", "asset:" + family),
      ),
    },
    {
      document: {
        entries: {
          n: {
            kind: "node",
            visual: {
              fontFamily: {
                kind: "set",
                value: { kind: "token", tokenId: "t1" },
              },
            },
            responsive: {
              mobile: {
                visual: { fontFamily: { kind: "set", value: "Display" } },
              },
            },
          },
          t1: { kind: "token", name: "heading", value: "Revenue" },
          t2: {
            kind: "token",
            name: "typography.base-font-family",
            value: "Body",
          },
          t3: { kind: "token", name: "typography.mono", value: "Code" },
          t4: { kind: "token", name: "unused", value: "Unused" },
        },
      },
    },
  );
  expect(fonts.registry.faces.map((f) => f.family)).toEqual(names.slice(0, -1));
});
