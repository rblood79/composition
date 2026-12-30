/**
 * The text fonts the product ships (ADR-356 결정 6): files of this repository, one `@font-face` per family,
 * no address of another host — a closed network has no font server to ask.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import {
  BUILTIN_FONT_FACES,
  builtinFontFaceCss,
  DEFAULT_SANS_FAMILY,
} from "../builtinFonts";

const publicFile = (path: string) =>
  fileURLToPath(
    new URL(`../../../../../apps/builder/public/${path}`, import.meta.url),
  );

it("declares each family once, from a file under the app's base", () => {
  const css = builtinFontFaceCss((file) => `/composition/${file}`);
  const families = [...css.matchAll(/font-family: "([^"]+)"/g)].map(
    (match) => match[1],
  );
  expect(families).toEqual([DEFAULT_SANS_FAMILY, "Inter", "Inter Variable"]);
  expect(css).not.toMatch(/https?:|url\("\/\//);
  for (const [, url] of css.matchAll(/url\("([^"]+)"\)/g))
    expect(url).toMatch(/^\/composition\/fonts\/\w+\.woff2$/);
});

it.each([...new Set(BUILTIN_FONT_FACES.map((face) => face.browserFile))])(
  "%s: the woff2, the Canvas's ttf and the license are in the repository",
  (file) => {
    expect(existsSync(publicFile(file))).toBe(true);
    expect(existsSync(publicFile(file.replace(".woff2", ".ttf")))).toBe(true);
    const license = file.replace("Variable.woff2", "-LICENSE.txt");
    expect(readFileSync(publicFile(license), "utf8")).toContain(
      "SIL OPEN FONT LICENSE Version 1.1",
    );
  },
);
