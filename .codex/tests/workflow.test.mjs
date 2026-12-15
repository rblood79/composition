import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "codex-workflow-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const name of ["scripts/codex", "scripts/agent", ".codex/hooks"])
    fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  for (const name of ["package.json", ".prettierignore"])
    if (fs.existsSync(path.join(root, name)))
      fs.copyFileSync(path.join(root, name), path.join(dir, name));
  for (const parent of ["apps", "packages"]) {
    for (const child of fs.readdirSync(path.join(root, parent))) {
      const workspace = path.join(parent, child);
      const manifest = path.join(workspace, "package.json");
      if (!fs.existsSync(path.join(root, manifest))) continue;
      fs.mkdirSync(path.join(dir, workspace), { recursive: true });
      fs.copyFileSync(path.join(root, manifest), path.join(dir, manifest));
    }
  }
  fs.symlinkSync(
    path.join(root, "node_modules"),
    path.join(dir, "node_modules"),
  );
  fs.writeFileSync(path.join(dir, ".gitignore"), "node_modules/\n.agent/\n");
  fs.writeFileSync(path.join(dir, "sample.ts"), "export const sample = 1;\n");
  const env = {
    ...process.env,
    AGENT_RUNS_DIR: path.join(dir, ".agent/runs"),
    TMPDIR: dir,
    // Claude 세션 표지를 지운다 — 켜져 있으면 ledger 가 증거 파일의 Read 기록까지 요구한다.
    CLAUDECODE: "",
  };
  const run = (args, extra = {}) =>
    spawnSync(args[0], args.slice(1), {
      cwd: dir,
      env,
      encoding: "utf8",
      ...extra,
    });
  for (const args of [
    ["git", "init", "-q"],
    ["git", "add", "."],
    [
      "git",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "-qm",
      "fixture",
    ],
  ])
    assert.equal(run(args).status, 0);
  return { dir, run, env };
}
function plan(t, file) {
  const f = fixture(t);
  for (const item of file.split(",")) {
    const target = path.join(f.dir, item);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (!fs.existsSync(target)) fs.writeFileSync(target, "");
  }
  const r = f.run([
    "bash",
    "scripts/agent/work.sh",
    "verify",
    "--dry-run",
    "--files",
    file,
  ]);
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

test("autorun은 공유 서버 없이 시작하고 필수 live 확인이 실패한 Phase에서 멈춘다", (t) => {
  const f = fixture(t);
  const bin = path.join(f.dir, ".agent", "fixture-bin");
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(path.join(f.dir, "docs/adr"), { recursive: true });
  fs.writeFileSync(path.join(f.dir, "docs/adr/901-example.md"), "# ADR-901\n");
  for (const args of [
    ["git", "branch", "-M", "main"],
    ["git", "add", "docs/adr/901-example.md"],
    [
      "git",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "-qm",
      "ADR",
    ],
    ["git", "update-ref", "refs/remotes/origin/main", "HEAD"],
  ])
    assert.equal(f.run(args).status, 0);
  const realGit = f.run(["sh", "-c", "command -v git"]).stdout.trim();
  const stub = (name, body) =>
    fs.writeFileSync(path.join(bin, name), "#!/bin/sh\n" + body + "\n", {
      mode: 0o755,
    });
  stub(
    "git",
    'case "$1" in fetch) exit 0;; push) exit 1;; esac\nexec "$FIXTURE_GIT" "$@"',
  );
  stub("curl", 'echo "$*" >> .agent/curl.log\nexit 7');
  stub("osascript", "exit 0");
  stub(
    "claude",
    `set -eu
status=done
reason=""
if [ "$FIXTURE_PHASE" = live ] && ! curl -fsS --max-time 5 "$BUILDER_URL" >/dev/null; then
  status=blocked
  reason="필수 live 서버에 연결할 수 없음"
fi
jq -n --arg status "$status" --arg reason "$reason" '{status:$status,reason:$reason}' > .agent/autorun/status.json
echo '{"type":"result","is_error":false}'`,
  );
  f.env.PATH = `${bin}:${f.env.PATH}`;
  f.env.FIXTURE_GIT = realGit;
  f.env.BUILDER_URL = "http://localhost:45123";
  const args = ["bash", "scripts/agent/adr-autorun.sh", "901", "--no-codex"];
  f.env.FIXTURE_PHASE = "docs";
  const docs = f.run(args);
  assert.equal(docs.status, 0, docs.stdout + docs.stderr);
  assert.equal(fs.existsSync(path.join(f.dir, ".agent/curl.log")), false);
  f.env.FIXTURE_PHASE = "live";
  const live = f.run(args);
  assert.equal(live.status, 3, live.stdout + live.stderr);
  assert.match(live.stdout, /필수 live 서버에 연결할 수 없음/);
  assert.match(
    fs.readFileSync(path.join(f.dir, ".agent/curl.log"), "utf8"),
    /localhost:45123/,
  );
});

test("shared UI 변경은 시각·브라우저 검증을 선택한다", (t) => {
  const out = plan(t, "packages/shared/src/components/Popover.tsx");
  assert.match(out, /cross-check\s+plan/);
  assert.match(out, /live-exercise\s+plan/);
});
test("Publish 테스트만 수정하면 해당 Vitest를 한 번 실행한다", (t) => {
  const out = plan(t, "apps/publish/src/__tests__/publishedApiRows.test.ts");
  assert.match(out, /vitest run src\/__tests__\/publishedApiRows\.test\.ts/);
  assert.doesNotMatch(
    out,
    /vitest related|(?:cross-check|live-exercise|g3-ratchet)\s+plan/,
  );
});
test("Builder 패널 CSS는 패널 확인, 공용 컴포넌트 CSS는 시각 비교도 선택한다", (t) => {
  const panel = plan(
    t,
    "apps/builder/src/builder/panels/codeView/CatalogCodeViewPanel.css",
  );
  assert.match(panel, /live-exercise\s+plan/);
  assert.doesNotMatch(
    panel,
    /cross-check\s+plan|g3-ratchet\s+skip\s+기준선 없음/,
  );
  const mixed = plan(
    t,
    "packages/shared/src/components/styles/Text.css,apps/publish/src/__tests__/publishedApiRows.test.ts",
  );
  assert.match(mixed, /cross-check\s+plan/);
  assert.match(mixed, /vitest run src\/__tests__\/publishedApiRows\.test\.ts/);
});
test("업로드·샘플 데이터 패키지의 테스트와 타입 검사를 고른다", (t) => {
  const out = plan(
    t,
    "packages/upload-engine/src/core/queue.ts,packages/sample-data/src/generators.ts",
  );
  for (const file of ["src/core/queue.ts", "src/generators.ts"])
    assert.ok(
      out
        .split("\n")
        .some((line) => line.includes("vitest related") && line.includes(file)),
    );
  assert.equal((out.match(/typecheck\s+plan/g) || []).length, 2);
  assert.doesNotMatch(out, /cross-check\s+plan|live-exercise\s+plan/);
});
test("Cargo manifest 변경은 엔진 소스와 같은 검증을 받는다", (t) => {
  const out = plan(t, "packages/engine/Cargo.toml");
  assert.match(out, /cargo-test\s+plan/);
  assert.match(out, /wasm-build\s+plan/);
  assert.match(out, /parity\s+skip\s+engine leg parity 파일 없음/);
});
test("shared 원본 변경은 등록 검증을 선택한다", (t) => {
  assert.match(
    plan(
      t,
      "packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts",
    ),
    /registration\s+plan/,
  );
});
test("ADR248 G3 테스트는 전용 browser config에서만 실행한다", (t) => {
  const out = plan(
    t,
    "apps/builder/tests/adr248-g3/propAxisCanvasDom.browser.test.ts",
  );
  assert.match(out, /--config vitest\.adr248-g3\.browser\.config\.ts/);
  assert.doesNotMatch(out, /vitest run tests\/adr248-g3/);
});
test("엔진 소스 변경은 wasm 빌드와 engine leg parity 를 선택한다", (t) => {
  const out = plan(t, "packages/engine/src/flex.rs");
  assert.match(out, /cargo-test\s+plan/);
  assert.match(out, /wasm-build\s+plan/);
  assert.match(out, /parity\s+skip\s+engine leg parity 파일 없음/);
  assert.match(
    plan(t, "packages/shared/src/catalog/runtime/compositionRoot.ts"),
    /parity\s+skip\s+engine 변경 없음/,
  );
});
test("render 경로 변경만 G3 실패 ratchet 을 고른다", (t) => {
  assert.match(
    plan(t, "packages/shared/src/catalog/runtime/compositionRoot.ts"),
    /g3-ratchet\s+skip\s+기준선 없음/,
  );
  assert.match(
    plan(t, "docs/adr/README.md"),
    /g3-ratchet\s+skip\s+render 경로 변경 없음/,
  );
});
test("스킬과 tooling 변경에만 스킬 검증·회귀를 선택한다", (t) => {
  assert.match(
    plan(t, ".claude/skills/evaluate/SKILL.md"),
    /skills-validate\s+plan/,
  );
  const tooling = plan(t, "scripts/codex/validate-skills.mjs");
  assert.match(tooling, /skills-validate\s+plan/);
  assert.match(tooling, /skills-test\s+plan/);
  assert.doesNotMatch(
    plan(t, "docs/design/notes.md"),
    /skills-(validate|test)\s+plan/,
  );
});

function start(f) {
  const r = f.run([
    "bash",
    "scripts/agent/run-ledger.sh",
    "start",
    "--understood-as",
    "test",
  ]);
  assert.equal(r.status, 0, r.stderr);
}
// live-exercise pass 의 증거는 run 폴더 artifacts/ 안의 파일이고, 같은 내용은 한 번만 쓴다.
let proofCount = 0;
function runDir(f) {
  const id = fs.readFileSync(
    path.join(f.env.AGENT_RUNS_DIR, "current"),
    "utf8",
  );
  return path.join(f.env.AGENT_RUNS_DIR, id);
}
function proof(f) {
  const file = path.join(runDir(f), `artifacts/proof-${++proofCount}.txt`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `observed ${proofCount}\n`);
  return file;
}
function evidence(f, status, extra = []) {
  const r = f.run([
    "bash",
    "scripts/agent/run-ledger.sh",
    "evidence",
    "live-exercise",
    status,
    ...(status === "pass" ? ["--artifact", proof(f)] : []),
    ...extra,
  ]);
  assert.equal(r.status, 0, r.stderr);
}
test("증거 파일 없는 live-exercise pass는 기록되지 않는다", (t) => {
  const f = fixture(t);
  start(f);
  const record = (extra) =>
    f.run([
      "bash",
      "scripts/agent/run-ledger.sh",
      "evidence",
      "live-exercise",
      "pass",
      ...extra,
    ]).status;
  assert.equal(record([]), 2);
  assert.equal(record(["--artifact", "missing.png"]), 2);
  assert.notEqual(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
  const outside = path.join(f.dir, ".agent/outside.txt");
  fs.writeFileSync(outside, "observed elsewhere\n");
  assert.equal(record(["--artifact", outside]), 2);
  const file = proof(f);
  assert.equal(record(["--artifact", file]), 0);
  assert.equal(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
  assert.equal(record(["--artifact", file]), 2);
});
test("Claude 세션은 Read 기록이 있는 증거 파일만 받는다", (t) => {
  const f = fixture(t);
  start(f);
  const claude = { env: { ...f.env, CLAUDECODE: "1" } };
  const file = proof(f);
  const record = () =>
    f.run(
      [
        "bash",
        "scripts/agent/run-ledger.sh",
        "evidence",
        "live-exercise",
        "pass",
        "--artifact",
        file,
      ],
      claude,
    );
  const read = () =>
    f.run([
      "node",
      "scripts/agent/evidence-state.mjs",
      "record-read",
      runDir(f),
      file,
      "session-1",
    ]);
  const refused = record();
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /Read/);
  assert.equal(read().status, 0);
  fs.writeFileSync(file, "changed after read\n");
  assert.equal(record().status, 2);
  assert.equal(read().status, 0);
  assert.equal(record().status, 0, record.stderr);
  const entry = fs
    .readFileSync(path.join(runDir(f), "evidence.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse)
    .at(-1);
  assert.equal(entry.artifactRead, true);
  assert.match(entry.artifact, /^artifacts\/proof-\d+\.txt$/);
});
test("최신 FAIL이 과거 PASS를 무효화한다", (t) => {
  const f = fixture(t);
  start(f);
  evidence(f, "pass");
  assert.equal(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
  evidence(f, "fail");
  assert.notEqual(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
});
test("검증 뒤 파일 내용이 바뀌면 PASS를 재사용하지 않는다", (t) => {
  const f = fixture(t);
  start(f);
  evidence(f, "pass");
  fs.writeFileSync(path.join(f.dir, "sample.ts"), "export const sample = 2;\n");
  assert.notEqual(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
  evidence(f, "pass");
  assert.equal(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
});
test("snapshot 없는 옛 PASS는 성공 근거가 아니다", (t) => {
  const f = fixture(t);
  start(f);
  const id = fs.readFileSync(
    path.join(f.env.AGENT_RUNS_DIR, "current"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(f.env.AGENT_RUNS_DIR, id, "evidence.jsonl"),
    '{"kind":"live-exercise","status":"pass"}\n',
  );
  assert.notEqual(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
});
test("명시 범위 밖 편집은 증거를 유지하고 HEAD 변경은 무효화한다", (t) => {
  const f = fixture(t);
  start(f);
  evidence(f, "pass", ["--files", "sample.ts"]);
  fs.writeFileSync(path.join(f.dir, "notes.md"), "unrelated\n");
  assert.equal(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
  assert.equal(f.run(["git", "add", "notes.md"]).status, 0);
  assert.equal(
    f.run([
      "git",
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.invalid",
      "commit",
      "-qm",
      "next",
    ]).status,
    0,
  );
  assert.notEqual(
    f.run(["bash", "scripts/agent/run-ledger.sh", "has-live"]).status,
    0,
  );
});
test("work verify와 close도 최신 FAIL·변경된 소스의 PASS를 거부한다", (t) => {
  const f = fixture(t);
  start(f);
  const file = "packages/shared/src/components/Popover.tsx";
  fs.mkdirSync(path.dirname(path.join(f.dir, file)), { recursive: true });
  fs.writeFileSync(path.join(f.dir, file), "export {};\n");
  for (const kind of ["cross-check", "live-exercise"]) {
    const r = f.run([
      "bash",
      "scripts/agent/run-ledger.sh",
      "evidence",
      kind,
      "pass",
      ...(kind === "live-exercise" ? ["--artifact", proof(f)] : []),
      "--files",
      file,
    ]);
    assert.equal(r.status, 0, r.stderr);
  }
  const verify = () =>
    f.run([
      "bash",
      "scripts/agent/work.sh",
      "verify",
      "--skip-exec",
      "--files",
      file,
    ]);
  assert.equal(verify().status, 0);
  evidence(f, "fail", ["--files", file]);
  const failed = verify();
  assert.equal(failed.status, 3, failed.stdout + failed.stderr);
  evidence(f, "pass", ["--files", file]);
  fs.writeFileSync(path.join(f.dir, file), "export const changed = 1;\n");
  assert.equal(
    f.run(["bash", "scripts/agent/work.sh", "close", "done"]).status,
    3,
  );
});

test("CLI와 hook은 원본 표기를 보존하고 공백 경로 일반 파일만 포맷한다", (t) => {
  const f = fixture(t);
  const lib =
    "packages/shared/src/catalog/document/generated/reusableOriginLibrary.ts";
  const normal = "sample file.ts";
  fs.mkdirSync(path.dirname(path.join(f.dir, lib)), { recursive: true });
  const original = 'export const node = { "id": "node" };\n';
  for (const hook of [false, true]) {
    fs.writeFileSync(path.join(f.dir, lib), original);
    fs.writeFileSync(path.join(f.dir, normal), "export const x={a:1}\n");
    const r = hook
      ? f.run(["bash", ".codex/hooks/auto-format.sh"], {
          input: JSON.stringify({
            cwd: f.dir,
            tool_input: {
              command: `*** Update File: ${lib}\n*** Update File: ${normal}`,
            },
          }),
        })
      : f.run(["bash", "scripts/codex/format-changed.sh", "--", lib, normal]);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.readFileSync(path.join(f.dir, lib), "utf8"), original);
    assert.equal(
      fs.readFileSync(path.join(f.dir, normal), "utf8"),
      "export const x = { a: 1 };\n",
    );
  }
});
test("포맷 검사는 실패해도 소스를 수정하지 않는다", (t) => {
  const f = fixture(t),
    file = path.join(f.dir, "sample.ts"),
    input = "export const x={a:1}\n";
  fs.writeFileSync(file, input);
  const r = f.run([
    "bash",
    "scripts/codex/format-changed.sh",
    "--check",
    "sample.ts",
  ]);
  assert.notEqual(r.status, 0);
  assert.equal(fs.readFileSync(file, "utf8"), input);
});
function fakePnpm(f) {
  const bin = path.join(f.dir, "bin");
  fs.mkdirSync(bin);
  const log = path.join(f.dir, "commands.log");
  fs.writeFileSync(
    path.join(bin, "pnpm"),
    '#!/bin/bash\nprintf "%s\\n" "$*" >> "$COMMAND_LOG"\ncase "$*" in\n  "run codex:format:check") bash scripts/codex/format-changed.sh --check ;;\n  "run codex:format") bash scripts/codex/format-changed.sh ;;\n  "run codex:skills:validate") exit "${VALIDATE_EXIT:-0}" ;;\n  *) exit 0 ;;\nesac\n',
    { mode: 0o755 },
  );
  f.env.PATH = `${bin}:${f.env.PATH}`;
  f.env.COMMAND_LOG = log;
  return () => fs.readFileSync(log, "utf8");
}
test("preflight 진입점은 포맷 불일치에서 실패하고 소스를 보존한다", (t) => {
  const f = fixture(t),
    commands = fakePnpm(f);
  const file = path.join(f.dir, "sample.ts"),
    input = "export const x={a:1}\n";
  fs.writeFileSync(file, input);
  const script = JSON.parse(fs.readFileSync(path.join(f.dir, "package.json")))
    .scripts["codex:preflight"];
  assert.notEqual(f.run(["bash", "-c", script]).status, 0);
  assert.equal(fs.readFileSync(file, "utf8"), input);
  assert.match(commands(), /run codex:format:check/);
});
test("preflight 진입점이 관련 스킬 gate까지 실행한다", (t) => {
  const f = fixture(t),
    commands = fakePnpm(f);
  const script = JSON.parse(fs.readFileSync(path.join(f.dir, "package.json")))
    .scripts["codex:preflight"];
  assert.equal(f.run(["bash", "-c", script]).status, 0);
  assert.match(commands(), /run codex:skills:gate/);
});
test("preflight 는 게이트 출력을 로그 파일로 보내고 게이트마다 한 줄, 실패는 끝부분과 로그 경로를 낸다", (t) => {
  const f = fixture(t);
  const bin = path.join(f.dir, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, "pnpm"),
    '#!/bin/bash\nfor i in 1 2 3 4 5; do echo "NOISE $* $i"; done\ncase "$*" in\n  "run codex:registration") echo "REGISTRATION-BROKE"; exit 7 ;;\n  *) echo "[stub] 통과" ;;\nesac\n',
    { mode: 0o755 },
  );
  f.env.PATH = `${bin}:${f.env.PATH}`;
  const script = JSON.parse(fs.readFileSync(path.join(f.dir, "package.json")))
    .scripts["codex:preflight"];
  const r = f.run(["bash", "-c", script]);
  assert.equal(r.status, 1);
  // 통과한 게이트의 출력은 화면에 없고 상태 줄 하나만 남는다
  assert.doesNotMatch(r.stdout, /NOISE run codex:guard/);
  assert.match(r.stdout, /codex:guard\s+pass.*\[stub\] 통과/);
  // 실패한 게이트는 끝부분과 로그 경로를 낸다
  assert.match(r.stdout, /codex:registration\s+fail/);
  assert.match(r.stdout, /REGISTRATION-BROKE/);
  const log = r.stdout.match(/로그: (\S+codex-registration\.log)/);
  assert.ok(log, r.stdout);
  assert.match(
    fs.readFileSync(path.resolve(f.dir, log[1]), "utf8"),
    /NOISE run codex:registration 1/,
  );
  // 실패 뒤의 게이트도 실행해 전체 실패 목록을 한 번에 낸다
  assert.match(r.stdout, /docs:rule-size\s+pass/);
  assert.match(r.stdout, /실패 1/);
});
test("스킬 gate는 선택된 검사만 실행하고 validator 실패를 전파한다", (t) => {
  const f = fixture(t),
    commands = fakePnpm(f);
  const run = (file) =>
    f.run(["bash", "scripts/codex/skills-gate.sh", "--", file]);
  assert.equal(run("docs/design/notes.md").status, 0);
  assert.equal(fs.existsSync(path.join(f.dir, "commands.log")), false);
  assert.equal(run(".claude/skills/evaluate/SKILL.md").status, 0);
  assert.equal(commands(), "run codex:skills:validate\n");
  fs.writeFileSync(path.join(f.dir, "commands.log"), "");
  assert.equal(run("scripts/codex/validate-skills.mjs").status, 0);
  assert.match(commands(), /codex:skills:test/);
  assert.match(commands(), /codex:workflow:test/);
  f.env.VALIDATE_EXIT = "9";
  assert.equal(run(".claude/skills/evaluate/SKILL.md").status, 9);
});
test("기본 스킬 gate는 삭제된 검증기 경로도 검사한다", (t) => {
  const f = fixture(t),
    commands = fakePnpm(f);
  fs.unlinkSync(path.join(f.dir, "scripts/codex/validate-skills.mjs"));
  const r = f.run(["bash", "scripts/codex/skills-gate.sh"]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(commands(), /codex:skills:validate/);
  assert.match(commands(), /codex:skills:test/);
});
test("snapshot은 현행 권한과 관련 경로만 짧게 안내한다", (t) => {
  const f = fixture(t);
  fs.mkdirSync(path.join(f.dir, "packages/shared/src/catalog/runtime"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(f.dir, "packages/shared/src/catalog/runtime/domBinding.tsx"),
    "export {};\n",
  );
  const r = f.run(["bash", "scripts/codex/context-snapshot.sh"]);
  assert.equal(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /legacy \.claude|Default git flow/);
  assert.match(r.stdout, /명시.*요청/);
  assert.match(r.stdout, /domain-rac-composition\.md/);
  assert.ok(r.stdout.split("\n").length < 60);
});
