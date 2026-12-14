#!/usr/bin/env node
/**
 * ADR Review Schema Validator
 *
 * Scans docs/adr/reviews/*.md and checks each frontmatter against the Layer 0 schema
 * (docs/adr/reviews/README.md). Prints failures and a summary; `--verbose` lists every file.
 * Exit 0 if all valid, 1 if any invalid. Runs in `pnpm run codex:adr-reviews` (preflight).
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import {
  VALID_CATEGORY,
  VALID_KIND,
  VALID_OUTCOME,
  VALID_REVIEWER,
  VALID_SEVERITY,
} from "./writer.mjs";

const REVIEWS_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../docs/adr/reviews",
);

// kind 는 2026-12-14 에 생겼다 — 그 전 round 에는 없다. 이 날부터 쓴 round 는 필수.
const KIND_REQUIRED_FROM = "2026-12-15";

const isoOf = (ts) => (ts instanceof Date ? ts.toISOString() : String(ts));
const hasValue = (value) =>
  value !== undefined && value !== null && String(value).trim() !== "";

export function validateFile(filePath) {
  const errors = [];
  const raw = readFileSync(filePath, "utf8");
  let data;
  try {
    data = matter(raw).data;
  } catch (err) {
    return [`malformed frontmatter: ${err.message}`];
  }
  if (data.adr === undefined || data.adr === null) errors.push("missing adr");
  if (!Array.isArray(data.reviews)) {
    errors.push("reviews not array");
    return errors;
  }
  for (const [i, r] of data.reviews.entries()) {
    const round = `reviews[${i}]`;
    if (r.round === undefined) errors.push(`${round}.round missing`);
    if (!r.ts) errors.push(`${round}.ts missing`);
    if (r.reviewer !== undefined && !VALID_REVIEWER.includes(r.reviewer)) {
      errors.push(`${round}.reviewer invalid: ${r.reviewer}`);
    }
    if (r.kind === undefined) {
      if (r.ts && isoOf(r.ts) >= KIND_REQUIRED_FROM) {
        errors.push(
          `${round}.kind missing (required from ${KIND_REQUIRED_FROM})`,
        );
      }
    } else if (!VALID_KIND.includes(r.kind)) {
      errors.push(`${round}.kind invalid: ${r.kind}`);
    } else if (r.kind === "phase" && !hasValue(r.phase)) {
      errors.push(`${round}.phase missing (kind: phase)`);
    }
    if (!Array.isArray(r.issues)) {
      errors.push(`${round}.issues not array`);
      continue;
    }
    const seenIds = new Set();
    for (const [j, is] of r.issues.entries()) {
      const prefix = `${round}.issues[${j}]`;
      if (!is.severity) errors.push(`${prefix}.severity missing`);
      else if (!VALID_SEVERITY.includes(is.severity)) {
        errors.push(`${prefix}.severity invalid: ${is.severity}`);
      }
      if (!is.category) errors.push(`${prefix}.category missing`);
      else if (!VALID_CATEGORY.includes(is.category)) {
        errors.push(`${prefix}.category invalid: ${is.category}`);
      }
      if (!is.summary) errors.push(`${prefix}.summary missing`);
      if (is.outcome && !VALID_OUTCOME.includes(is.outcome)) {
        errors.push(`${prefix}.outcome invalid: ${is.outcome}`);
      }
      if (is.id !== undefined) {
        if (seenIds.has(is.id)) errors.push(`${prefix}.id duplicate: ${is.id}`);
        seenIds.add(is.id);
      }
    }
  }
  return errors;
}

// CLI entry
if (import.meta.url === `file://${process.argv[1]}`) {
  if (!existsSync(REVIEWS_DIR)) {
    console.error(`No reviews directory: ${REVIEWS_DIR}`);
    process.exit(1);
  }
  const verbose = process.argv.includes("--verbose");
  const files = readdirSync(REVIEWS_DIR).filter(
    (f) => f.endsWith(".md") && f !== "README.md",
  );

  let failed = 0;
  for (const f of files) {
    const errors = validateFile(resolve(REVIEWS_DIR, f));
    if (errors.length) {
      failed += 1;
      console.error(`[FAIL] ${f}`);
      for (const e of errors) console.error(`  - ${e}`);
    } else if (verbose) {
      console.log(`[PASS] ${f}`);
    }
  }
  if (failed) {
    console.error(
      `\nadr-reviews: ${failed}/${files.length} files failed validation`,
    );
    process.exit(1);
  }
  console.log(`adr-reviews: ${files.length}/${files.length} files passed`);
  process.exit(0);
}
