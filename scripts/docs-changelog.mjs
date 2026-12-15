#!/usr/bin/env node
// pnpm docs:changelog — docs/changelog/ 의 항목 조각을 날짜 내림차순으로 이어 출력한다.
//
//   pnpm docs:changelog                      전체
//   pnpm docs:changelog --since 2026-12-20   그 날짜부터 (포함)
//   pnpm docs:changelog -n 5                 최신 5 항목
//   pnpm docs:changelog --check              조각 이름 · 첫 줄 형식 검사 (어긋나면 exit 1)
//
// Why (2026-12-15): docs/CHANGELOG.md 는 새 항목을 파일 맨 위에 끼워 넣는 구조라 병렬 세션의 rebase 가
//   같은 줄에서 충돌했다 (11-15 이후 706 커밋 중 58% 가 이 파일을 고쳤다). 항목마다 파일 하나면 두
//   세션이 같은 줄에 쓰지 않는다. docs/CHANGELOG.md 는 2026-12-15 까지의 보관본이다 — 이 명령은 읽지 않는다.
//
// 조각 계약 (정본 .claude/rules/changelog.md §3):
//   파일 이름  YYYY-MM-DD-<slug>.md   (slug = 영문 소문자 · 숫자 · 하이픈)
//   첫 줄      ## [제목] - YYYY-MM-DD  (날짜는 파일 이름과 같다)
//   `## ` 제목은 그 한 줄뿐이다 (항목당 파일 하나). README.md 는 형식 설명이라 건너뛴다.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_DIR = path.join(ROOT, "docs/changelog");
const NAME_RE = /^(\d{4}-\d{2}-\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const HEADER_RE = /^## \[.+\] - (\d{4}-\d{2}-\d{2})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDate(text) {
  if (!DATE_RE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

function parseArgs(argv) {
  const options = { check: false, since: null, limit: null, dir: DEFAULT_DIR };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") continue; // pnpm run docs:changelog -- --check
    if (arg === "--check") options.check = true;
    else if (arg === "--since") options.since = argv[(i += 1)] ?? "";
    else if (arg === "-n") options.limit = argv[(i += 1)] ?? "";
    else if (arg === "--dir") options.dir = path.resolve(argv[(i += 1)] ?? "");
    else throw new Error(`알 수 없는 인자: ${arg}`);
  }
  if (options.since !== null && !isCalendarDate(options.since)) {
    throw new Error(`--since 는 YYYY-MM-DD 날짜여야 한다: ${options.since}`);
  }
  if (options.limit !== null) {
    if (!/^[1-9]\d*$/.test(options.limit)) {
      throw new Error(`-n 은 1 이상의 정수여야 한다: ${options.limit}`);
    }
    options.limit = Number(options.limit);
  }
  return options;
}

// 조각 하나의 형식 문제 목록 (없으면 빈 배열)
function problemsOf(name, text) {
  const problems = [];
  const nameMatch = NAME_RE.exec(name);
  if (!nameMatch) {
    problems.push(
      "파일 이름이 YYYY-MM-DD-<slug>.md 가 아니다 (slug = 영문 소문자 · 숫자 · 하이픈)",
    );
  } else if (!isCalendarDate(nameMatch[1])) {
    problems.push(`파일 이름의 날짜가 달력에 없다: ${nameMatch[1]}`);
  }
  const lines = text.split("\n");
  const headerMatch = HEADER_RE.exec(lines[0] ?? "");
  if (!headerMatch) {
    problems.push("첫 줄이 `## [제목] - YYYY-MM-DD` 가 아니다");
  } else if (nameMatch && headerMatch[1] !== nameMatch[1]) {
    problems.push(
      `첫 줄 날짜 ${headerMatch[1]} 가 파일 이름 날짜 ${nameMatch[1]} 와 다르다`,
    );
  }
  // 코드 블록 밖의 `## ` 제목은 첫 줄 하나뿐이어야 한다
  let fenced = false;
  const extra = [];
  lines.forEach((line, index) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    else if (!fenced && index > 0 && /^## /.test(line)) extra.push(index + 1);
  });
  if (extra.length > 0) {
    problems.push(
      `항목 제목 (\`## \`) 이 더 있다 — 줄 ${extra.join(", ")} (항목당 파일 하나)`,
    );
  }
  return problems;
}

function readFragments(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(
      (entry) => entry.name !== "README.md" && !entry.name.startsWith("."),
    )
    .map((entry) => {
      if (!entry.isFile()) {
        return {
          name: entry.name,
          text: "",
          problems: ["파일이 아니다 — 조각은 이 폴더 바로 아래에 둔다"],
        };
      }
      const text = fs.readFileSync(path.join(dir, entry.name), "utf8");
      return { name: entry.name, text, problems: problemsOf(entry.name, text) };
    });
}

// 날짜 내림차순 · 같은 날은 파일 이름 오름차순 (실행마다 같은 순서)
function byDateDescending(a, b) {
  const dateA = a.name.slice(0, 10);
  const dateB = b.name.slice(0, 10);
  if (dateA !== dateB) return dateA < dateB ? 1 : -1;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`[docs:changelog] ${error.message}`);
    console.error(
      "사용: pnpm docs:changelog [--since YYYY-MM-DD] [-n N] [--check]",
    );
    return 2;
  }

  const fragments = readFragments(options.dir);
  const invalid = fragments.filter((fragment) => fragment.problems.length > 0);
  const relativeDir = path.relative(process.cwd(), options.dir) || ".";

  if (options.check) {
    for (const fragment of invalid) {
      for (const problem of fragment.problems) {
        console.error(`${path.join(relativeDir, fragment.name)}: ${problem}`);
      }
    }
    if (invalid.length > 0) {
      console.error(
        `[docs:changelog] 형식이 어긋난 조각 ${invalid.length} / ${fragments.length}`,
      );
      return 1;
    }
    console.log(`[docs:changelog] 조각 ${fragments.length} 개 형식 통과`);
    return 0;
  }

  if (invalid.length > 0) {
    console.error(
      `[docs:changelog] 형식이 어긋난 조각 ${invalid.length} 개는 출력에서 뺐다 — pnpm docs:changelog --check`,
    );
  }
  let selected = fragments
    .filter((fragment) => fragment.problems.length === 0)
    .sort(byDateDescending);
  if (options.since !== null) {
    selected = selected.filter(
      (fragment) => fragment.name.slice(0, 10) >= options.since,
    );
  }
  if (options.limit !== null) selected = selected.slice(0, options.limit);

  if (selected.length === 0) {
    console.error(
      "[docs:changelog] 해당하는 조각이 없다 — 2026-12-15 까지의 항목은 docs/CHANGELOG.md (보관본) 에 있다",
    );
    return 0;
  }
  process.stdout.write(
    `${selected.map((fragment) => fragment.text.trimEnd()).join("\n\n")}\n`,
  );
  return 0;
}

process.exitCode = main();
