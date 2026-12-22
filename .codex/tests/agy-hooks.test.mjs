import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const hooksDir = join(root, ".agents/hooks");
const config = JSON.parse(
  readFileSync(join(root, ".agents/hooks.json"), "utf8"),
);

function runHook(scriptName, payload, cwd = root, extraEnv = {}) {
  return spawnSync("bash", [join(hooksDir, scriptName)], {
    cwd,
    encoding: "utf8",
    input: JSON.stringify(payload),
    env: { ...process.env, ...extraEnv },
  });
}

test(".agents/hooks.json의 모든 핸들러가 실행 가능한 로컬 스크립트를 가리킨다", () => {
  const entries = Object.entries(config);
  assert.ok(entries.length >= 4);
  for (const [name, spec] of entries) {
    assert.ok(typeof spec === "object" && spec !== null, `${name} object`);
    for (const [event, groups] of Object.entries(spec)) {
      if (event === "enabled") continue;
      assert.ok(Array.isArray(groups), `${name}.${event} array`);
      const handlers =
        event === "PreToolUse" || event === "PostToolUse"
          ? groups.flatMap((g) => g.hooks || [])
          : groups;
      for (const handler of handlers) {
        assert.equal(handler.type, "command");
        assert.match(handler.command, /^\.\/hooks\/[A-Za-z0-9_.-]+\.sh$/);
        const target = join(root, ".agents", handler.command.slice(2));
        assert.ok((statSync(target).mode & 0o111) !== 0, `${target} +x`);
      }
    }
  }
});

test("protect-files.sh는 보호 파일 편집을 deny하고 일반 파일은 통과시킨다", () => {
  const blocked = runHook("protect-files.sh", {
    cwd: root,
    toolCall: { name: "write_file", args: { Path: join(root, ".env.local") } },
  });
  assert.equal(blocked.status, 0, blocked.stderr);
  const parsed = JSON.parse(blocked.stdout);
  assert.equal(parsed.decision, "deny");
  assert.match(parsed.reason, /보호 파일 수정 차단/);

  const allowed = runHook("protect-files.sh", {
    cwd: root,
    toolCall: {
      name: "edit_file",
      args: { Path: join(root, "docs/example.md") },
    },
  });
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.equal(allowed.stdout, "");
});

test("derived-adr-block.sh는 요청 없는 신규 ADR 생성만 ask한다", () => {
  const askRes = runHook("derived-adr-block.sh", {
    cwd: root,
    lastUserInput: "상태 버그 수정해줘",
    toolCall: {
      name: "write_file",
      args: { Path: join(root, "docs/adr/999-unrequested.md") },
    },
  });
  assert.equal(askRes.status, 0, askRes.stderr);
  assert.equal(JSON.parse(askRes.stdout).decision, "ask");

  const okRes = runHook("derived-adr-block.sh", {
    cwd: root,
    lastUserInput: "/create-adr 로 ADR-999 작성해줘",
    toolCall: {
      name: "write_file",
      args: { Path: join(root, "docs/adr/999-requested.md") },
    },
  });
  assert.equal(okRes.status, 0, okRes.stderr);
  assert.equal(okRes.stdout, "");
});

test("git-guard.sh는 금지 어휘 deny, 미요청 branch ask, 타 세션 변경 포함 전체 스테이징 ask를 수행한다", () => {
  const vocab = runHook("git-guard.sh", {
    cwd: root,
    lastUserInput: "커밋해줘",
    toolCall: {
      name: "run_command",
      args: { CommandLine: 'git commit -m "feat: catalog 발효"' },
    },
  });
  assert.equal(vocab.status, 0, vocab.stderr);
  assert.equal(JSON.parse(vocab.stdout).decision, "deny");

  const branchAsk = runHook("git-guard.sh", {
    cwd: root,
    lastUserInput: "변경 확인해줘",
    toolCall: {
      name: "run_command",
      args: { CommandLine: "git checkout -b feat/test" },
    },
  });
  assert.equal(branchAsk.status, 0, branchAsk.stderr);
  assert.equal(JSON.parse(branchAsk.stdout).decision, "ask");

  const branchOk = runHook("git-guard.sh", {
    cwd: root,
    lastUserInput: "새 branch 분기해서 작업해줘",
    toolCall: {
      name: "run_command",
      args: { CommandLine: "git checkout -b feat/test" },
    },
  });
  assert.equal(branchOk.status, 0, branchOk.stderr);
  assert.equal(branchOk.stdout, "");

  // 판정은 Claude hook 과 같은 scripts/git-policy.sh — worktree 의 main 통합은 통과, 이어 붙인 PR 생성은 ask
  for (const [CommandLine, decision] of [
    ["git push origin HEAD:main", undefined],
    ["git push origin main && gh pr create --fill", "ask"],
    ["git push --set-upstream origin feat/x", "ask"],
  ]) {
    const result = runHook("git-guard.sh", {
      cwd: root,
      lastUserInput: "변경 확인해줘",
      toolCall: { name: "run_command", args: { CommandLine } },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout ? JSON.parse(result.stdout).decision : undefined,
      decision,
      CommandLine,
    );
  }

  const fixture = mkdtempSync(join(tmpdir(), "agy-git-guard-"));
  try {
    spawnSync("git", ["init"], { cwd: fixture });
    spawnSync("git", ["config", "user.email", "test@example.com"], {
      cwd: fixture,
    });
    spawnSync("git", ["config", "user.name", "Test"], { cwd: fixture });
    writeFileSync(join(fixture, ".gitignore"), ".agent/session-edits/\n");
    writeFileSync(join(fixture, "a.txt"), "a\n");
    spawnSync("git", ["add", ".gitignore", "a.txt"], { cwd: fixture });
    spawnSync("git", ["commit", "-m", "init"], { cwd: fixture });
    writeFileSync(join(fixture, "mine.txt"), "1\n");
    writeFileSync(join(fixture, "foreign.txt"), "2\n");
    mkdirSync(join(fixture, ".agent/session-edits"), { recursive: true });
    writeFileSync(
      join(fixture, ".agent/session-edits/conv-1.txt"),
      "mine.txt\n",
    );

    const addAllForeign = runHook(
      "git-guard.sh",
      {
        cwd: fixture,
        conversationId: "conv-1",
        lastUserInput: "커밋해줘",
        toolCall: { name: "run_command", args: { CommandLine: "git add -A" } },
      },
      fixture,
    );
    assert.equal(addAllForeign.status, 0, addAllForeign.stderr);
    const addParsed = JSON.parse(addAllForeign.stdout);
    assert.equal(addParsed.decision, "ask");
    assert.match(addParsed.reason, /foreign\.txt/);

    writeFileSync(
      join(fixture, ".agent/session-edits/conv-1.txt"),
      "mine.txt\nforeign.txt\n",
    );
    const addAllMine = runHook(
      "git-guard.sh",
      {
        cwd: fixture,
        conversationId: "conv-1",
        lastUserInput: "커밋해줘",
        toolCall: { name: "run_command", args: { CommandLine: "git add -A" } },
      },
      fixture,
    );
    assert.equal(addAllMine.status, 0, addAllMine.stderr);
    assert.equal(addAllMine.stdout, "");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("post-edit.sh는 세션 편집을 기록하고 일반 파일만 로컬 prettier로 포맷한다", () => {
  const fixture = mkdtempSync(join(tmpdir(), "agy-post-edit-"));
  try {
    mkdirSync(join(fixture, "node_modules/.bin"), { recursive: true });
    writeFileSync(
      join(fixture, "node_modules/.bin/prettier"),
      '#!/bin/sh\nfor last; do true; done\necho "formatted" > "$last.fmt"\n',
      { mode: 0o755 },
    );
    writeFileSync(join(fixture, "note.md"), "# hi\n");
    symlinkSync("note.md", join(fixture, "link.md"));

    const res1 = runHook(
      "post-edit.sh",
      {
        cwd: fixture,
        conversationId: "conv-2",
        toolCall: {
          name: "write_file",
          args: { Path: join(fixture, "note.md") },
        },
      },
      fixture,
    );
    assert.equal(res1.status, 0, res1.stderr);
    assert.equal(res1.stdout, "");
    assert.equal(
      readFileSync(join(fixture, ".agent/session-edits/conv-2.txt"), "utf8"),
      "note.md\n",
    );
    assert.equal(
      readFileSync(join(fixture, "note.md.fmt"), "utf8"),
      "formatted\n",
    );

    const res2 = runHook(
      "post-edit.sh",
      {
        cwd: fixture,
        conversationId: "conv-2",
        toolCall: {
          name: "edit_file",
          args: { Path: join(fixture, "link.md") },
        },
      },
      fixture,
    );
    assert.equal(res2.status, 0, res2.stderr);
    assert.throws(() => readFileSync(join(fixture, "link.md.fmt"), "utf8"));
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});

test("stop-gate.sh는 이 세션이 편집한 dirty TS가 실패할 때만 continue를 반환한다", () => {
  const fixture = mkdtempSync(join(tmpdir(), "agy-stop-gate-"));
  try {
    spawnSync("git", ["init"], { cwd: fixture });
    spawnSync("git", ["config", "user.email", "test@example.com"], {
      cwd: fixture,
    });
    spawnSync("git", ["config", "user.name", "Test"], { cwd: fixture });
    writeFileSync(join(fixture, "init.txt"), "ok\n");
    spawnSync("git", ["add", "init.txt"], { cwd: fixture });
    spawnSync("git", ["commit", "-m", "init"], { cwd: fixture });

    mkdirSync(join(fixture, "bin"), { recursive: true });
    writeFileSync(
      join(fixture, "bin/pnpm"),
      '#!/bin/sh\necho "pnpm-args: $*" >&2\nexit 1\n',
      { mode: 0o755 },
    );
    for (const name of ["p", "q"]) {
      mkdirSync(join(fixture, `packages/${name}/src`), { recursive: true });
      writeFileSync(
        join(fixture, `packages/${name}/package.json`),
        JSON.stringify({
          name: `gate-${name}`,
          scripts: { "type-check": "tsc" },
        }),
      );
    }

    writeFileSync(
      join(fixture, "packages/q/src/other.ts"),
      "export const x = 1;\n",
    );
    mkdirSync(join(fixture, ".agent/session-edits"), { recursive: true });
    writeFileSync(
      join(fixture, ".agent/session-edits/conv-3.txt"),
      "README.md\n",
    );
    writeFileSync(join(fixture, "README.md"), "# doc\n");

    const envWithFakePnpm = {
      PATH: `${join(fixture, "bin")}:${process.env.PATH}`,
    };

    const docsOnly = runHook(
      "stop-gate.sh",
      {
        cwd: fixture,
        conversationId: "conv-3",
        terminationReason: "NO_TOOL_CALL",
        executionNum: 0,
      },
      fixture,
      envWithFakePnpm,
    );
    assert.equal(docsOnly.status, 0, docsOnly.stderr);
    assert.equal(docsOnly.stdout, "");

    writeFileSync(
      join(fixture, "packages/p/src/mine.ts"),
      "export const y: number = 'bad';\n",
    );
    writeFileSync(
      join(fixture, ".agent/session-edits/conv-3.txt"),
      "packages/p/src/mine.ts\n",
    );
    const tsFail = runHook(
      "stop-gate.sh",
      {
        cwd: fixture,
        conversationId: "conv-3",
        terminationReason: "NO_TOOL_CALL",
        executionNum: 0,
      },
      fixture,
      envWithFakePnpm,
    );
    assert.equal(tsFail.status, 0, tsFail.stderr);
    const parsed = JSON.parse(tsFail.stdout);
    assert.equal(parsed.decision, "continue");
    assert.match(parsed.reason, /type-check 실패/);
    assert.match(
      parsed.reason,
      /pnpm-args: --filter gate-p run type-check$/,
      "이 세션이 고친 패키지만 검사한다",
    );

    const canceled = runHook(
      "stop-gate.sh",
      {
        cwd: fixture,
        conversationId: "conv-3",
        terminationReason: "USER_CANCELED",
        executionNum: 0,
      },
      fixture,
      envWithFakePnpm,
    );
    assert.equal(canceled.status, 0, canceled.stderr);
    assert.equal(canceled.stdout, "");
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
