/** ADR-344 G1 — 활성 Catalog JSON·폴더·ZIP 가져오기는 원본의 색 모델을 보존한다. */
import { describe, expect, it } from "vitest";
import { createTheme } from "../commands/project";
import { run } from "../commands/__tests__/fixture";
import { createG1Fixture } from "../document/fixture";
import { CatalogGraph } from "../document/graph";
import type {
  CatalogDocument,
  EntryId,
  ProjectEntry,
  ThemeEntry,
} from "../document/types";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
  exportCatalogFolder,
  exportCatalogJson,
  importCatalogFolder,
  importCatalogJson,
  importCatalogProjectContent,
  readCatalogProjectJson,
} from "../runtime/exchange";
import {
  buildV2Generation,
  openV2Zip,
  packV2Zip,
  readV2Generation,
} from "../../assets/formatV2";

type Model = "none" | "legacy" | "adaptive-v1";
const MODELS: readonly Model[] = ["none", "legacy", "adaptive-v1"];
const TARGET = "project:project:import-target" as EntryId<"project">;

function sample(model: Model) {
  const { document, library } = createG1Fixture();
  const graph = new CatalogGraph(document, library);
  if (model !== "none")
    run(
      graph,
      createTheme({
        activate: true,
        theme: {
          kind: "theme",
          id: "project:theme:import-source" as EntryId<"theme">,
          name: "Imported",
          tokenIds: [],
          preset: {
            tint: "yellow",
            neutral: "mist",
            radius: "md",
            darkMode: "system",
            ...(model === "adaptive-v1" ? { colorModel: model } : {}),
          },
        },
      }),
    );
  return { graph, library };
}

function assertModel(document: CatalogDocument, model: Model) {
  const project = document.entries[document.projectId] as ProjectEntry;
  expect(project.themeIds).toHaveLength(model === "none" ? 0 : 1);
  if (model === "none") {
    expect(project.activeThemeId).toBeUndefined();
    expect(
      Object.values(document.entries).some((e) => e.kind === "theme"),
    ).toBe(false);
    return;
  }
  const theme = document.entries[project.themeIds[0]!] as ThemeEntry;
  expect(project.activeThemeId).toBe(theme.id);
  expect(theme.preset).toMatchObject({
    tint: "yellow",
    neutral: "mist",
    darkMode: "system",
  });
  if (model === "legacy") expect("colorModel" in theme.preset).toBe(false);
  else expect(theme.preset.colorModel).toBe("adaptive-v1");
}

describe("ADR-344 — 프로젝트 가져오기 색 모델 경계", () => {
  for (const model of MODELS) {
    it(`${model}: Catalog JSON·불변 폴더 왕복은 문서를 바꾸지 않는다`, async () => {
      const { graph, library } = sample(model);
      const before = graph.exportDocument();
      const json = importCatalogJson(exportCatalogJson(graph), library);
      const folder = await importCatalogFolder(
        await exportCatalogFolder(graph),
        library,
      );
      expect(json).toEqual(before);
      expect(folder).toEqual(before);
      assertModel(json, model);
      assertModel(folder, model);
    });

    it(`${model}: 사용자 JSON 파일을 현재 프로젝트로 가져와도 색 모델과 활성 테마는 원본 것이다`, async () => {
      const { graph, library } = sample(model);
      const before = graph.exportDocument();
      const text = await buildCatalogProjectJson(
        catalogProjectContent(graph),
        async () => null,
      );
      const read = await readCatalogProjectJson(text);
      let replaced: CatalogDocument | undefined;
      const result = await importCatalogProjectContent({
        content: read.content,
        projectId: TARGET,
        name: "Target name",
        library,
        replace: async (document) => {
          replaced = new CatalogGraph(document, library).exportDocument();
        },
      });
      expect(result.document.projectId).toBe(TARGET);
      expect(result.document.rootId).toBe(TARGET);
      expect((result.document.entries[TARGET] as ProjectEntry).name).toBe(
        "Target name",
      );
      expect(replaced).toEqual(result.document);
      assertModel(result.document, model);
      expect(graph.exportDocument()).toEqual(before);
    });

    it(`${model}: 실제 v2 ZIP 압축·해제 후 같은 적용 경계가 모델을 보존한다`, async () => {
      const { graph, library } = sample(model);
      const generation = await buildV2Generation(
        catalogProjectContent(graph),
        async () => null,
      );
      const zip = await packV2Zip(generation);
      const read = await readV2Generation(
        await openV2Zip(new Uint8Array(await zip.arrayBuffer())),
      );
      const result = await importCatalogProjectContent({
        content: read.content,
        projectId: TARGET,
        library,
        replace: async (document) => {
          assertModel(
            new CatalogGraph(document, library).exportDocument(),
            model,
          );
        },
      });
      assertModel(result.document, model);
    });
  }

  it("외부 pen·Figma JSON은 지원 Catalog 파일로 오인하지 않고 적용 전에 거절한다", async () => {
    const { library } = sample("adaptive-v1");
    for (const input of [
      { version: "2.9", children: [{ type: "frame", id: "f", children: [] }] },
      { document: { id: "0:0", type: "DOCUMENT", children: [] } },
    ]) {
      const text = JSON.stringify(input);
      expect(() => importCatalogJson(text, library)).toThrow(
        "UNSUPPORTED_PROJECT_FORMAT",
      );
      await expect(readCatalogProjectJson(text)).rejects.toThrow(
        "UNSUPPORTED_PROJECT_FORMAT",
      );
    }
  });

  it("canvas.fig를 든 ZIP도 Catalog manifest가 없으면 파일 내용 적용 전에 거절한다", async () => {
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    zip.file("canvas.fig", new TextEncoder().encode("fig-kiwi"));
    const source = await openV2Zip(
      await zip.generateAsync({ type: "uint8array" }),
    );
    await expect(readV2Generation(source)).rejects.toThrow(
      "유효한 v2 세대가 없습니다",
    );
  });
});
