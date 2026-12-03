/**
 * 고친 버그를 속성으로 — 보이던 값으로 되돌린 쓰기는 남지 않는다.
 *
 * - e7b5b5391 (사용자 보고 2026-11-11 「변경 후 원상태로 복원했지만 변경 이력이 남는다」): 값을 바꿨다가
 *   보이던 값으로 되돌려도 자기 값이 남아 instance Overrides 에 이력이 쌓였다.
 *   → Styles 쓰기를 어떤 순서 · 묶음으로 해도, 각 키는 마지막 값이 처음 보이던 값과 다를 때만 노드에
 *     남는다 (토큰 · 같은 px 리터럴 모두 「보이던 값」).
 *
 * 한 입력씩의 정답표는 `restoredWrites.test.ts` — 같은 장면 (팔레트 Button: fontWeight 500 은 rule
 * 리터럴, radius 는 `{radius.full}`).
 */
import "fake-indexeddb/auto";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { tokenToCSSVar, type TokenRef } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { catalogDropRestoredWrites } from "../restoredWrites";
import { catalogStyleWritesOf } from "../styleFields";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const BUTTON = "lib:definition:origin-component-button" as LibraryDefinitionId;
const ID = "project:node:button" as NodeId;

const libraryOnce = buildCodeCatalogLibrary();
const engineOnce = nodeLayoutEngine();

async function scene() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:restored" as EntryId<"project">,
        name: "restored writes",
      }),
      await libraryOnce,
    ),
    new CatalogStorage(indexedDB, `restored-${Math.random()}`),
    {
      engine: await engineOnce,
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: ID,
          definitionId: BUTTON,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [ID],
      newId: workspace.newId,
    }),
  );
  const identity = workspace.root.recordsOfSource(ID)[0]!;
  const write = (styles: Record<string, string>) => {
    try {
      workspace.execute(
        catalogDropRestoredWrites(
          workspace.root,
          [{ target: { kind: "node", id: ID }, identity }],
          setFields({
            targets: [{ kind: "node", id: ID }],
            ...catalogStyleWritesOf(styles),
          } as Parameters<typeof setFields>[0]),
        ),
      );
    } catch (error) {
      // (Writing what is already stored is no change — the transaction refuses an empty step.)
      if ((error as { code?: string }).code !== "EMPTY_TRANSACTION")
        throw error;
    }
  };
  const own = () => (workspace.runtime.graph.getEntry(ID) as NodeEntry).visual;
  return { write, own };
}

/** CSS key → its `visual` field, the values written, and which of them the Button shows unwritten. */
const KEYS = {
  fontWeight: {
    field: "fontWeight",
    values: ["400", "500", "700"],
    shown: ["500"],
  },
  borderRadius: {
    field: "radius",
    values: ["4px", "9999px", tokenToCSSVar("{radius.full}" as TokenRef)],
    shown: ["9999px", tokenToCSSVar("{radius.full}" as TokenRef)],
  },
} as const;
type Key = keyof typeof KEYS;

const write = fc
  .subarray(Object.keys(KEYS) as Key[], { minLength: 1 })
  .chain((keys) =>
    fc.tuple(
      ...keys.map((key) =>
        fc
          .constantFrom(...KEYS[key].values)
          .map((value) => [key, value] as const),
      ),
    ),
  )
  .map((pairs) => Object.fromEntries(pairs) as Partial<Record<Key, string>>);

describe("restored writes — properties of a fixed bug (e7b5b5391)", () => {
  it("after any writes, a key stays on the node only when its last value is not the shown one", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(write, { minLength: 1, maxLength: 5 }),
        async (writes) => {
          const { write, own } = await scene();
          const last: Partial<Record<Key, string>> = {};
          for (const styles of writes) {
            write(styles as Record<string, string>);
            Object.assign(last, styles);
            for (const key of Object.keys(KEYS) as Key[]) {
              const value = last[key];
              const stays =
                value !== undefined &&
                !(KEYS[key].shown as readonly string[]).includes(value);
              expect(
                KEYS[key].field in own(),
                `${key} after ${JSON.stringify(writes)}`,
              ).toBe(stays);
            }
          }
        },
      ),
      { numRuns: 60 },
    );
  }, 120_000);
});
