/** ADR-355 — making and joining sample worlds in the bound document, for the models' tests. */
import type { DataOp } from "@composition/shared";
import { buildSampleChange } from "../../../panels/datatable/presets/world/build";
import { SAMPLE_CONCEPT_TABLES } from "../../../panels/datatable/presets/world/concepts";
import { SAMPLE_CONCEPTS } from "../../../panels/datatable/presets/world/concepts";
import { SAMPLE_LINKS } from "../../../panels/datatable/presets/world/links";
import {
  findSampleWorlds,
  sampleFieldId,
} from "../../../panels/datatable/presets/world/mark";
import { SAMPLE_MODELS } from "../../../panels/datatable/presets/world/models";
import type {
  SampleModel,
  SampleRows,
  SampleWorldInput,
} from "../../../panels/datatable/presets/world/types";
import { applyOps, tables } from "./sampleWorldHarness";

export type Create = Extract<DataOp, { op: "create_collection" }>;
export const worldInput = (
  overrides: Partial<SampleWorldInput> = {},
): SampleWorldInput => ({
  industry: "defense",
  size: "small",
  seed: 1,
  refDate: "2026-12-31",
  locale: "ko",
  ...overrides,
});
const options = () => ({
  newId: () => crypto.randomUUID(),
  takenNames: new Set(tables().map((table) => table.name)),
});
export const buildWorld = (
  overrides: Partial<SampleWorldInput>,
  models: readonly SampleModel[],
) => buildSampleChange(worldInput(overrides), models, options());
export const worlds = () => findSampleWorlds(tables(), SAMPLE_CONCEPT_TABLES);
/** The models added to a world of the document (the first), from the document as it is. */
export const joinWorld = (models: readonly SampleModel[], at = 0) =>
  buildSampleChange(worldInput({ seed: 999, locale: "en" }), models, {
    ...options(),
    existing: { found: worlds()[at]!, tables: tables() },
  });
/** The stored rows by the definition's names, fields a person renamed read by their ids. */
export function storedRows(made: {
  readonly tables: Readonly<
    Record<
      string,
      {
        readonly collectionId: string;
        readonly fieldIds: Readonly<Record<string, string>>;
      }
    >
  >;
}): SampleRows {
  const all = tables();
  return Object.fromEntries(
    Object.entries(made.tables).map(([name, { collectionId, fieldIds }]) => {
      const table = all.find((item) => item.id === collectionId)!;
      const keys = Object.entries(fieldIds).map(
        ([key, id]) =>
          [key, table.schema.find((field) => field.id === id)?.key] as const,
      );
      return [
        name,
        table.mockData.map((row) =>
          Object.fromEntries(
            keys.flatMap(([key, now]) =>
              now !== undefined && row[now] !== undefined && row[now] !== null
                ? [[key, row[now]]]
                : [],
            ),
          ),
        ),
      ];
    }),
  );
}
/** The same of every table of the document's world, whichever change made it. */
export function worldRows(at = 0): SampleRows {
  const { world, tables: found } = worlds()[at]!;
  const defined = [SAMPLE_CONCEPTS, ...SAMPLE_MODELS];
  return storedRows({
    tables: Object.fromEntries(
      Object.entries(found).map(([name, collectionId]) => {
        const keys = [
          ...defined.flatMap((one) =>
            Object.keys(one.tables[name]?.fields ?? {}),
          ),
          ...SAMPLE_MODELS.flatMap((one) =>
            Object.keys(one.sharedFields?.[name] ?? {}),
          ),
          ...SAMPLE_LINKS.flatMap((link) =>
            link.table === name ? [link.key] : [],
          ),
        ];
        return [
          name,
          {
            collectionId,
            fieldIds: Object.fromEntries(
              keys.map((key) => [key, sampleFieldId(world, name, key)]),
            ),
          },
        ];
      }),
    ),
  });
}
export { applyOps };
