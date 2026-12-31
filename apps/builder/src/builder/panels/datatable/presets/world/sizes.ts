/** ADR-355 breakdown §6 — the target rows of the shared tables and of the events behind them. */
import type { SampleSizeId } from "./types";

export interface SampleCounts {
  readonly orgs: number;
  readonly groups: number;
  readonly people: number;
  readonly users: number;
  readonly roles: number;
  readonly permissions: number;
  readonly userRoles: number;
  readonly rolePermissions: number;
  readonly sites: number;
  readonly locations: number;
  readonly itemCategories: number;
  readonly items: number;
  readonly fittings: number;
  readonly assets: number;
  readonly partners: number;
  readonly partnerContacts: number;
  /** Operation records over the year. */
  readonly operations: number;
  /** Visits to maintenance: past ones, then those going on (by the asset's status). */
  readonly visits: number;
  readonly now: {
    readonly maintenance: number;
    readonly waitingParts: number;
    readonly inspection: number;
  };
  /** Visits in which a major component is changed. */
  readonly swaps: number;
  // ── the operations model's own rows (its records are `operations`)
  readonly cancelled: number;
  readonly planned: number;
  readonly measurements: number;
  readonly inspections: number;
  readonly plannedWork: number;
  // ── the inventory model's own rows
  readonly stockDocs: number;
  readonly stockLines: number;
  /** An item at a place. */
  readonly stock: number;
  readonly shipments: number;
  readonly countRounds: number;
  readonly countLines: number;
  readonly stockAdjustments: number;
  // ── the people model's own rows
  /** How many steps a job family has. */
  readonly jobLevels: 2 | 4;
  readonly assignments: number;
  readonly skills: number;
  readonly personSkills: number;
  readonly hiringPlans: number;
  readonly shifts: number;
  /** Days off, courses and trips in the four weeks round the world's day (today's come besides). */
  readonly absences: number;
  // ── the purchasing model's own rows
  /** Items with a demand plan, and suppliers with a score: twelve months each. */
  readonly plannedItems: number;
  readonly scoredSuppliers: number;
  readonly purchaseOrders: number;
  /** At most: a supplier has only so many items no shelf keeps. */
  readonly purchaseLines: number;
  // ── the requests model's own rows
  readonly requests: number;
  // ── the sales model's own rows
  readonly opportunities: number;
  readonly activities: number;
  readonly salesOrders: number;
  readonly inquiries: number;
  // ── the production model's own rows: about as many plans, by what was sold and received
  readonly productionPlans: number;
  // ── the finance model's own rows (its invoices are of what was bought, sold and carried)
  readonly expenses: number;
  readonly contracts: number;
  /** Each has three phases besides. */
  readonly projects: number;
  readonly projectMembers: number;
  // ── the common model's own rows (reviews and files are as many as its contents have)
  readonly contentCategories: number;
  readonly contents: number;
  readonly tags: number;
  readonly contentTags: number;
  readonly comments: number;
  readonly weeklyVisits: number;
  readonly auditLogs: number;
  readonly todos: number;
  readonly commonCodes: number;
}

export const SAMPLE_COUNTS: Readonly<
  Record<Exclude<SampleSizeId, "structure">, SampleCounts>
> = {
  small: {
    orgs: 8,
    groups: 3,
    people: 40,
    users: 24,
    roles: 5,
    permissions: 20,
    userRoles: 30,
    rolePermissions: 40,
    sites: 2,
    locations: 24,
    itemCategories: 10,
    items: 90,
    fittings: 0,
    assets: 6,
    partners: 20,
    partnerContacts: 30,
    operations: 45,
    visits: 3,
    now: { maintenance: 1, waitingParts: 1, inspection: 1 },
    swaps: 2,
    cancelled: 3,
    planned: 12,
    measurements: 60,
    inspections: 20,
    plannedWork: 2,
    stockDocs: 30,
    stockLines: 80,
    stock: 30,
    shipments: 12,
    countRounds: 3,
    countLines: 60,
    stockAdjustments: 6,
    jobLevels: 2,
    assignments: 50,
    skills: 8,
    personSkills: 60,
    hiringPlans: 4,
    shifts: 60,
    absences: 8,
    plannedItems: 3,
    scoredSuppliers: 2,
    purchaseOrders: 20,
    purchaseLines: 50,
    requests: 20,
    opportunities: 20,
    activities: 40,
    salesOrders: 12,
    inquiries: 12,
    productionPlans: 6,
    expenses: 100,
    contracts: 6,
    projects: 2,
    projectMembers: 20,
    contentCategories: 6,
    contents: 14,
    tags: 8,
    contentTags: 30,
    comments: 24,
    weeklyVisits: 80,
    auditLogs: 60,
    todos: 12,
    commonCodes: 30,
  },
  medium: {
    orgs: 30,
    groups: 6,
    people: 240,
    users: 160,
    roles: 8,
    permissions: 40,
    userRoles: 220,
    rolePermissions: 120,
    sites: 3,
    locations: 90,
    itemCategories: 24,
    items: 220,
    fittings: 2,
    assets: 30,
    partners: 90,
    partnerContacts: 160,
    operations: 360,
    visits: 27,
    now: { maintenance: 2, waitingParts: 1, inspection: 2 },
    swaps: 8,
    cancelled: 15,
    planned: 45,
    measurements: 480,
    inspections: 120,
    plannedWork: 6,
    stockDocs: 160,
    stockLines: 480,
    stock: 160,
    shipments: 60,
    countRounds: 6,
    countLines: 480,
    stockAdjustments: 40,
    jobLevels: 2,
    assignments: 320,
    skills: 24,
    personSkills: 480,
    hiringPlans: 12,
    shifts: 400,
    absences: 52,
    plannedItems: 20,
    scoredSuppliers: 5,
    purchaseOrders: 120,
    purchaseLines: 360,
    requests: 140,
    opportunities: 160,
    activities: 420,
    salesOrders: 85,
    inquiries: 120,
    productionPlans: 30,
    expenses: 480,
    contracts: 40,
    projects: 6,
    projectMembers: 120,
    contentCategories: 14,
    contents: 90,
    tags: 24,
    contentTags: 220,
    comments: 240,
    weeklyVisits: 720,
    auditLogs: 400,
    todos: 80,
    commonCodes: 80,
  },
  large: {
    orgs: 60,
    groups: 10,
    people: 800,
    users: 600,
    roles: 12,
    permissions: 40,
    userRoles: 800,
    rolePermissions: 200,
    sites: 4,
    locations: 240,
    itemCategories: 40,
    items: 600,
    fittings: 6,
    assets: 60,
    partners: 400,
    partnerContacts: 700,
    operations: 880,
    visits: 80,
    now: { maintenance: 4, waitingParts: 3, inspection: 3 },
    swaps: 20,
    cancelled: 24,
    planned: 76,
    measurements: 960,
    inspections: 400,
    plannedWork: 14,
    stockDocs: 330,
    stockLines: 990,
    stock: 600,
    shipments: 120,
    countRounds: 10,
    countLines: 990,
    stockAdjustments: 90,
    jobLevels: 4,
    assignments: 980,
    skills: 40,
    personSkills: 990,
    hiringPlans: 30,
    shifts: 980,
    absences: 120,
    plannedItems: 60,
    scoredSuppliers: 12,
    purchaseOrders: 300,
    purchaseLines: 900,
    requests: 400,
    opportunities: 700,
    activities: 990,
    salesOrders: 190,
    inquiries: 500,
    productionPlans: 80,
    expenses: 990,
    contracts: 170,
    projects: 15,
    projectMembers: 400,
    contentCategories: 30,
    contents: 400,
    tags: 60,
    contentTags: 960,
    comments: 900,
    weeklyVisits: 990,
    auditLogs: 990,
    todos: 300,
    commonCodes: 160,
  },
};
