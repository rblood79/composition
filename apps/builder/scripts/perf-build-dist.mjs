#!/usr/bin/env node
// perf-build-dist.mjs — perf-baseline `--serve-dist` 용 production harness 빌드.
//
//   pnpm perf:build-dist [-- --out <dir>]   (기본 /private/tmp/perf-baseline-dist)
//
// VITE_COMPOSITION_HARNESS=1 이 Playwright 핸들 (`__COMPOSITION_CATALOG__` · canvas camera) 을
// 남기고, --sourcemap 이 프로필 frame 이름 복원을 받친다 (런타임 코드는 같다). 빌드한 commit 과
// dirty 파일을 `perf-build.json` 에 남긴다 — 측정 결과의 head 는 이 값이다.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const argv = process.argv.slice(2);
const at = argv.indexOf("--out");
const out = resolve(at >= 0 ? argv[at + 1] : "/private/tmp/perf-baseline-dist");
// trimEnd — porcelain 첫 줄의 앞 공백 (작업 트리만 수정) 은 상태 열이라 남긴다.
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trimEnd();
const head = git("rev-parse", "HEAD");
const dirtyFiles = git("status", "--porcelain").split("\n").filter(Boolean);

// builder 의 `build` 스크립트와 같은 두 빌드: Builder · Preview (`vite.config.ts`) 다음에 Publish
// (`vite.publish.config.ts`) 를 그 안의 자기 폴더에 낸다. Publish 는 자기 출력 폴더를 비우므로 앞 빌드의
// 폴더를 그대로 넘기지 않는다.
const vite = (folder, ...args) =>
  execFileSync(
    "pnpm",
    [
      "-F",
      "@composition/builder",
      "exec",
      "vite",
      "build",
      ...args,
      "--sourcemap",
      "--outDir",
      folder,
    ],
    {
      stdio: "inherit",
      env: { ...process.env, VITE_COMPOSITION_HARNESS: "1" },
    },
  );
vite(out, "--emptyOutDir");
vite(join(out, "publish"), "--config", "vite.publish.config.ts");
writeFileSync(
  join(out, "perf-build.json"),
  JSON.stringify(
    { head, dirtyFiles, builtAt: new Date().toISOString() },
    null,
    2,
  ),
);
process.stdout.write(
  `\n[perf-build-dist] ${out} · head ${head.slice(0, 9)}${dirtyFiles.length ? ` · dirty ${dirtyFiles.length} (측정 결과에 기록된다)` : ""}\n`,
);
