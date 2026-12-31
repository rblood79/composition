/** ADR-355 — the shared tables' rows, read from the world (stored fields only). */
import type { SeededRandom } from "@composition/sample-data";
import {
  COMPANY_WORDS,
  CONTACT_TITLES,
  COUNTRY_REGIONS,
  FAMILY_NAMES,
  GIVEN_NAMES,
} from "./industries/people";
import type { SampleRow, SampleRows, SampleText } from "./types";
import { DAY, type SampleWorld, type WorldComponent } from "./world";

const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
/** A wall time with no zone, as the date fields read it. */
const isoTime = (time: number) => new Date(time).toISOString().slice(0, 16);
const pad = (value: number, length = 4) => String(value).padStart(length, "0");
const at = (value: number) => Math.round(value * 10_000) / 10_000;

const ROLES: readonly {
  readonly code: string;
  readonly name: SampleText;
  readonly description: SampleText;
  readonly scope: "all" | "unit" | "self";
}[] = [
  {
    code: "admin",
    name: ["Administrator", "시스템 관리자"],
    description: ["Manages everything", "모든 업무를 관리한다"],
    scope: "all",
  },
  {
    code: "manager",
    name: ["Unit manager", "부서 관리자"],
    description: ["Approves the unit's work", "자기 조직의 업무를 승인한다"],
    scope: "unit",
  },
  {
    code: "staff",
    name: ["Staff", "일반 사용자"],
    description: ["Registers own records", "자기 기록을 등록한다"],
    scope: "self",
  },
  {
    code: "viewer",
    name: ["Viewer", "조회 전용"],
    description: ["Only views", "조회만 한다"],
    scope: "unit",
  },
  {
    code: "maintainer",
    name: ["Maintenance lead", "정비 책임자"],
    description: ["Runs maintenance work", "정비 작업을 맡는다"],
    scope: "unit",
  },
  {
    code: "buyer",
    name: ["Buyer", "구매 담당"],
    description: ["Orders and receives items", "발주와 입고를 맡는다"],
    scope: "unit",
  },
  {
    code: "storekeeper",
    name: ["Storekeeper", "창고 담당"],
    description: ["Keeps the stock", "재고를 맡는다"],
    scope: "unit",
  },
  {
    code: "auditor",
    name: ["Auditor", "감사 담당"],
    description: ["Reads every record", "모든 기록을 조회한다"],
    scope: "all",
  },
  {
    code: "inspector",
    name: ["Quality inspector", "품질 검사자"],
    description: ["Registers inspections", "검사 결과를 등록한다"],
    scope: "unit",
  },
  {
    code: "planner",
    name: ["Planner", "계획 담당"],
    description: ["Plans the schedule", "일정을 세운다"],
    scope: "unit",
  },
  {
    code: "accountant",
    name: ["Accountant", "회계 담당"],
    description: ["Handles budgets and invoices", "예산과 청구를 맡는다"],
    scope: "all",
  },
  {
    code: "editor",
    name: ["Content editor", "콘텐츠 담당"],
    description: ["Publishes notices", "공지와 문서를 올린다"],
    scope: "unit",
  },
];
const AREAS: readonly (readonly [string, SampleText])[] = [
  ["operations", ["operations", "운용 · 정비"]],
  ["inventory", ["inventory", "재고 · 물류"]],
  ["people", ["people", "조직 · 인력"]],
  ["requests", ["requests", "요청 · 승인"]],
  ["purchasing", ["purchasing", "구매 · 자재"]],
  ["production", ["production", "생산"]],
  ["quality", ["quality", "품질"]],
  ["sales", ["sales", "판매 · 고객"]],
  ["finance", ["finance", "재무 · 경영"]],
  ["common", ["shared contents", "공통"]],
];
const ACTIONS: readonly (readonly [string, SampleText])[] = [
  ["read", ["View", "조회"]],
  ["write", ["Register", "등록"]],
  ["approve", ["Approve", "승인"]],
  ["manage", ["Manage", "관리"]],
];

/** Thousand won → whole amounts of the language's currency. */
export const moneyOf = (world: SampleWorld) => (thousands: number) =>
  world.input.locale === "ko"
    ? Math.max(100, Math.round(thousands * 10) * 100)
    : Math.max(1, Math.round(thousands * 0.75));

const made = new WeakMap<SampleWorld, SampleRows>();
/** Made once for a world: a model reads the partners and the prices the shared tables hold. */
export function conceptRows(world: SampleWorld): SampleRows {
  let rows = made.get(world);
  if (!rows) made.set(world, (rows = makeConceptRows(world)));
  return rows;
}

function makeConceptRows(world: SampleWorld): SampleRows {
  const { content, counts, now } = world;
  const ko = world.input.locale === "ko";
  const say = (value: SampleText) => value[ko ? 1 : 0];
  const money = moneyOf(world);
  const mail = (local: string, domain = content.domain) =>
    `${local.toLowerCase().replace(/[^a-z0-9]/g, "")}@${domain}`;
  const { partners, partnerContacts } = partnerRows(world, say);
  const suppliers = partners.filter((row) => row.kind === "supplier");

  const flown = new Map<string, number>();
  for (const { operator, hours } of world.operations)
    flown.set(operator.id, (flown.get(operator.id) ?? 0) + hours);
  const people = world.people.map((person): SampleRow => ({
    id: person.id,
    name: say(person.name),
    org: person.org.code,
    ...(person.manager ? { manager: person.manager.id } : {}),
    jobFamily: person.jobFamily,
    grade: `g${person.grade}`,
    ...(person.qualification ? { qualification: person.qualification } : {}),
    employment: person.employment,
    status: person.status,
    availability: person.availability,
    hiredOn: isoDay(person.hiredOn),
    ...(person.leftOn ? { leftOn: isoDay(person.leftOn) } : {}),
    email: mail(person.id),
    ...(flown.has(person.id) ||
    (person.jobFamily === "operations" && person.status === "active")
      ? { operatingHours: (flown.get(person.id) ?? 0) / 10 }
      : {}),
  }));

  // ── organization: some are over their number, some have room
  const headcount = new Map<string, number>();
  for (const person of world.people)
    if (person.status === "active")
      headcount.set(person.org.code, (headcount.get(person.org.code) ?? 0) + 1);
  const orgRandom = world.stream("orgs");
  const buildings = world.locations.filter((item) => item.kind === "building");
  const fullest = [...headcount].sort((a, b) => b[1] - a[1])[0]![0];
  const orgs = world.orgs.map((org, index): SampleRow => {
    const held = headcount.get(org.code)!;
    const over =
      org.code === fullest || (held > 2 && index > 1 && orgRandom.bool(0.1));
    return {
      code: org.code,
      name: say(org.name),
      ...(org.parent ? { parent: org.parent.code } : {}),
      kind: org.kind,
      head: org.head!.id,
      location: buildings.find(
        (item) => item.site === org.site && item.role === "office",
      )!.code,
      // (The first unit has room, whatever is drawn.)
      capacity: over
        ? held - 1
        : held + (index === 0 ? 1 : orgRandom.int(0, 3)),
    };
  });

  // ── places
  const parents = new Set(
    world.locations.flatMap((item) => (item.parent ? [item.parent.code] : [])),
  );
  const manager = (site: number, role: string | undefined) => {
    const kind =
      role === "maintenance"
        ? "maintenance"
        : role === "storage"
          ? "support"
          : undefined;
    const groups = world.orgs.filter((org) => org.depth === 1);
    return (
      (kind
        ? (groups.find((org) => org.kind === kind && org.site === site) ??
          groups.find((org) => org.kind === kind))
        : undefined) ??
      groups.find((org) => org.site === site) ??
      world.orgs[0]!
    ).code;
  };
  const locations = world.locations.map((item): SampleRow => {
    const site = content.sites[item.site]!;
    return {
      code: item.code,
      name: say(item.name),
      ...(item.parent ? { parent: item.parent.code } : {}),
      kind: item.kind,
      hasChildren: parents.has(item.code),
      org: manager(item.site, item.role),
      ...(item.capacity ? { capacity: item.capacity } : {}),
      address: say(site.address),
      latitude: site.latitude,
      longitude: site.longitude,
    };
  });

  // ── items
  const itemRandom = world.stream("item-details");
  const itemCategories = content.categories
    .slice(0, counts.itemCategories)
    .map((category): SampleRow => ({
      code: category.code,
      name: say(category.name),
      ...(category.parent ? { parent: category.parent } : {}),
      description: ko
        ? `${category.name[1]}에 드는 품목`
        : `Items in ${category.name[0].toLowerCase()}`,
    }));
  const items = world.items.map((item): SampleRow => ({
    code: item.code,
    name: say(item.name),
    category: item.category,
    ...(item.parent
      ? { parent: item.parent.code, perParent: item.perParent }
      : {}),
    kind: item.kind,
    model: item.model,
    system: item.system,
    unit: item.unit,
    price: money(item.price),
    // (What the organization makes itself has no supplier; its parts and materials do.)
    ...(item.system === "product" && item.kind !== "part"
      ? {}
      : { supplier: itemRandom.pick(suppliers).code }),
    ...(item.safetyStock
      ? { safetyStock: item.safetyStock, reorderPoint: item.reorderPoint }
      : {}),
    ...(item.node?.lifeHours ? { lifeHours: item.node.lifeHours } : {}),
    ...(item.node?.lifeCycles ? { lifeCycles: item.node.lifeCycles } : {}),
    serialized: !!item.node?.serial,
    // (Only a supply goes out of use: nothing is built of it.)
    active: !(item.code.startsWith("I-SUP") && itemRandom.bool(0.05)),
  }));

  // ── assets and components
  const visiting = new Map(
    world.visits
      .filter((visit) => visit.end === undefined)
      .map((visit) => [visit.asset, visit]),
  );
  const hoursOf = (component: WorldComponent) =>
    component.initialHours + component.usedHours;
  const assets = world.assets.map((asset): SampleRow => {
    const visit = visiting.get(asset);
    return {
      code: asset.code,
      name: say(asset.name),
      kind: asset.type.kind,
      item: asset.root.item.code,
      org: asset.org.code,
      root: asset.root.serial,
      location: (visit?.spot ?? asset.home).code,
      status: !visit
        ? "available"
        : visit.purpose === "inspection"
          ? "inspection"
          : visit.waitingParts
            ? "waitingParts"
            : "maintenance",
      introducedOn: isoDay(asset.introducedOn),
      hours: hoursOf(asset.root) / 10,
      initialUses: asset.initialUses,
      uses: asset.initialUses + asset.uses,
      inspectionInterval: asset.type.inspectionInterval,
      untilInspection:
        (asset.type.inspectionInterval * 10 - asset.sinceInspection) / 10,
    };
  });
  const below = worstBelow(world.components, hoursOf);
  const components = world.components.map((component): SampleRow => ({
    serial: component.serial,
    item: component.item.code,
    kind: component.node.serial,
    ...(component.parent ? { parent: component.parent.serial } : {}),
    ...(component.storedAt ? { storedAt: component.storedAt.code } : {}),
    status: component.status,
    madeOn: isoDay(component.madeOn),
    initialHours: component.initialHours / 10,
    initialCycles: component.initialCycles,
    hours: hoursOf(component) / 10,
    cycles: component.initialCycles + component.usedCycles,
    ...(below.has(component) ? { worstBelow: below.get(component) } : {}),
  }));

  return {
    orgs,
    people,
    ...accessRows(world, say, mail),
    locations,
    itemCategories,
    items,
    assets,
    components,
    partners,
    partnerContacts,
  };
}

const LEVELS = ["normal", "warn", "action", "over"] as const;
/** The most urgent hours level of a component and everything mounted below it. */
function worstBelow(
  components: readonly WorldComponent[],
  hoursOf: (component: WorldComponent) => number,
): Map<WorldComponent, (typeof LEVELS)[number]> {
  const worst = new Map<WorldComponent, number>();
  for (const component of components) {
    const life = component.node.lifeHours;
    if (!life) continue;
    // (The limit's own steps: 80 % · 95 % · 100 % — `components.hours` in `concepts.ts`.)
    const used = hoursOf(component);
    const level =
      used >= life * 10 ? 3 : used >= life * 9.5 ? 2 : used >= life * 8 ? 1 : 0;
    for (
      let host: WorldComponent | undefined = component;
      host;
      host = host.parent
    )
      worst.set(host, Math.max(worst.get(host) ?? 0, level));
  }
  return new Map(
    [...worst].map(([component, level]) => [component, LEVELS[level]!]),
  );
}

// ── accounts and what they may do ───────────────────────────────────────────

function accessRows(
  world: SampleWorld,
  say: (value: SampleText) => string,
  mail: (local: string) => string,
): SampleRows {
  const { counts, now, people } = world;
  const random = world.stream("access");
  const roles = ROLES.slice(0, counts.roles);
  // (A smaller world has every area with the first two actions.)
  const actions = ACTIONS.slice(0, counts.permissions / AREAS.length);
  const permissions = AREAS.flatMap(([area, areaName]) =>
    actions.map(([action, actionName]) => ({
      code: `${area}.${action}`,
      name: say([
        `${actionName[0]} ${areaName[0]}`,
        `${areaName[1]} ${actionName[1]}`,
      ]),
      area,
      action,
      description: say([
        `May ${actionName[0].toLowerCase()} records of ${areaName[0]}`,
        `${areaName[1]} 기록의 ${actionName[1]} 권한`,
      ]),
    })),
  );
  const pairs = new Set<string>();
  const rolePermissions: SampleRow[] = [];
  const grant = (role: string, permission: string) => {
    const pair = `${role} ${permission}`;
    if (pairs.has(pair) || rolePermissions.length >= counts.rolePermissions)
      return;
    pairs.add(pair);
    rolePermissions.push({
      id: `RP-${pad(rolePermissions.length + 1)}`,
      role,
      permission,
    });
  };
  // Everyone may view something; the administrator comes first to everything else.
  for (const [index, role] of roles.entries())
    grant(
      role.code,
      permissions[(index * actions.length) % permissions.length]!.code,
    );
  for (const permission of permissions) grant("admin", permission.code);
  const rest = random.shuffle(
    roles
      .filter((role) => role.code !== "admin")
      .flatMap((role) =>
        permissions
          .filter(
            (permission) =>
              (role.code !== "viewer" && role.code !== "auditor") ||
              permission.action === "read",
          )
          .map((permission) => [role.code, permission.code] as const),
      ),
  );
  for (const [role, permission] of rest) grant(role, permission);

  const active = people.filter((person) => person.status === "active");
  const retired = people.filter((person) => person.status === "retired");
  const gone = retired.slice(0, Math.max(1, Math.round(counts.users * 0.02)));
  const holders = [...active.slice(0, counts.users - gone.length), ...gone];
  const invited = Math.max(1, Math.round(counts.users * 0.05));
  const users = holders.map((person, index): SampleRow => {
    const left = person.status === "retired";
    const isInvited = !left && index >= holders.length - gone.length - invited;
    const locked = left || (!isInvited && index > 2 && random.bool(0.03));
    const createdAt = isInvited
      ? now - random.int(1, 5) * DAY
      : Math.min(
          // (An account is older than its person's leaving.)
          (person.leftOn ?? now) - 6 * DAY,
          Math.max(person.hiredOn + DAY, now - random.int(30, 1400) * DAY),
        );
    const lastDay = left
      ? person.leftOn!
      : now - random.int(1, locked ? 60 : 6) * DAY;
    return {
      id: `A-${pad(index + 1)}`,
      name: mail(person.id).split("@")[0]!,
      person: person.id,
      email: mail(person.id),
      status: isInvited ? "invited" : locked ? "locked" : "active",
      ...(isInvited
        ? {
            invitedBy: active[index % 3]!.id,
            inviteExpiresOn: isoDay(now + random.int(3, 14) * DAY),
          }
        : {
            lastSignInAt: isoTime(
              Math.max(createdAt, lastDay) +
                random.int(7 * 60, 19 * 60) * 60_000,
            ),
          }),
      createdAt: isoTime(createdAt + 9 * 3_600_000),
    };
  });
  const held = new Set<string>();
  const userRoles: SampleRow[] = [];
  const give = (user: SampleRow, role: string) => {
    const pair = `${String(user.id)} ${role}`;
    if (held.has(pair)) return;
    held.add(pair);
    const grantedOn = Date.parse(
      `${String(user.createdAt).slice(0, 10)}T00:00:00Z`,
    );
    const temporary = role !== "staff" && random.bool(0.15);
    userRoles.push({
      id: `UR-${pad(userRoles.length + 1)}`,
      user: user.id,
      role,
      grantedOn: isoDay(grantedOn),
      ...(temporary
        ? { expiresOn: isoDay(grantedOn + random.int(90, 700) * DAY) }
        : {}),
    });
  };
  for (const [index, user] of users.entries())
    give(user, roles[index < roles.length ? index : 2]!.code);
  const most = users.length * roles.length;
  while (userRoles.length < Math.min(counts.userRoles, most))
    give(random.pick(users), random.pick(roles.slice(1)).code);
  return {
    users,
    roles: roles.map((role) => ({
      code: role.code,
      name: say(role.name),
      description: say(role.description),
      scope: role.scope,
    })),
    permissions,
    userRoles,
    rolePermissions,
  };
}

// ── partners ────────────────────────────────────────────────────────────────

function partnerRows(
  world: SampleWorld,
  say: (value: SampleText) => string,
): { partners: SampleRow[]; partnerContacts: SampleRow[] } {
  const { content, counts, now, people } = world;
  const random: SeededRandom = world.stream("partners");
  const { share, kinds, countries } = content.partners;
  const total = Math.round(counts.partners * share);
  const words = random.shuffle(COMPANY_WORDS);
  const turn = kinds.flatMap((kind) =>
    Array<typeof kind>(kind.weight).fill(kind),
  );
  const taken = new Map<string, number>();
  const owners = {
    supplier: "purchasing",
    customer: "sales",
    carrier: "logistics",
  } as const;
  const active = people.filter((person) => person.status === "active");
  const partners: SampleRow[] = [];
  for (let index = 0; index < total; index += 1) {
    // (One of each kind first, then by weight.)
    const kind = kinds[index] ?? turn[random.int(0, turn.length - 1)]!;
    const word = words[index % words.length]!;
    const [industry, suffix] = random.pick(kind.lines);
    const base = say([`${word[0]} ${suffix[0]}`, `${word[1]}${suffix[1]}`]);
    const same = (taken.get(base) ?? 0) + 1;
    taken.set(base, same);
    const parent = same > 1 || random.bool(0.08) ? index : -1;
    const country =
      countries[index] ??
      random.weighted(
        countries.map((value, at) => ({ value, weight: at === 0 ? 12 : 2 })),
      );
    const region = random.pick(COUNTRY_REGIONS[country]!);
    const candidates = active.filter(
      (person) => person.jobFamily === owners[kind.kind],
    );
    const group = partners.filter((row) => row.kind === kind.kind);
    partners.push({
      code: `C-${pad(index + 1)}`,
      name: same > 1 ? `${base} ${same}` : base,
      ...(parent >= 0 && group.length
        ? { parent: group[random.int(0, Math.min(group.length, 12) - 1)]!.code }
        : {}),
      kind: kind.kind,
      industry,
      tier: random.weighted([
        { value: "A", weight: 2 },
        { value: "B", weight: 5 },
        { value: "C", weight: 3 },
      ]),
      owner: random.pick(candidates.length ? candidates : active).id,
      address: say([
        `${random.int(1, 300)} Industrial Road, ${region.name[0]}`,
        `${region.name[1]} 산업로 ${random.int(1, 300)}`,
      ]),
      country,
      region: say(region.name),
      latitude: at(region.latitude + random.float(-0.4, 0.4, 4)),
      longitude: at(region.longitude + random.float(-0.4, 0.4, 4)),
      firstDealOn: isoDay(now - random.int(120, 5000) * DAY),
    });
  }
  const contactTotal = Math.max(
    total,
    Math.round(counts.partnerContacts * share),
  );
  const partnerContacts = Array.from({ length: contactTotal }, (_, index) => {
    const partner = partners[index % total]!;
    const [given, family] = [
      random.pick(GIVEN_NAMES),
      random.pick(FAMILY_NAMES),
    ];
    return {
      id: `K-${pad(index + 1)}`,
      name: say([`${given[0]} ${family[0]}`, `${family[1]}${given[1]}`]),
      partner: partner.code,
      title: say(random.pick(CONTACT_TITLES)),
      email: `k${pad(index + 1)}@partner.example`,
      phone: `000-${random.digits(4)}-${random.digits(4)}`,
      // (The first one round the partners is each partner's own.)
      primary: index < total,
    };
  });
  return { partners, partnerContacts };
}
