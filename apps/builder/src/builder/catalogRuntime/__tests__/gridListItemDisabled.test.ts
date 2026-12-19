// @vitest-environment jsdom
/**
 * GridList 행의 비활성 = 글자의 비활성 색 (S2 `ListView` 행 `color.isDisabled: 'disabled'`) — 행을 흐리게
 * 하지 않는다. 예전에는 DOM 시트가 `opacity: .38` 과 `color: var(--fg-disabled)` 를 둘 다 걸어 같은 행이
 * Canvas 보다 두 겹 흐렸다 (Canvas 는 opacity 만).
 */
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveToken, type TokenRef } from "@composition/rendering";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  AuthoredValue,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const ROOT = "project:node:root" as NodeId;
const set = <T>(value: T) => ({ kind: "set" as const, value });

async function open(props: Record<string, AuthoredValue> = {}) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:gridlist-disabled" as EntryId<"project">,
        name: "GridList disabled",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `gridlist-disabled-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: (value, font) => ({
        width: value.length * font.fontSize * 0.5,
        exactWidth: value.length * font.fontSize * 0.5,
        minWidth: value.length * font.fontSize * 0.5,
        height: font.fontSize * (font.lineHeight || 1.2),
      }),
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: ROOT,
          definitionId: catalogPaletteDefinitionId(library, "GridList"),
          children: [],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [key, set(value)]),
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [ROOT],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const of = (type: string) =>
    [...root.canvasInputs.values()].filter((r) => root.typeOf(r) === type);
  const kids = (id: string) =>
    root.canvasInputs
      .get(id)!
      .children.map((child) => root.canvasInputs.get(child)!);
  return { of, kids };
}

const generated = (file: string) =>
  readFileSync(
    resolve(
      __dirname,
      "../../../../../../packages/shared/src/components/styles/generated",
      file,
    ),
    "utf8",
  );
const color = (ref: string) => String(resolveToken(ref as TokenRef, "light"));

describe("GridList row — disabled is the words' disabled color, not an opacity", () => {
  it("Canvas: a disabled row's label is the disabled color; an enabled row keeps neutral", async () => {
    const first = await open({ selectionMode: "single" });
    const key = first.of("GridListItem")[0]!.props.id as string;
    expect(typeof key).toBe("string");
    const { of, kids } = await open({
      selectionMode: "single",
      disabledKeys: [key],
    });
    const colorOf = (item: { id: string }, part: string) => {
      const found = kids(item.id).find((child) =>
        child.id.endsWith(`__${part}`),
      )!;
      return found.derivedProps?.color ?? found.visual.color;
    };
    const [disabled, enabled] = of("GridListItem");
    expect(colorOf(disabled!, "label")).toBe(color("{color.disabled-content}"));
    expect(colorOf(disabled!, "description")).toBe(
      color("{color.disabled-content}"),
    );
    expect(colorOf(enabled!, "label")).toBe(color("{color.neutral}"));
  });

  it("sheet: both variants paint the disabled color and no `[data-disabled]` block fades the row", () => {
    const sheet = generated("GridListItem.css");
    for (const variant of ["default", "quiet"]) {
      expect(sheet).toContain(
        `.react-aria-GridListItem:where([data-variant="${variant}"][data-disabled]) {\n  color: var(--fg-disabled);`,
      );
    }
    expect(sheet).not.toMatch(/\[data-disabled\]\) \{[^}]*opacity/);
  });
});
