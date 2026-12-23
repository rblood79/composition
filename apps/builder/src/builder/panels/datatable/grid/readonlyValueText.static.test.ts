/**
 * A read-only value shown as text is a `span` — `aria-readonly` is not allowed on an element with
 * no role (axe `aria-allowed-attr`, critical: the field settings' 「Used by」, the row form's
 * read-only value — 2026-12-23, found by `adr212-p7-a11y-live.mjs`). Text that cannot be edited
 * needs no such mark; a grid cell (a role that takes it) keeps its own.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PANELS = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe("panels — a read-only value's text", () => {
  it("no `aria-readonly` on a span", () => {
    const found = sources(PANELS).flatMap((path) =>
      [
        ...readFileSync(path, "utf8").matchAll(
          /<span\b[^>]*\baria-readonly\b/g,
        ),
      ].map(() => relative(PANELS, path)),
    );
    expect(found).toEqual([]);
  });
});
