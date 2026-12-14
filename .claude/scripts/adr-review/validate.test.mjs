import { test } from "node:test";
import assert from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import matter from "gray-matter";
import { validateFile } from "./validate.mjs";

function errorsFor(round) {
  const dir = mkdtempSync(resolve(tmpdir(), "adr-review-validate-"));
  try {
    const path = resolve(dir, "999.md");
    writeFileSync(
      path,
      matter.stringify("# log\n", { adr: 999, title: "T", reviews: [round] }),
    );
    return validateFile(path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const base = {
  round: 1,
  ts: "2026-11-01T00:00:00.000Z",
  reviewer: "codex",
  issues: [
    { id: "h1", severity: "HIGH", category: "correctness", summary: "s" },
  ],
};

test("a round written before the kind cutoff passes without kind", () => {
  assert.deepStrictEqual(errorsFor(base), []);
});

test("a round from the cutoff on needs kind", () => {
  assert.deepStrictEqual(
    errorsFor({ ...base, ts: "2026-12-15T00:00:00.000Z" }),
    ["reviews[0].kind missing (required from 2026-12-15)"],
  );
  assert.deepStrictEqual(
    errorsFor({ ...base, ts: "2026-12-15T00:00:00.000Z", kind: "design" }),
    [],
  );
});

test("kind and phase are checked when present", () => {
  assert.deepStrictEqual(errorsFor({ ...base, kind: "implementation" }), [
    "reviews[0].kind invalid: implementation",
  ]);
  assert.deepStrictEqual(errorsFor({ ...base, kind: "phase" }), [
    "reviews[0].phase missing (kind: phase)",
  ]);
  assert.deepStrictEqual(errorsFor({ ...base, kind: "phase", phase: "2" }), []);
});

test("a reviewer outside the enum fails", () => {
  assert.deepStrictEqual(errorsFor({ ...base, reviewer: "claude-reviewer" }), [
    "reviews[0].reviewer invalid: claude-reviewer",
  ]);
  assert.deepStrictEqual(errorsFor({ ...base, reviewer: "claude+codex" }), []);
});

test("category outside the taxonomy fails, the 2026-12-14 additions pass", () => {
  const withCategory = (category) =>
    errorsFor({ ...base, issues: [{ ...base.issues[0], category }] });
  assert.deepStrictEqual(withCategory("scope"), [
    "reviews[0].issues[0].category invalid: scope",
  ]);
  for (const category of ["design-gap", "gate-ineffective", "doc-drift"]) {
    assert.deepStrictEqual(withCategory(category), []);
  }
});

test("duplicate issue ids in one round fail (resolve addresses issues by id)", () => {
  assert.deepStrictEqual(
    errorsFor({ ...base, issues: [base.issues[0], { ...base.issues[0] }] }),
    ["reviews[0].issues[1].id duplicate: h1"],
  );
});
