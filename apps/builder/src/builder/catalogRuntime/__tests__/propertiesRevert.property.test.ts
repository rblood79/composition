/**
 * Properties 값 고르기 · 「기본값으로」 를 속성으로 (ADR-359 결정 10).
 *
 * - 고른 값은 기본값과 같아도 그 요소의 값이 된다 — 원본이 바뀌어도 남는다 (그 전에는 b2e4789fe 대로 지웠다).
 * - 「기본값으로」 는 남기지 않는다: 어떤 편집 순서 뒤에도 바꾼 칸을 모두 되돌리면 노드의 자기 prop 은 처음과 같다.
 *
 * 한 입력의 정답표는 `phase4eProperties.test.ts` 「a value set back to its base …」.
 */
import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EditTarget,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogEditContract,
  catalogPropertiesPatchCommand,
} from "../editContract";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const BODY = "project:node:home-body" as NodeId;
const ORIGINS = [
  "button",
  "textfield",
  "checkbox",
  "switch",
  "slider",
  "select",
] as const;

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open(origin: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:revert" as EntryId<"project">,
        name: "Revert",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `properties-revert-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const id = "project:node:n" as NodeId;
  let n = 0;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id,
          definitionId: `lib:definition:origin-component-${origin}` as never,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [id],
      newId: (kind) => `project:${kind}:t${++n}` as never,
    }),
  );
  const target: EditTarget = { kind: "node", id };
  const fields = () =>
    catalogEditContract(workspace.runtime.graph, workspace.readModel, target)
      .fields;
  const own = () =>
    Object.keys(workspace.readModel.ownFields(target).props).sort();
  const edit = (
    values: Record<string, unknown>,
    reset?: ReadonlySet<string>,
  ) => {
    const command = catalogPropertiesPatchCommand(
      workspace.runtime.graph,
      [target],
      values,
      (key) => workspace.readModel.propSource(target, key).value,
      new Set(),
      undefined,
      undefined,
      reset,
    );
    if (command) workspace.execute(command);
  };
  return { fields, own, edit };
}

/**
 * The fields a panel edits by choice: a boolean or a list of options — shown ones only. (A hidden
 * field is no panel choice: Checkbox · Switch `variant` is the carried value of `isEmphasized`, and
 * since 24fc2b8 (invariant F3) its old `emphasized` is refused as a value the next load rewrites.)
 */
const choosable = (field: {
  type?: unknown;
  options?: readonly { value: unknown }[];
  baseValue?: unknown;
  editorHidden?: boolean;
}) =>
  !field.editorHidden &&
  ((Array.isArray(field.options) && field.options.length > 1) ||
    typeof field.baseValue === "boolean");

describe("Properties — a chosen value is the element's own; a reset leaves none", () => {
  for (const origin of ORIGINS) {
    it(`${origin}: any edits, then every edited field reset`, () => {
      const probe = open(origin);
      const candidates = probe
        .fields()
        .filter(choosable)
        .map((field) => ({
          key: field.key,
          base: field.baseValue,
          values: field.options?.length
            ? field.options.map((option) => option.value)
            : [true, false],
        }));
      expect(candidates.length).toBeGreaterThan(0);
      fc.assert(
        fc.property(
          fc.array(fc.tuple(fc.nat(), fc.nat()), {
            minLength: 1,
            maxLength: 6,
          }),
          (steps) => {
            const scene = open(origin);
            const before = scene.own();
            const touched = new Set<string>();
            for (const [f, v] of steps) {
              const field = candidates[f % candidates.length]!;
              const value = field.values[v % field.values.length];
              scene.edit({ [field.key]: value });
              touched.add(field.key);
              expect(scene.own()).toContain(field.key);
            }
            scene.edit(
              Object.fromEntries(
                [...touched].map((key) => [
                  key,
                  candidates.find((c) => c.key === key)!.base,
                ]),
              ),
              touched,
            );
            expect(scene.own()).toEqual(before);
          },
        ),
        { numRuns: 30 },
      );
    });
  }
});
