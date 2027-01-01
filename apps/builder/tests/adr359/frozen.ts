import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect } from "vitest";

const DIR = resolve(import.meta.dirname, "baseline");
const RECORD = process.env.ADR359_RECORD === "1";

/** As it is saved: no `undefined`, a Set by its members. */
const plain = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_, item: unknown) =>
      item instanceof Set ? { Set: [...item] } : item,
    ),
  );

/**
 * What the code did when Phase 0 measured it (`baseline/<name>.json`). A run never rewrites it: a
 * difference is a change to be judged, and only `ADR359_RECORD=1` — a person's act — records anew.
 */
export function expectFrozen(name: string, value: unknown): void {
  const file = resolve(DIR, `${name}.json`);
  const now = plain(value);
  if (RECORD) {
    writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
    return;
  }
  if (!existsSync(file)) throw new Error(`no baseline: ${file}`);
  expect(now).toEqual(JSON.parse(readFileSync(file, "utf8")));
}
