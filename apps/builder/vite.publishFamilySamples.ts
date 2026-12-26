/**
 * ADR-352 · 353 — Chart family 의 새 차트 표본 (`families/<family>Samples.ts`) 은 Builder 가 차트를 만들 때만 읽는다.
 * Publish 빌드는 빈 표본 (`families/noSamples.ts`) 으로 바꿔 넣는다.
 */
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";

const FAMILIES = resolve(
  import.meta.dirname,
  "../../packages/rendering/src/chart/families",
);

export function publishFamilySampleSeams(): Plugin {
  return {
    name: "composition:publish-family-samples",
    enforce: "pre",
    async resolveId(source, importer, options) {
      if (!importer || !/\/[a-z]+Samples$/.test(source)) return null;
      const resolved = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      return resolved && dirname(resolved.id) === FAMILIES
        ? { id: resolve(FAMILIES, "noSamples.ts") }
        : null;
    },
  };
}
