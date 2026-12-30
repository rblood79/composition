// adr356BundleFolder.mjs — 게시 런타임의 폴더로 납품 묶음의 모양을 만든다 (ADR-356 G2 — 내보내기는 Phase 4 다).
// 진입 문서의 「묶음」 표시와 `project/` 의 v2 세대만 넣는다. v2 는 제품의 쓰기 함수로 만든다.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createServer } from "vite";

/** `<head>` 의 맨 앞 — inline script 가 첫 요청을 내기 전에 읽는다. */
export function markBundleEntry(folder) {
  const file = join(folder, "index.html");
  const html = readFileSync(file, "utf8");
  const marked = html.replace(
    "<head>",
    '<head>\n    <meta name="composition-bundle" content="1">',
  );
  if (marked === html) throw new Error("진입 문서에 <head> 가 없다");
  writeFileSync(file, marked);
}

/** 환경 설정 파일 — 문서의 API 서버마다 주소 (key → `{ baseUrl, credentials? }`). */
export function writeBundleConfig(folder, apiServers = {}) {
  writeFileSync(
    join(folder, "config.json"),
    `${JSON.stringify({ formatVersion: 1, apiServers }, null, 2)}\n`,
  );
}

/** 프로젝트 파일 (JSON) 하나를 `<folder>/project/` 의 v2 세대로 쓴다. */
export async function writeBundleProject(folder, projectFile) {
  const file = JSON.parse(readFileSync(projectFile, "utf8"));
  if (file.assets?.length) throw new Error("자산이 든 표본은 다루지 않는다");
  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    appType: "custom",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { buildV2Generation, encodeManifest } =
      await server.environments.ssr.runner.import(
        resolve(
          import.meta.dirname,
          "../../../packages/shared/src/assets/formatV2.ts",
        ),
      );
    const { manifest, files } = await buildV2Generation(
      {
        project: file.project,
        document: file.document,
        fontRegistry: file.fontRegistry,
        designSystem: file.designSystem,
        icons: file.icons,
        currentPageId: file.currentPageId,
      },
      async () => null,
    );
    files.set("manifest.json", encodeManifest(manifest));
    for (const [path, bytes] of files) {
      const target = join(folder, "project", path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, bytes);
    }
    return { parts: Object.keys(manifest.parts).length };
  } finally {
    await server.close();
  }
}
