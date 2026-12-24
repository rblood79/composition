import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // 무작위 · 전수 검사 (차트 무작위 4,000 묶음 · 명령 500 개 + undo) 는 4 core 컨테이너에서 한 건에
    // 4 ~ 12 s 다 — vitest 기본 5 s 로는 부하에 따라 시간 초과가 난다 (2026-12-03 실측, builder 와 같은 값).
    testTimeout: 30_000,
    setupFiles: ["./vitest.setup.ts"],
    include: [
      "__tests__/**/*.test.ts",
      "__tests__/**/*.test.tsx",
      "src/**/__tests__/**/*.test.ts",
      "src/**/__tests__/**/*.test.tsx",
    ],
  },
});
