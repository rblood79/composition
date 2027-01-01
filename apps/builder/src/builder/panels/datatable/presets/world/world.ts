/**
 * ADR-355 — one made-up organization and what happened to it in a year (breakdown §3). The shared
 * tables and every model read their rows from here: the hours a component has used are the hours its
 * aircraft flew while it was mounted, whether or not the operations model is in the document.
 *
 * Pure: the same five inputs give the same world. Each part draws from its own random stream
 * (`stream(name)`), so a change to one part's making does not move another's rows. Texts are kept as
 * pairs and numbers are drawn without looking at the language. Hours are whole tenths until a row is
 * written — sums stay exact.
 */
import {
  createRandom,
  hashSeed,
  type SeededRandom,
} from "@composition/sample-data";
import { sampleContent } from "./industries";
import type {
  SampleAssetType,
  SampleContent,
  SampleItemNode,
  SampleJobFamily,
  SampleSpotRole,
} from "./industries/content";
import { FAMILY_NAMES, GIVEN_NAMES } from "./industries/people";
import { SAMPLE_COUNTS, type SampleCounts } from "./sizes";
import type { SampleText, SampleWorldInput } from "./types";

export const DAY = 86_400_000;

export interface WorldOrg {
  readonly code: string;
  readonly name: SampleText;
  readonly parent?: WorldOrg;
  readonly depth: number;
  readonly kind: string;
  readonly families: readonly SampleJobFamily[];
  readonly assets: readonly string[];
  readonly site: number;
  head?: WorldPerson;
}
export interface WorldPerson {
  readonly id: string;
  readonly name: SampleText;
  readonly org: WorldOrg;
  /** 1 (lowest) ~ 6. */
  readonly grade: number;
  readonly jobFamily: SampleJobFamily;
  readonly qualification?: string;
  readonly employment: "regular" | "contract" | "dispatched";
  readonly status: "active" | "leave" | "retired";
  readonly availability: "available" | "off" | "training";
  readonly hiredOn: number;
  readonly leftOn?: number;
  readonly manager?: WorldPerson;
}
export interface WorldLocation {
  readonly code: string;
  readonly name: SampleText;
  readonly parent?: WorldLocation;
  readonly kind: "site" | "building" | "zone" | "spot";
  readonly role?: SampleSpotRole;
  readonly site: number;
  readonly capacity?: number;
}
export interface WorldItem {
  readonly code: string;
  readonly name: SampleText;
  readonly parent?: WorldItem;
  readonly category: string;
  readonly kind: SampleItemNode["kind"] | "consumable";
  readonly model: string;
  readonly system: string;
  readonly perParent?: number;
  readonly unit: "EA" | "kg" | "L";
  /** Thousand won. */
  readonly price: number;
  readonly node?: SampleItemNode;
  readonly safetyStock?: number;
  readonly reorderPoint?: number;
}
export interface WorldComponent {
  readonly serial: string;
  readonly item: WorldItem;
  readonly node: SampleItemNode;
  readonly site: number;
  madeOn: number;
  parent?: WorldComponent;
  storedAt?: WorldLocation;
  status: "inService" | "mounted" | "stored" | "repair" | "scrapped";
  /** Tenths of an hour. */
  initialHours: number;
  initialCycles: number;
  usedHours: number;
  usedCycles: number;
}
/** One stay of a component on another (`end` absent = still there). */
export interface WorldMount {
  readonly component: WorldComponent;
  readonly host: WorldComponent;
  /** Which of the same parts on the host (1 …). */
  readonly position: number;
  readonly start: number;
  end?: number;
  reason?: "life" | "defect" | "periodic" | "moved";
  /** What the component had used since acceptance when it was put on · taken off. */
  readonly usedAtStart: number;
  usedAtEnd?: number;
}
export interface WorldAsset {
  readonly code: string;
  readonly name: SampleText;
  readonly type: SampleAssetType;
  readonly org: WorldOrg;
  readonly root: WorldComponent;
  readonly home: WorldLocation;
  readonly introducedOn: number;
  /** The first day this world has records of it. */
  readonly acceptedOn: number;
  readonly initialUses: number;
  uses: number;
  /** Tenths of an hour since the last hour-based inspection. */
  sinceInspection: number;
}
/** A stay at a maintenance spot, or work on a fixed asset where it stands (`end` absent = still on). */
export interface WorldVisit {
  readonly asset: WorldAsset;
  readonly spot: WorldLocation;
  readonly start: number;
  readonly end?: number;
  readonly purpose: "maintenance" | "inspection";
  readonly waitingParts: boolean;
  readonly swap: boolean;
}
export interface WorldOperation {
  readonly asset: WorldAsset;
  readonly operator: WorldPerson;
  readonly day: number;
  /** Tenths of an hour. */
  readonly hours: number;
  readonly uses: number;
  readonly cycles: number;
}
export interface WorldInspection {
  readonly asset: WorldAsset;
  readonly day: number;
}

/** Days someone is not at work: `[from, to)`. */
export interface WorldAbsence {
  readonly person: WorldPerson;
  readonly kind: "leave" | "training" | "trip";
  readonly from: number;
  readonly to: number;
  /** A leave of absence (`people.status`), not a few days off. */
  readonly isLong: boolean;
}

export interface SampleWorld {
  readonly input: SampleWorldInput;
  readonly content: SampleContent;
  readonly counts: SampleCounts;
  /** A part's own random numbers — the same however many other parts are read. */
  readonly stream: (name: string) => SeededRandom;
  /** Midnight (UTC) of the input's date, and the first day of the twelve months it closes. */
  readonly now: number;
  readonly start: number;
  readonly orgs: readonly WorldOrg[];
  readonly people: readonly WorldPerson[];
  readonly locations: readonly WorldLocation[];
  readonly items: readonly WorldItem[];
  readonly assets: readonly WorldAsset[];
  readonly components: readonly WorldComponent[];
  readonly mounts: readonly WorldMount[];
  readonly visits: readonly WorldVisit[];
  readonly operations: readonly WorldOperation[];
  readonly inspections: readonly WorldInspection[];
  readonly absences: readonly WorldAbsence[];
  /** Whether someone is away on any day from one to another (both counted). */
  readonly isAbsent: (
    person: WorldPerson,
    from: number,
    to?: number,
  ) => boolean;
}

export const numbered = (value: SampleText, n: number | string): SampleText => [
  value[0].replace("{n}", String(n)),
  value[1].replace("{n}", String(n)),
];
const joined = (a: SampleText, b: SampleText): SampleText => [
  `${a[0]} ${b[0]}`,
  `${a[1]} ${b[1]}`,
];
const pad = (value: number, length = 4) => String(value).padStart(length, "0");

export function createSampleWorld(input: SampleWorldInput): SampleWorld {
  if (input.size === "structure") throw new Error("SAMPLE_WORLD_WITHOUT_ROWS");
  const content = sampleContent(input.industry);
  const counts = SAMPLE_COUNTS[input.size];
  const now = Date.parse(`${input.refDate}T00:00:00Z`);
  if (!Number.isFinite(now)) throw new Error("SAMPLE_WORLD_DATE");
  const today = new Date(now);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11, 1);
  const stream = (name: string) =>
    createRandom(
      hashSeed(`${input.industry}/${input.size}/${input.seed}/${name}`),
    );

  const orgs = makeOrgs(content, counts);
  const people = makePeople(content, counts, orgs, now, stream("people"));
  const locations = makeLocations(content, counts);
  const items = makeItems(content, counts, stream("items"));
  const fleet = makeFleet(
    { content, counts, now, start, orgs, locations, items, people },
    stream,
  );
  const absences = makeAbsences(
    { counts, now, people, operations: fleet.operations },
    stream("absences"),
  );
  const awayOf = new Map<WorldPerson, WorldAbsence[]>();
  for (const absence of absences)
    awayOf.set(absence.person, [
      ...(awayOf.get(absence.person) ?? []),
      absence,
    ]);
  return {
    absences,
    isAbsent: (person, from, to = from) =>
      (awayOf.get(person) ?? []).some(
        (absence) => absence.from <= to && from < absence.to,
      ),
    input,
    content,
    counts,
    stream,
    now,
    start,
    orgs,
    people,
    locations,
    items,
    ...fleet,
  };
}

// ── organization ────────────────────────────────────────────────────────────

function makeOrgs(content: SampleContent, counts: SampleCounts): WorldOrg[] {
  const root: WorldOrg = {
    code: "U-000",
    name: content.root.name,
    depth: 0,
    kind: content.root.kind,
    families: content.root.families,
    assets: [],
    site: 0,
  };
  const groups = content.groups
    .slice(0, counts.groups)
    .map((group, index): WorldOrg => ({
      code: `U-${pad((index + 1) * 10, 3)}`,
      name: group.name,
      parent: root,
      depth: 1,
      kind: group.kind,
      families: group.families,
      assets: group.assets ?? [],
      site: index % counts.sites,
    }));
  const orgs = [root, ...groups];
  for (let index = 0; orgs.length < counts.orgs; index += 1) {
    const at = index % groups.length;
    const group = groups[at]!;
    const n = Math.floor(index / groups.length) + 1;
    orgs.push({
      ...group,
      code: `${group.code}-${n}`,
      name: joined(group.name, numbered(content.groups[at]!.team, n)),
      parent: group,
      depth: 2,
    });
  }
  return orgs;
}

function makePeople(
  content: SampleContent,
  counts: SampleCounts,
  orgs: readonly WorldOrg[],
  now: number,
  random: SeededRandom,
): WorldPerson[] {
  const names = random.shuffle(
    FAMILY_NAMES.flatMap((family) =>
      GIVEN_NAMES.map((given): SampleText => [
        `${given[0]} ${family[0]}`,
        `${family[1]}${given[1]}`,
      ]),
    ),
  );
  const people: WorldPerson[] = [];
  const inspectors = content.options.qualifications.at(-1)!.value;
  const add = (org: WorldOrg, index: number): WorldPerson => {
    const number = people.length;
    const head = org.head;
    // (The last ones to be placed: a unit's head · its first members are in post.)
    const left = counts.people - number;
    const status =
      head && left <= Math.ceil(counts.people * 0.04)
        ? "retired"
        : head && left <= Math.ceil(counts.people * 0.08)
          ? "leave"
          : "active";
    const jobFamily = head
      ? org.families[index % org.families.length]!
      : org.families[0]!;
    const hiredOn =
      now -
      DAY *
        (head && random.bool(0.12)
          ? random.int(20, 330)
          : random.int(400, head ? 3600 : 8000));
    const person: WorldPerson = {
      id: `P-${pad(number + 1)}`,
      name: names[number % names.length]!,
      org,
      // (A head stands above every member: 6 · 5 · 4 by depth, members 1 ~ 3.)
      grade: head ? random.int(1, 3) : 6 - org.depth,
      jobFamily,
      ...(jobFamily === "operations" && org.assets.length
        ? { qualification: org.assets[index % org.assets.length] }
        : jobFamily === "maintenance" && index % 3 === 0
          ? { qualification: inspectors }
          : {}),
      employment: random.weighted([
        { value: "regular" as const, weight: 8 },
        { value: "contract" as const, weight: 1 },
        { value: "dispatched" as const, weight: 1 },
      ]),
      status,
      availability:
        status !== "active"
          ? "off"
          : !head
            ? "available"
            : random.weighted([
                { value: "available" as const, weight: 92 },
                { value: "off" as const, weight: 5 },
                { value: "training" as const, weight: 3 },
              ]),
      hiredOn,
      ...(status === "retired"
        ? {
            leftOn: Math.max(
              hiredOn + 10 * DAY,
              now - random.int(5, 320) * DAY,
            ),
          }
        : {}),
      manager: head ?? org.parent?.head,
    };
    people.push(person);
    return person;
  };
  for (const org of orgs) org.head = add(org, 0);
  // (Two flying the assets for one of the rest, so that every asset type has its operators.)
  const seats = orgs.flatMap((org) =>
    org.depth === 0 ? [org] : org.assets.length ? [org, org, org] : [org, org],
  );
  const held = new Map<WorldOrg, number>();
  for (let index = 0; people.length < counts.people; index += 1) {
    const org = seats[(index * 7) % seats.length]!;
    const member = held.get(org) ?? 0;
    held.set(org, member + 1);
    add(org, member);
  }
  return people;
}

/**
 * Who is away when — today's by what the shared table says (`people.availability`), then a few days
 * of others in the four weeks round it. Every model picks its people by this: no one works on a day
 * away. No more than a third of a job family has such days, so there is always someone.
 */
function makeAbsences(
  base: {
    readonly counts: SampleCounts;
    readonly now: number;
    readonly people: readonly WorldPerson[];
    readonly operations: readonly WorldOperation[];
  },
  random: SeededRandom,
): WorldAbsence[] {
  const { counts, now, people, operations } = base;
  const ran = new Map<WorldPerson, Set<number>>();
  for (const { operator, day } of operations)
    ran.set(operator, (ran.get(operator) ?? new Set()).add(day));
  const absences: WorldAbsence[] = [];
  const present = people.filter((person) => person.status !== "retired");
  for (const person of present) {
    if (person.availability === "available") continue;
    const isLong = person.status === "leave";
    const earliest = Math.max(
      person.hiredOn,
      ...(ran.get(person) ?? new Set<number>()),
    );
    absences.push({
      person,
      kind: person.availability === "training" ? "training" : "leave",
      from: Math.max(
        earliest + DAY,
        now - (isLong ? random.int(20, 120) : random.int(0, 3)) * DAY,
      ),
      to: now + (isLong ? random.int(20, 120) : random.int(1, 5)) * DAY,
      isLong,
    });
  }
  const today = absences.length;
  const others = new Map<SampleJobFamily, number>();
  const turn = random.shuffle(
    present.filter((person) => person.availability === "available"),
  );
  for (const person of turn) {
    if (absences.length - today >= counts.absences) break;
    const family = present.filter(
      (item) => item.jobFamily === person.jobFamily,
    ).length;
    const held = others.get(person.jobFamily) ?? 0;
    if (held >= Math.floor(family / 3)) continue;
    const from = now + random.int(-14, 13) * DAY;
    const length = random.int(1, 3);
    const kind = random.pick(["leave", "training", "trip"] as const);
    const days = Array.from({ length }, (_, at) => from + at * DAY);
    if (
      from <= person.hiredOn + 3 * DAY ||
      days.includes(now) ||
      days.some((day) => ran.get(person)?.has(day)) ||
      // (Who runs the assets may be planned to in the weeks ahead.)
      (person.jobFamily === "operations" && days.at(-1)! >= now)
    )
      continue;
    others.set(person.jobFamily, held + 1);
    absences.push({
      person,
      kind,
      from,
      to: from + length * DAY,
      isLong: false,
    });
  }
  return absences;
}

// ── locations ───────────────────────────────────────────────────────────────

const SPOT_CAPACITY: Partial<Record<SampleSpotRole, number>> = {
  standby: 2,
  maintenance: 2,
};
/** Spots per zone before another zone is opened. */
const ZONE_SPOTS = 8;

function makeLocations(
  content: SampleContent,
  counts: SampleCounts,
): WorldLocation[] {
  const locations: WorldLocation[] = [];
  interface Building {
    location: WorldLocation;
    zones: { location: WorldLocation; spots: number }[];
    spots: number;
    at: number;
  }
  const buildings: Building[] = [];
  const openZone = (building: Building) => {
    const { zone } = content.buildings[building.at]!;
    const n = building.zones.length + 1;
    const location: WorldLocation = {
      code: `${building.location.code}-${n}`,
      name: joined(
        content.sites[building.location.site]!.name,
        numbered(zone, n),
      ),
      parent: building.location,
      kind: "zone",
      role: building.location.role,
      site: building.location.site,
    };
    locations.push(location);
    building.zones.push({ location, spots: 0 });
  };
  content.sites.slice(0, counts.sites).forEach((site, index) => {
    const location: WorldLocation = {
      code: `L-${index + 1}`,
      name: site.name,
      kind: "site",
      site: index,
    };
    locations.push(location);
    content.buildings.forEach((building, at) => {
      const made: Building = {
        location: {
          code: `L-${index + 1}${"ABCDEF"[at]}`,
          name: joined(site.name, building.name),
          parent: location,
          kind: "building",
          role: building.role,
          site: index,
        },
        zones: [],
        spots: 0,
        at,
      };
      locations.push(made.location);
      buildings.push(made);
      if (building.role !== "office") openZone(made);
    });
  });
  // (Round the sites: a place to stand, to store, to stand, to repair, and now and then an office.)
  const turn: SampleSpotRole[] = [
    "standby",
    "storage",
    "maintenance",
    "standby",
    "storage",
    "office",
    "storage",
  ];
  for (let index = 0; locations.length < counts.locations; index += 1) {
    const site = index % counts.sites;
    const role = turn[Math.floor(index / counts.sites) % turn.length]!;
    const building = buildings.find(
      (item) => item.location.site === site && item.location.role === role,
    )!;
    const zone = building.zones.at(-1);
    if (!zone || zone.spots >= ZONE_SPOTS) {
      openZone(building);
      continue;
    }
    zone.spots += 1;
    building.spots += 1;
    const capacity = SPOT_CAPACITY[role];
    locations.push({
      code: `${zone.location.code}-${pad(zone.spots, 2)}`,
      name: joined(
        zone.location.name,
        numbered(content.buildings[building.at]!.spot, building.spots),
      ),
      parent: zone.location,
      kind: "spot",
      role,
      site,
      ...(capacity ? { capacity } : {}),
    });
  }
  return locations;
}

// ── items ───────────────────────────────────────────────────────────────────

function makeItems(
  content: SampleContent,
  counts: SampleCounts,
  random: SeededRandom,
): WorldItem[] {
  const categories = new Set(
    content.categories.slice(0, counts.itemCategories).map((item) => item.code),
  );
  // (A smaller world has fewer categories: an item stands in the nearest one there is.)
  const categoryOf = (code: string): string => {
    let at = code;
    while (!categories.has(at) && at.includes("."))
      at = at.slice(0, at.lastIndexOf("."));
    return categories.has(at) ? at : content.categories[0]!.code;
  };
  const items: WorldItem[] = [];
  const stock = (unit: WorldItem["unit"], price: number) => {
    const safetyStock =
      unit === "EA" && price > 100
        ? random.int(2, 6)
        : random.int(4, 20) * (unit === "EA" ? 10 : 5);
    return {
      safetyStock,
      reorderPoint: Math.max(1, Math.floor(safetyStock * 0.4)),
    };
  };
  const roots: WorldItem[] = [];
  const structures = [...content.assetTypes, ...content.products];
  const bought = new Set(
    content.products
      .map((product) => product.structure)
      .filter((structure) => structure.system !== "product"),
  );
  // (Several goods may be of one line: their numbers go on.)
  const numbers = new Map<string, number>();
  for (const { model, structure } of structures) {
    const prefix = `I-${model.slice(0, 3).toUpperCase()}`;
    let number = numbers.get(prefix) ?? 0;
    const walk = (node: SampleItemNode, parent?: WorldItem) => {
      const item: WorldItem = {
        code: `${prefix}-${pad((number += 1), 3)}`,
        name: node.name,
        ...(parent ? { parent, perParent: node.quantity } : {}),
        category: categoryOf(node.category),
        kind: node.kind,
        model,
        system: node.system,
        unit: node.unit ?? "EA",
        price: node.price,
        node,
        // (Whole assets and large assemblies are ordered one by one.)
        ...(node.kind === "part" ||
        (bought.has(node) && node.kind === "product")
          ? stock("EA", node.price)
          : {}),
      };
      items.push(item);
      if (!parent) roots.push(item);
      for (const child of node.children) walk(child, item);
    };
    walk(structure);
    numbers.set(prefix, number);
  }
  const hosts = items.filter(
    (item) =>
      (item.kind === "assembly" || item.kind === "module") &&
      item.system !== "goods",
  );
  for (const fitting of content.fittings.slice(0, counts.fittings))
    for (const host of hosts) {
      if (items.length >= counts.items) break;
      const category = categoryOf(
        `${host.node!.category.split(".")[0]}.fitting`,
      );
      items.push({
        code: `${host.code}-${pad(content.fittings.indexOf(fitting) + 1, 2)}`,
        name: joined(host.name, fitting.name),
        parent: host,
        perParent: random.int(1, 4),
        category,
        kind: "part",
        model: host.model,
        system: host.system,
        unit: "EA",
        price: fitting.price,
        ...stock("EA", fitting.price),
      });
    }
  // (Round the supplies, a size at a time; past the sizes, a second and third finish.)
  const finishes = ["", " S", " H", " P"];
  for (let index = 0; items.length < counts.items; index += 1) {
    const supply = content.supplies[index % content.supplies.length]!;
    const round = Math.floor(index / content.supplies.length);
    const spec = supply.specs[round % supply.specs.length]!;
    const finish = finishes[Math.floor(round / supply.specs.length)];
    if (finish === undefined) break;
    items.push({
      code: `I-SUP-${pad(index + 1)}`,
      name: joined(supply.name, [spec + finish, spec + finish]),
      category: categoryOf(supply.category),
      kind: supply.kind,
      model: "common",
      system: "general",
      unit: supply.unit,
      price: supply.price * (1 + (round % supply.specs.length) * 0.15),
      ...stock(supply.unit, supply.price),
    });
  }
  return items;
}

// ── the fleet and its year ──────────────────────────────────────────────────

interface FleetBase {
  readonly content: SampleContent;
  readonly counts: SampleCounts;
  readonly now: number;
  readonly start: number;
  readonly orgs: readonly WorldOrg[];
  readonly people: readonly WorldPerson[];
  readonly locations: readonly WorldLocation[];
  readonly items: readonly WorldItem[];
}

/** A component's children by the day the simulation stands at. */
type Mounted = Map<WorldComponent, WorldMount[]>;

function makeFleet(base: FleetBase, stream: (name: string) => SeededRandom) {
  const { content, counts, now, start, orgs, people, locations, items } = base;
  const random = stream("fleet");
  const components: WorldComponent[] = [];
  const mounts: WorldMount[] = [];
  const mounted: Mounted = new Map();
  const itemOf = new Map(
    items.flatMap((item) => (item.node ? [[item.node, item] as const] : [])),
  );
  const serials = new Map<string, number>();

  const mount = (
    component: WorldComponent,
    host: WorldComponent,
    position: number,
    day: number,
  ) => {
    const stay: WorldMount = {
      component,
      host,
      position,
      start: day,
      usedAtStart: component.usedHours,
    };
    mounts.push(stay);
    mounted.set(host, [...(mounted.get(host) ?? []), stay]);
    component.parent = host;
    component.status = "mounted";
    component.storedAt = undefined;
    return stay;
  };
  const unmount = (
    stay: WorldMount,
    day: number,
    reason: NonNullable<WorldMount["reason"]>,
  ) => {
    stay.end = day;
    stay.reason = reason;
    stay.usedAtEnd = stay.component.usedHours;
    mounted.set(
      stay.host,
      mounted.get(stay.host)!.filter((item) => item !== stay),
    );
    stay.component.parent = undefined;
  };
  /** A unit of a structure's node with every serial-tracked unit below it. */
  const build = (
    structure: SampleItemNode,
    site: number,
    day: number,
    madeOn: number,
  ): WorldComponent => {
    const item = itemOf.get(structure)!;
    const number = (serials.get(item.code) ?? 0) + 1;
    serials.set(item.code, number);
    const component: WorldComponent = {
      serial: `${item.code.slice(2)}-${pad(number)}`,
      item,
      node: structure,
      site,
      madeOn,
      status: "inService",
      initialHours: 0,
      initialCycles: 0,
      usedHours: 0,
      usedCycles: 0,
    };
    components.push(component);
    for (const child of structure.children)
      if (child.serial)
        for (let position = 1; position <= child.quantity; position += 1)
          mount(build(child, site, day, madeOn), component, position, day);
    return component;
  };

  // ── assets where they stand
  const yearsOf = (since: number) => (start - since) / (365 * DAY);
  const usesPerYear = ({ hours, uses, yearlyHours }: SampleAssetType) =>
    (yearlyHours * (uses[0] + uses[1])) / (hours[0] + hours[1]);
  const typeTurn = content.assetTypes.flatMap((type) =>
    Array.from({ length: type.share }, () => type),
  );
  const spotsOf = (role: SampleSpotRole, site: number) =>
    locations.filter(
      (item) =>
        item.kind === "spot" && item.role === role && item.site === site,
    );
  const homes = new Map<WorldLocation, number>();
  const holders = new Map<string, number>();
  const assets: WorldAsset[] = [];
  const typeNumbers = new Map<string, number>();
  for (let index = 0; index < counts.assets; index += 1) {
    const type = typeTurn[index % typeTurn.length]!;
    const units = orgs.filter((org) => org.assets.includes(type.kind));
    const teams = units.filter((org) => org.depth === 2);
    const held = holders.get(type.kind) ?? 0;
    holders.set(type.kind, held + 1);
    const pool = teams.length ? teams : units;
    const org = pool[held % pool.length]!;
    const free = (site: number) =>
      spotsOf("standby", site).find(
        (spot) => (homes.get(spot) ?? 0) < spot.capacity!,
      );
    const home =
      free(org.site) ??
      Array.from({ length: counts.sites }, (_, site) => free(site)).find(
        Boolean,
      );
    if (!home) throw new Error("SAMPLE_WORLD_NO_STANDBY_SPOT");
    homes.set(home, (homes.get(home) ?? 0) + 1);
    // (A few came during the year: the number held changes from month to month.)
    const late = index >= 5 && index % 6 === 5;
    const introducedOn = late
      ? start + random.int(20, Math.max(21, (now - start) / DAY - 90)) * DAY
      : start - random.int(400, 4000) * DAY;
    const acceptedOn = Math.max(start, introducedOn);
    const number = (typeNumbers.get(type.kind) ?? 0) + 1;
    typeNumbers.set(type.kind, number);
    const tail = 100 + number;
    assets.push({
      code: `${type.prefix}-${tail}`,
      name: numbered(type.name, tail),
      type,
      org,
      root: build(
        type.structure,
        home.site,
        acceptedOn,
        introducedOn - random.int(30, 200) * DAY,
      ),
      home,
      introducedOn,
      acceptedOn,
      initialUses: late
        ? 0
        : Math.round(yearsOf(introducedOn) * usesPerYear(type)),
      uses: 0,
      sinceInspection: late
        ? 0
        : Math.round(type.inspectionInterval * 10 * random.float(0, 0.6)),
    });
  }
  const old = assets.filter((asset) => asset.introducedOn < start);

  // ── visits to maintenance, laid out before the year is run
  const visits = makeVisits(
    { counts, now, start, assets: old, spotsOf },
    stream("visits"),
  );

  // ── the year, day by day
  const spares = new Map<
    SampleAssetType,
    { component: WorldComponent; ready: number }[]
  >();
  const majorOf = (type: SampleAssetType) =>
    type.structure.children.find((child) => child.key === type.majorKey)!;
  for (const type of new Set(
    visits.filter((visit) => visit.swap).map((visit) => visit.asset.type),
  )) {
    const site = visits.find((visit) => visit.asset.type === type)!.spot.site;
    const spare = build(majorOf(type), site, start, start - 400 * DAY);
    spare.status = "stored";
    spares.set(type, [{ component: spare, ready: start }]);
  }

  const under = (component: WorldComponent): WorldComponent[] => [
    component,
    ...(mounted.get(component) ?? []).flatMap((stay) => under(stay.component)),
  ];
  const worn: WorldComponent[] = [];
  const fresh = new Set<WorldComponent>();
  const swap = (visit: WorldVisit, wear: SeededRandom) => {
    const { asset } = visit;
    const pool = spares.get(asset.type)!;
    const day = visit.start + DAY;
    const ready = pool.findIndex((item) => item.ready <= day);
    const stays = (mounted.get(asset.root) ?? []).filter(
      (item) => item.component.node === majorOf(asset.type),
    );
    const stay = stays[wear.int(0, stays.length - 1)];
    if (ready < 0 || !stay) return;
    const spare = pool.splice(ready, 1)[0]!.component;
    const removed = stay.component;
    unmount(stay, day, "periodic");
    mount(spare, asset.root, stay.position, day);
    // (In the shop the worn part in it is replaced; the unit then waits for the next asset.)
    const back = day + wear.int(18, 30) * DAY;
    removed.status = back > now ? "repair" : "stored";
    pool.push({ component: removed, ready: back });
    const part = under(removed)
      .flatMap((item) => mounted.get(item) ?? [])
      .find((item) => item.component.node.key === asset.type.wearKey);
    const change = day + 2 * DAY;
    if (!part || change >= now) return;
    unmount(part, change, "life");
    part.component.status = "scrapped";
    worn.push(part.component);
    const next = build(
      part.component.node,
      part.component.site,
      change,
      change - wear.int(30, 200) * DAY,
    );
    fresh.add(next);
    mount(next, part.host, part.position, change);
  };

  const planned = planOperations(
    { counts, now, assets, visits },
    stream("operations"),
  );
  const operators = operatorsOf(content, people, now);
  const operations: WorldOperation[] = [];
  const inspections: WorldInspection[] = [];
  const wear = stream("swaps");
  const draw = stream("records");
  const events = [
    ...visits.map((visit) => ({ day: visit.start, visit })),
    ...planned.map((plan) => ({ day: plan.day, plan })),
  ].sort((a, b) => a.day - b.day);
  let busyDay = 0;
  let busy = new Set<WorldPerson>();
  for (const event of events) {
    if ("visit" in event) {
      if (event.visit.swap) swap(event.visit, wear);
      // (Whatever the visit is for, the asset is inspected before it goes back.)
      if (event.visit.end) event.visit.asset.sinceInspection = 0;
      continue;
    }
    const { asset } = event.plan;
    if (event.day !== busyDay) {
      busyDay = event.day;
      busy = new Set();
    }
    const operator = operators(asset.type.kind).find(
      (person) => !busy.has(person) && person.hiredOn <= event.day,
    );
    if (!operator) continue;
    busy.add(operator);
    const { type } = asset;
    const hours = Math.round(draw.float(type.hours[0], type.hours[1], 1) * 10);
    const uses = draw.int(type.uses[0], type.uses[1]);
    const cycles = uses * type.cyclesPerUse;
    // (Never past the interval: the inspection comes before the run that would cross it.)
    if (asset.sinceInspection + hours >= type.inspectionInterval * 10) {
      inspections.push({ asset, day: event.day });
      asset.sinceInspection = 0;
    }
    asset.sinceInspection += hours;
    asset.uses += uses;
    for (const component of under(asset.root)) {
      component.usedHours += hours;
      component.usedCycles += cycles;
    }
    operations.push({
      asset,
      operator,
      day: event.day,
      hours,
      uses,
      cycles,
    });
  }

  // (A unit that went on to another asset was taken off for that.)
  for (const [index, stay] of mounts.entries())
    if (
      stay.reason === "periodic" &&
      mounts.some(
        (next, at) =>
          at > index &&
          next.component === stay.component &&
          next.host !== stay.host,
      )
    )
      stay.reason = "moved";
  // (What each had used when it was accepted, from how worn it is to be now.)
  setWear({ components, assets, worn, fresh, start }, stream("wear"));
  const storage = new Map<number, WorldLocation[]>();
  let shelf = 0;
  for (const component of components)
    if (
      component.status === "stored" ||
      component.status === "repair" ||
      component.status === "scrapped"
    ) {
      if (!storage.has(component.site))
        storage.set(component.site, spotsOf("storage", component.site));
      const shelves = storage.get(component.site)!;
      component.storedAt = shelves[(shelf += 1) % shelves.length]!;
    }
  return { assets, components, mounts, visits, operations, inspections };
}

/** Operators of a type, taking turns: each call starts one further on. */
function operatorsOf(
  content: SampleContent,
  people: readonly WorldPerson[],
  now: number,
) {
  const byKind = new Map(
    content.assetTypes.map((type) => [
      type.kind,
      people.filter(
        (person) =>
          person.jobFamily === "operations" &&
          person.qualification === type.kind &&
          // (Those who left may have flown before — leave them out: their hours would need a date.)
          person.status === "active" &&
          person.hiredOn < now,
      ),
    ]),
  );
  const turns = new Map<string, number>();
  return (kind: string): WorldPerson[] => {
    const all = byKind.get(kind)!;
    const turn = turns.get(kind) ?? 0;
    turns.set(kind, turn + 1);
    const at = all.length ? turn % all.length : 0;
    return [...all.slice(at), ...all.slice(0, at)];
  };
}

function makeVisits(
  base: {
    readonly counts: SampleCounts;
    readonly now: number;
    readonly start: number;
    readonly assets: readonly WorldAsset[];
    readonly spotsOf: (
      role: SampleSpotRole,
      site: number,
    ) => readonly WorldLocation[];
  },
  random: SeededRandom,
): WorldVisit[] {
  const { counts, now, start, assets, spotsOf } = base;
  const visits: WorldVisit[] = [];
  const meets = (visit: WorldVisit, from: number, to: number, room = 0) =>
    visit.start - room < to && (visit.end ?? Infinity) + room > from;
  const place = (
    asset: WorldAsset,
    from: number,
    to: number | undefined,
    rest: Pick<WorldVisit, "purpose" | "waitingParts" | "swap">,
  ): boolean => {
    const end = to ?? Infinity;
    if (
      visits.some(
        (visit) => visit.asset === asset && meets(visit, from, end, 7 * DAY),
      )
    )
      return false;
    const spot = asset.type.fixed
      ? asset.home
      : spotsOf("maintenance", asset.home.site).find(
          (item) =>
            visits.filter(
              (visit) => visit.spot === item && meets(visit, from, end),
            ).length < item.capacity!,
        );
    if (!spot) return false;
    visits.push({
      asset,
      spot,
      start: from,
      ...(to !== undefined ? { end: to } : {}),
      ...rest,
    });
    return true;
  };
  // Those going on now, one to an asset.
  const waiting = [
    ...Array<"maintenance">(counts.now.maintenance).fill("maintenance"),
    ...Array<"waitingParts">(counts.now.waitingParts).fill("waitingParts"),
    ...Array<"inspection">(counts.now.inspection).fill("inspection"),
  ];
  const turn = random.shuffle(assets);
  for (const status of waiting) {
    for (const asset of turn)
      if (
        !visits.some((visit) => visit.asset === asset) &&
        place(asset, now - random.int(1, 12) * DAY, undefined, {
          purpose: status === "inspection" ? "inspection" : "maintenance",
          waitingParts: status === "waitingParts",
          swap: false,
        })
      )
        break;
  }
  // The year's swaps: far enough apart that a unit taken off one asset is ready for the next.
  const days = Math.floor((now - start) / DAY);
  const types = [...new Set(assets.map((asset) => asset.type))];
  const byType = types.map((type) =>
    random.shuffle(assets.filter((asset) => asset.type === type)),
  );
  const lanes = Math.min(
    types.length,
    Math.max(1, Math.floor(counts.swaps / 2)),
  );
  for (let index = 0; index < counts.swaps; index += 1) {
    const lane = index % lanes;
    const pool = byType[lane]!;
    const turnNumber = Math.floor(index / lanes);
    const perLane = Math.ceil(counts.swaps / lanes);
    const day =
      20 + Math.floor(((days - 60) * (turnNumber + 0.5)) / perLane) + lane * 3;
    // (Another asset each time — the unit moves on to it.)
    for (let step = 0; step < pool.length; step += 1) {
      const asset = pool[(turnNumber + step) % pool.length]!;
      const from = start + day * DAY;
      if (
        place(asset, from, from + random.int(5, 9) * DAY, {
          purpose: "maintenance",
          waitingParts: false,
          swap: true,
        })
      )
        break;
    }
  }
  // The rest: scheduled checks and repairs.
  for (
    let left = counts.visits - counts.swaps, tries = 0;
    left > 0 && tries < counts.visits * 40;
    tries += 1
  ) {
    const asset = random.pick(assets);
    const from = start + random.int(10, days - 40) * DAY;
    if (
      place(asset, from, from + random.int(3, 12) * DAY, {
        purpose: random.bool(0.4) ? "inspection" : "maintenance",
        waitingParts: false,
        swap: false,
      })
    )
      left -= 1;
  }
  return visits.sort((a, b) => a.start - b.start);
}

/** The days each asset runs: spread over the days it stands ready. */
function planOperations(
  base: {
    readonly counts: SampleCounts;
    readonly now: number;
    readonly assets: readonly WorldAsset[];
    readonly visits: readonly WorldVisit[];
  },
  random: SeededRandom,
): { asset: WorldAsset; day: number }[] {
  const ready = base.assets.map((asset) => {
    const away = base.visits.filter((visit) => visit.asset === asset);
    const days: number[] = [];
    for (let day = asset.acceptedOn + DAY; day < base.now; day += DAY)
      if (
        !away.some(
          (visit) => visit.start <= day && (visit.end ?? Infinity) >= day,
        )
      )
        days.push(day);
    return { asset, days };
  });
  const total = ready.reduce((sum, item) => sum + item.days.length, 0);
  return ready.flatMap(({ asset, days }) => {
    const runs = Math.max(
      1,
      Math.floor((base.counts.operations * days.length) / total),
    );
    const step = days.length / runs;
    return Array.from({ length: runs }, (_, index) => ({
      asset,
      day: days[Math.floor((index + random.next()) * step)]!,
    }));
  });
}

/**
 * How worn each component is now decides what it had used at acceptance. A limit is passed only by a
 * part already taken off; on the assets there is at least one of each level below it (W11).
 */
function setWear(
  base: {
    readonly components: readonly WorldComponent[];
    readonly assets: readonly WorldAsset[];
    readonly worn: readonly WorldComponent[];
    readonly fresh: ReadonlySet<WorldComponent>;
    readonly start: number;
  },
  random: SeededRandom,
): void {
  const { components, assets, worn, fresh, start } = base;
  const levels = [
    () => random.float(0.2, 0.7, 3),
    () => random.float(0.82, 0.93, 3),
    () => random.float(0.955, 0.985, 3),
  ];
  const ofRoot = new Map(assets.map((asset) => [asset.root, asset]));
  const rateOf = new Map(
    assets.map((asset) => [asset.root.item.model, asset.type.yearlyHours]),
  );
  const young = new Set<WorldComponent>(
    assets
      .filter((asset) => asset.introducedOn >= start)
      .map((asset) => asset.root),
  );
  const isYoung = (component: WorldComponent): boolean =>
    young.has(component) || (!!component.parent && isYoung(component.parent));
  let number = 0;
  for (const component of components) {
    if (fresh.has(component)) continue;
    const asset = ofRoot.get(component);
    if (asset) {
      // (The asset itself: as old as its years.)
      const years = Math.max(0, (start - asset.introducedOn) / (365 * DAY));
      component.initialHours = Math.round(years * asset.type.yearlyHours * 10);
      component.initialCycles = asset.initialUses * asset.type.cyclesPerUse;
      continue;
    }
    const { lifeHours, lifeCycles } = component.node;
    const scrapped = worn.indexOf(component);
    let share: number;
    if (scrapped >= 0)
      share = scrapped === 0 ? 1.012 : random.float(0.955, 1.03, 3);
    else if (isYoung(component)) share = 0;
    else {
      const tracked = !!lifeHours && component.status === "mounted";
      const level =
        tracked && number < 3
          ? number
          : random.weighted([
              { value: 0, weight: 80 },
              { value: 1, weight: 14 },
              { value: 2, weight: 6 },
            ]);
      if (tracked) number += 1;
      share = levels[level]!();
    }
    const hours = Math.round((lifeHours ?? 9000) * 10 * share);
    component.initialHours = Math.max(0, hours - component.usedHours);
    const cycles = Math.round(
      (lifeCycles ?? 9000) * share * random.float(0.55, 0.92, 3),
    );
    component.initialCycles = Math.max(0, cycles - component.usedCycles);
    // (Old enough to have run that long — a unit may have come from an older asset.)
    const years =
      component.initialHours / 10 / rateOf.get(component.item.model)!;
    component.madeOn = Math.min(
      component.madeOn,
      start - Math.ceil(years * 365 + 60) * DAY,
    );
  }
}
