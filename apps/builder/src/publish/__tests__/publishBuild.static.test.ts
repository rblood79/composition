/**
 * Publish 는 Builder 와 다른 빌드다 (2026-12-24).
 *
 * 한 빌드의 진입 셋 중 하나였을 때 tree-shaking 이 빌드 전체 기준이라, Builder 만 쓰는 코드 (Skia 그리기 ·
 * CSS 생성기 · RAC drag · virtualizer) 가 Publish 첫 로드에 같이 실렸다 — 실측 1,289 → 1,195 kB gzip,
 * 청크 발견 단계 8 → 3. 진입 HTML (`publish/index.html`) 과 출력 위치 (`dist/publish/index.html` ·
 * `dist/assets`) 는 ADR-305 Decision 6 그대로다.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { UserConfig, UserConfigExport } from "vite";
import builderConfig from "../../../vite.config";
import publishConfig from "../../../vite.publish.config";

const BUILDER = resolve(import.meta.dirname, "../../..");
const BUILD = { command: "build", mode: "production" } as const;

async function resolved(config: UserConfigExport): Promise<UserConfig> {
  return typeof config === "function" ? await config(BUILD) : await config;
}

const inputOf = (config: UserConfig) =>
  config.build?.rolldownOptions?.input as Record<string, string>;

/** 빌드 설정의 청크 묶음 (`output.codeSplitting.groups`) 이름. */
function groupNamesOf(config: UserConfig): string[] {
  const output = config.build?.rolldownOptions?.output;
  const outputs = Array.isArray(output) ? output : output ? [output] : [];
  return outputs.flatMap((item) => {
    const splitting = item.codeSplitting;
    const groups =
      splitting && typeof splitting === "object" ? splitting.groups : [];
    return (groups ?? []).map((group) => String(group.name));
  });
}

describe("Publish 단독 빌드", () => {
  it("Builder 빌드의 진입은 Builder 문서와 Preview 뿐이다", async () => {
    const input = inputOf(await resolved(builderConfig));
    expect(Object.keys(input).sort()).toEqual(["main", "preview"]);
  });

  it("Publish 빌드의 HTML 진입은 publish/index.html 하나다 — 나머지 하나는 부팅 모듈 (ADR-353)", async () => {
    const input = inputOf(await resolved(publishConfig));
    expect(input).toEqual({
      publish: join(BUILDER, "publish/index.html"),
      "publish-boot": resolve(BUILDER, "../publish/src/boot.ts"),
    });
  });

  it("Publish 빌드는 Builder 빌드의 dist 에 더한다 — 같은 base · 지우지 않음 · public 다시 복사 안 함", async () => {
    const builder = await resolved(builderConfig);
    const publish = await resolved(publishConfig);
    expect(publish.base).toBe(builder.base);
    expect(publish.build?.outDir ?? "dist").toBe(
      builder.build?.outDir ?? "dist",
    );
    expect(publish.build?.emptyOutDir).toBe(false);
    expect(publish.publicDir).toBe(false);
  });

  it("Publish 빌드는 Builder 의 청크 묶음을 쓰지 않는다 — 제 묶음은 부팅 모듈 · 모든 문서가 받는 core 둘 (ADR-353)", async () => {
    const builder = groupNamesOf(await resolved(builderConfig));
    const publish = groupNamesOf(await resolved(publishConfig));
    expect(builder.length).toBeGreaterThan(0);
    expect(publish).toEqual(["publish-boot-data", "publish-core"]);
    expect(publish.filter((name) => builder.includes(name))).toEqual([]);
  });

  it("Publish 진입은 앱을 정적으로 싣는다 — 진입 HTML 이 앱의 CSS 와 청크를 바로 안다", () => {
    const entry = readFileSync(join(BUILDER, "src/publish/main.tsx"), "utf8");
    expect(entry).toMatch(/^import PublishApp from "@composition\/publish";$/m);
    // (주석의 `import()` 는 문자열 인자가 없다.)
    expect(entry).not.toMatch(/\bimport\(\s*["'`]/);
  });

  it("build 스크립트가 Builder 다음에 Publish 를 빌드한다", () => {
    const { scripts } = JSON.parse(
      readFileSync(join(BUILDER, "package.json"), "utf8"),
    ) as { scripts: Record<string, string> };
    expect(scripts.build).toMatch(
      /vite build && vite build --config vite\.publish\.config\.ts$/,
    );
  });
});
