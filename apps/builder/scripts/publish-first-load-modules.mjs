/**
 * Publish 첫 로드의 모듈 목록 — 배포 설정 (`vite.publish.config.ts`) 의 빌드를 메모리 안에서 돌려 (파일을 쓰지
 * 않는다) 진입 HTML 이 정적으로 닿는 청크의 모듈과 그 밖의 청크에만 있는 모듈을 JSON 으로 낸다.
 *
 *   node scripts/publish-first-load-modules.mjs            # { initial, later, gzip, files }
 *
 * 게이트 `src/publish/__tests__/publishFirstLoad.build.test.ts` 가 이 출력을 읽는다 (테스트 실행기 안에서는
 * 빌드를 돌릴 수 없어 따로 띄운다). 크기는 참고용이다 — 배포 크기의 정본은 `adr209-bundle-closure.mjs`.
 */
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const BUILDER = resolve(import.meta.dirname, "..");
const REPO = resolve(BUILDER, "../..");

const result = await build({
  root: BUILDER,
  configFile: resolve(BUILDER, "vite.publish.config.ts"),
  logLevel: "silent",
  build: { write: false },
});
const output = (Array.isArray(result) ? result : [result]).flatMap(
  (part) => part.output,
);
const chunks = new Map(
  output
    .filter((item) => item.type === "chunk")
    .map((chunk) => [chunk.fileName, chunk]),
);
const html = output.find(
  (item) =>
    item.type === "asset" && item.fileName.endsWith("publish/index.html"),
);
if (!html) throw new Error("publish/index.html 이 빌드 결과에 없다");
const seeds = [
  ...String(html.source).matchAll(/src="[^"]*\/(assets\/[^"]+\.js)"/g),
].map((match) => match[1]);
const files = new Set();
const walk = (file) => {
  const chunk = chunks.get(file);
  if (!chunk || files.has(file)) return;
  files.add(file);
  chunk.imports.forEach(walk);
};
seeds.forEach(walk);

const repoPath = (id) =>
  id.startsWith(REPO)
    ? id.slice(REPO.length + 1)
    : id.replace(/^.*\/node_modules\//, "node_modules/");
const initial = new Set();
const later = new Set();
let gzip = 0;
for (const [file, chunk] of chunks) {
  if (files.has(file)) gzip += gzipSync(chunk.code, { level: 9 }).length;
  for (const [id, module] of Object.entries(chunk.modules))
    if (module.renderedLength > 0)
      (files.has(file) ? initial : later).add(repoPath(id));
}
process.stdout.write(
  JSON.stringify({
    files: files.size,
    gzip,
    initial: [...initial].sort(),
    later: [...later].filter((id) => !initial.has(id)).sort(),
  }),
);
