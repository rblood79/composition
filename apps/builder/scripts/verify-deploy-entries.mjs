#!/usr/bin/env node
// verify-deploy-entries.mjs — 배포할 폴더에 진입 파일이 다 있는지 본다. main 배포 (`.github/workflows/deploy.yml`) 와
// 로컬이 같은 스크립트를 부른다 (ADR-356 G2 · R22).
//
//   node apps/builder/scripts/verify-deploy-entries.mjs [apps/builder/dist]
//
// - Builder · Preview · Publish 의 진입 HTML
// - ADR-353 Phase 3 — Publish 가 문서 단위로 받는 정의 자료 (`scope.json`) 가 하나. 없으면 모든 문서가 자료 요청에
//   실패한 뒤 전체 자료로 다시 연다 — 열리긴 하지만 깨진 빌드다.
// - ADR-356 결정 3 — `publish/runtime.json` 이 `publish/` 의 실제 파일과 같다 (누락 · 남는 것 · 크기 · 해시)
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const dist = resolve(process.argv[2] ?? "apps/builder/dist");
const problems = [];
const present = (path) =>
  existsSync(join(dist, path)) && statSync(join(dist, path)).size > 0;

for (const entry of ["index.html", "preview.html", "publish/index.html"])
  if (!present(entry)) problems.push(`배포 진입 파일이 없다: ${entry}`);

const runtime = join(dist, "publish");
const files = existsSync(runtime)
  ? readdirSync(runtime, { recursive: true, withFileTypes: true })
      .filter((item) => item.isFile())
      .map((item) =>
        relative(runtime, join(item.parentPath, item.name)).replaceAll(
          "\\",
          "/",
        ),
      )
  : [];
const scopes = files.filter((path) =>
  /^assets\/definitions-[0-9a-f]+\/scope\.json$/.test(path),
);
if (scopes.length !== 1)
  problems.push(
    `Publish 정의 자료가 하나가 아니다 (publish/assets/definitions-*/scope.json: ${scopes.length})`,
  );

if (!present("publish/runtime.json"))
  problems.push("게시 런타임의 파일 목록이 없다: publish/runtime.json");
else {
  const listed = new Map(
    JSON.parse(readFileSync(join(runtime, "runtime.json"), "utf8")).files.map(
      (file) => [file.path, file],
    ),
  );
  for (const path of files) {
    if (path === "runtime.json") continue;
    const file = listed.get(path);
    listed.delete(path);
    if (!file) {
      problems.push(`runtime.json 에 없는 파일: publish/${path}`);
      continue;
    }
    const bytes = readFileSync(join(runtime, path));
    if (
      bytes.length !== file.bytes ||
      createHash("sha256").update(bytes).digest("hex") !== file.sha256
    )
      problems.push(`runtime.json 과 내용이 다르다: publish/${path}`);
  }
  for (const path of listed.keys())
    problems.push(`runtime.json 에만 있는 파일: publish/${path}`);
}

// (`::error::` — GitHub Actions 가 오류로 표시하는 줄)
for (const problem of problems) console.error(`::error::${problem}`);
if (problems.length) process.exit(1);
console.log(`배포 진입 파일 확인 — ${dist} (게시 런타임 ${files.length} 파일)`);
