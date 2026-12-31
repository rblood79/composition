/**
 * ADR-355 — the sample world's definition format (breakdown §9). A sample is one made-up
 * organization: shared concepts (14 tables) and business models that point at them. A definition
 * names tables and fields (`§items` · `§items.unit` · `§userRoles#granted`); `build.ts` turns the
 * names into the document's ids. `§` stands in no real value, so a name left behind is found by
 * looking for it.
 */
import type { DataField } from "../../../../../types/builder/data.types";
import type {
  FieldOptionColor,
  FieldOptionTone,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import type { HierarchyKind } from "../../../../../../../../packages/shared/src/collections/fieldReference";
import type { RelationConstraints } from "../../../../../../../../packages/shared/src/collections/relationConstraints";
import type { SampleWorld } from "./world";

export const SAMPLE_NAME_MARK = "§";
/** `§table` · `§table.field` · `§table#period`. */
export type SampleName = `§${string}`;

/** One text in the two languages the Builder speaks. */
export type SampleText = readonly [en: string, ko: string];
export type SampleLocaleId = "en" | "ko";

export const SAMPLE_INDUSTRIES = [
  "enterprise",
  "manufacturing",
  "logistics",
  "infrastructure",
  "defense",
] as const;
export type SampleIndustryId = (typeof SAMPLE_INDUSTRIES)[number];

export const SAMPLE_SIZES = ["small", "medium", "large", "structure"] as const;
export type SampleSizeId = (typeof SAMPLE_SIZES)[number];

/** Breakdown §3.1 — the same five values give the same rows. */
export interface SampleWorldInput {
  readonly industry: SampleIndustryId;
  readonly size: SampleSizeId;
  readonly seed: number;
  /** ISO date (`2026-12-31`) — 「now」 of the world. */
  readonly refDate: string;
  readonly locale: SampleLocaleId;
}

export interface SampleOption {
  readonly value: string;
  readonly label: SampleText;
  readonly tone?: FieldOptionTone;
  readonly color?: FieldOptionColor;
  readonly inactive?: true;
}
/** Choice lists an industry fills (their values differ between industries; the field does not). */
export type SampleContentOptions =
  | "orgKinds"
  | "grades"
  | "qualifications"
  | "itemModels"
  | "itemSystems"
  | "assetKinds"
  | "partnerIndustries";

export interface SampleReference {
  readonly collectionId: SampleName;
  readonly keyField: SampleName;
  readonly inverseLabel?: SampleText;
  /** Always written — a reference without rules is skipped by the data check (F7). */
  readonly constraints: Omit<RelationConstraints, "noOverlap"> & {
    readonly noOverlap?: SampleName;
  };
  readonly hierarchy?: {
    readonly name: SampleText;
    readonly kind: HierarchyKind;
    readonly hasChildren?: SampleName;
  };
}

type LimitValue = number | readonly SampleName[];
interface LimitStep {
  readonly at: LimitValue;
  readonly as?: "value" | "percent";
}

export interface SampleCondition {
  readonly field: SampleName;
  readonly op:
    "equals" | "notEquals" | "oneOf" | "gt" | "gte" | "lt" | "exists";
  readonly value?: string | number | boolean | readonly (string | number)[];
}

export interface SampleRollup {
  readonly from: {
    readonly collectionId: SampleName;
    readonly field: SampleName;
  };
  readonly fn: NonNullable<DataField["rollup"]>["fn"];
  readonly field?: SampleName;
  readonly orderBy?: {
    readonly field: SampleName;
    readonly direction: "ascending" | "descending";
  };
  /** All of them hold. */
  readonly where?: readonly SampleCondition[];
  readonly period?: SampleName;
  readonly asOf?: { readonly field: SampleName };
}

export interface SampleField extends Pick<
  DataField,
  | "type"
  | "format"
  | "required"
  | "aggregate"
  | "role"
  | "visibility"
  | "filterable"
> {
  readonly label: SampleText;
  /** The business term (`semantic.name`) — read by features that look a word up in the data. */
  readonly semantic?: SampleText;
  readonly sharedDefinition?: SampleName;
  readonly options?:
    | readonly SampleOption[]
    | { readonly content: SampleContentOptions }
    | "limitLevels";
  readonly numberFormat?: DataField["numberFormat"] | "currency";
  readonly unit?:
    { readonly text: SampleText } | { readonly fieldId: SampleName };
  readonly reference?: SampleReference;
  readonly formula?: string;
  readonly rollup?: SampleRollup;
  readonly limit?: {
    readonly max: LimitValue;
    readonly min?: LimitValue;
    readonly warn?: LimitStep;
    readonly action?: LimitStep;
    readonly direction?: "up" | "down";
  };
  readonly limitPart?: {
    readonly of: SampleName;
    readonly part: "level" | "remaining" | "ratio";
  };
  readonly children?: Readonly<Record<string, SampleField>>;
  /** An object · array field's title: a key of `children`. */
  readonly titleField?: string;
}

export interface SamplePeriod {
  readonly start: SampleName;
  readonly end: SampleName;
  readonly label: SampleText;
  readonly dateOnly?: true;
}

export interface SampleTable {
  readonly name: SampleText;
  readonly description: SampleText;
  readonly keyField: SampleName;
  readonly titleField?: SampleName;
  readonly periods?: Readonly<Record<string, SamplePeriod>>;
  /** Field key → field, in column order. */
  readonly fields: Readonly<Record<string, SampleField>>;
}

/** Breakdown §8 — what a component reads of a table: roles hold one field, templates follow paths. */
export interface SampleUse {
  readonly component: string;
  readonly table: SampleName;
  readonly roles: Readonly<Record<string, SampleName | readonly SampleName[]>>;
  /** Item text by part (`title` · `description`): a path of fields (`reference → its field`). */
  readonly template?: Readonly<Record<string, readonly SampleName[]>>;
  readonly groupBy?: SampleName;
}

export type SampleRow = Record<string, unknown>;
export type SampleRows = Record<string, SampleRow[]>;

export interface SampleTables {
  readonly tables: Readonly<Record<string, SampleTable>>;
  readonly uses?: readonly SampleUse[];
}
export interface SampleConcepts extends SampleTables {
  /** Stored fields only. */
  rows(world: SampleWorld): SampleRows;
}
export interface SampleModel extends SampleTables {
  readonly id: string;
  /** How the creation screen calls it. */
  readonly name: SampleText;
  readonly description: SampleText;
  readonly industries: readonly SampleIndustryId[];
  /** Aggregates the model puts on the shared tables. */
  readonly sharedFields?: Readonly<
    Record<string, Readonly<Record<string, SampleField>>>
  >;
  /** The existing fields the model's rows rest on (`§items.unit`) — compared before appending. */
  readonly dependsOn?: readonly SampleName[];
  /**
   * The shared tables the rows rest on as a whole, also where no new row points at one: a team's
   * spending is its department's, so a team that moved matters though only departments are named.
   */
  readonly dependsOnAll?: readonly SampleName[];
  rows(world: SampleWorld): SampleRows;
}
