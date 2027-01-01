import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { sampleContent } from "../industries";
import { SAMPLE_INDUSTRIES } from "../types";
import { SAMPLE_COUNTS } from "../sizes";
import type {
  SampleLocaleId,
  SampleRow,
  SampleRows,
  SampleWorldInput,
} from "../types";
import { createSampleWorld, DAY, type SampleWorld } from "../world";

/**
 * ADR-355 G1 — the facts the shared tables keep (breakdown §3.3, W1 ~ W16), counted again from the
 * rows. W9 · W10 are counted from the world's events — who was mounted where, what each asset ran —
 * and never from what the maker added up.
 */
const SEEDS = [1, 2, 3, 20261231, 987654321];
const SIZES = ["small", "medium", "large"] as const;
const world = (
  overrides: Partial<SampleWorldInput> = {},
): { world: SampleWorld; rows: SampleRows } => {
  const made = createSampleWorld({
    industry: "defense",
    size: "small",
    seed: 1,
    refDate: "2026-12-31",
    locale: "ko",
    ...overrides,
  });
  return { world: made, rows: SAMPLE_CONCEPTS.rows(made) };
};
const byKey = (rows: SampleRow[], key: string) =>
  new Map(rows.map((row) => [row[key], row]));
const count = <T>(items: readonly T[], key: (item: T) => unknown) => {
  const counts = new Map<unknown, number>();
  for (const item of items)
    counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
};
/** The messages of what does not hold (an empty list = every fact holds). */
function broken({ world, rows }: ReturnType<typeof createCase>): string[] {
  const out: string[] = [];
  const say = (fact: string, holds: boolean, detail: unknown = "") => {
    if (!holds) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const orgs = byKey(rows.orgs!, "code");
  const people = byKey(rows.people!, "id");
  const items = byKey(rows.items!, "code");
  const locations = byKey(rows.locations!, "code");
  const components = byKey(rows.components!, "serial");
  const active = (id: unknown) => people.get(id)?.status === "active";

  // W1
  const above = (org: unknown): unknown[] => {
    const parent = orgs.get(org)?.parent;
    return [org, ...(parent ? above(parent) : [])];
  };
  say("W1 one at the top", rows.people!.filter((p) => !p.manager).length === 1);
  for (const person of rows.people!) {
    if (!person.manager) continue;
    const manager = people.get(person.manager)!;
    say("W1 unit", above(person.org).includes(manager.org), person);
    say("W1 grade", String(manager.grade) >= String(person.grade), person);
  }
  // W2 · W13
  const held = count(
    rows.people!.filter((person) => person.status === "active"),
    (person) => person.org,
  );
  for (const org of rows.orgs!) {
    const head = people.get(org.head)!;
    say("W2 head", head.org === org.code && head.status === "active", org);
    say("limit above 0", (org.capacity as number) > 0, org);
  }
  const room = rows.orgs!.map(
    (org) => (org.capacity as number) - (held.get(org.code) ?? 0),
  );
  say(
    "W2 over",
    room.some((left) => left < 0),
    room,
  );
  say(
    "W2 room",
    room.some((left) => left > 0),
    room,
  );
  for (const partner of rows.partners!)
    say("W13 owner", active(partner.owner), partner);
  // W3
  for (const [person, accounts] of count(rows.users!, (user) => user.person))
    say("W3 one account", accounts === 1, person);
  for (const user of rows.users!) {
    const person = people.get(user.person)!;
    say(
      "W3 person",
      person.status === "active" ||
        (person.status === "retired" && user.status === "locked"),
      user,
    );
    const invited = user.status === "invited";
    say("W3 invited", invited === !!user.invitedBy, user);
    say("W3 invited until", invited === !!user.inviteExpiresOn, user);
    say("W3 not signed in", invited === !user.lastSignInAt, user);
    if (invited) say("W13 inviter", active(user.invitedBy), user);
    say(
      "account after joining",
      String(user.createdAt) > String(person.hiredOn),
      user,
    );
    if (user.lastSignInAt)
      say(
        "signed in after created",
        String(user.lastSignInAt) >= String(user.createdAt).slice(0, 10),
        user,
      );
  }
  for (const status of ["active", "locked", "invited"])
    say(
      "W3 every status",
      rows.users!.some((u) => u.status === status),
      status,
    );
  // W4
  for (const [name, a, b] of [
    ["userRoles", "user", "role"],
    ["rolePermissions", "role", "permission"],
  ] as const)
    for (const [pair, times] of count(rows[name]!, (r) => `${r[a]} ${r[b]}`))
      say("W4 once", times === 1, pair);
  const granted = count(rows.rolePermissions!, (row) => row.role);
  for (const role of rows.roles!)
    say("W4 a permission", (granted.get(role.code) ?? 0) > 0, role.code);
  // W5
  const siteOf = (code: unknown): SampleRow => {
    const row = locations.get(code)!;
    return row.parent ? siteOf(row.parent) : row;
  };
  const RANK = ["site", "building", "zone", "spot"];
  for (const place of rows.locations!) {
    const parent = locations.get(place.parent);
    say(
      "W5 order",
      place.kind === "site"
        ? !parent
        : place.kind === "zone"
          ? parent?.kind === "building" || parent?.kind === "site"
          : parent?.kind === RANK[RANK.indexOf(String(place.kind)) - 1],
      place,
    );
    say(
      "W5 has children",
      place.hasChildren ===
        rows.locations!.some((l) => l.parent === place.code),
      place,
    );
    const site = siteOf(place.code);
    say(
      "W5 the site's point",
      site.latitude === place.latitude && site.longitude === place.longitude,
      place,
    );
    if (place.capacity !== undefined)
      say("W5 capacity", place.kind === "spot", place);
  }
  const sites = rows.locations!.filter((place) => place.kind === "site");
  say(
    "W5 sites",
    sites.length >= 2 &&
      new Set(sites.map((s) => `${s.latitude} ${s.longitude}`)).size ===
        sites.length,
  );
  // W6 · W15
  for (const item of rows.items!) {
    const parent = items.get(item.parent);
    if (parent) say("W6 model", parent.model === item.model, item);
    if (item.lifeHours || item.lifeCycles)
      say("W6 life", item.serialized === true, item);
    if (item.safetyStock !== undefined)
      say(
        "W15",
        (item.reorderPoint as number) > 0 &&
          (item.reorderPoint as number) < (item.safetyStock as number),
        item,
      );
  }
  say(
    "W15 some",
    rows.items!.some((item) => item.safetyStock),
  );
  // W6 · W7 · W8
  const mountedOn = count(
    rows.components!.filter((row) => row.parent),
    (row) => `${row.parent} ${row.item}`,
  );
  const roots = new Set(rows.assets!.map((asset) => asset.root));
  for (const component of rows.components!) {
    const item = items.get(component.item)!;
    say("W6 serialized", item.serialized === true, component);
    const root = roots.has(component.serial);
    say(
      "W7",
      Number(!!component.parent) + Number(!!component.storedAt) ===
        (root ? 0 : 1),
      component,
    );
    say(
      "W7 status",
      root
        ? component.status === "inService"
        : !!component.parent === (component.status === "mounted"),
      component,
    );
    const host = components.get(component.parent);
    if (host) {
      say("W8 child", item.parent === host.item, component);
      say(
        "W8 quantity",
        mountedOn.get(`${host.serial} ${item.code}`)! <=
          (item.perParent as number),
        component,
      );
    }
  }
  // W9: hours = at acceptance + what its asset ran while it was on it, by the mounts of that day
  const staysOf = new Map<string, SampleWorld["mounts"][number][]>();
  for (const stay of world.mounts) {
    const serial = stay.component.serial;
    staysOf.set(serial, [...(staysOf.get(serial) ?? []), stay]);
  }
  const rootOn = (serial: string, day: number): string | undefined => {
    if (roots.has(serial)) return serial;
    const stay = (staysOf.get(serial) ?? []).find(
      (item) => item.start <= day && (item.end ?? Infinity) > day,
    );
    return stay && rootOn(stay.host.serial, day);
  };
  const runs = new Map<
    string,
    { day: number; hours: number; cycles: number }[]
  >();
  for (const run of world.operations) {
    const serial = run.asset.root.serial;
    runs.set(serial, [...(runs.get(serial) ?? []), run]);
  }
  const days = [...new Set(world.operations.map((run) => run.day))];
  for (const component of rows.components!) {
    const serial = String(component.serial);
    let hours = 0;
    let cycles = 0;
    for (const day of days) {
      const root = rootOn(serial, day);
      for (const run of root ? (runs.get(root) ?? []) : [])
        if (run.day === day) {
          hours += run.hours;
          cycles += run.cycles;
        }
    }
    say(
      "W9 hours",
      Math.round((component.initialHours as number) * 10) + hours ===
        Math.round((component.hours as number) * 10),
      component,
    );
    say(
      "W9 cycles",
      (component.initialCycles as number) + cycles === component.cycles,
      component,
    );
  }
  // Nothing has run longer than there were hours since it was made
  for (const component of rows.components!)
    say(
      "made before it ran",
      (component.hours as number) * 3_600_000 <
        world.now - Date.parse(String(component.madeOn)),
      component,
    );
  // W7 over time: one place at a time
  for (const [serial, stays] of staysOf) {
    const sorted = [...stays].sort((a, b) => a.start - b.start);
    sorted.forEach((stay, index) => {
      const next = sorted[index + 1];
      if (next) say("W7 stays", (stay.end ?? Infinity) <= next.start, serial);
    });
    say(
      "W7 now",
      sorted.at(-1)!.end === undefined
        ? components.get(serial)!.parent === sorted.at(-1)!.host.serial
        : !components.get(serial)!.parent,
      serial,
    );
  }
  // W10
  for (const asset of rows.assets!) {
    const own = world.operations.filter((run) => run.asset.code === asset.code);
    say("W10 hours", components.get(asset.root)!.hours === asset.hours, asset);
    say(
      "W10 uses",
      (asset.initialUses as number) +
        own.reduce((n, run) => n + run.uses, 0) ===
        asset.uses,
      asset,
    );
    const open = world.visits.filter(
      (visit) => visit.asset.code === asset.code && visit.end === undefined,
    );
    say("W10 one visit", open.length <= 1, asset);
    say(
      "W10 place and status",
      open[0]
        ? asset.location === open[0].spot.code &&
            locations.get(asset.location)!.capacity !== undefined &&
            asset.status ===
              (open[0].purpose === "inspection"
                ? "inspection"
                : open[0].waitingParts
                  ? "waitingParts"
                  : "maintenance")
        : asset.status === "available",
      asset,
    );
    say(
      "until inspection",
      (asset.untilInspection as number) > 0 &&
        (asset.untilInspection as number) <=
          (asset.inspectionInterval as number),
      asset,
    );
  }
  for (const status of [
    "available",
    "inspection",
    "maintenance",
    "waitingParts",
  ])
    say(
      "every status",
      rows.assets!.some((a) => a.status === status),
      status,
    );
  for (const [spot, here] of count(rows.assets!, (asset) => asset.location))
    say(
      "room at the spot",
      here <= (locations.get(spot)!.capacity as number),
      spot,
    );
  // W11
  const levelOf = (component: SampleRow, used: string, life: string) => {
    const limit = items.get(component.item)![life] as number | undefined;
    if (!limit) return undefined;
    const share = (component[used] as number) / limit;
    return share >= 1
      ? "over"
      : share >= 0.95
        ? "action"
        : share >= 0.8
          ? "warn"
          : "normal";
  };
  const onAsset = rows.components!.filter((component) => {
    let at: SampleRow | undefined = component;
    while (at?.parent) at = components.get(at.parent);
    return roots.has(at?.serial);
  });
  const levels = onAsset
    .filter((component) => component.parent)
    .map((component) => levelOf(component, "hours", "lifeHours"));
  for (const level of ["normal", "warn", "action"])
    say(
      "W11 mounted",
      levels.some((item) => item === level),
      level,
    );
  const over = rows.components!.filter(
    (component) =>
      levelOf(component, "hours", "lifeHours") === "over" ||
      levelOf(component, "cycles", "lifeCycles") === "over",
  );
  say("W11 over", over.length > 0);
  for (const component of over)
    say("W11 over is off", component.status === "scrapped", component);
  // The most urgent level below
  const RANKS = ["normal", "warn", "action", "over"];
  const children = new Map<unknown, SampleRow[]>();
  for (const row of rows.components!)
    children.set(row.parent, [...(children.get(row.parent) ?? []), row]);
  const worst = (row: SampleRow): number =>
    Math.max(
      RANKS.indexOf(levelOf(row, "hours", "lifeHours") ?? ""),
      ...(children.get(row.serial) ?? []).map(worst),
    );
  for (const component of rows.components!)
    say(
      "worst below",
      RANKS[worst(component)] === component.worstBelow,
      component,
    );
  // W12 · W16
  const kinds = sampleContent(world.input.industry).partners.kinds;
  for (const { kind } of kinds)
    say(
      "W12",
      rows.partners!.some((partner) => partner.kind === kind),
      kind,
    );
  for (const partner of rows.partners!) {
    const primary = rows.partnerContacts!.filter(
      (contact) => contact.partner === partner.code && contact.primary,
    );
    say("W12 primary", primary.length === 1, partner);
    say("W16 country", !!partner.country, partner);
  }
  if (kinds.some(({ kind }) => kind === "customer"))
    say(
      "W16 countries",
      new Set(rows.partners!.map((p) => p.country)).size >= 2,
    );
  // (A list shows a name alone: two items of one name could not be told apart.)
  say(
    "item names",
    new Set(rows.items!.map((item) => item.name)).size === rows.items!.length,
  );
  // Every key once
  for (const [name, list] of Object.entries(rows)) {
    const key = SAMPLE_CONCEPTS.tables[name]!.keyField.split(".")[1]!;
    say(
      "key once",
      new Set(list.map((row) => row[key])).size === list.length &&
        list.every((row) => !!row[key]),
      name,
    );
  }
  // W14
  for (const [name, list] of Object.entries(rows))
    say("W14", list.length > 0 && list.length <= 1000, [name, list.length]);
  // What the operations model will need of the same events (O4 · O5 · O6 · O7)
  for (const run of world.operations) {
    say(
      "O4",
      !world.visits.some(
        (visit) =>
          visit.asset === run.asset &&
          visit.start <= run.day &&
          (visit.end ?? Infinity) >= run.day,
      ),
      run.asset.code,
    );
    say("O7 qualified", run.operator.qualification === run.asset.type.kind);
  }
  for (const [pair, times] of count(
    world.operations,
    (r) => `${r.operator.id} ${r.day}`,
  ))
    say("O7 one a day", times === 1, pair);
  say(
    "O5 moved on",
    world.mounts.some((stay) => stay.reason === "moved"),
  );
  for (const stay of world.mounts)
    if (stay.reason === "life") {
      const row = components.get(stay.component.serial)!;
      say(
        "O5 life",
        ["action", "over"].includes(levelOf(row, "hours", "lifeHours")!),
        row,
      );
    }
  say("mounts fit a table", world.mounts.length <= 1000, world.mounts.length);
  say(
    "no future",
    world.operations.every((run) => run.day < world.now),
  );
  return out;
}
const createCase = world;

describe.each(SAMPLE_INDUSTRIES)("ADR-355 G1 — %s", (industry) => {
  it.each(SIZES.flatMap((size) => SEEDS.map((seed) => [size, seed] as const)))(
    "W1 ~ W16 hold (%s, seed %i)",
    (size, seed) => {
      expect(broken(createCase({ industry, size, seed })).slice(0, 10)).toEqual(
        [],
      );
    },
  );

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          broken(createCase({ industry, size, refDate })).slice(0, 10),
        ).toEqual([]);
    },
  );

  it("the same input gives the same rows; another seed does not", () => {
    const text = (seed: number, locale: SampleLocaleId = "ko") =>
      JSON.stringify(createCase({ industry, seed, locale }).rows);
    expect(text(7)).toBe(text(7));
    expect(text(8)).not.toBe(text(7));
  });

  it("the language changes the texts and the money, nothing else", () => {
    const TEXTS = new Set([
      "name",
      "address",
      "region",
      "description",
      "title",
      "price",
    ]);
    const bare = (locale: SampleLocaleId) =>
      JSON.stringify(
        createCase({ industry, locale, size: "medium" }).rows,
        (key, value) => (TEXTS.has(key) ? undefined : value),
      );
    expect(bare("en")).toBe(bare("ko"));
    expect(
      JSON.stringify(
        createCase({ industry, locale: "en", size: "large" }).rows,
      ),
    ).not.toMatch(/[가-힣]/);
  });

  it("the sizes are the design's (breakdown §6)", () => {
    for (const size of SIZES) {
      const { rows } = createCase({ industry, size });
      const target = SAMPLE_COUNTS[size];
      expect(rows).toMatchObject({
        orgs: { length: target.orgs },
        people: { length: target.people },
        users: { length: target.users },
        roles: { length: target.roles },
        permissions: { length: target.permissions },
        userRoles: { length: target.userRoles },
        rolePermissions: { length: target.rolePermissions },
        locations: { length: target.locations },
        itemCategories: { length: target.itemCategories },
        items: { length: target.items },
        assets: { length: target.assets },
      });
    }
  });
});

describe("ADR-355 G1 — what only one industry shows (breakdown §3.6)", () => {
  it("defense: five levels of structure, tracked by serial number, and an engine that changed aircraft", () => {
    const { world, rows } = createCase({ industry: "defense" });
    const components = byKey(rows.components!, "serial");
    const depth = (row: SampleRow): number =>
      row.parent ? 1 + depth(components.get(row.parent)!) : 1;
    expect(Math.max(...rows.components!.map(depth))).toBe(5);
    const moved = world.mounts.find((stay) => stay.reason === "moved")!;
    expect(moved.component.node.name[0]).toMatch(/engine/);
    expect(new Set(rows.assets!.map((asset) => asset.kind))).toEqual(
      new Set(["fighter", "helicopter"]),
    );
    expect(rows.partners!.some((p) => p.kind === "customer")).toBe(false);
  });
  it("manufacturing: products with a structure of their own, and customers", () => {
    const { rows } = createCase({ industry: "manufacturing" });
    const items = byKey(rows.items!, "code");
    const products = rows.items!.filter(
      (item) => item.kind === "product" && item.system === "product",
    );
    expect(products.length).toBeGreaterThanOrEqual(3);
    for (const product of products)
      expect(
        rows.items!.some(
          (item) => items.get(item.parent)?.code === product.code,
        ),
      ).toBe(true);
    expect(rows.partners!.some((p) => p.kind === "customer")).toBe(true);
  });
  it.each(["enterprise", "logistics"] as const)(
    "%s: goods bought from suppliers, kept in stock and sold",
    (industry) => {
      const { rows } = createCase({ industry });
      const all = rows.items!.filter((item) => item.system === "goods");
      const goods = all.filter((item) => item.kind !== "assembly");
      // (A set is sent by the supplier: no shelf keeps it.)
      for (const item of all)
        if (item.kind === "assembly")
          expect([!!item.supplier, !!item.safetyStock]).toEqual([true, false]);
      expect(
        goods.filter((item) => item.kind === "product").length,
      ).toBeGreaterThanOrEqual(6);
      for (const item of goods)
        expect([item.code, !!item.supplier, !!item.safetyStock]).toEqual([
          item.code,
          true,
          true,
        ]);
      expect(rows.partners!.some((p) => p.kind === "customer")).toBe(true);
    },
  );
  it("infrastructure: a facility is never anywhere but where it was built", () => {
    for (const size of SIZES) {
      const { world, rows } = createCase({ industry: "infrastructure", size });
      const home = new Map(
        world.assets.map((asset) => [asset.code, asset.home.code]),
      );
      for (const asset of rows.assets!)
        expect(asset.location).toBe(home.get(String(asset.code)));
      for (const visit of world.visits)
        expect(visit.spot).toBe(visit.asset.home);
      expect(rows.partners!.some((p) => p.kind === "customer")).toBe(false);
    }
  });
  it("the year is twelve months, and assets came during it", () => {
    const { world } = createCase({ size: "medium" });
    expect(new Date(world.start).toISOString().slice(0, 10)).toBe("2026-01-01");
    const months = new Set(
      world.operations.map((run) =>
        new Date(run.day).toISOString().slice(0, 7),
      ),
    );
    expect(months.size).toBe(12);
    expect(
      world.assets.some((asset) => asset.introducedOn > world.start + 20 * DAY),
    ).toBe(true);
  });
});

describe("ADR-355 G1 — the facts can fail", () => {
  // (A judge that never objects proves nothing: one broken row per fact.)
  const BREAKS: readonly [
    fact: string,
    break_: (rows: SampleRows, world: SampleWorld) => void,
  ][] = [
    ["W1 grade", (rows) => (rows.people![0]!.grade = "g0")],
    ["W2 head", (rows) => (rows.orgs![1]!.head = rows.orgs![2]!.head)],
    [
      "W3 one account",
      (rows) => (rows.users![1]!.person = rows.users![0]!.person),
    ],
    ["W3 invited", (rows) => (rows.users![0]!.invitedBy = "P-0001")],
    ["W4 once", (rows) => rows.userRoles!.push(rows.userRoles![0]!)],
    ["W5 order", (rows) => (rows.locations![1]!.kind = "spot")],
    ["W5 the site's point", (rows) => (rows.locations![1]!.latitude = 0)],
    ["W6 model", (rows) => (rows.items![1]!.model = "common")],
    ["W7", (rows) => (rows.components![1]!.storedAt = "L-1")],
    [
      "W8 child",
      (rows) => (rows.components![1]!.parent = rows.components![4]!.serial),
    ],
    ["W9 hours", (rows) => ((rows.components![1]!.hours as number) += 0.1)],
    ["W9 cycles", (rows) => ((rows.components![1]!.cycles as number) += 1)],
    ["W10 hours", (rows) => ((rows.assets![0]!.hours as number) += 0.1)],
    [
      "W10 place and status",
      (rows) => (rows.assets![1]!.status = "maintenance"),
    ],
    [
      "W11 over is off",
      (rows) =>
        (rows.components!.find((c) => c.status === "scrapped")!.status =
          "mounted"),
    ],
    ["W12 primary", (rows) => (rows.partnerContacts![0]!.primary = false)],
    [
      "W13 owner",
      (rows) => (rows.partners![0]!.owner = rows.people!.at(-1)!.id),
    ],
    [
      "W15",
      (rows) =>
        (rows.items!.find((item) => item.safetyStock)!.reorderPoint = 0),
    ],
    ["W16 country", (rows) => delete rows.partners![0]!.country],
    ["item names", (rows) => (rows.items![1]!.name = rows.items![0]!.name)],
    ["worst below", (rows) => (rows.components![0]!.worstBelow = "over")],
    [
      "key once",
      (rows) => (rows.permissions![1]!.code = rows.permissions![0]!.code),
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const made = createCase();
    expect(broken(made)).toEqual([]);
    breakIt(made.rows, made.world);
    expect(broken(made).map((line) => line.split(/ [{["]/)[0])).toEqual(
      expect.arrayContaining([expect.stringMatching(new RegExp(`^${fact}`))]),
    );
  });
});
