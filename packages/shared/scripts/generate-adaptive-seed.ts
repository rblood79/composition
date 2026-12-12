/**
 * ADR-344 — `adaptive-v1` 기본 조합 (기본 tint · Neutral · 팔레트 · 색 델타 · 사용자 원색 없음) 의 생성기 결과 전체.
 *
 *   - 입력: `accentPresets.ts` 의 기본 원색 · `ladderGenerate.ts` 의 `buildThemeColors` (resolver 가 이 조합에서
 *     부르는 것과 같은 입력).
 *   - 출력: `src/catalog/runtime/adaptiveDefaultSeed.generated.ts` — 역할 값 두 벌 · 두 축 사다리 (Accent 16단 ·
 *     Tone 13단, 모드별) · 채움 위 전경. 새 프로젝트의 첫 화면이 생성 모듈을 기다리지 않게 한다 (생성기는 lazy).
 *   - 손으로 고치지 않는다. 생성기나 기본 원색을 바꾸면 다시 만든다 — `adr344Seed.test.ts` 가 막는다.
 *
 * Usage:
 *   pnpm -F @composition/shared generate:adaptive-seed          # 갱신
 *   pnpm -F @composition/shared generate:adaptive-seed --check  # 산출물 ≠ 생성기면 exit 1
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import prettier from "prettier";
import { adaptiveAccentHex } from "../src/catalog/runtime/accentPresets";
import { buildThemeColors } from "../src/catalog/runtime/ladderGenerate";
import { hexToOklch } from "../src/catalog/runtime/oklchToHex";

const here = dirname(fileURLToPath(import.meta.url));
export const ADAPTIVE_SEED_OUT = resolve(
  here,
  "../src/catalog/runtime/adaptiveDefaultSeed.generated.ts",
);

/** resolver 의 기본 조합 입력 — tint `blue` (기본), Tone `neutral`. */
export function defaultAdaptiveColors() {
  const origin = adaptiveAccentHex("blue").toLowerCase();
  const { c, h } = hexToOklch(origin)!;
  return buildThemeColors({ accent: { c, h }, adaptive: { origin } });
}

export async function renderSeed(): Promise<string> {
  const colors = defaultAdaptiveColors();
  const body = `/**
 * 생성 파일 — 손으로 고치지 않는다. \`pnpm -F @composition/shared generate:adaptive-seed\`
 * (\`scripts/generate-adaptive-seed.ts\` · ADR-344). 기본 조합: tint blue (\`${adaptiveAccentHex("blue")}\`) · Neutral.
 */
import type { GeneratedThemeColors } from "./ladderGenerate";

export const ADAPTIVE_DEFAULT_SEED: GeneratedThemeColors = ${JSON.stringify(colors)};
`;
  const config = (await prettier.resolveConfig(ADAPTIVE_SEED_OUT)) ?? {};
  return prettier.format(body, { ...config, filepath: ADAPTIVE_SEED_OUT });
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const next = await renderSeed();
  if (process.argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(ADAPTIVE_SEED_OUT, "utf8");
    } catch {
      /* 없으면 아래에서 실패 */
    }
    if (current !== next) {
      console.error(
        "adaptiveDefaultSeed.generated.ts 가 생성기와 다르다 — pnpm -F @composition/shared generate:adaptive-seed",
      );
      process.exit(1);
    }
  } else {
    writeFileSync(ADAPTIVE_SEED_OUT, next);
    console.log(`wrote ${ADAPTIVE_SEED_OUT}`);
  }
}
