/**
 * ADR-344 Phase 4 (G1 「로컬 Publish 읽기」) — Builder 가 새 프로젝트로 만든 문서 (실제 Default
 * 테마 · `adaptive-v1`) 를 Publish 의 읽기 경계가 그대로 열고, 같은 테마 상태가 나온다.
 * 구버전 리더가 새 필드를 거절하지 않는지는 Phase 1 의 검증 목록 (`INVALID_THEME_PRESET`) 이 막는다.
 */
import { expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  ProjectEntry,
  ThemeEntry,
} from "../../../../packages/shared/src/catalog/document/types";
import {
  buildCatalogProjectJson,
  catalogProjectContent,
} from "../../../../packages/shared/src/catalog/runtime/exchange";
import { ADAPTIVE_ACCENT_V1 } from "../../../../packages/shared/src/catalog/runtime/accentPresets";
import { catalogThemeState } from "../../../../packages/shared/src/catalog/runtime/theme";
import { newCatalogProjectDocument } from "../../../builder/src/builder/catalogRuntime/project";
import { loadCatalogProjectText } from "../catalogProject";

it("새 프로젝트 문서를 Publish 가 열면 모델이 남고 Blue 원색에서 시작한다", async () => {
  const library = await buildCodeCatalogLibrary();
  const created = newCatalogProjectDocument({
    projectId: "project:project:publish-new" as EntryId<"project">,
    name: "Published",
  });
  const text = await buildCatalogProjectJson(
    catalogProjectContent(new CatalogGraph(created, library)),
    async () => null,
  );
  const loaded = await loadCatalogProjectText(text, library);
  expect(loaded.document).toEqual(created);
  const [id] = (
    loaded.document.entries[loaded.document.projectId] as ProjectEntry
  ).themeIds;
  expect((loaded.document.entries[id!] as ThemeEntry).preset).toMatchObject({
    colorModel: "adaptive-v1",
    tint: "blue",
  });
  const graph = new CatalogGraph(loaded.document, library);
  expect(catalogThemeState(graph).snapshot().colors.light["accent-fill"]).toBe(
    ADAPTIVE_ACCENT_V1.blue.toLowerCase(),
  );
  loaded.dispose();
});
