import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { runSkillValidation, validateSkill } from "./validate-skills.mjs";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const base = "name: sample\ndescription: 샘플 스킬";
function fixture(t, frontmatter = base, body = "# 샘플\n") {
  const temp = fs.mkdtempSync(
    path.join(os.tmpdir(), "composition-skill-validator-"),
  );
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const dir = path.join(temp, "sample");
  fs.mkdirSync(dir);
  const file = path.join(dir, "SKILL.md");
  fs.writeFileSync(file, `---\n${frontmatter}\n---\n${body}`);
  return file;
}

test("공용 frontmatter의 boolean 확장·단일 배열 argument-hint·YAML metadata를 보존한다", (t) => {
  const file = fixture(
    t,
    `${base}\nuser-invocable: true\ndisable-model-invocation: false\nargument-hint: [대상 범위]\nallowed-tools: [Read, Bash]\nmetadata:\n  snapshotDate: 2026-06-17`,
  );
  assert.deepEqual(validateSkill(file).errors, []);
});

test("문자열 argument-hint와 여러 줄 description을 허용한다", (t) => {
  const file = fixture(
    t,
    "name: sample\ndescription: >\n  여러 줄\n  설명\nargument-hint: 대상 범위",
  );
  assert.deepEqual(validateSkill(file).errors, []);
});

for (const [label, yaml, expected] of [
  ["잘못된 YAML", `${base}\nbroken: [`, /YAML 파싱 실패/],
  ["중복 YAML 키", `${base}\nname: other`, /YAML 파싱 실패/],
  ["필수 description 없음", "name: sample", /description:/],
  ["빈 description", 'name: sample\ndescription: " "', /description:/],
  ["폴더와 다른 이름", "name: other\ndescription: 설명", /폴더명과 다릅니다/],
  ["배열 name", "name: [sample]\ndescription: 설명", /name:/],
  ["문자열 boolean", `${base}\nuser-invocable: "true"`, /user-invocable:/],
  [
    "객체 argument-hint",
    `${base}\nargument-hint: {target: value}`,
    /argument-hint:/,
  ],
  ["빈 목록 allowed-tools", `${base}\nallowed-tools: []`, /allowed-tools:/],
  ["배열 metadata", `${base}\nmetadata: []`, /metadata:/],
  [
    "알 수 없는 확장",
    `${base}\nuser-invokable: true`,
    /지원하지 않는 frontmatter 필드/,
  ],
]) {
  test(`frontmatter 오류: ${label}`, (t) => {
    assert.match(validateSkill(fixture(t, yaml)).errors.join("\n"), expected);
  });
}

test("frontmatter 없는 문서를 거부한다", (t) => {
  const file = fixture(t);
  fs.writeFileSync(file, "# frontmatter 없음\n");
  assert.match(validateSkill(file).errors.join("\n"), /구분자/);
});

test("닫히지 않은 코드펜스를 거부한다", (t) => {
  assert.match(
    validateSkill(fixture(t, base, "```ts\nconst a = 1;\n")).errors.join("\n"),
    /코드펜스/,
  );
});

test("코드 안의 링크를 무시하고 중첩 코드펜스와 실제 로컬 링크를 검사한다", (t) => {
  const file = fixture(
    t,
    base,
    "````md\n```ts\n[코드](missing.md)\n```\n````\n`[예](missing.md)`\n[실제](target.md#section)\n[참조][target]\n[target]: target.md\n[웹](https://example.com)\n[앵커](#section)\n",
  );
  fs.writeFileSync(path.join(path.dirname(file), "target.md"), "# section");
  assert.deepEqual(validateSkill(file), { file, errors: [], links: 2 });
});

test("깨진 로컬 링크와 잘못된 URL 인코딩을 거부한다", (t) => {
  const result = validateSkill(
    fixture(t, base, "[없음](missing.md)\n[깨짐](bad%ZZ.md)\n"),
  );
  assert.match(result.errors.join("\n"), /로컬 링크 대상 없음/);
  assert.match(result.errors.join("\n"), /인코딩 오류/);
});

test("공백·URL 인코딩을 포함한 로컬 링크를 허용한다", (t) => {
  const file = fixture(
    t,
    base,
    "[공백](<target file.md>)\n[인코딩](target%20file.md)\n",
  );
  fs.writeFileSync(path.join(path.dirname(file), "target file.md"), "# 파일");
  assert.deepEqual(validateSkill(file).errors, []);
});

test("validator CLI가 잘못된 fixture에서 실패 상태를 반환한다", (t) => {
  const file = fixture(t, "name: sample");
  const result = spawnSync(
    process.execPath,
    ["scripts/codex/validate-skills.mjs", file],
    { cwd: repoRoot, encoding: "utf8" },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /description:/);
});

test("실제 공용 스킬 전체를 검증한다", () => {
  const results = runSkillValidation();
  assert.ok(results.length >= 11);
  assert.deepEqual(
    results.flatMap((result) =>
      result.errors.map((error) => `${result.file}: ${error}`),
    ),
    [],
  );
});

function route(prompt, stdin = false) {
  const result = spawnSync(
    "bash",
    ["scripts/codex/route-prompt.sh", ...(stdin ? [] : ["--", prompt])],
    {
      cwd: repoRoot,
      encoding: "utf8",
      input: stdin ? prompt : undefined,
    },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

for (const prompt of [
  "컴포넌트 코드 리뷰해줘",
  "현재 변경 검토해줘",
  "review the implementation",
]) {
  test(`일반 코드 review 라우팅: ${prompt}`, () => {
    const output = route(prompt);
    assert.match(output, /code-review: review/);
    assert.doesNotMatch(output, /review-adr/);
  });
}

test("ADR 리뷰는 review-adr로 분기한다", () => {
  const output = route("ADR-256 문서 리뷰해줘");
  assert.match(output, /review-adr/);
  assert.doesNotMatch(output, /code-review:/);
});

test("위임 관련 요청은 공용 계약으로 안내하고 단순 수정에는 위임 힌트를 붙이지 않는다", () => {
  for (const prompt of ["독립 조사 위임해", "위임 없이 일괄 확인해"]) {
    assert.match(route(prompt), /parallel:.*AGENTS\.md/);
  }
  assert.doesNotMatch(route("설정 설명의 오타를 수정해"), /parallel:/);
});

test("ADR 실행 지시가 dirty 정리나 무승인 push를 유도하지 않는다", () => {
  const output = route("ADR-256 다음 Phase 실행해");
  assert.match(output, /adr-execute:/);
  assert.match(output, /dirty 변경 보존/);
  assert.match(output, /commit\/push는 별도 사용자 요청/);
  assert.doesNotMatch(output, /clean main|push main directly/);
});

test("시각 시안과 승인 후 구현은 요청 단계에 맞게 안내한다", () => {
  const design = route("S2 Select 컴포넌트 시각 설계와 시안만 보여줘");
  assert.match(design, /visual-design: component-design/);
  assert.doesNotMatch(design, /design-handoff:|component:|adr-execute:/);
  for (const prompt of [
    "리뷰 끝난 설계대로 착수해",
    "승인된 패널 시안대로 구현해 주세요",
  ]) {
    const output = route(prompt);
    assert.match(output, /design-handoff:/);
    assert.doesNotMatch(output, /visual-design:|code-review:|adr-execute:/);
  }
});

test("승인된 설계의 검토와 ADR 착수를 구분한다", () => {
  for (const prompt of [
    "승인된 설계로 구현해도 될지 검토만 해줘",
    "승인된 설계서 리뷰만 진행해",
    "ADR-256 착수 전 다음 Phase를 리뷰만 해줘",
    "ADR-256 설계 검토를 진행해",
    "승인된 목업대로 만들어도 될지 의견 줘",
    "승인된 설계를 바탕으로 시안만 만들어줘",
    "새 ADR 문서 만들어줘",
  ]) {
    assert.doesNotMatch(route(prompt), /design-handoff:|adr-execute:/);
  }
  const start = route("리뷰 끝난 ADR-256 착수해");
  assert.match(start, /adr-execute:/);
  assert.doesNotMatch(start, /review-adr|code-review:/);
});

test("상태·선택·레이아웃 입력이 catalog runtime 계약으로 안내된다", () => {
  const output = route("상태 store layout과 selectedElement를 확인해");
  assert.match(output, /workspace.execute/);
  assert.match(output, /CatalogAutosave/);
  assert.match(output, /CatalogSession/);
  assert.match(output, /PersistentLayoutTree/);
  assert.doesNotMatch(
    output,
    /Memory -> Index|layoutVersion|readImmediateSelectionSnapshot|apply\*FromSelection|apply\*Explicit/,
  );
});

test("RAC slot·showWhen와 실제 Builder 확인은 공통 계약·evaluate로 안내된다", () => {
  const output = route(
    "RAC slot showWhen 변경을 실제 builder에서 브라우저 검증해",
    true,
  );
  assert.match(output, /domain-rac-composition.md/);
  assert.match(output, /live-evaluate: evaluate/);
});

test("라우터는 자동 UserPromptSubmit hook에 연결하지 않는다", () => {
  const config = JSON.parse(
    fs.readFileSync(path.join(repoRoot, ".codex/hooks.json"), "utf8"),
  );
  assert.equal(Object.hasOwn(config.hooks, "UserPromptSubmit"), false);
});

test("catalog 집계가 실제 review·evaluate 힌트를 포함하고 부분 이름·주석은 제외한다", (t) => {
  const gate = fs.readFileSync(
    path.join(repoRoot, "scripts/codex/agent-catalog-gate.sh"),
    "utf8",
  );
  const assignment = gate
    .split("\n")
    .find((line) => line.startsWith("XR_REFS="));
  assert.ok(assignment);
  const file = fixture(t);
  const source = path.join(path.dirname(file), "route.sh");
  function extracted(contents) {
    fs.writeFileSync(source, contents);
    const result = spawnSync(
      "bash",
      ["-c", `${assignment}\nprintf '%s\n' "$XR_REFS"`],
      {
        cwd: repoRoot,
        encoding: "utf8",
        env: { ...process.env, XR: source },
      },
    );
    assert.equal(result.status, 0, result.stderr);
    return new Set(result.stdout.trim().split("\n"));
  }
  const negatives = extracted(
    '# add_hint "review evaluate"\n  add_hint "other: preview review-adr live-evaluate review_helper"\n',
  );
  assert.equal(negatives.has("review"), false);
  assert.equal(negatives.has("evaluate"), false);
  assert.equal(negatives.has("review-adr"), true);
  const actual = extracted(
    fs.readFileSync(
      path.join(repoRoot, "scripts/codex/route-prompt.sh"),
      "utf8",
    ),
  );
  assert.equal(actual.has("review"), true);
  assert.equal(actual.has("evaluate"), true);
});

// 판독 프롬프트 필수 문구 (review-loop-closure.md §4) 는 손으로 복사한 사본이 셋이다 — 정본을
// 고치고 사본을 잊으면 판독자 (Codex · reviewer) 가 옛 종결 기준으로 돈다.
test("판독 필수 문구 사본이 review-loop-closure §4 정본과 어긋나지 않는다", () => {
  const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), "utf8");
  const flat = (text) => text.replace(/\s+/g, " ");
  const rule = read(".claude/rules/review-loop-closure.md");
  const section = rule.split(/^## 4\. [^\n]*\n/m)[1]?.split(/^## /m)[0] ?? "";
  const source = section
    .split("\n")
    .filter((line) => line.startsWith("> "))
    .map((line) => line.slice(2))
    .join(" ")
    .trim();
  assert.ok(source, "review-loop-closure.md §4 의 인용 블록을 찾지 못했다");

  // Codex 판독 프롬프트는 정본 그대로 넣는다.
  assert.ok(
    read("scripts/agent/adr-autorun.sh").includes(source),
    "scripts/agent/adr-autorun.sh 의 판독 프롬프트가 §4 정본과 다르다",
  );

  // skill 본문은 어미 · 줄바꿈이 달라 문장 단위로 대조한다. 문장은 서술어와 마침표까지 적는다 —
  // 「실행자가」 에서 끊으면 「실행자가 하지 않습니다」 로 뒤집어도 통과한다. 정본은 이 네 문장의
  // 이음과 같아야 하므로, 정본 문구를 바꾸면 이 표와 사본을 같이 고친다.
  const closure = "([판독 루프 종결](../../rules/review-loop-closure.md)).";
  const sentences = [
    ["merge 를 막을 문제만 나열한다.", "merge 를 막을 문제만 이슈로 올립니다."],
    [
      "각 문제에 파일·라인, 왜 틀렸는지, 실패를 보이는 방법 (입력·상태 → 잘못된 결과) 을 적는다.",
      "각 이슈에 파일·라인, 왜 틀렸는지, 실패를 보이는 방법 (입력·상태 → 잘못된 결과) 을 적습니다.",
    ],
    [
      "production 재현 시나리오가 없는 커버리지 지적은 LOW deferred 로 분류하고 라운드 재개 사유로 삼지 않는다.",
      "production 재현 시나리오가 없는 커버리지 지적은 LOW deferred 로 분류하고 라운드 재개 사유로 삼지 않습니다.",
    ],
    [
      "phase · 후속 항목의 닫힘 판정은 실행자가 한다.",
      `phase · 후속 항목의 닫힘 판정은 실행자가 합니다 ${closure}`,
    ],
  ];
  assert.equal(
    source,
    sentences.map(([plain]) => plain).join(" "),
    "§4 정본이 대조 표의 네 문장과 다르다",
  );
  for (const rel of [
    ".claude/skills/review/SKILL.md",
    ".claude/skills/review-adr/SKILL.md",
  ]) {
    const body = flat(read(rel));
    for (const [, polite] of sentences) {
      assert.ok(body.includes(polite), `${rel} 에 필수 문장이 없다: ${polite}`);
    }
  }
});
