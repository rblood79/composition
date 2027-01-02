/**
 * Publish 는 Builder 와 다른 빌드다 (2026-12-24).
 *
 * 한 빌드의 진입 셋 중 하나였을 때 tree-shaking 이 빌드 전체 기준이라, Builder 만 쓰는 코드 (Skia 그리기 ·
 * CSS 생성기 · RAC drag · virtualizer) 가 Publish 첫 로드에 같이 실렸다 — 실측 1,289 → 1,195 kB gzip,
 * 청크 발견 단계 8 → 3. 진입 HTML (`publish/index.html`) 과 게시 화면의 주소
 * (`<base>publish/`) 는 ADR-305 Decision 6 그대로다. 출력은 `dist/publish` 폴더 하나이고 주소는 상대 경로다
 * (ADR-356 결정 2 — 이 폴더만 옮겨도 열린다).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { UserConfig, UserConfigExport } from "vite";
import builderConfig from "../../../vite.config";
import publishConfig from "../../../vite.publish.config";
import { PUBLISH_DEFINITION_SEAMS } from "../../../vite.publishDefinitions";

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

  it("Publish 빌드는 자기 폴더에 닫힌다 — Builder 의 dist 안 폴더 하나 · 상대 base · 앞 빌드의 파일을 비움 · public 다시 복사 안 함", async () => {
    const builder = await resolved(builderConfig);
    const publish = await resolved(publishConfig);
    expect(publish.base).toBe("./");
    expect(publish.build?.outDir).toBe(
      join(BUILDER, builder.build?.outDir ?? "dist", "publish"),
    );
    expect(publish.build?.emptyOutDir).toBe(true);
    // (Vite 는 진입 HTML 의 경로를 root 기준으로 지킨다 — root 가 그 폴더여야 출력 폴더의 맨 위에 놓인다)
    expect(publish.root).toBe(join(BUILDER, "publish"));
    expect(publish.envDir).toBe(BUILDER);
    expect(publish.publicDir).toBe(false);
  });

  it("Publish 빌드는 Builder 의 청크 묶음을 쓰지 않는다 — 제 묶음은 부팅 모듈 · 모든 문서가 받는 core · 그린 차트가 같이 쓰는 계산 (ADR-352) · family 가 같이 쓰는 RAC · feature unit (ADR-353)", async () => {
    const builder = groupNamesOf(await resolved(builderConfig));
    const publish = groupNamesOf(await resolved(publishConfig));
    expect(builder.length).toBeGreaterThan(0);
    // (ADR-353 Phase 4 — three per feature unit: the unit's own, what other chunks import too, and of
    //  that what other DOM families reach)
    expect(
      publish.filter((name) => !name.startsWith("publish-feature-")),
    ).toEqual([
      "publish-boot-data",
      "publish-core",
      "publish-chart-core",
      "publish-chart-contract",
      "publish-rac-shared",
    ]);
    expect(
      publish.filter((name) => name.startsWith("publish-feature-")).sort(),
    ).toEqual(
      ["data", "edit", "rules"].flatMap((unit) => [
        `publish-feature-${unit}`,
        `publish-feature-${unit}-base`,
        `publish-feature-${unit}-shared`,
      ]),
    );
    expect(publish.filter((name) => builder.includes(name))).toEqual([]);
  });

  it("Publish 진입은 앱을 정적으로 싣는다 — 진입 HTML 이 앱의 CSS 와 청크를 바로 안다", () => {
    const entry = readFileSync(join(BUILDER, "src/publish/main.tsx"), "utf8");
    expect(entry).toMatch(/^import PublishApp from "@composition\/publish";$/m);
    // (주석의 `import()` 는 문자열 인자가 없다.)
    expect(entry).not.toMatch(/\bimport\(\s*["'`]/);
  });

  // ADR-353 Phase 2 보강 — Builder · Preview 진입은 catalog DOM runtime 을 `import()` 로 늦게 받는다. 전체
  // 설치 모듈 (`domFullInstall`) 을 진입이 정적으로 실으면 runtime 과 family 전체가 초기 번들로 들어온다
  // (2026-12-25 실측: Preview 의 정적 closure 704 → 1,064 kB · Builder +114 kB). 싣는 자리는 runtime 과 함께
  // 오는 모듈이다.
  it("전체 설치 모듈은 진입이 아니라 DOM runtime 을 늦게 받는 모듈이 싣는다", () => {
    const text = (file: string) => readFileSync(join(BUILDER, file), "utf8");
    const installs = (file: string) =>
      /^import\s+"[^"]*\/catalog\/runtime\/domFullInstall";$/m.test(text(file));
    expect(installs("src/main.tsx")).toBe(false);
    expect(installs("src/preview/index.tsx")).toBe(false);
    expect(installs("src/preview/catalog/catalogPreviewApp.ts")).toBe(true);
    expect(installs("src/builder/catalogRuntime/domBinding.ts")).toBe(true);
    // (the Preview entry still receives the app that installs them with `import()`)
    expect(text("src/preview/index.tsx")).toMatch(
      /import\("\.\/catalog\/catalogPreviewApp"\)/,
    );
  });

  // The shared package declares what has import-time effects: everything else is dropped when unused —
  // a component file's re-export for the Code view (`Toast.tsx` → `Button` → RAC Select · Slider) no
  // longer brings its module to every document (2026-12-25: Publish 첫 로드 790,591 → 734,938 B).
  it("shared 패키지는 부수 효과가 있는 모듈을 선언한다 — 전체 설치 모듈과 CSS 뿐", () => {
    const shared = JSON.parse(
      readFileSync(join(BUILDER, "../../packages/shared/package.json"), "utf8"),
    ) as { sideEffects?: string[] };
    expect(shared.sideEffects).toEqual([
      "./src/catalog/runtime/domFullInstall.ts",
      "**/*.css",
    ]);
  });

  // A module imported only for its effect (`import "./x"`) is dropped from the build when the package
  // does not declare it — silently, and only in a production build (the test runner and the dev server
  // run every module). So every such import that lands in the shared package is a declared one.
  it("shared 의 모듈을 부수 효과로만 import 하는 자리는 선언된 모듈 (전체 설치 · CSS) 뿐이다", () => {
    const REPO = resolve(BUILDER, "../..");
    const SHARED = join(REPO, "packages/shared");
    const roots = [
      "packages/shared/src",
      "packages/rendering/src",
      "apps/builder/src",
      "apps/publish/src",
    ];
    const undeclared: string[] = [];
    let seen = 0;
    for (const root of roots) {
      const base = join(REPO, root);
      for (const entry of readdirSync(base, { recursive: true })) {
        const file = String(entry);
        if (!/\.tsx?$/.test(file) || file.endsWith(".d.ts")) continue;
        const path = join(base, file);
        const source = readFileSync(path, "utf8");
        for (const match of source.matchAll(
          /^\s*import\s+["']([^"']+)["'];?\s*$/gm,
        )) {
          const specifier = match[1];
          if (specifier.endsWith(".css")) continue;
          const target = specifier.startsWith(".")
            ? resolve(path, "..", specifier)
            : specifier.startsWith("@composition/shared")
              ? join(SHARED, specifier.slice("@composition/shared".length))
              : null;
          if (!target || !target.startsWith(SHARED)) continue;
          seen += 1;
          if (!/[\\/]catalog[\\/]runtime[\\/]domFullInstall$/.test(target))
            undeclared.push(`${root}/${file} → ${specifier}`);
        }
      }
    }
    expect(undeclared).toEqual([]);
    // (the scan reads something: the two modules that install every family, and the test setups)
    expect(seen).toBeGreaterThanOrEqual(2);
  });

  // ADR-353 Phase 3 — the Publish build reads the rule table · the origin library through the two
  // seams' Publish bodies. A name the whole body exports and the Publish body lacks would be an
  // undefined import in the Publish build only.
  it("Publish 빌드가 바꿔 묶는 이음매 — 범위판이 전체판의 export 를 모두 낸다", async () => {
    const plugins = ((await resolved(publishConfig)).plugins ?? [])
      .flat()
      .map((plugin) => (plugin as { name?: string } | null)?.name);
    expect(plugins).toContain("composition:publish-definition-seams");
    expect(plugins).toContain("composition:publish-definition-data");
    expect(plugins).toContain("composition:publish-entry-imported-first");
    const exportsOf = (file: string) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          /export (?:function|const|class|let) ([\w$]+)|export \{([^}]*)\}/g,
        ),
      ]
        .flatMap((match) =>
          match[1]
            ? [match[1]]
            : match[2]!
                .split(",")
                .map((name) => name.trim().split(" as ").pop()!)
                .filter(Boolean),
        )
        .sort();
    const seams = Object.entries(PUBLISH_DEFINITION_SEAMS);
    expect(seams).toHaveLength(5);
    for (const [whole, scoped] of seams) {
      const names = exportsOf(whole);
      expect(names.length, whole).toBeGreaterThan(0);
      expect(
        names.filter((name) => !exportsOf(scoped).includes(name)),
        whole,
      ).toEqual([]);
    }
  });

  it("파일 목록을 만드는 plugin 이 마지막이다 — 앞의 것들이 고쳐 쓴 결과를 적는다 (ADR-356 결정 3)", async () => {
    const plugins = ((await resolved(publishConfig)).plugins ?? [])
      .flat()
      .map((plugin) => (plugin as { name?: string } | null)?.name);
    expect(plugins.at(-1)).toBe("composition:publish-runtime-files");
  });

  // ADR-356 R22 — the workflow's own check of the deployed files and the local one are one script: the
  // folder cannot move under one of them only.
  it("main 배포의 진입 파일 검사는 저장소의 스크립트를 부른다", () => {
    const workflow = readFileSync(
      join(BUILDER, "../../.github/workflows/deploy.yml"),
      "utf8",
    );
    expect(workflow).toContain(
      "node apps/builder/scripts/verify-deploy-entries.mjs apps/builder/dist",
    );
    expect(workflow).not.toMatch(/dist\/assets\/definitions/);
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
