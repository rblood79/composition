import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
  setThemeToken,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import type { DropShadowEffect } from "../../workspace/canvas/skia/types";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import type { CatalogTextMeasure } from "../compositionRoot";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { catalogThemeState } from "../theme";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-28: Canvas 만 고정값을 쓰던 두 자리 — TagGroup 의 「Show all」 · 그룹 액션 버튼은 늘 Pretendard 로
 * 재고 그렸고 (DOM 은 테마 서체), 색을 쓰지 않은 그림자는 늘 검정이었다 (DOM 은 글자색).
 */
const BODY = "project:node:home-body" as NodeId;
const OUTER = "project:node:outer" as NodeId;
const INNER = "project:node:inner" as NodeId;
const TAGS = "project:node:tags" as NodeId;
const set = <T>(value: T) => ({ kind: "set" as const, value });
const measure: CatalogTextMeasure = (text, font) => {
  const width =
    text.length *
    font.fontSize *
    (font.fontFamily?.startsWith("Inter") ? 1 : 0.5);
  return {
    width,
    exactWidth: width,
    minWidth: width,
    height: font.fontSize * (font.lineHeight || 1.2),
  };
};
const node = (
  id: NodeId,
  definitionId: string,
  patch: Partial<NodeEntry> = {},
) =>
  ({
    kind: "node",
    id,
    definitionId,
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    ...patch,
  }) as NodeEntry;

afterEach(() => installThemeMaps(null));

async function open(entries: NodeEntry[], rootId: NodeId) {
  const library = await buildCodeCatalogLibrary();
  const document = newCatalogProjectDocument({
    projectId: "project:project:theme-inherit" as EntryId<"project">,
    name: "Theme inheritance",
  });
  const workspace = new CatalogWorkspace(
    new CatalogGraph(document, library),
    new CatalogStorage(indexedDB, `theme-inherit-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: measure,
      theme: catalogThemeState,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries,
      rootIds: [rootId],
      newId: workspace.newId,
    }),
  );
  return workspace;
}

describe("Canvas 가 테마 서체 · 글자색을 따른다", () => {
  it("TagGroup 의 그룹 액션 버튼을 테마 서체로 재고 그린다", async () => {
    const workspace = await open(
      [
        node(TAGS, "lib:definition:origin-component-taggroup", {
          props: { groupActionLabel: set("Clear all") },
        }),
      ],
      TAGS,
    );
    const read = () => {
      const root = workspace.root;
      const list = [...root.canvasInputs.values()].find(
        (record) => root.typeOf(record) === "TagList",
      )!;
      const action = root.tagActionInputs.get(list.id)![0]!;
      const canvas = bindCatalogCanvas(root, root.pageRootRecords());
      const text = getSkiaNode(action.id)!.text!;
      canvas.dispose();
      return { width: parseFloat(String(action.style.width)), text };
    };
    const before = read();
    expect(before.text.fontFamilies).toEqual(["Pretendard"]);
    const themeId = (
      workspace.runtime.graph.getEntry(workspace.projectId) as ProjectEntry
    ).activeThemeId!;
    workspace.execute(
      setThemeToken({
        themeId,
        name: "typography.base-font-family",
        value: { tokenType: "string", value: "Inter" },
        newId: workspace.newId,
      }),
    );
    const after = read();
    expect(after.text.fontFamilies).toEqual(["Inter", "Pretendard"]);
    expect(after.width).toBeGreaterThan(before.width);
  });

  it("색을 쓰지 않은 그림자는 글자색이고, 부모 글자색이 바뀌면 다시 그린다", async () => {
    const workspace = await open(
      [
        node(OUTER, "lib:definition:type-Form", {
          children: [INNER],
          visual: { color: set("#336699") },
        }),
        node(INNER, "lib:definition:type-frame", {
          // (A Frame's own color is not a DOM `color` — the shadow keeps the Form's.)
          visual: { boxShadow: set("0 2px 4px"), color: set("#00ff00") },
        }),
      ],
      OUTER,
    );
    const root = workspace.root;
    const canvas = bindCatalogCanvas(root, root.pageRootRecords());
    const record = [...root.canvasInputs.values()].find(
      (item) => item.sourceId === INNER,
    )!;
    const color = () =>
      Array.from(
        (
          getSkiaNode(record.id)!.effects!.find(
            (effect) => effect.type === "drop-shadow",
          ) as DropShadowEffect
        ).color,
      ).map((value) => Math.round(value * 255));
    expect(color()).toEqual([0x33, 0x66, 0x99, 255]);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: OUTER }],
        visual: { color: set("#cc0000") },
      }),
    );
    canvas.update();
    expect(color()).toEqual([0xcc, 0, 0, 255]);
    canvas.dispose();
  });
});
