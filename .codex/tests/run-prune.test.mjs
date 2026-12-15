// `pnpm agent:run -- prune` — 오래된 run 폴더 정리의 대상 선정과 dry-run 계약.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const LEDGER = join(ROOT, "scripts/agent/run-ledger.sh");
const DAY = 24 * 60 * 60;

function fixture() {
  const runs = mkdtempSync(join(tmpdir(), "run-prune-"));
  const old = Date.now() / 1000 - 40 * DAY;
  const file = (rel, bytes, aged) => {
    const p = join(runs, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, Buffer.alloc(bytes, 1));
    if (aged) utimesSync(p, old, old);
  };
  // 40일 전 옛 형식 → 폴더째
  file("old-legacy/notes.md", 10, true);
  // 40일 전이지만 닫힌 run → 폴더째
  file("old-closed/evidence.jsonl", 10, true);
  writeFileSync(
    join(runs, "old-closed/run.json"),
    '{\n  "endedAt": "2026-10-01T00:00:00Z"\n}\n',
  );
  utimesSync(join(runs, "old-closed/run.json"), old, old);
  // 40일 전이지만 열린 run (endedAt 없음) → 유지
  file("old-open/evidence.jsonl", 10, true);
  writeFileSync(join(runs, "old-open/run.json"), '{\n  "endedAt": null\n}\n');
  utimesSync(join(runs, "old-open/run.json"), old, old);
  // 40일 전이지만 current → 유지
  file("old-current/notes.md", 10, true);
  writeFileSync(join(runs, "current"), "old-current");
  // 최근 옛 형식 → 큰 파일만
  file("new-legacy/trace.bin", 2 * 1024 * 1024, false);
  file("new-legacy/notes.md", 10, false);
  file("new-legacy/perf/dist/index.html", 10, false);
  file("new-legacy/perf/dist/assets/app.js", 2 * 1024 * 1024, false);
  file("new-legacy/copy/node_modules/x/index.html", 10, false);
  file("new-legacy/perf/result.json", 10, false);
  // 최근 새 형식 (닫힘) → 큰 파일도 유지
  file("new-closed/trace.bin", 2 * 1024 * 1024, false);
  writeFileSync(
    join(runs, "new-closed/run.json"),
    '{\n  "endedAt": "2026-12-15T00:00:00Z"\n}\n',
  );
  return runs;
}

function prune(runs, ...args) {
  return execFileSync(
    "bash",
    [LEDGER, "prune", "--days", "30", "--big-mb", "1", ...args],
    {
      encoding: "utf8",
      env: { ...process.env, AGENT_RUNS_DIR: runs },
    },
  );
}

test("prune 기본은 목록만 내고 아무것도 지우지 않는다", () => {
  const runs = fixture();
  try {
    const out = prune(runs);
    assert.match(out, /폴더 2개 · 빌드 산출물 2개 · 큰 파일 1개/);
    assert.match(out, /new-legacy\/perf\/dist\n/);
    assert.match(out, /new-legacy\/copy\/node_modules\n/);
    assert.match(out, /old-legacy/);
    assert.match(out, /old-closed/);
    assert.match(out, /new-legacy\/trace\.bin/);
    assert.doesNotMatch(out, /old-open|old-current|new-closed/);
    for (const rel of ["old-legacy", "old-closed", "new-legacy/trace.bin"]) {
      assert.ok(existsSync(join(runs, rel)), `${rel} 가 남아 있어야 한다`);
    }
  } finally {
    rmSync(runs, { recursive: true, force: true });
  }
});

test("prune --apply 는 대상만 지우고 열린 run · 최근 기록은 남긴다", () => {
  const runs = fixture();
  try {
    prune(runs, "--apply");
    for (const rel of [
      "old-legacy",
      "old-closed",
      "new-legacy/trace.bin",
      "new-legacy/perf/dist",
      "new-legacy/copy/node_modules",
    ]) {
      assert.ok(!existsSync(join(runs, rel)), `${rel} 가 지워져야 한다`);
    }
    for (const rel of [
      "old-open/evidence.jsonl",
      "old-current/notes.md",
      "new-legacy/notes.md",
      "new-legacy/perf/result.json",
      "new-closed/trace.bin",
      "current",
    ]) {
      assert.ok(existsSync(join(runs, rel)), `${rel} 가 남아 있어야 한다`);
    }
  } finally {
    rmSync(runs, { recursive: true, force: true });
  }
});

test("prune 은 숫자가 아닌 기준을 거절한다", () => {
  const runs = fixture();
  try {
    const res = spawnSync("bash", [LEDGER, "prune", "--days", "abc"], {
      encoding: "utf8",
      env: { ...process.env, AGENT_RUNS_DIR: runs },
    });
    assert.equal(res.status, 2);
    assert.ok(existsSync(join(runs, "old-legacy")));
  } finally {
    rmSync(runs, { recursive: true, force: true });
  }
});
