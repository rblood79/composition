import { expect, it } from "vitest";
import type { ProjectEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import { newCatalogProjectDocument } from "../project";

it("새 기본 테마의 opaque id는 128-bit 값을 22자 suffix로 저장한다", () => {
  const document = newCatalogProjectDocument({
    projectId: "project:project:compact-id",
    name: "Compact",
  });
  const project = document.entries[document.projectId] as ProjectEntry;
  expect(project.themeIds[0]).toMatch(/^project:theme:[A-Za-z0-9_-]{22}$/);
  expect(project.activeThemeId).toBe(project.themeIds[0]);
  expect(document.entries[project.themeIds[0]!]?.kind).toBe("theme");
});

it("명시한 기존 UUID 테마 참조는 다시 인코딩하지 않는다", () => {
  const id = "project:theme:6ace7e5e-abfa-453d-a582-1f76a6c30610";
  const document = newCatalogProjectDocument({
    projectId: "project:project:compact-id",
    name: "Preserved",
    themeId: id,
  });
  const project = document.entries[document.projectId] as ProjectEntry;
  expect(project.themeIds).toEqual([id]);
  expect(project.activeThemeId).toBe(id);
  expect(document.entries[id]?.id).toBe(id);
});
