import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../../", import.meta.url));
const command = path.join(repo, "scripts/codex/compare-skills.py");
const fixture = path.join(repo, "scripts/codex/skill-cases/stop-resubmit");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data));

test("Stop 원복·수리 fixture가 재전송과 중복 차단을 모두 재현한다", () => {
  const run = spawnSync(process.execPath, [path.join(fixture, "oracle.mjs")], {
    encoding: "utf8",
  });
  assert.equal(run.status, 0, run.stderr);
  const rows = run.stdout.trim().split("\n").map(JSON.parse);
  assert.deepEqual(
    rows.map((r) => r.afterStop),
    [["A"], ["A", "B"]],
  );
});

test("체크인된 사례마다 네 파일이 있고 oracle이 두 버전을 가른다", () => {
  const root = path.join(repo, "scripts/codex/skill-cases");
  const names = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  assert.ok(names.includes("stop-resubmit"));
  for (const name of names) {
    const folder = path.join(root, name);
    const part = (prefix) => {
      const found = fs
        .readdirSync(folder)
        .filter((file) => file.startsWith(prefix + "."));
      assert.equal(found.length, 1, `${name}: ${prefix}.* 파일 하나`);
      return fs.readFileSync(path.join(folder, found[0]), "utf8");
    };
    const [task, before, after, oracle] = [
      "task",
      "before",
      "after",
      "oracle",
    ].map(part);
    assert.notEqual(before, after, name);
    // oracle 머리 주석의 커밋·ADR 번호는 정답 쪽 정보다: 판독 입력에 섞이면 안 된다.
    const answers = oracle.match(/\b[0-9a-f]{9,40}\b|ADR-\d+/g) ?? [];
    for (const input of [task, before, after])
      for (const answer of answers)
        assert.ok(!input.includes(answer), `${name}: 입력에 ${answer}`);
    const run = spawnSync(process.execPath, [path.join(folder, "oracle.mjs")], {
      encoding: "utf8",
    });
    assert.equal(run.status, 0, `${name}: ${run.stderr}`);
    assert.deepEqual(
      run.stdout
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line).version),
      ["before", "after"],
      name,
    );
  }
});

test("블라인드 수집을 재개하고 증거 있는 채점만 공개한다", (t) => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "composition-skill-ab-"));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const log = path.join(cwd, "calls");
  const cli = (...args) =>
    spawnSync("python3", ["-I", command, ...args], {
      cwd,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: cwd + path.delimiter + process.env.PATH,
        AB_LOG: log,
      },
    });
  const ok = (...args) => {
    const result = cli(...args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  fs.writeFileSync(path.join(cwd, "old.md"), "old");
  fs.writeFileSync(path.join(cwd, "new.md"), "new");
  fs.writeFileSync(
    path.join(cwd, "claude"),
    [
      "#!/usr/bin/env node",
      'const fs = require("node:fs");',
      "const args = process.argv.slice(2);",
      'const arm = args[args.indexOf("--system-prompt") + 1];',
      'const packet = fs.readFileSync(0, "utf8");',
      'const fixed = packet.includes("abort();\\n    requestRef.current = null;");',
      'fs.appendFileSync(process.env.AB_LOG, JSON.stringify({arm,packet,args})+"\\n");',
      'if (fs.readFileSync(process.env.AB_LOG, "utf8").trim().split("\\n").length === 2) process.exit(1);',
      'const status = fixed ? (arm === "old" ? "issue" : "clear") : "issue";',
      'console.log(JSON.stringify({result: JSON.stringify({status,review:"관찰 결과"}), modelUsage: {test: {}}, total_cost_usd: 0}));',
    ].join("\n"),
    { mode: 0o755 },
  );
  const dir = path.resolve(cwd, ok("prepare", "old.md", "new.md", fixture));
  assert.equal(fs.existsSync(log), false);
  assert.notEqual(cli("run", dir).status, 0);
  assert.equal(fs.readdirSync(path.join(dir, "answers")).length, 1);
  ok("run", dir);
  ok("run", dir);
  const calls = fs.readFileSync(log, "utf8").trim().split("\n").map(JSON.parse);
  assert.equal(calls.length, 5);
  assert.equal(new Set(calls.map((c) => c.packet)).size, 2);
  for (const packet of new Set(calls.map((c) => c.packet))) {
    assert.deepEqual(
      new Set(calls.filter((c) => c.packet === packet).map((c) => c.arm)),
      new Set(["old", "new"]),
    );
    assert.ok(!packet.includes("a68f415eb"));
  }
  assert.ok(calls.every((c) => c.args[c.args.indexOf("--tools") + 1] === ""));
  const scores = path.join(dir, "grades.json");
  const grades = read(scores);
  for (const [id, grade] of Object.entries(grades)) {
    const answer = read(path.join(dir, "answers", id + ".json"));
    assert.deepEqual(Object.keys(answer).sort(), ["review", "status"]);
    assert.equal(grade.before, null);
    grade.before = answer.status === "issue" ? "confirmed" : "refuted";
    grade.after = answer.status === "issue" ? "refuted" : "confirmed";
    grade.evidence = "evidence/replay.log";
  }
  assert.notEqual(cli("report", dir).status, 0);
  write(scores, grades);
  assert.notEqual(cli("report", dir).status, 0);
  assert.equal(fs.existsSync(path.join(dir, "report.json")), false);
  fs.writeFileSync(path.join(dir, "evidence/replay.log"), "재현 완료");
  ok("report", dir);
  const report = read(path.join(dir, "report.json"));
  assert.equal(report.counts.baseline.falsePositive, 1);
  assert.equal(report.counts.candidate.falsePositive, 0);
  assert.equal(report.counts.candidate.detected, 1);
  assert.equal(report.decision, "이 표본에서 수정 지침 우세");
  write(scores, {});
  ok("report", dir);
  assert.deepEqual(read(path.join(dir, "report.json")), report);
});
