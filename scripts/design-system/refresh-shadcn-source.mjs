#!/usr/bin/env node
/**
 * ADR-345 Phase 3 — refresh the shadcn/ui source fixture (the only place that reads the network).
 *
 *   node scripts/design-system/refresh-shadcn-source.mjs
 *
 * Writes the registry items of the pinned style base verbatim to
 * `packages/shared/src/catalog/designSystem/shadcn/source/items/<name>.json` and the manifest
 * (URL · fetch date · item list). The gate (`adr345ShadcnSource.test.ts`) reads those files only —
 * it never touches the network. After a refresh, re-run `pnpm test:design-system`: a value that
 * moved in the source fails the comparison until the set's data is updated by hand.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "aria-vega";
const ORIGIN = "https://ui.shadcn.com";
const ITEMS = [
  "badge",
  "button",
  "button-group",
  "card",
  "checkbox",
  "input",
  "input-group",
  "label",
  "radio-group",
  "switch",
  "tabs",
  "textarea",
  "toggle",
  "toggle-group",
];

const root = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../packages/shared/src/catalog/designSystem/shadcn/source",
);
mkdirSync(join(root, "items"), { recursive: true });

for (const name of ITEMS) {
  const url = `${ORIGIN}/r/styles/${BASE}/${name}.json`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} → ${response.status}`);
  // (verbatim: the bytes the registry sent, re-indented only)
  const text = JSON.stringify(await response.json(), null, 2) + "\n";
  writeFileSync(join(root, "items", `${name}.json`), text);
}

writeFileSync(
  join(root, "manifest.json"),
  JSON.stringify(
    {
      base: BASE,
      style: "vega",
      origin: `${ORIGIN}/r/styles/${BASE}/{name}.json`,
      fetchedAt: new Date().toISOString().slice(0, 10),
      items: ITEMS,
    },
    null,
    2,
  ) + "\n",
);
console.log(`shadcn source: ${ITEMS.length} items (${BASE})`);
