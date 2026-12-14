import { test } from "node:test";
import assert from "node:assert";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync as writeFileSyncRaw,
  existsSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import matter from "gray-matter";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { save } from "./writer.mjs";

const WRITER = fileURLToPath(new URL("./writer.mjs", import.meta.url));

function runCli(dir, payload) {
  const result = spawnSync(process.execPath, [WRITER], {
    input: JSON.stringify(payload),
    env: { ...process.env, ADR_REVIEWS_DIR: dir },
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

function tmpDir() {
  return mkdtempSync(resolve(tmpdir(), "adr-review-"));
}

function withDir(run) {
  const dir = tmpDir();
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const issue = (severity, summary, extra = {}) => ({
  severity,
  category: "other",
  summary,
  ...extra,
});

test("creates new file with round 1", () => {
  withDir((dir) => {
    const result = save(
      {
        adr: 999,
        title: "Test ADR",
        kind: "design",
        issues: [issue("HIGH", "test issue")],
        bodyMd: "### [HIGH] test issue\n",
      },
      dir,
    );

    assert.strictEqual(result.round, 1);
    assert.strictEqual(result.malformed, undefined);
    const raw = readFileSync(result.path, "utf8");
    const parsed = matter(raw);
    assert.strictEqual(parsed.data.adr, 999);
    assert.strictEqual(parsed.data.title, "Test ADR");
    assert.strictEqual(parsed.data.reviews.length, 1);
    assert.strictEqual(parsed.data.reviews[0].round, 1);
    assert.strictEqual(parsed.data.reviews[0].issues[0].severity, "HIGH");
    assert.strictEqual(parsed.data.reviews[0].reviewer, "claude");
    assert.strictEqual(parsed.data.reviews[0].source, "live");
    assert.ok(parsed.content.includes("Round 1"));
  });
});

test("appends round 2 to existing file", () => {
  withDir((dir) => {
    save(
      {
        adr: 999,
        title: "Test",
        kind: "design",
        issues: [issue("HIGH", "first")],
        bodyMd: "### [HIGH] first\n",
      },
      dir,
    );
    const result = save(
      {
        adr: 999,
        kind: "verify",
        issues: [issue("MEDIUM", "second")],
        bodyMd: "### [MEDIUM] second\n",
      },
      dir,
    );

    assert.strictEqual(result.round, 2);
    const parsed = matter(readFileSync(result.path, "utf8"));
    assert.strictEqual(parsed.data.reviews.length, 2);
    assert.strictEqual(parsed.data.reviews[0].round, 1);
    assert.strictEqual(parsed.data.reviews[1].round, 2);
    assert.ok(parsed.content.includes("Round 1"));
    assert.ok(parsed.content.includes("Round 2"));
    assert.ok(parsed.content.includes("first"));
    assert.ok(parsed.content.includes("second"));
  });
});

test("malformed existing frontmatter saves to separate file", () => {
  withDir((dir) => {
    const corruptPath = resolve(dir, "999.md");
    writeFileSyncRaw(corruptPath, "---\nbroken: [unclosed\n---\nbody\n");

    const result = save(
      {
        adr: 999,
        title: "Test",
        kind: "design",
        issues: [issue("LOW", "x")],
        bodyMd: "### [LOW] x\n",
      },
      dir,
    );

    assert.strictEqual(result.malformed, true);
    assert.notStrictEqual(result.path, corruptPath);
    // Original corrupt file preserved
    assert.ok(existsSync(corruptPath));
    // New separate file created with timestamp suffix
    const files = readdirSync(dir);
    const recovered = files.find((f) => f.startsWith("999.") && f !== "999.md");
    assert.ok(recovered, "expected 999.{timestamp}.md to exist");
  });
});

test("integration: 2-round with different reviewers and multiple issues", () => {
  withDir((dir) => {
    save(
      {
        adr: 999,
        title: "Integration Test",
        reviewer: "claude",
        kind: "design",
        issues: [
          {
            severity: "HIGH",
            category: "evidence-missing",
            summary: "r1 high",
          },
        ],
        bodyMd: "### [HIGH] r1 high\n",
      },
      dir,
    );
    const result = save(
      {
        adr: 999,
        reviewer: "codex",
        kind: "verify",
        issues: [
          {
            severity: "CRITICAL",
            category: "ssot-violation",
            summary: "r2 crit",
          },
          {
            severity: "MEDIUM",
            category: "phase-split-late",
            summary: "r2 med",
          },
        ],
        bodyMd: "### [CRITICAL] r2 crit\n\n### [MEDIUM] r2 med\n",
      },
      dir,
    );

    assert.strictEqual(result.round, 2);
    const parsed = matter(readFileSync(result.path, "utf8"));
    assert.strictEqual(parsed.data.reviews.length, 2);
    assert.strictEqual(parsed.data.reviews[0].reviewer, "claude");
    assert.strictEqual(parsed.data.reviews[1].reviewer, "codex");
    assert.strictEqual(parsed.data.reviews[0].issues.length, 1);
    assert.strictEqual(parsed.data.reviews[1].issues.length, 2);
    assert.strictEqual(parsed.data.reviews[1].issues[0].severity, "CRITICAL");
  });
});

test("hate/prism optional fields are preserved in round frontmatter", () => {
  withDir((dir) => {
    const hate = {
      assumption: "A",
      root: "R",
      axis: "analogy",
      first_nail: "N",
      verdict: "issue:m1",
    };
    const prism = {
      lenses: [{ lens: "cost", verdict: "unclear", reason: "no measurement" }],
      convergence: "불일치",
      question: "Q?",
    };
    const result = save(
      {
        adr: 998,
        title: "HP",
        kind: "design",
        issues: [],
        bodyMd: "x",
        hate,
        prism,
      },
      dir,
    );
    const parsed = matter(readFileSync(result.path, "utf8"));
    assert.deepStrictEqual(parsed.data.reviews[0].hate, hate);
    assert.deepStrictEqual(parsed.data.reviews[0].prism, prism);
    const r2 = save({ adr: 998, kind: "verify", issues: [], bodyMd: "y" }, dir);
    const parsed2 = matter(readFileSync(r2.path, "utf8"));
    assert.strictEqual(parsed2.data.reviews[1].hate, undefined);
    assert.strictEqual(parsed2.data.reviews[1].prism, undefined);
  });
});

// ── 2026-12-14: reviewer enum · kind/phase · 상한 경고 · outcome 갱신 · 분류 추가

test("rejects a reviewer outside the enum", () => {
  withDir((dir) => {
    assert.throws(
      () =>
        save(
          { adr: 997, kind: "design", reviewer: "claude-reviewer", issues: [] },
          dir,
        ),
      /reviewer invalid: claude-reviewer/,
    );
    assert.ok(!existsSync(resolve(dir, "997.md")));
    const ok = save(
      { adr: 997, kind: "design", reviewer: "claude+codex", issues: [] },
      dir,
    );
    assert.strictEqual(ok.round, 1);
  });
});

test("a new round needs kind, and a phase round needs phase", () => {
  withDir((dir) => {
    assert.throws(
      () => save({ adr: 996, issues: [] }, dir),
      /kind missing.*design \| phase \| verify/,
    );
    assert.throws(
      () => save({ adr: 996, kind: "implementation", issues: [] }, dir),
      /kind invalid: implementation/,
    );
    assert.throws(
      () => save({ adr: 996, kind: "phase", issues: [] }, dir),
      /phase missing/,
    );
    assert.ok(!existsSync(resolve(dir, "996.md")));
  });
});

test("kind · phase · scope are stored and shown in the round header", () => {
  withDir((dir) => {
    const r1 = save(
      {
        adr: 995,
        kind: "phase",
        phase: 3,
        scope: "abc1234..def5678",
        reviewer: "codex",
        issues: [],
        bodyMd: "판독 본문",
      },
      dir,
    );
    save({ adr: 995, kind: "verify", phase: "3", issues: [] }, dir);
    save({ adr: 995, kind: "design", issues: [] }, dir);
    save({ adr: 995, kind: "verify", issues: [] }, dir);

    const parsed = matter(readFileSync(r1.path, "utf8"));
    const [a, b, c, d] = parsed.data.reviews;
    assert.strictEqual(a.kind, "phase");
    assert.strictEqual(a.phase, "3");
    assert.strictEqual(a.scope, "abc1234..def5678");
    assert.strictEqual(b.phase, "3");
    assert.strictEqual(c.phase, undefined);
    assert.match(
      parsed.content,
      /## Round 1 — .*\(reviewer: codex\) — phase 3 판독\n/,
    );
    assert.match(parsed.content, /## Round 2 — .* — phase 3 수리 검증\n/);
    assert.match(parsed.content, /## Round 3 — .* — 설계 리뷰\n/);
    assert.match(parsed.content, /## Round 4 — .* — 설계 수리 검증\n/);
    assert.strictEqual(d.kind, "verify");
  });
});

test("a repeated round of the same kind and scope is saved with a cap warning", () => {
  withDir((dir) => {
    const phase = (p) => ({ adr: 994, kind: "phase", phase: p, issues: [] });
    const verify = (p) => ({ adr: 994, kind: "verify", phase: p, issues: [] });

    assert.deepStrictEqual(save(phase(1), dir).warnings, []);
    assert.deepStrictEqual(save(verify(1), dir).warnings, []);
    // 다른 phase 는 별개 범위
    assert.deepStrictEqual(save(phase(2), dir).warnings, []);

    const again = save(verify(1), dir);
    assert.strictEqual(again.round, 4);
    assert.strictEqual(again.warnings.length, 1);
    assert.match(again.warnings[0], /phase 1 수리 검증 2회째/);
    assert.match(again.warnings[0], /review-loop-closure/);

    const third = save(phase(2), dir);
    assert.match(third.warnings[0], /phase 2 판독 2회째/);
  });
});

test("rounds without kind (written before 2026-12-14) are not counted for the cap", () => {
  withDir((dir) => {
    const path = resolve(dir, "993.md");
    const legacy = {
      adr: 993,
      title: "Legacy",
      reviews: [
        {
          round: 1,
          ts: "2026-11-01T00:00:00.000Z",
          reviewer: "codex",
          issues: [],
        },
        {
          round: 2,
          ts: "2026-11-02T00:00:00.000Z",
          reviewer: "codex",
          issues: [],
        },
      ],
    };
    writeFileSyncRaw(path, matter.stringify("# ADR-993 Review Log\n", legacy));
    const result = save({ adr: 993, kind: "design", issues: [] }, dir);
    assert.strictEqual(result.round, 3);
    assert.deepStrictEqual(result.warnings, []);
  });
});

test("resolve updates outcomes of earlier rounds without adding a round", () => {
  withDir((dir) => {
    const first = save(
      {
        adr: 992,
        title: "Resolve",
        kind: "design",
        issues: [issue("HIGH", "a"), issue("MEDIUM", "b"), issue("LOW", "c")],
        bodyMd: "round 1 body",
      },
      dir,
    );
    const before = matter(readFileSync(first.path, "utf8"));
    assert.deepStrictEqual(
      before.data.reviews[0].issues.map((i) => [i.id, i.outcome]),
      [
        ["h1", "pending"],
        ["m2", "pending"],
        ["l3", "pending"],
      ],
    );

    const result = save(
      {
        adr: 992,
        resolve: [
          { round: 1, id: "h1", outcome: "fixed", addressed_in: "abc1234" },
          { round: 1, id: "l3", outcome: "deferred" },
        ],
      },
      dir,
    );
    assert.strictEqual(result.resolved, 2);
    assert.strictEqual(result.round, undefined);

    const after = matter(readFileSync(first.path, "utf8"));
    assert.strictEqual(after.data.reviews.length, 1);
    const [h1, m2, l3] = after.data.reviews[0].issues;
    assert.strictEqual(h1.outcome, "fixed");
    assert.strictEqual(h1.addressed_in, "abc1234");
    assert.strictEqual(m2.outcome, "pending");
    assert.strictEqual(l3.outcome, "deferred");
    assert.strictEqual(l3.addressed_in, undefined);
    assert.strictEqual(after.content, before.content);
  });
});

test("resolve with an unknown round or id writes nothing", () => {
  withDir((dir) => {
    const first = save(
      { adr: 991, kind: "design", issues: [issue("HIGH", "a")] },
      dir,
    );
    const raw = readFileSync(first.path, "utf8");
    const bad = (resolveList, pattern) => {
      assert.throws(
        () => save({ adr: 991, resolve: resolveList }, dir),
        pattern,
      );
      assert.strictEqual(readFileSync(first.path, "utf8"), raw);
    };
    bad(
      [
        { round: 1, id: "h1", outcome: "fixed" },
        { round: 1, id: "h9", outcome: "fixed" },
      ],
      /resolve\[1\]: round 1 has no issue h9/,
    );
    bad(
      [{ round: 2, id: "h1", outcome: "fixed" }],
      /resolve\[0\]: round 2 not found/,
    );
    bad(
      [{ round: 1, id: "h1", outcome: "done" }],
      /resolve\[0\]\.outcome invalid: done/,
    );
    bad([], /resolve must be a non-empty array/);
    assert.throws(
      () =>
        save(
          { adr: 990, resolve: [{ round: 1, id: "h1", outcome: "fixed" }] },
          dir,
        ),
      /no review file/,
    );
    assert.throws(() => save({ adr: 991 }, dir), /issues .* or resolve/);
  });
});

test("resolve and a new round can go in one payload", () => {
  withDir((dir) => {
    const first = save(
      { adr: 989, kind: "phase", phase: 1, issues: [issue("HIGH", "a")] },
      dir,
    );
    const result = save(
      {
        adr: 989,
        kind: "verify",
        phase: 1,
        issues: [],
        bodyMd: "수리 확인",
        resolve: [
          { round: 1, id: "h1", outcome: "fixed", addressed_in: "fedcba9" },
        ],
      },
      dir,
    );
    assert.strictEqual(result.round, 2);
    assert.strictEqual(result.resolved, 1);
    const parsed = matter(readFileSync(first.path, "utf8"));
    assert.strictEqual(parsed.data.reviews.length, 2);
    assert.strictEqual(parsed.data.reviews[0].issues[0].outcome, "fixed");
  });
});

test("design-gap · gate-ineffective · doc-drift are accepted, unknown categories are not", () => {
  withDir((dir) => {
    const result = save(
      {
        adr: 988,
        kind: "design",
        issues: ["design-gap", "gate-ineffective", "doc-drift"].map(
          (category) => ({
            severity: "MEDIUM",
            category,
            summary: category,
          }),
        ),
      },
      dir,
    );
    assert.strictEqual(result.round, 1);
    assert.throws(
      () =>
        save(
          {
            adr: 988,
            kind: "verify",
            issues: [{ severity: "HIGH", category: "scope", summary: "x" }],
          },
          dir,
        ),
      /category invalid: scope/,
    );
  });
});

test("CLI: exit codes and output lines", () => {
  withDir((dir) => {
    const first = runCli(dir, {
      adr: 987,
      kind: "phase",
      phase: 2,
      issues: [issue("HIGH", "a")],
    });
    assert.strictEqual(first.code, 0);
    assert.match(first.out, /^→ saved to .*987\.md \(round 1\)\n$/);

    const repeat = runCli(dir, {
      adr: 987,
      kind: "phase",
      phase: 2,
      issues: [],
      resolve: [{ round: 1, id: "h1", outcome: "fixed" }],
    });
    assert.strictEqual(repeat.code, 0);
    const lines = repeat.out.trimEnd().split("\n");
    assert.match(lines[0], /^→ resolved 1 issue\(s\) in .*987\.md$/);
    assert.match(lines[1], /^→ saved to .*987\.md \(round 2\)$/);
    assert.match(lines[2], /^⚠ phase 2 판독 2회째/);

    const rejected = runCli(dir, { adr: 987, issues: [] });
    assert.strictEqual(rejected.code, 2);
    assert.match(rejected.err, /^writer: kind missing/);
    assert.strictEqual(rejected.out, "");
  });
});
