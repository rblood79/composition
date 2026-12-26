/**
 * Publish 빌드의 family 표본 자리 (`apps/builder/vite.publishFamilySamples.ts` 가 `<family>Samples.ts` 대신 넣는다).
 * 표본은 Builder 가 새 차트를 만들 때만 읽는다 — Publish 는 저장된 행만 그린다.
 */
import type { FamilySamples } from "./samples";

export const SAMPLES: FamilySamples = {
  sample: () => [],
  sampleProps: () => ({}),
};
