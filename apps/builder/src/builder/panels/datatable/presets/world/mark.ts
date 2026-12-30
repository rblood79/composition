/**
 * ADR-355 — how a document says which tables are one sample world (breakdown §3.4): the key field's
 * shared definition source (`semantic.source`) holds the world's five inputs, the world's own id
 * and the table's name. Two worlds made from the same inputs stay apart by the id. The document
 * format has no field for it, and a person may edit the source — then the world is not found.
 */
import {
  SAMPLE_INDUSTRIES,
  SAMPLE_SIZES,
  type SampleIndustryId,
  type SampleSizeId,
  type SampleWorldInput,
} from "./types";

/** The sample definitions' edition (`semantic.version`). */
export const SAMPLE_DEFINITION_VERSION = "1";
const PREFIX = "sample-world?";

export const sampleTableId = (world: string, table: string) =>
  `${world}-${table}`;
export const sampleFieldId = (world: string, table: string, key: string) =>
  `${world}-${table}-${key}`;
export const samplePeriodId = (world: string, table: string, key: string) =>
  `${world}-${table}-period-${key}`;

export function sampleSource(
  input: SampleWorldInput,
  world: string,
  table: string,
): string {
  return (
    PREFIX +
    new URLSearchParams({
      world,
      table,
      industry: input.industry,
      size: input.size,
      seed: String(input.seed),
      date: input.refDate,
      locale: input.locale,
    }).toString()
  );
}

function readSource(
  source: string | undefined,
):
  | { world: string; table: string; input: SampleWorldInput; same: string }
  | undefined {
  if (!source?.startsWith(PREFIX)) return undefined;
  const params = new URLSearchParams(source.slice(PREFIX.length));
  const read = (key: string) => params.get(key) ?? "";
  const [industry, size, locale] = [
    read("industry"),
    read("size"),
    read("locale"),
  ];
  const seed = Number(read("seed"));
  if (
    !read("world") ||
    !read("table") ||
    !(SAMPLE_INDUSTRIES as readonly string[]).includes(industry) ||
    !(SAMPLE_SIZES as readonly string[]).includes(size) ||
    (locale !== "en" && locale !== "ko") ||
    !read("seed") ||
    !Number.isSafeInteger(seed) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(read("date"))
  )
    return undefined;
  const table = read("table");
  params.delete("table");
  params.sort();
  return {
    world: read("world"),
    table,
    input: {
      industry: industry as SampleIndustryId,
      size: size as SampleSizeId,
      seed,
      refDate: read("date"),
      locale,
    },
    same: params.toString(),
  };
}

interface MarkedCollection {
  readonly id: string;
  readonly keyField?: string;
  readonly schema: readonly {
    readonly id?: string;
    readonly semantic?: { readonly source?: string; readonly version?: string };
  }[];
}
export interface FoundSampleWorld {
  readonly world: string;
  readonly input: SampleWorldInput;
  readonly version: string | undefined;
  /** Table name (`items`) → the document's collection id, the models' tables too. */
  readonly tables: Readonly<Record<string, string>>;
}

/** The sample worlds of a document — each has every one of `shared` (the concepts' tables). */
export function findSampleWorlds(
  collections: Iterable<MarkedCollection>,
  shared: readonly string[],
): FoundSampleWorld[] {
  const worlds = new Map<
    string,
    Omit<FoundSampleWorld, "tables"> & { tables: Record<string, string> }
  >();
  for (const collection of collections) {
    const key = collection.schema.find(
      (field) => field.id !== undefined && field.id === collection.keyField,
    );
    const read = readSource(key?.semantic?.source);
    if (!read) continue;
    const id = collection.id.replace(/^data:collection:/, "");
    let found = worlds.get(read.same);
    if (!found)
      worlds.set(
        read.same,
        (found = {
          world: read.world,
          input: read.input,
          version: key?.semantic?.version,
          tables: {},
        }),
      );
    // (A person's copy of a table carries the same mark: the one this change made is the world's.)
    if (
      !Object.hasOwn(found.tables, read.table) ||
      id === sampleTableId(read.world, read.table)
    )
      found.tables[read.table] = id;
  }
  return [...worlds.values()].filter((world) =>
    shared.every((table) => Object.hasOwn(world.tables, table)),
  );
}
