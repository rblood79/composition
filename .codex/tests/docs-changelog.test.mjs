// pnpm docs:changelog (scripts/docs-changelog.mjs) 회귀 테스트.
// 조각은 임시 디렉터리에만 만든다 (--dir) — 저장소의 docs/changelog/ 는 건드리지 않는다.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = path.join(root, "scripts/docs-changelog.mjs");

function fixture(t, files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "docs-changelog-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}
function run(dir, ...args) {
  return spawnSync(process.execPath, [script, "--dir", dir, ...args], {
    encoding: "utf8",
  });
}
const entry = (title, date, body = "### Fixed\n\n- 본문\n") =>
  `## [${title}] - ${date}\n\n${body}`;
const titles = (stdout) =>
  stdout
    .split("\n")
    .filter((line) => line.startsWith("## ["))
    .map((line) => line.replace(/^## \[(.+)\] - .*$/, "$1"));

test("조각을 날짜 내림차순 · 같은 날은 파일 이름순으로 잇는다", (t) => {
  const dir = fixture(t, {
    "2026-12-16-b-second.md": entry("나", "2026-12-16"),
    "2026-12-18-latest.md": entry("최신", "2026-12-18"),
    "2026-12-16-a-first.md": entry("가", "2026-12-16"),
    "README.md": "# 형식 설명\n\n## 조각이 아닌 제목\n",
  });
  const result = run(dir);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(titles(result.stdout), ["최신", "가", "나"]);
  assert.doesNotMatch(result.stdout, /형식 설명/);
  // 항목 사이는 빈 줄 하나, 끝은 개행 하나
  assert.match(result.stdout, /- 본문\n\n## \[가\]/);
  assert.ok(result.stdout.endsWith("- 본문\n"));
});

test("--since 는 그 날짜를 포함하고 -n 은 최신부터 센다", (t) => {
  const dir = fixture(t, {
    "2026-12-16-old.md": entry("옛", "2026-12-16"),
    "2026-12-17-mid.md": entry("가운데", "2026-12-17"),
    "2026-12-18-new.md": entry("새", "2026-12-18"),
  });
  assert.deepEqual(titles(run(dir, "--since", "2026-12-17").stdout), [
    "새",
    "가운데",
  ]);
  assert.deepEqual(titles(run(dir, "-n", "1").stdout), ["새"]);
  assert.deepEqual(
    titles(run(dir, "--since", "2026-12-16", "-n", "2").stdout),
    ["새", "가운데"],
  );
});

test("해당 조각이 없으면 출력 없이 보관본 위치를 알린다", (t) => {
  const dir = fixture(t, { "README.md": "# 형식 설명\n" });
  const result = run(dir, "--since", "2027-01-01");
  assert.equal(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /docs\/CHANGELOG\.md/);
});

test("--check 는 README.md 만 있는 폴더와 맞는 조각을 통과시킨다", (t) => {
  const empty = run(fixture(t, { "README.md": "# 형식 설명\n" }), "--check");
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /조각 0 개/);
  const ok = run(
    fixture(t, {
      "2026-12-16-adr-346-phase-1.md": entry("ADR-346 Phase 1", "2026-12-16"),
      // 코드 블록 안의 `## ` 는 항목 제목으로 세지 않는다
      "2026-12-17-with-fence.md": entry(
        "코드 블록",
        "2026-12-17",
        "```markdown\n## [예시] - 2026-01-01\n```\n",
      ),
    }),
    "--check",
  );
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /조각 2 개/);
});

test("--check 는 이름 · 첫 줄 · 날짜 · 항목 수가 어긋나면 exit 1 로 파일마다 알린다", (t) => {
  const cases = {
    "2026-12-16-Upper.md": [entry("대문자", "2026-12-16"), /파일 이름/],
    "note.md": [entry("날짜 없음", "2026-12-16"), /파일 이름/],
    "2026-02-30-no-such-day.md": [entry("없는 날", "2026-02-30"), /달력/],
    "2026-12-16-no-header.md": ["# 제목\n\n본문\n", /첫 줄/],
    "2026-12-16-date-mismatch.md": [
      entry("날짜 다름", "2026-12-17"),
      /파일 이름 날짜/,
    ],
    "2026-12-16-two-entries.md": [
      `${entry("하나", "2026-12-16")}\n${entry("둘", "2026-12-16")}`,
      /항목당 파일 하나/,
    ],
  };
  for (const [name, [text, reason]] of Object.entries(cases)) {
    const result = run(fixture(t, { [name]: text }), "--check");
    assert.equal(result.status, 1, `${name}: ${result.stdout}`);
    assert.match(result.stderr, reason, name);
    assert.ok(result.stderr.includes(name), name);
  }
});

test("형식이 어긋난 조각은 출력에서 빼고 stderr 로 알린다", (t) => {
  const dir = fixture(t, {
    "2026-12-16-good.md": entry("정상", "2026-12-16"),
    "2026-12-17-bad.md": "머리말 없는 글\n",
  });
  const result = run(dir);
  assert.equal(result.status, 0);
  assert.deepEqual(titles(result.stdout), ["정상"]);
  assert.match(result.stderr, /--check/);
});

test("잘못된 인자는 exit 2", (t) => {
  const dir = fixture(t, {});
  assert.equal(run(dir, "--since", "12-16").status, 2);
  assert.equal(run(dir, "-n", "0").status, 2);
  assert.equal(run(dir, "--unknown").status, 2);
});

test("저장소의 docs/changelog/ 는 형식 검사를 통과한다", () => {
  const result = spawnSync(process.execPath, [script, "--check"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
});
