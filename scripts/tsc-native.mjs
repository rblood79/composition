#!/usr/bin/env node
// tsc-native.mjs — `pnpm type-check` 의 컴파일러. TypeScript 7 (Go 네이티브, 병렬 검사) 을
// 증분 모드로 돌린다.
//
//   node ../../scripts/tsc-native.mjs [-p <tsconfig>] [tsc 인자 …]
//
// - 컴파일러: 루트 devDependency `typescript-native` (= `npm:typescript@7.x`). 라이브러리
//   `typescript` 5.9 는 그대로 둔다 — static test · 스크립트 · typescript-eslint 가 쓰는 컴파일러
//   API 가 7 에는 없다.
// - 증분: `--incremental` + 패키지의 `node_modules/.tmp/<tsconfig 이름>.native.tsbuildinfo`. 바뀐 파일과
//   그 영향만 다시 검사한다.
// - 2026-12-02 실측 (4 core 컨테이너, apps/builder tsconfig.app.json): 5.9 전체 62 s · 7 전체 13 s ·
//   7 증분 (파일 하나 편집 뒤) 2.8 s.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));
const tscBin = join(
  dirname(require.resolve("typescript-native/package.json")),
  "bin",
  "tsc",
);

const args = process.argv.slice(2);
const projectAt = args.findIndex((a) => a === "-p" || a === "--project");
const project = projectAt >= 0 ? args[projectAt + 1] : "tsconfig.json";

// 기록 파일은 늘 따로 둔다 — tsconfig 의 `tsBuildInfoFile` 은 `tsc -b` (5.9, 빌드) 가 쓰고 두 판의
// 형식이 달라 같이 쓰면 서로 덮어 매번 처음부터 검사한다.
const extra = args.includes("--tsBuildInfoFile")
  ? ["--incremental"]
  : [
      "--incremental",
      "--tsBuildInfoFile",
      join(
        "node_modules",
        ".tmp",
        `${basename(project, ".json")}.native.tsbuildinfo`,
      ),
    ];

const result = spawnSync(process.execPath, [tscBin, ...args, ...extra], {
  stdio: "inherit",
});
process.exit(result.status ?? 1);
