// Production 빌드에서 Phase 0 시제품 원본을 포함한 번들만 따로 측정한다.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import builderConfig from "../vite.config";

export default defineConfig(async (env) => {
  const config = await builderConfig(env);
  const fixture = fileURLToPath(
    new URL("./adr332PrototypeLibrary.ts", import.meta.url),
  );
  return {
    ...config,
    plugins: [
      {
        name: "adr332-prototype-library",
        enforce: "pre",
        transform(source, id) {
          if (!id.endsWith("/catalog/document/codeCatalogLibrary.ts")) return;
          const templates = "selectionItemTemplates(REUSABLE_ORIGIN_TEMPLATES)";
          if (!source.includes(templates))
            throw Error(
              "시제품 측정에 필요한 Library 생성 경로를 찾지 못했습니다.",
            );
          return (
            "import { dialogPrototypeTemplates } from " +
            JSON.stringify(fixture) +
            ";\n" +
            source.replace(
                templates,
                "selectionItemTemplates(dialogPrototypeTemplates(REUSABLE_ORIGIN_TEMPLATES))",
              )
          );
        },
      },
      ...(config.plugins ?? []),
    ],
  };
});
