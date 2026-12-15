// 원복 RED 실행기 (.claude/skills/fix/scripts/red-check.sh) 회귀 테스트.
// 모든 사례는 임시 디렉터리의 파일만 변이시킨다 — 저장소 파일은 건드리지 않는다.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
// RED_CHECK_SCRIPT = 스크립트의 변이본을 이 테스트로 판정할 때 (스크립트 자신의 원복 RED)
const script =
  process.env.RED_CHECK_SCRIPT ??
  path.join(root, ".claude/skills/fix/scripts/red-check.sh");
// macOS 기본 bash (3.2) 로 고정해 호환을 같이 본다.
const bash = fs.existsSync("/bin/bash") ? "/bin/bash" : "bash";
const ORIGINAL = "value = GOOD\n";
const MUTATED = "value = BAD\n";
// 변이 없는 상태에서 통과하고 변이 상태에서 실패하는 테스트 명령
const catches = (target) => [bash, "-c", 'grep -q GOOD "$1"', "_", target];

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "red-check-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  // 공백이 든 경로 — 인용 누락을 같이 잡는다.
  const target = path.join(dir, "src dir", "target file.txt");
  const mutant = path.join(dir, "mutants", "target file.txt");
  const logs = path.join(dir, "logs");
  for (const file of [target, mutant])
    fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(target, ORIGINAL);
  fs.writeFileSync(mutant, MUTATED);
  const run = (args, extra = {}) =>
    spawnSync(bash, [script, "--log-dir", logs, ...args], {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, TMPDIR: dir },
      ...extra,
    });
  // 실행마다 로그 폴더 아래에 생기는 실행 폴더 (하나뿐이어야 한다)
  const runDir = () => {
    const entries = fs.readdirSync(logs);
    assert.equal(entries.length, 1, `실행 폴더 하나: ${entries}`);
    return path.join(logs, entries[0]);
  };
  const leftovers = () =>
    ["backup", "mutant"].flatMap((name) => {
      const sub = path.join(runDir(), name);
      return fs.existsSync(sub) ? fs.readdirSync(sub) : [];
    });
  return { dir, target, mutant, logs, run, runDir, leftovers };
}
const read = (file) => fs.readFileSync(file, "utf8");
async function waitFor(check, ms = 10000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const value = check();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.fail("조건을 기다리다 시간 초과");
}
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test("변이에서 테스트가 실패하면 RED 확인 (exit 0) 이고 대상 파일은 바이트 그대로 돌아온다", (t) => {
  const f = fixture(t);
  const r = f.run(["--swap", f.target, f.mutant, "--", ...catches(f.target)]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(read(f.target), ORIGINAL);
  assert.match(r.stdout, /RED 확인/);
  assert.match(r.stdout, /복원 확인/);
  assert.ok(r.stdout.includes(f.runDir()), "요약에 로그 경로가 있다");
  // 테스트 출력은 화면이 아니라 로그 파일로 간다.
  const logsOfRun = fs.readdirSync(f.runDir());
  assert.ok(logsOfRun.some((name) => name.endsWith(".log")));
  assert.ok(logsOfRun.some((name) => name.endsWith(".diff")));
  assert.match(
    read(
      path.join(
        f.runDir(),
        logsOfRun.find((name) => name.endsWith(".diff")),
      ),
    ),
    /-value = GOOD\n\+value = BAD/,
  );
  assert.deepEqual(f.leftovers(), [], "복원 뒤 백업을 치운다");
});

test("테스트 출력은 로그 파일로 보내고 화면에는 러너의 실패 · 집계 줄 (없으면 로그 끝) 만 낸다", (t) => {
  const f = fixture(t);
  const runner =
    'for i in 1 2 3 4 5 6 7 8 9; do echo "noise-$i"; done; ' +
    'printf " \\033[31mFAIL\\033[0m  a.test.ts > case\\n\\n Tests  1 failed | 2 passed (3)\\n"; ' +
    'echo "Duration 1s"; grep -q GOOD "$1"';
  const r = f.run([
    "--tail",
    "2",
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    runner,
    "_",
    f.target,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /\| {2}FAIL {2}a\.test\.ts > case\n/);
  assert.match(r.stdout, /\| {2}Tests {2}1 failed \| 2 passed \(3\)\n/);
  assert.doesNotMatch(r.stdout, /noise-|Duration/);
  const log = fs
    .readdirSync(f.runDir())
    .find((name) => name.startsWith("row1") && name.endsWith(".log"));
  assert.match(read(path.join(f.runDir(), log)), /noise-1\n[\s\S]*Duration 1s/);

  const plain = f.run([
    "--no-baseline",
    "--tail",
    "2",
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    "echo first; echo second; echo last; exit 1",
  ]);
  assert.equal(plain.status, 0, plain.stdout + plain.stderr);
  assert.match(plain.stdout, /\| second\n\s+\| last\n/);
  assert.doesNotMatch(plain.stdout, /first/);
});

test("테스트가 변이를 못 잡으면 exit 1 이고 대상 파일은 복원된다", (t) => {
  const f = fixture(t);
  const r = f.run(["--swap", f.target, f.mutant, "--", "true"]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.equal(read(f.target), ORIGINAL);
  assert.match(r.stdout, /못 잡음/);
  assert.match(r.stdout, /복원 확인/);
});

test("상대 경로 대상 + 테스트 명령이 cd 한 뒤 실패해도 복원된다", (t) => {
  const f = fixture(t);
  const r = f.run([
    "--swap",
    "src dir/target file.txt",
    "mutants/target file.txt",
    "--",
    bash,
    "-c",
    'cd / && grep -q GOOD "$1"',
    "_",
    f.target,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(read(f.target), ORIGINAL);
});

test("출력을 일찍 닫는 호출자 (| head -1) 에서도 끝까지 실행하고 복원한다", (t) => {
  const f = fixture(t);
  const other = path.join(f.dir, "other.txt");
  const otherMutant = path.join(f.dir, "mutants", "other.txt");
  fs.writeFileSync(other, "other = GOOD\n");
  fs.writeFileSync(otherMutant, "other = BAD\n");
  const slow = [
    bash,
    "-c",
    'sleep 0.2; cat "$1" "$2" | grep -c GOOD | grep -q 2',
  ];
  const r = spawnSync(
    bash,
    [
      "-c",
      '"$@" | head -1',
      "_",
      bash,
      script,
      "--log-dir",
      f.logs,
      "--row",
      "a",
      "--swap",
      f.target,
      f.mutant,
      "--row",
      "b",
      "--swap",
      other,
      otherMutant,
      "--",
      ...slow,
      "_",
      f.target,
      other,
    ],
    { cwd: f.dir, encoding: "utf8" },
  );
  assert.equal(r.stdout.trimEnd().split("\n").length, 1, r.stdout);
  assert.equal(read(f.target), ORIGINAL);
  assert.equal(read(other), "other = GOOD\n");
  // 화면이 닫혀도 두 행을 끝까지 판정해 요약 파일에 남긴다.
  const summary = read(path.join(f.runDir(), "summary.txt"));
  assert.equal(summary.match(/RED 확인 · 복원 확인/g)?.length, 2, summary);
  assert.deepEqual(f.leftovers(), []);
});

test("대상 파일의 미커밋 변경을 그대로 보존한다 (git 으로 되돌리지 않는다)", (t) => {
  const f = fixture(t);
  const git = (...args) =>
    spawnSync("git", args, { cwd: f.dir, encoding: "utf8" });
  fs.writeFileSync(path.join(f.dir, ".gitignore"), "logs/\nmutants/\n");
  for (const args of [
    ["init", "-q"],
    ["add", "."],
    [
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "-qm",
      "fixture",
    ],
  ])
    assert.equal(git(...args).status, 0);
  const dirty = `${ORIGINAL}local = uncommitted work\n`;
  fs.writeFileSync(f.target, dirty);
  fs.writeFileSync(f.mutant, `${MUTATED}local = uncommitted work\n`);
  const r = f.run(["--swap", f.target, f.mutant, "--", ...catches(f.target)]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(read(f.target), dirty);
  assert.equal(git("stash", "list").stdout, "");
  assert.match(git("status", "--porcelain").stdout, /^ M .*target file/);
});

test("변이가 빈 적용이면 테스트를 돌리지 않고 exit 2", (t) => {
  const f = fixture(t);
  const marker = path.join(f.dir, "test-ran");
  fs.writeFileSync(f.mutant, ORIGINAL);
  const r = f.run([
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    'touch "$0"; exit 1',
    marker,
  ]);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.equal(fs.existsSync(marker), false, "테스트 명령을 실행하지 않는다");
  assert.equal(read(f.target), ORIGINAL);
  assert.match(r.stdout + r.stderr, /변이/);
});

for (const [signal, code] of [
  ["SIGTERM", 143],
  ["SIGINT", 130],
  ["SIGHUP", 129],
]) {
  test(`테스트 실행 중 ${signal} 을 받아도 바로 복원하고 테스트 프로세스를 정리한다`, async (t) => {
    const f = fixture(t);
    const marker = path.join(f.dir, "test-pid");
    const child = spawn(
      bash,
      [
        script,
        "--log-dir",
        f.logs,
        "--swap",
        f.target,
        f.mutant,
        "--",
        bash,
        "-c",
        'grep -q GOOD "$1" && exit 0; echo $$ > "$0"; exec sleep 30',
        marker,
        f.target,
      ],
      { cwd: f.dir, stdio: ["ignore", "pipe", "pipe"] },
    );
    child.stdout.resume();
    child.stderr.resume();
    const exited = new Promise((resolve) =>
      child.on("exit", (status, killedBy) => resolve({ status, killedBy })),
    );
    t.after(() => child.kill("SIGKILL"));
    const pid = Number(
      await waitFor(
        () =>
          fs.existsSync(marker) &&
          read(marker).trim().length > 0 &&
          read(marker),
      ),
    );
    assert.equal(read(f.target), MUTATED, "신호를 보낼 때 변이 상태다");
    const sent = Date.now();
    child.kill(signal);
    const result = await exited;
    assert.ok(Date.now() - sent < 10000, "테스트가 끝나기를 기다리지 않는다");
    assert.equal(result.status, code);
    assert.equal(read(f.target), ORIGINAL);
    assert.deepEqual(f.leftovers(), []);
    await waitFor(() => !alive(pid), 5000);
  });
}

test("행마다 따로 적용 → 테스트 → 복원하고, 못 잡은 행이 있으면 exit 1", (t) => {
  const f = fixture(t);
  const other = path.join(f.dir, "src dir", "other.txt");
  const otherMutant = path.join(f.dir, "mutants", "other.txt");
  const trace = path.join(f.dir, "trace");
  fs.writeFileSync(other, "other = KEPT\n");
  fs.writeFileSync(otherMutant, "other = CHANGED\n");
  const r = f.run([
    "--row",
    "a",
    "--swap",
    f.target,
    f.mutant,
    "--row",
    "b",
    "--swap",
    other,
    otherMutant,
    "--",
    bash,
    "-c",
    'echo "$(cat "$1") $(cat "$2")" >> "$0"; grep -q GOOD "$1"',
    trace,
    f.target,
    other,
  ]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  // 기준 → 행 a (a 만 변이) → 행 b (a 는 복원된 상태에서 b 만 변이)
  assert.deepEqual(read(trace).trimEnd().split("\n"), [
    "value = GOOD other = KEPT",
    "value = BAD other = KEPT",
    "value = GOOD other = CHANGED",
  ]);
  assert.match(r.stdout, /a — .*RED 확인/);
  assert.match(r.stdout, /b — .*못 잡음/);
  assert.equal(read(f.target), ORIGINAL);
  assert.equal(read(other), "other = KEPT\n");
});

test("한 행의 여러 파일은 한꺼번에 적용하고 전부 복원한다", (t) => {
  const f = fixture(t);
  const other = path.join(f.dir, "src dir", "other.txt");
  const otherMutant = path.join(f.dir, "mutants", "other.txt");
  fs.writeFileSync(other, "other = KEPT\n");
  fs.writeFileSync(otherMutant, "other = CHANGED\n");
  const r = f.run([
    "--swap",
    f.target,
    f.mutant,
    "--swap",
    other,
    otherMutant,
    "--",
    bash,
    "-c",
    '! { grep -q BAD "$1" && grep -q CHANGED "$2"; }',
    "_",
    f.target,
    other,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /2 파일/);
  assert.equal(read(f.target), ORIGINAL);
  assert.equal(read(other), "other = KEPT\n");
});

test("patch 변이는 대상 파일에만 적용되고 저장소에 .orig · .rej 를 남기지 않는다", (t) => {
  const f = fixture(t);
  const patch = path.join(f.dir, "mutants", "row.patch");
  fs.writeFileSync(
    patch,
    "--- a/target\n+++ b/target\n@@ -1 +1 @@\n-value = GOOD\n+value = BAD\n",
  );
  const r = f.run(["--patch", f.target, patch, "--", ...catches(f.target)]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(read(f.target), ORIGINAL);
  assert.deepEqual(fs.readdirSync(path.dirname(f.target)), ["target file.txt"]);

  // 맞지 않는 patch = 변이 미적용 (exit 2), 대상은 그대로
  fs.writeFileSync(
    patch,
    "--- a/target\n+++ b/target\n@@ -1 +1 @@\n-value = ELSEWHERE\n+value = BAD\n",
  );
  const miss = f.run(["--patch", f.target, patch, "--", ...catches(f.target)]);
  assert.equal(miss.status, 2, miss.stdout + miss.stderr);
  assert.equal(read(f.target), ORIGINAL);
  assert.deepEqual(fs.readdirSync(path.dirname(f.target)), ["target file.txt"]);
});

test("변이 없이도 테스트가 실패하면 판정하지 않고 exit 2 (대상은 건드리지 않는다)", (t) => {
  const f = fixture(t);
  const seen = path.join(f.dir, "seen");
  const r = f.run([
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    'cat "$1" >> "$0"; exit 1',
    seen,
    f.target,
  ]);
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.equal(
    read(seen),
    ORIGINAL,
    "기준 실행 한 번뿐 — 변이 상태로 돌리지 않는다",
  );
  assert.equal(read(f.target), ORIGINAL);

  // --no-baseline 은 기준 실행을 건너뛴다
  const skipped = f.run(
    ["--no-baseline", "--swap", f.target, f.mutant, "--", "false"],
    { env: { ...process.env, TMPDIR: f.dir } },
  );
  assert.equal(skipped.status, 0, skipped.stdout + skipped.stderr);
  assert.equal(read(f.target), ORIGINAL);
});

test("복원한 바이트가 원본과 다르면 exit 3 이고 백업을 남겨 위치를 알린다", (t) => {
  const f = fixture(t);
  // 변이 상태에서 대상 파일을 디렉터리로 바꿔 복원을 막는다.
  const r = f.run([
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    'grep -q GOOD "$1" 2>/dev/null && exit 0; rm -f "$1"; mkdir "$1"; exit 1',
    "_",
    f.target,
  ]);
  assert.equal(r.status, 3, r.stdout + r.stderr);
  assert.match(r.stdout, /복원 실패/);
  const kept = f.leftovers();
  assert.ok(kept.length > 0, "백업을 지우지 않는다");
  const backup = path.join(f.runDir(), "backup", "1");
  assert.equal(read(backup), ORIGINAL);
  assert.ok(r.stdout.includes(backup), "백업 위치를 알린다");
  assert.deepEqual(fs.readdirSync(f.target), [], "디렉터리 안에 쓰지 않는다");
});

test("변이 상태에서 다른 쪽이 대상 파일을 고쳤으면 그 판을 따로 남기고 원본을 복원한다", (t) => {
  const f = fixture(t);
  const r = f.run([
    "--swap",
    f.target,
    f.mutant,
    "--",
    bash,
    "-c",
    'grep -q GOOD "$1" && exit 0; echo "other session" >> "$1"; exit 1',
    "_",
    f.target,
  ]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(read(f.target), ORIGINAL);
  const saved = path.join(f.runDir(), "concurrent", "1");
  assert.equal(read(saved), `${MUTATED}other session\n`);
  assert.ok(r.stdout.includes(saved), "남긴 위치를 알린다");
});

test("사용 오류는 exit 2 — 테스트 명령 없음 · 없는 대상 · 같은 대상 중복", (t) => {
  const f = fixture(t);
  const cases = [
    ["--swap", f.target, f.mutant],
    ["--swap", path.join(f.dir, "missing.txt"), f.mutant, "--", "true"],
    ["--swap", f.target, f.mutant, "--swap", f.target, f.mutant, "--", "true"],
    ["--row", "a", "--", "true"],
    ["--", "true"],
  ];
  for (const args of cases) {
    const r = f.run(args);
    assert.equal(r.status, 2, `${args.join(" ")}\n${r.stdout}${r.stderr}`);
    assert.equal(read(f.target), ORIGINAL);
  }
});
