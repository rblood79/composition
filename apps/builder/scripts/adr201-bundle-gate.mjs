#!/usr/bin/env node
/**
 * ADR-201 HC1 번들 판정기 — 202 판정기 (`adr202-bundle-gate.mjs`) 동형에 201 조건을 얹는다
 * (review-adr round 1 h2). 입력은 202 와 같다: adr209-bundle-closure.mjs 산출 4
 * (before/after × builder/preview) + after dist 의 Vite manifest.
 *
 *   node apps/builder/scripts/adr201-bundle-gate.mjs \
 *     --before-builder …/before-builder.json --before-preview …/before-preview.json \
 *     --after-builder …/after-builder.json --after-preview …/after-preview.json \
 *     --manifest …/after-dist/.vite/manifest.json --out …/201-gate.json
 *   node apps/builder/scripts/adr201-bundle-gate.mjs --self-test   # 음성 fixture 4
 *
 * 조건 (ADR-201 HC1 · G3):
 *   ① `@composition/upload` 의 모든 chunk (react entry + 지연 청크) 와 `FileUploadActive` (active 분기,
 *      ADR-201 후속) 가 builder·preview initial closure 밖
 *   ② 등록 8지점 + renderer shell 의 initial Δ 가 201 허용치 안 (Builder ≤ +4,096 · Preview ≤ +3,584 —
 *      2026-09-17 실측 +3,875 / +3,507 을 올림한 값, 등록 구조상 Δ 0 은 불가)
 *   ③ (없음) 절대 상한 · 만료 · 승인 상수는 2026-12-04 에 뺐다 — 사용자 결정 「Builder에 절대 상한 조건
 *      제거해 … Preview 도 절대 상한 제거 해」. 크기는 배포 단계 (`deploy.yml`) 가 기록만 한다.
 *   ④ 202 lazy 조건 (AIPanel · runCommand) 보존 · before/after 각각 같은 revision
 *   sameLockfile 은 검사하지 않는다 — 201 은 workspace package 를 추가하므로 lockfile 이 달라지는 것이
 *   정상이다 (대신 lockfile diff 가 upload-engine 항목뿐임을 통합 세션이 `git diff pnpm-lock.yaml` 로 확인).
 */
import { readFileSync, writeFileSync } from "node:fs";

export const BUILDER_DELTA_LIMIT = 4_096;
export const PREVIEW_DELTA_LIMIT = 3_584;
const UPLOAD_ENGINE_KEY = /packages\/upload-engine\/dist\//;
// ADR-201 후속 — FileUpload active 분기 (endpoint 해석 · CSRF · 런타임 행) 도 initial 밖 (lazy chunk)
const UPLOAD_ACTIVE_KEY =
  /packages\/shared\/src\/components\/FileUploadActive(?:\.(?:components|runtime))?\.tsx?$/;
const AI_ENTRY = "src/builder/panels/ai/AIPanel.tsx";
const COMMAND_ENTRY = "src/services/ai/tools/runCommand.ts";

function sameRevision(left, right) {
  const l = [...(left.revision.dirtyFiles ?? [])].sort();
  const r = [...(right.revision.dirtyFiles ?? [])].sort();
  return (
    left.revision.sha === right.revision.sha &&
    (left.revision.dirtyPatchSha256 ?? null) ===
      (right.revision.dirtyPatchSha256 ?? null) &&
    JSON.stringify(l) === JSON.stringify(r)
  );
}

export function judge({
  beforeBuilder,
  beforePreview,
  afterBuilder,
  afterPreview,
  manifest,
}) {
  const initialFiles = new Set([
    ...afterBuilder.initial.js.files,
    ...afterPreview.initial.js.files,
  ]);
  const chunkFile = (key) => {
    if (!manifest[key]) throw new Error(`Missing manifest entry: ${key}`);
    return manifest[key].file;
  };
  const uploadChunks = Object.keys(manifest)
    .filter((key) => UPLOAD_ENGINE_KEY.test(key))
    .map((key) => ({ key, file: manifest[key].file }));
  if (uploadChunks.length === 0)
    throw new Error(
      "manifest 에 @composition/upload chunk 가 없다 — 실배선 누락",
    );
  const reactEntry = uploadChunks.find((c) =>
    /\/dist\/react\/index\.js$/.test(c.key),
  );
  if (!reactEntry)
    throw new Error("@composition/upload/react entry chunk 가 없다");
  const before = {
    builder: beforeBuilder.initial.js.gzipBytes,
    preview: beforePreview.initial.js.gzipBytes,
  };
  const after = {
    builder: afterBuilder.initial.js.gzipBytes,
    preview: afterPreview.initial.js.gzipBytes,
  };
  const delta = {
    builder: after.builder - before.builder,
    preview: after.preview - before.preview,
  };
  const activeChunks = Object.keys(manifest)
    .filter((key) => UPLOAD_ACTIVE_KEY.test(key))
    .map((key) => ({ key, file: manifest[key].file }));
  if (activeChunks.length === 0)
    throw new Error(
      "manifest 에 FileUploadActive chunk 가 없다 — active 분기가 정적 import 로 initial 에 편입됐다",
    );
  const checks = {
    beforeSameRevision: sameRevision(beforeBuilder, beforePreview),
    afterSameRevision: sameRevision(afterBuilder, afterPreview),
    uploadEngineLazy: uploadChunks.every((c) => !initialFiles.has(c.file)),
    uploadActiveLazy: activeChunks.every((c) => !initialFiles.has(c.file)),
    builderDelta: delta.builder <= BUILDER_DELTA_LIMIT,
    previewDelta: delta.preview <= PREVIEW_DELTA_LIMIT,
    aiImplementationLazy: !initialFiles.has(chunkFile(AI_ENTRY)),
    commandLazy: !initialFiles.has(chunkFile(COMMAND_ENTRY)),
  };
  return {
    before,
    after,
    delta,
    limits: {
      builderDelta: BUILDER_DELTA_LIMIT,
      previewDelta: PREVIEW_DELTA_LIMIT,
    },
    chunks: {
      uploadEngine: uploadChunks.map((c) => c.file),
      uploadReactEntry: reactEntry.file,
      aiPanel: chunkFile(AI_ENTRY),
      runCommand: chunkFile(COMMAND_ENTRY),
    },
    checks,
    pass: Object.values(checks).every(Boolean),
  };
}

/** 음성 fixture — react entry 가 initial 편입 · FileUploadActive (세 파일) 가 initial 편입 · Builder Δ 초과. 절대 크기는 판정하지 않는다. */
export function selfTest() {
  const revision = { sha: "a", dirtyFiles: [], dirtyPatchSha256: null };
  const closure = (gzipBytes, files) => ({
    revision,
    initial: { js: { gzipBytes, files } },
  });
  const manifest = {
    "../../packages/upload-engine/dist/react/index.js": {
      file: "assets/react-x.js",
    },
    "../../packages/upload-engine/dist/dryRun-x.js": {
      file: "assets/dryRun-x.js",
    },
    "../../packages/shared/src/components/FileUploadActive.ts": {
      file: "assets/FileUploadActive-x.js",
    },
    "../../packages/shared/src/components/FileUploadActive.components.tsx": {
      file: "assets/FileUploadActive-components-x.js",
    },
    "../../packages/shared/src/components/FileUploadActive.runtime.ts": {
      file: "assets/FileUploadActive-runtime-x.js",
    },
    [AI_ENTRY]: { file: "assets/AIPanel-x.js" },
    [COMMAND_ENTRY]: { file: "assets/runCommand-x.js" },
  };
  const initial = ["assets/index-x.js"];
  // (절대 상한이 없다 — 크기가 얼마든 Δ 와 lazy 조건만 본다.)
  const builderAfter = 9_000_000;
  const previewAfter = 9_000_000;
  const builderBefore = builderAfter - 3_875;
  const base = {
    beforeBuilder: closure(builderBefore, initial),
    beforePreview: closure(previewAfter - 3_507, initial),
    afterBuilder: closure(builderAfter, initial),
    afterPreview: closure(previewAfter, initial),
    manifest,
  };
  const results = {
    passes: judge(base).pass === true,
    // 크기가 커도 Δ 가 허용치 안이면 통과한다 (절대 상한 없음)
    hugeBundlePasses:
      judge({
        ...base,
        beforeBuilder: closure(90_000_000, initial),
        afterBuilder: closure(90_000_000, initial),
      }).pass === true,
    reactEntryInInitialFails:
      judge({
        ...base,
        afterBuilder: closure(builderAfter, [...initial, "assets/react-x.js"]),
      }).checks.uploadEngineLazy === false,
    activeInInitialFails:
      judge({
        ...base,
        afterPreview: closure(previewAfter, [
          ...initial,
          "assets/FileUploadActive-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    activeComponentsInInitialFails:
      judge({
        ...base,
        afterBuilder: closure(builderAfter, [
          ...initial,
          "assets/FileUploadActive-components-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    activeRuntimeInInitialFails:
      judge({
        ...base,
        afterPreview: closure(previewAfter, [
          ...initial,
          "assets/FileUploadActive-runtime-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    builderDeltaOverFails:
      judge({
        ...base,
        afterBuilder: closure(builderBefore + BUILDER_DELTA_LIMIT + 1, initial),
      }).checks.builderDelta === false,
  };
  return { results, pass: Object.values(results).every(Boolean) };
}

const isMain =
  process.argv[1] && /adr201-bundle-gate\.mjs$/.test(process.argv[1]);
if (isMain) {
  if (process.argv.includes("--self-test")) {
    const r = selfTest();
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.pass ? 0 : 1);
  }
  const args = Object.fromEntries(
    Array.from({ length: (process.argv.length - 2) / 2 }, (_, i) => [
      process.argv[2 + i * 2].replace(/^--/, ""),
      process.argv[3 + i * 2],
    ]),
  );
  const read = (key) => JSON.parse(readFileSync(args[key], "utf8"));
  const output = judge({
    beforeBuilder: read("before-builder"),
    beforePreview: read("before-preview"),
    afterBuilder: read("after-builder"),
    afterPreview: read("after-preview"),
    manifest: read("manifest"),
  });
  const json = JSON.stringify(output, null, 2);
  if (args.out) writeFileSync(args.out, json);
  console.log(json);
  process.exit(output.pass ? 0 : 1);
}
