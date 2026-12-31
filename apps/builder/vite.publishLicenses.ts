/**
 * ADR-356 HC8 — the licenses that go with the Publish runtime: `licenses/` beside the entry HTML.
 *
 * - The fonts it ships (imported — `apps/publish/src/fontFiles.ts`): the original texts kept beside them.
 * - The npm packages in its chunks. Minified code keeps no license comment, so the texts are gathered here,
 *   from the packages of the modules the build put in (nobody writes the list). A package without a license
 *   file stops the build: what may be passed on must be known.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";

export const THIRD_PARTY_NOTICES = "licenses/THIRD-PARTY-NOTICES.txt";

const NODE_MODULES = "/node_modules/";
const LICENSE_FILE = /^(?:licen[cs]e|copying|notice)(?:[.-].*)?$/i;

/** The folder of the npm package a module is in (`undefined`: a module of this repository · a virtual one). */
export function packageFolderOf(moduleId: string): string | undefined {
  const id = moduleId.replaceAll("\\", "/").replace(/^\0/, "").split("?")[0]!;
  const at = id.lastIndexOf(NODE_MODULES);
  if (at < 0) return undefined;
  const rest = id.slice(at + NODE_MODULES.length).split("/");
  const name = rest[0]!.startsWith("@") ? rest.slice(0, 2) : rest.slice(0, 1);
  return id.slice(0, at + NODE_MODULES.length) + name.join("/");
}

/** One text: every package once (name · version · license), then its own license texts. */
export function thirdPartyNotices(folders: Iterable<string>): string {
  const packages = new Map<string, string>();
  for (const folder of folders) {
    const { name, version, license } = JSON.parse(
      readFileSync(join(folder, "package.json"), "utf8"),
    ) as { name: string; version: string; license?: string };
    const key = `${name}@${version}`;
    if (packages.has(key)) continue;
    const texts = readdirSync(folder)
      .filter((file) => LICENSE_FILE.test(file))
      .sort()
      .map((file) => readFileSync(join(folder, file), "utf8").trim());
    if (!texts.length)
      throw new Error(`${key}: 라이선스 원문이 패키지 폴더에 없다`);
    packages.set(
      key,
      `${name} ${version}${license ? ` (${license})` : ""}\n\n${texts.join("\n\n")}`,
    );
  }
  const line = "=".repeat(78);
  return [
    "This software includes the following open source packages.",
    ...[...packages]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([, text]) => `${line}\n${text}`),
    "",
  ].join("\n\n");
}

/** Lucide — its icons are data here (no module of the package is in a chunk), and a site ships the ones it names. */
function iconPackageFolder(): string {
  const require = createRequire(
    resolve(import.meta.dirname, "../../packages/rendering/package.json"),
  );
  let folder = dirname(require.resolve("lucide-react"));
  while (!existsSync(join(folder, "LICENSE"))) {
    const parent = dirname(folder);
    if (parent === folder) throw new Error("lucide-react 의 LICENSE 가 없다");
    folder = parent;
  }
  return folder;
}

export function publishLicenses(): Plugin {
  const fonts = resolve(import.meta.dirname, "public/fonts");
  return {
    name: "composition:publish-licenses",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const name of readdirSync(fonts))
        if (name.endsWith("-LICENSE.txt"))
          this.emitFile({
            type: "asset",
            fileName: `licenses/${name}`,
            source: readFileSync(resolve(fonts, name)),
          });
      const folders = new Set([iconPackageFolder()]);
      for (const item of Object.values(bundle))
        if (item.type === "chunk")
          for (const id of item.moduleIds) {
            const folder = packageFolderOf(id);
            if (folder) folders.add(folder);
          }
      this.emitFile({
        type: "asset",
        fileName: THIRD_PARTY_NOTICES,
        source: thirdPartyNotices(folders),
      });
    },
  };
}
