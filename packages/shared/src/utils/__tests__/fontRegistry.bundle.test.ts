import { expect, it } from "vitest";
import type { FontFaceAsset } from "../../types/font.types";
import { sortFontFacesForBundle } from "../fontRegistry";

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
  expect(names(sorted.bundled)).toEqual(["kept", "typed-remote"]);
  expect(names(sorted.missing)).toEqual(["no-bytes"]);
  expect(names(sorted.outside)).toEqual([
    "lying",
    "bare",
    "inline",
    "blob",
    "remote",
  ]);
});
