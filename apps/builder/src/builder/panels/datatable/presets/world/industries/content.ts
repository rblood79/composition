/** ADR-355 — what an industry fills in: names over the common ones, choices, and the world's shape. */
import type { SampleContentOptions, SampleOption, SampleText } from "../types";

export type SampleJobFamily =
  | "admin"
  | "sales"
  | "purchasing"
  | "production"
  | "quality"
  | "logistics"
  | "maintenance"
  | "operations";

/** A node of a design structure. `serial` = its units are tracked one by one (`components.kind`). */
export interface SampleItemNode {
  readonly key: string;
  readonly name: SampleText;
  readonly kind: "raw" | "part" | "assembly" | "module" | "product";
  readonly system: string;
  readonly category: string;
  /** Pieces in one parent. */
  readonly quantity: number;
  /** In thousand won. */
  readonly price: number;
  readonly unit?: "EA" | "kg" | "L";
  readonly serial?: "asset" | "major" | "module" | "assembly" | "part";
  readonly lifeHours?: number;
  readonly lifeCycles?: number;
  readonly children: readonly SampleItemNode[];
}

export interface SampleAssetType {
  /** `assets.kind` and the operators' `qualification`. */
  readonly kind: string;
  /** `items.model`. */
  readonly model: string;
  /** Asset numbers start with it. */
  readonly prefix: string;
  readonly name: SampleText;
  readonly structure: SampleItemNode;
  /** Of every six assets, how many. */
  readonly share: number;
  readonly hours: readonly [min: number, max: number];
  readonly uses: readonly [min: number, max: number];
  readonly cyclesPerUse: number;
  readonly inspectionInterval: number;
  /** What one runs in a year — how much an older asset had run when the records begin. */
  readonly yearlyHours: number;
  /** The unit that is taken off and put on another asset, and the part in it that wears out. */
  readonly majorKey: string;
  readonly wearKey: string;
  /** It stands where it is built: it is repaired there, not taken to a maintenance spot. */
  readonly fixed?: true;
  /** It delivers what leaves the shelves, up to so many kilograms. */
  readonly carries?: number;
  /** What a reading of the major unit says when it is new and when its life is used up. */
  readonly readings: Readonly<
    Record<
      "temperature" | "vibration" | "pressure",
      readonly [fresh: number, worn: number]
    >
  >;
}

export interface SampleOrgGroup {
  readonly name: SampleText;
  /** A team's name after its group's (`{n}` = its number). */
  readonly team: SampleText;
  readonly kind: string;
  readonly families: readonly SampleJobFamily[];
  /** The asset types its teams hold. */
  readonly assets?: readonly string[];
}

export type SampleSpotRole = "standby" | "maintenance" | "storage" | "office";
export interface SampleBuilding {
  readonly role: SampleSpotRole;
  readonly name: SampleText;
  readonly zone: SampleText;
  readonly spot: SampleText;
}

export interface SampleSite {
  readonly name: SampleText;
  readonly address: SampleText;
  readonly latitude: number;
  readonly longitude: number;
}

export interface SampleSupply {
  readonly name: SampleText;
  readonly category: string;
  readonly kind: "raw" | "consumable" | "part";
  readonly unit: "EA" | "kg" | "L";
  readonly price: number;
  readonly specs: readonly string[];
}

export interface SampleContent {
  /**
   * Names over the common ones: `§items` (a table) · `§people.grade` (a field) ·
   * `§items.kind=product` (a choice).
   */
  readonly names: Readonly<Record<string, SampleText>>;
  readonly options: Readonly<
    Record<SampleContentOptions, readonly SampleOption[]>
  >;
  readonly root: Omit<SampleOrgGroup, "team">;
  /** In the order they are founded: a small world has the first three. */
  readonly groups: readonly SampleOrgGroup[];
  readonly sites: readonly SampleSite[];
  readonly buildings: readonly SampleBuilding[];
  /** Parents before children: a smaller world takes the first ones. */
  readonly categories: readonly {
    readonly code: string;
    readonly name: SampleText;
    readonly parent?: string;
  }[];
  readonly assetTypes: readonly SampleAssetType[];
  /**
   * What the organization sells (their structure is not tracked by serial number). What it makes
   * itself is of the system `product`; `goods` it buys from suppliers, and keeps in stock but for sets.
   */
  readonly products: readonly {
    readonly model: string;
    readonly structure: SampleItemNode;
  }[];
  /** Small parts an assembly may have more of in a larger world. */
  readonly fittings: readonly {
    readonly name: SampleText;
    readonly price: number;
  }[];
  readonly supplies: readonly SampleSupply[];
  readonly partners: {
    /** Of the table's target (breakdown §6), how many there are. */
    readonly share: number;
    readonly kinds: readonly {
      readonly kind: "supplier" | "customer" | "carrier";
      readonly weight: number;
      /** Its lines of business: `partners.industry` and what a name of it ends with. */
      readonly lines: readonly (readonly [
        industry: string,
        suffix: SampleText,
      ])[];
    }[];
    readonly countries: readonly string[];
  };
  /** Mail addresses end with it (a reserved name — no mail can arrive). */
  readonly domain: string;
}

type NodeExtra = Partial<
  Pick<
    SampleItemNode,
    "quantity" | "unit" | "serial" | "lifeHours" | "lifeCycles"
  >
>;
/** One structure's node maker: its nodes share a system and a category unless they say otherwise. */
export const node = (
  key: string,
  name: SampleText,
  kind: SampleItemNode["kind"],
  [system, category, price]: readonly [string, string, number],
  extra: NodeExtra = {},
  children: readonly SampleItemNode[] = [],
): SampleItemNode => ({
  key,
  name,
  kind,
  system,
  category,
  price,
  quantity: 1,
  ...extra,
  children,
});

/** Goods bought to be sold: a line's (`model`) goods and the parts that are sold for them. */
export const goods = (
  model: string,
  category: string,
  code: string,
  [en, ko]: SampleText,
  price: number,
  parts: readonly (readonly [en: string, ko: string, price: number])[],
): SampleContent["products"][number] => ({
  model,
  structure: node(
    code,
    [`${code} ${en}`, `${code} ${ko}`],
    "product",
    ["goods", category, price],
    {},
    parts.map(([partEn, partKo, partPrice]) =>
      node(
        `${code} ${partEn}`,
        [`${code} ${partEn}`, `${code} ${partKo}`],
        "part",
        ["goods", "goods.accessory", partPrice],
      ),
    ),
  ),
});
/** A set of goods no shelf keeps: the supplier sends it when it is ordered. */
export const goodsSet = (
  model: string,
  category: string,
  code: string,
  [en, ko]: SampleText,
  price: number,
): SampleContent["products"][number] => ({
  model,
  structure: node(code, [`${code} ${en}`, `${code} ${ko}`], "assembly", [
    "goods",
    category,
    price,
  ]),
});
/** Categories by their codes: `supplies.fluid.oil` stands under `supplies.fluid`. */
export const categories = (
  list: readonly (readonly [code: string, en: string, ko: string])[],
): SampleContent["categories"] =>
  list.map(([code, en, ko]) => ({
    code,
    name: [en, ko],
    ...(code.includes(".")
      ? { parent: code.slice(0, code.lastIndexOf(".")) }
      : {}),
  }));
type SupplyLine = readonly [
  en: string,
  ko: string,
  category: string,
  kind: SampleSupply["kind"],
  unit: SampleSupply["unit"],
  price: number,
  specs: readonly string[],
];
export const supplies = (
  list: readonly SupplyLine[],
): SampleContent["supplies"] =>
  list.map(([en, ko, category, kind, unit, price, specs]) => ({
    name: [en, ko],
    category,
    kind,
    unit,
    price,
    specs,
  }));
export const NUMBERED = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `No. ${n}`);
