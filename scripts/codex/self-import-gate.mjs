#!/usr/bin/env node
// Codex gate: 패키지 안의 소스가 자기 패키지 이름 (`@composition/shared` · `@composition/shared/...`) 으로
// 자기 자신을 import 하지 않는다 — 내부 파일은 상대 경로로 가져온다.
//
// Why: `packages/shared/src/catalog/runtime/*` 가 barrel `@composition/shared` 를 import 해서
// `index.ts → catalog → … → dataBinding → index.ts` 15 파일 순환이 생겼다 (2026-12-06 Archify Code Analysis).
// barrel 은 `./catalog` 를 `./collections` · `./state` · `./theme` 보다 먼저 평가하므로, 이런 파일의
// 모듈 최상위에서 뒤쪽 묶음의 const 를 읽으면 dev (브라우저 ESM) 는 TDZ 오류, prod (Rollup 이 var 로 바꿈)
// 는 조용한 undefined 가 된다. 상대 경로로 선언 파일을 직접 가리키면 barrel 을 거치는 순환이 생기지 않는다.
//
// 대상: workspace 패키지 (packages/* · apps/*) 의 src 아래 테스트가 아닌 .ts · .tsx. 정적 import · re-export ·
// 동적 import() · import("…") 타입 쿼리를 본다. 주석 안의 문자열은 보지 않는다.
// 테스트 (`__tests__` · `*.test.*` · `*.spec.*`) 는 공개 API 를 쓰는 소비자라 제외한다.
//
// usage: node scripts/codex/self-import-gate.mjs [--root <repo-root>]
// 종료 코드: 0 — PASS · 1 — 자기 import 발견 (병합 차단)

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const scriptRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const rootArg = process.argv.indexOf("--root");
const rootValue = rootArg > -1 ? process.argv[rootArg + 1] : undefined;
if (rootArg > -1 && (!rootValue || rootValue.startsWith("--"))) {
  console.error("[codex:self-import] FAIL — --root 에 경로가 없다");
  process.exit(2);
}
const root = rootValue ? path.resolve(rootValue) : scriptRoot;
if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
  console.error(`[codex:self-import] FAIL — 저장소 루트가 없다: ${root}`);
  process.exit(2);
}
const ts = createRequire(path.join(scriptRoot, "packages/shared/package.json"))(
  "typescript",
);

const TEST_PATH = /(^|\/)__tests__\/|\.(test|spec)\.[cm]?tsx?$/;
const SOURCE = /\.(ts|tsx|mts|cts)$/;

function walk(dir, out) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      ent.name === "node_modules" ||
      ent.name === "dist" ||
      ent.name.startsWith(".")
    )
      continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (SOURCE.test(ent.name) && !ent.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

const packages = [];
for (const group of ["packages", "apps"]) {
  const base = path.join(root, group);
  if (!fs.existsSync(base)) continue;
  for (const ent of fs.readdirSync(base, { withFileTypes: true })) {
    const manifest = path.join(base, ent.name, "package.json");
    const src = path.join(base, ent.name, "src");
    if (!ent.isDirectory() || !fs.existsSync(manifest) || !fs.existsSync(src))
      continue;
    const name = JSON.parse(fs.readFileSync(manifest, "utf8")).name;
    if (name) packages.push({ name, src });
  }
}

const violations = [];
let scanned = 0;
for (const { name, src } of packages) {
  const isSelf = (spec) => spec === name || spec.startsWith(name + "/");
  for (const file of walk(src, [])) {
    const rel = path.relative(root, file).split(path.sep).join("/");
    if (TEST_PATH.test(rel)) continue;
    scanned++;
    const text = fs.readFileSync(file, "utf8");
    if (!text.includes(name)) continue;
    const sf = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );
    const report = (node, spec) => {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      violations.push(`${rel}:${line + 1}  "${spec}"`);
    };
    const visit = (n) => {
      if (
        (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
        n.moduleSpecifier &&
        ts.isStringLiteral(n.moduleSpecifier) &&
        isSelf(n.moduleSpecifier.text)
      ) {
        report(n, n.moduleSpecifier.text);
      } else if (
        ts.isCallExpression(n) &&
        n.expression.kind === ts.SyntaxKind.ImportKeyword &&
        n.arguments[0] &&
        ts.isStringLiteralLike(n.arguments[0]) &&
        isSelf(n.arguments[0].text)
      ) {
        report(n, n.arguments[0].text);
      } else if (
        ts.isImportTypeNode(n) &&
        ts.isLiteralTypeNode(n.argument) &&
        ts.isStringLiteral(n.argument.literal) &&
        isSelf(n.argument.literal.text)
      ) {
        report(n, n.argument.literal.text);
      } else if (
        ts.isImportEqualsDeclaration(n) &&
        ts.isExternalModuleReference(n.moduleReference) &&
        ts.isStringLiteral(n.moduleReference.expression) &&
        isSelf(n.moduleReference.expression.text)
      ) {
        report(n, n.moduleReference.expression.text);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
}

console.log(
  `[codex:self-import] 패키지 ${packages.length} · 소스 ${scanned} 파일 검사`,
);
// 검사한 것이 없으면 PASS 가 아니다 — 잘못된 루트 · 바뀐 저장소 배치를 통과로 숨기지 않는다.
if (packages.length === 0 || scanned === 0) {
  console.error(
    `[codex:self-import] FAIL — 검사 대상이 없다 (패키지 ${packages.length} · 소스 ${scanned}): ${root}`,
  );
  process.exit(2);
}
if (violations.length) {
  console.error(
    `[codex:self-import] FAIL — 패키지 안에서 자기 패키지 이름으로 import ${violations.length} 곳 (상대 경로로 바꾼다):`,
  );
  for (const v of violations) console.error("  " + v);
  process.exit(1);
}
console.log("[codex:self-import] PASS");
