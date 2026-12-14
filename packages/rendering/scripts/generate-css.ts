import { format } from "prettier";
/**
 * CSS Generation Script
 *
 * 모든 Component Spec에서 CSS 파일 생성
 *
 * Usage: pnpm generate:css
 */

// ADR-345 Phase 2 · 2b: the sheets are a design system set's (`shared/src/catalog/designSystem/css.ts` —
//   the same path the Builder takes for another set). This script writes the default set's to disk.
import type { ComponentSpec } from "../src/types";
import {
  validateDelegationPrefixes,
  formatViolations,
} from "../src/runtime/validateDelegationPrefixes";
import {
  designSystemCssInputs,
  designSystemGeneratedSheets,
  designSystemThemeSeedCss,
} from "../../shared/src/catalog/designSystem/css";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../shared/src/catalog/designSystem/spectrum2";
import * as fs from "fs/promises";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_DIR = path.join(
  __dirname,
  "../../shared/src/components/styles/generated",
);

const THEME_SEED_PATH = path.join(
  __dirname,
  "../../shared/src/components/styles/theme/generated/theme-seed.generated.css",
);

/**
 * ADR-295 Decision 8 · 9 (R8) — Preview · Publish 기본 시트의 `--catalog-token-*` (기본 한 벌 · 기본 테마의
 * resolver 값, desktop · 터치 두 벌) — `designSystemThemeSeedCss`.
 */
export function themeSeedCss(): string {
  return designSystemThemeSeedCss(SPECTRUM2_DESIGN_SYSTEM);
}

/**
 * ADR-345 — the default design system set's inputs (`designSystem/cssInputs.ts`).
 * Re-exported for the tests and probes that read them through this script.
 */
const INPUTS = designSystemCssInputs(SPECTRUM2_DESIGN_SYSTEM, {
  log: (message) => console.log(message),
});
export const buildVirtualSpecs = () => INPUTS.buildVirtualSpecs();
export const variantPaintCssFor: typeof INPUTS.variantPaintCssFor = (
  specName,
  only,
) => INPUTS.variantPaintCssFor(specName, only);
export const stateStylesCssFor = (specName: string) =>
  INPUTS.stateStylesCssFor(specName);
export const stateOnlySheets = () => INPUTS.stateOnlySheets();

async function writeOrCheck(filePath: string, css: string, label: string) {
  if (process.argv.includes("--check")) {
    if ((await fs.readFile(filePath, "utf8")) !== css)
      throw new Error(`CATALOG_CSS_STALE:${label}`);
  } else await fs.writeFile(filePath, css, "utf8");
}

/**
 * 모든 스펙에서 CSS 파일 생성. Node 전용 — 브라우저 번들(`CSSGenerator`)에 두지 않는다.
 */
async function generateAllCSS(outputDir: string): Promise<void> {
  for (const [name, css] of designSystemGeneratedSheets(
    SPECTRUM2_DESIGN_SYSTEM,
  )) {
    const filePath = path.join(outputDir, `${name}.css`);
    await writeOrCheck(filePath, css, name);
    console.log(
      `${process.argv.includes("--check") ? "Verified" : "Generated"}: ${filePath}`,
    );
  }
}

async function main(): Promise<void> {
  console.log("🔄 Starting CSS generation...\n");

  try {
    // 출력 디렉토리 생성
    await fs.mkdir(OUTPUT_DIR, { recursive: true });

    const specs: ComponentSpec<unknown>[] = buildVirtualSpecs();

    if (specs.length === 0) {
      console.log("\n⚠️  No valid specs found");
      return;
    }

    // ADR-059 v2 Pre-Phase 0-D: delegation prefix SSOT 검증
    const violations = validateDelegationPrefixes(specs);
    if (violations.length > 0) {
      console.error("\n" + formatViolations(violations));
      process.exit(1);
    }
    console.log(`\n✓ Delegation prefix 검증 통과 (${specs.length} specs)`);

    // CSS 생성
    console.log("\n📝 Generating CSS files...\n");
    await generateAllCSS(OUTPUT_DIR);
    await writeOrCheck(
      THEME_SEED_PATH,
      await format(themeSeedCss(), { parser: "css" }),
      "theme-seed",
    );

    console.log(
      `\n✅ Processed ${specs.length} catalog CSS inputs in ${OUTPUT_DIR}`,
    );
  } catch (error) {
    console.error("❌ CSS generation failed:", error);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename)
  void main();
