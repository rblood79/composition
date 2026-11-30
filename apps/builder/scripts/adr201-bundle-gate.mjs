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
 *   ③ 절대 상한 = ADR-201 initial 상한 재승인 절의 현재 값 (아래 상수 — 값마다 승인 출처를 적었다),
 *      만료 2026-12-25 (2026-11-15 사용자 연장 승인 — 값 무변경). `APPROVED` 는 사용자 재승인
 *      기록 (2026-09-25 true) — 실행자가 임의로 켜지 않는다.
 *   ④ 202 lazy 조건 (AIPanel · runCommand) 보존 · before/after 각각 같은 revision
 *   sameLockfile 은 검사하지 않는다 — 201 은 workspace package 를 추가하므로 lockfile 이 달라지는 것이
 *   정상이다 (대신 lockfile diff 가 upload-engine 항목뿐임을 통합 세션이 `git diff pnpm-lock.yaml` 로 확인).
 */
import { readFileSync, writeFileSync } from "node:fs";

export const APPROVED = true; // 2026-11-03 사용자 재승인 (ADR-300 Phase 3 「상한 재 승인 필요시 승인한다」 → Builder 1,414,000 · ADR-299 결정 5 의 1,410,000 대체) — ADR-201 §initial 번들 상한 재승인 절
export const BUILDER_CEILING = 1_705_000; // 2026-12-01 사용자 재승인 (Chart reaviz 새 종류 보고 뒤 「번들 상한 올려 재승인」 — c25d3889f 가 이미 1,701,109 B 로 14,109 B 초과 + reaviz 묶음 1 ~ 3 의 +1,907 (1,703,016 B) + Map 첫 화면 몫) — 1,687,000 대체. 그 전: 2026-11-29 사용자 재승인 (ADR-326 Phase 5 닫힘 보고 뒤 「+5,000 → 1,687,000」 — Phase 5 가 1,683,955 B 로 1,955 B 초과 + Phase 6 몫) — 1,682,000 대체. 그 전: 2026-11-28 사용자 재승인 (ADR-326 행 그리기 시제품 보고 뒤 「+5,000 → 1,682,000」 — 시제품이 1,677,148 B 로 148 B 초과 + ADR-326 Phase 3 ~ 6 몫) — 1,677,000 대체. 그 전: 2026-11-28 사용자 승인 합산 (「권장대로」 — ADR-326 결정 1 의 1,672,000 (= 기준선 1,668,315 + 3,685) 에 ADR-323 결정 9 몫 +5,000 (사용자 승인 2026-11-27, 같은 기준선 `90b35a386` 1,668,315 B) — 두 ADR 이 같은 기준선에서 각자 몫을 잡아 병렬로 올렸다) — 1,672,000 대체. 그 전: 2026-11-28 사용자 재승인 (ADR-326 결정 1 「1,672,000 재승인」 — `90b35a386` 이 이미 1,668,315 B 로 315 B 초과 + ADR-326 몫 약 +3,000) — 1,668,000 대체. 그 전: 2026-11-27 넷째 사용자 재승인 (ADR-322 Phase 3 보고 뒤 「몫 +6,000 · 상한 1,668,000」 — Phase 1 ~ 3 합계 +3,296 B 가 권고 몫 +3,000 을 넘고 Phase 4 ~ 6 몫까지) — 같은 날 1,665,000 대체. 그 전: 2026-11-27 셋째 사용자 재승인 (ADR-322 결정 8 「상한 +3,000 재승인」 — Phase 0 기준선 1,661,018 B 의 여유 982 B 가 권고 몫 +3,000 보다 작다) — 같은 날 1,662,000 대체. 그 전: 2026-11-27 사용자 재승인 (ADR-320 Phase 5 보고 뒤 「+2,000 → 1,662,000」: Phase 5 의 첫 화면 몫 ≈ +770 B 가 ADR-321 Phase 5 뒤 남은 70 B 를 넘는다 · Phase 6 몫 포함) — 같은 날 1,660,000 (ADR-320 결정 10 · ADR-321 결정 8) 대체
export const PREVIEW_CEILING = 327_000; // 2026-11-08 사용자 재승인 (ADR-303 결정 6 b 「+2 KB 재승인」 — 302 로 Preview 여유 소진)
export const CEILING_EXPIRES = "2026-12-25"; // 2026-11-15 사용자 연장 승인 「번들 상한 만료 연장 승인한다」 (ADR-306 재대조 m3) — 11-25 대체, 값 무변경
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
  approved = APPROVED,
  today = new Date().toISOString().slice(0, 10),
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
    builderAbsolute: after.builder <= BUILDER_CEILING,
    previewAbsolute: after.preview <= PREVIEW_CEILING,
    budgetCurrent: today <= CEILING_EXPIRES,
    ceilingApproved: approved,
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
      builderCeiling: BUILDER_CEILING,
      previewCeiling: PREVIEW_CEILING,
      expires: CEILING_EXPIRES,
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

/** 음성 fixture 5 — ① 미승인 ② react entry 가 initial 편입 ③ FileUploadActive 가 initial 편입 ④ Builder Δ 초과 ⑤ 만료 */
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
  // 상한 · 만료는 상수에서 — 재승인으로 값이 바뀌어도 음성 fixture 가 같은 경계를 본다.
  const builderAfter = BUILDER_CEILING - 1_000;
  const previewAfter = PREVIEW_CEILING - 1_000;
  const builderBefore = builderAfter - 3_875;
  const dayAfterExpiry = new Date(`${CEILING_EXPIRES}T00:00:00Z`);
  dayAfterExpiry.setUTCDate(dayAfterExpiry.getUTCDate() + 1);
  const base = {
    beforeBuilder: closure(builderBefore, initial),
    beforePreview: closure(previewAfter - 3_507, initial),
    afterBuilder: closure(builderAfter, initial),
    afterPreview: closure(previewAfter, initial),
    manifest,
    today: CEILING_EXPIRES,
  };
  const results = {
    approvedPasses: judge({ ...base, approved: true }).pass === true,
    unapprovedFails: judge({ ...base, approved: false }).pass === false,
    reactEntryInInitialFails:
      judge({
        ...base,
        approved: true,
        afterBuilder: closure(builderAfter, [...initial, "assets/react-x.js"]),
      }).checks.uploadEngineLazy === false,
    activeInInitialFails:
      judge({
        ...base,
        approved: true,
        afterPreview: closure(previewAfter, [
          ...initial,
          "assets/FileUploadActive-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    activeComponentsInInitialFails:
      judge({
        ...base,
        approved: true,
        afterBuilder: closure(builderAfter, [
          ...initial,
          "assets/FileUploadActive-components-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    activeRuntimeInInitialFails:
      judge({
        ...base,
        approved: true,
        afterPreview: closure(previewAfter, [
          ...initial,
          "assets/FileUploadActive-runtime-x.js",
        ]),
      }).checks.uploadActiveLazy === false,
    builderDeltaOverFails:
      judge({
        ...base,
        approved: true,
        afterBuilder: closure(builderBefore + BUILDER_DELTA_LIMIT + 1, initial),
      }).checks.builderDelta === false,
    expiredFails:
      judge({
        ...base,
        approved: true,
        today: dayAfterExpiry.toISOString().slice(0, 10),
      }).checks.budgetCurrent === false,
    // 새 상한 (낮춘 값) 을 넘으면 막는다
    builderAbsoluteOverFails:
      judge({
        ...base,
        approved: true,
        beforeBuilder: closure(BUILDER_CEILING - 2_000, initial),
        afterBuilder: closure(BUILDER_CEILING + 1, initial),
      }).checks.builderAbsolute === false,
    previewAbsoluteOverFails:
      judge({
        ...base,
        approved: true,
        beforePreview: closure(PREVIEW_CEILING - 2_000, initial),
        afterPreview: closure(PREVIEW_CEILING + 1, initial),
      }).checks.previewAbsolute === false,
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
