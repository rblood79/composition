/**
 * ADR-355 — which table a component reads and how (breakdown §8). A declaration says every role it
 * needs: nothing is left to the automatic choice, which never takes a key or a value read through a
 * reference. Read by the creation screen only (`connect.ts` turns one into the document's ids).
 */
import type { ChartType } from "@composition/rendering";
import { SAMPLE_CHART_TABLES } from "./chartTables";
import { SAMPLE_CONCEPTS } from "./concepts";
import { SAMPLE_MODELS } from "./models";
import type {
  SampleIndustryId,
  SampleModel,
  SampleName,
  SamplePath,
  SampleText,
  SampleUse,
} from "./types";

type Rest = Omit<SampleUse, "component" | "table">;
const uses = (
  components: readonly string[],
  tables: Readonly<Record<string, Rest>>,
): SampleUse[] =>
  components.flatMap((component) =>
    Object.entries(tables).map(([table, rest]) => ({
      component,
      table: `§${table}` as SampleName,
      ...rest,
    })),
  );
const chart = (
  charts: readonly ChartType[],
  table: SampleName,
  roles: Readonly<Record<string, SamplePath>>,
  rest: Rest = {},
): SampleUse => ({ component: "Chart", charts, table, roles, ...rest });
/** Its rows by their one hierarchy. */
const tree = (table: string, key = "parent"): Record<string, Rest> => ({
  [table]: { roles: { parentId: `§${table}.${key}` as SampleName } },
});
/**
 * The fields of a table that have a role's name, and those that do not. (No `resource`: a Gantt
 * would group its rows by it, and a calendar reads it in its 「Resources」 view only.)
 */
const span = (
  table: string,
  own: readonly string[],
  others: Readonly<Record<string, string>> = {},
): Record<string, Rest> => ({
  [table]: {
    roles: Object.fromEntries(
      [...own.map((key) => [key, key]), ...Object.entries(others)].map(
        ([role, key]) => [role, `§${table}.${key}` as SampleName],
      ),
    ),
  },
});
const latest = (...args: Parameters<typeof span>): Record<string, Rest> => {
  const [table] = args;
  return {
    [table]: {
      ...span(...args)[table],
      latest: `§${table}.start` as SampleName,
    },
  };
};
const PLAN = [
  "start",
  "end",
  "progress",
  "predecessors",
  "baselineStart",
  "baselineEnd",
];

const LISTS: SampleUse[] = [
  ...uses(["Table"], {
    assets: {},
    ...tree("components"),
    stockDocs: {},
    requests: {},
    purchaseOrders: {},
    stock: {},
  }),
  ...uses(["Tree", "SideNav"], {
    ...tree("components"),
    ...tree("items"),
    ...tree("locations"),
    ...tree("orgs"),
    ...tree("people", "manager"),
  }),
  ...uses(["Cascader"], {
    ...tree("itemCategories"),
    ...tree("locations"),
    ...tree("commonCodes"),
    ...tree("contentCategories"),
  }),
  ...uses(["Breadcrumbs"], {
    locations: { take: "path" },
    orgs: { take: "path" },
  }),
  ...uses(["CardView"], {
    assets: { template: { description: "§assets.kind" } },
    people: { template: { description: "§people.org" } },
    partners: { template: { description: "§partners.industry" } },
    contents: { template: { description: "§contents.summary" } },
  }),
  ...uses(["Card"], {
    assets: {
      template: { title: "§assets.name", description: "§assets.kind" },
      take: "first",
    },
    people: {
      template: { title: "§people.name", description: "§people.org" },
      take: "first",
    },
    contents: {
      template: {
        title: "§contents.title",
        description: "§contents.summary",
      },
      take: "first",
    },
  }),
  ...uses(["GridList", "ListBox"], {
    people: { template: { description: "§people.jobFamily" } },
    items: { template: { description: "§items.kind" } },
    skills: { template: { description: "§skills.field" } },
    tags: {},
  }),
  ...uses(["Menu", "Nav", "TagGroup"], {
    tags: {},
    skills: {},
    contentCategories: {},
  }),
  ...uses(["Select", "ComboBox", "Autocomplete"], {
    items: {},
    partners: {},
    people: {},
  }),
  ...uses(
    [
      "RadioGroup",
      "CheckboxGroup",
      "SelectBoxGroup",
      "ToggleButtonGroup",
      "SegmentedControl",
    ],
    {
      locations: { where: ["§locations.kind", "site"] },
      roles: {},
      commonCodes: { where: ["§commonCodes.parent", "GRADE"] },
    },
  ),
  ...uses(["Tabs", "Carousel"], {
    contents: { where: ["§contents.status", "live"] },
    assets: { where: ["§assets.status", "available"] },
  }),
];

const DATES: SampleUse[] = [
  ...uses(["Gantt"], {
    ...span("workOrders", PLAN, {
      title: "name",
      color: "status",
      parentId: "parent",
    }),
    ...span("opSchedules", ["start", "end", "title"], {
      color: "status",
    }),
    ...span("jobOrders", PLAN, {
      title: "name",
      color: "status",
      parentId: "parent",
    }),
    ...span("projects", PLAN, {
      title: "name",
      color: "status",
      parentId: "parent",
    }),
    ...span("hiringPlans", ["start", "end", "title", "progress"], {
      color: "status",
    }),
    ...span("countRounds", ["start", "end", "progress"], {
      title: "name",
      color: "status",
    }),
  }),
  ...uses(["EventCalendar"], {
    ...latest("opSchedules", ["start", "end", "allDay", "title"], {
      color: "kind",
    }),
    ...latest("shifts", ["start", "end", "allDay", "title"], {
      color: "kind",
    }),
    ...latest("activities", ["start", "end", "allDay", "title"], {
      color: "kind",
    }),
    ...latest("workOrders", ["start", "end", "allDay"], {
      title: "name",
      color: "kind",
    }),
    ...latest("contents", ["start", "end", "title"], {
      color: "kind",
    }),
  }),
  // (The color role reads a step's progress: a table of what was done has none.)
  ...uses(["Timeline"], {
    mounts: {
      latest: "§mounts.start",
      roles: { start: "§mounts.start" },
      template: { title: "§mounts.component", description: "§mounts.reason" },
    },
    assignments: {
      latest: "§assignments.start",
      roles: { start: "§assignments.start" },
      template: {
        title: "§assignments.person",
        description: "§assignments.kind",
      },
    },
    approvals: {
      latest: "§approvals.decidedAt",
      roles: {
        start: "§approvals.decidedAt",
        color: "§approvals.progress",
      },
      template: {
        title: "§approvals.approver",
        description: ["§approvals.request", "§approvals.decision"],
      },
    },
    reviews: {
      latest: "§reviews.at",
      roles: { start: "§reviews.at" },
      template: {
        title: "§reviews.reviewer",
        description: "§reviews.comment",
      },
    },
    activities: {
      latest: "§activities.start",
      roles: { start: "§activities.start", title: "§activities.title" },
      template: { description: "§activities.result" },
    },
  }),
];

const SITE = ["§monthlyLogistics.site", "§locations.name"] as const;
const READINGS = {
  valueFields: [
    "§measurements.temperature",
    "§measurements.vibration",
    "§measurements.pressure",
  ],
} as const;
const KIND = ["§measurements.component", "§components.kind"] as const;
const PLAIN = { coordinates: "plain" };
const partnerPlace = {
  dimension: "§partners.longitude",
  metric: "§partners.latitude",
  labelField: "§partners.name",
  color: "§partners.kind",
} as const;

const CHARTS: SampleUse[] = [
  chart(
    [
      "bar",
      "line",
      "area",
      "radar",
      "stream",
      "marimekko",
      "slope",
      "skyline",
      "radialArea",
      "radialColumn",
      "sonar",
    ],
    "§monthlyLogistics",
    {
      dimension: "§monthlyLogistics.month",
      metric: "§monthlyLogistics.outAmount",
      color: SITE,
    },
  ),
  chart(
    ["bump"],
    "§monthlyLogistics",
    {
      dimension: "§monthlyLogistics.month",
      metric: "§monthlyLogistics.outAmount",
      color: SITE,
    },
    { props: { dataMode: "group" } },
  ),
  chart(["sparkline"], "§monthlyLogistics", {
    dimension: "§monthlyLogistics.month",
    metric: "§monthlyLogistics.outAmount",
  }),
  chart(["heatmap"], "§monthlyLogistics", {
    dimension: "§monthlyLogistics.month",
    rowField: SITE,
    metric: "§monthlyLogistics.outAmount",
  }),
  chart(
    ["bar", "line", "area", "stream", "heatmap", "radar"],
    "§monthlyAvailability",
    {
      dimension: "§monthlyAvailability.month",
      metric: "§monthlyAvailability.hours",
      color: ["§monthlyAvailability.org", "§orgs.name"],
      rowField: ["§monthlyAvailability.org", "§orgs.name"],
    },
  ),
  chart(
    ["bar", "line", "area", "stream", "heatmap", "radar"],
    "§monthlyProduction",
    {
      dimension: "§monthlyProduction.month",
      metric: "§monthlyProduction.good",
      color: ["§monthlyProduction.line", "§locations.name"],
      rowField: ["§monthlyProduction.line", "§locations.name"],
    },
  ),
  chart(["waterfall"], "§countRounds", {
    dimension: "§countRounds.name",
    metric: "§countRounds.gapAmount",
  }),
  chart(["gauge", "bullet", "bar", "dumbbell"], "§budgets", {
    dimension: ["§budgets.org", "§orgs.name"],
    metric: "§budgets.spent",
    goalField: "§budgets.amount",
    startField: "§budgets.spent",
    endField: "§budgets.amount",
  }),
  chart(["gauge", "bullet", "bar", "dumbbell"], "§monthlySales", {
    dimension: ["§monthlySales.owner", "§people.name"],
    metric: "§monthlySales.shipped",
    goalField: "§monthlySales.target",
    startField: "§monthlySales.ordered",
    endField: "§monthlySales.shipped",
  }),
  chart(
    ["meter"],
    "§projects",
    { metric: "§projects.progress", labelField: "§projects.name" },
    { where: ["§projects.status", "active"], take: "first" },
  ),
  chart(
    [
      "pie",
      "radial",
      "lollipop",
      "segmented",
      "waffle",
      "pareto",
      "barList",
      "bubble",
      "bar",
    ],
    "§stockDocs",
    { dimension: "§stockDocs.status", metric: "§stockDocs.total" },
  ),
  chart(
    [
      "pie",
      "radial",
      "lollipop",
      "segmented",
      "waffle",
      "pareto",
      "barList",
      "bubble",
      "bar",
    ],
    "§requests",
    { dimension: "§requests.status", metric: "§requests.total" },
  ),
  chart(["funnel"], "§salesStages", {
    dimension: "§salesStages.name",
    metric: "§salesStages.reached",
  }),
  chart(["funnel"], "§purchaseOrders", {
    dimension: "§purchaseOrders.status",
    metric: "§purchaseOrders.total",
  }),
  chart(
    ["sankey"],
    "§stockDocs",
    {
      sourceField: ["§stockDocs.partner", "§partners.name"],
      targetField: ["§stockDocs.to", "§locations.name"],
      metric: "§stockDocs.total",
    },
    { where: ["§stockDocs.kind", "in"] },
  ),
  chart(
    ["chord"],
    "§stockDocs",
    {
      sourceField: ["§stockDocs.from", "§locations.name"],
      targetField: ["§stockDocs.to", "§locations.name"],
      metric: "§stockDocs.total",
    },
    { where: ["§stockDocs.kind", "move"] },
  ),
  chart(
    ["routeMap"],
    "§stockDocs",
    {
      dimension: ["§stockDocs.from", "§locations.longitude"],
      metric: ["§stockDocs.from", "§locations.latitude"],
      longitudeField: ["§stockDocs.to", "§locations.longitude"],
      latitudeField: ["§stockDocs.to", "§locations.latitude"],
      sizeField: "§stockDocs.total",
      sourceField: ["§stockDocs.from", "§locations.name"],
      targetField: ["§stockDocs.to", "§locations.name"],
    },
    { where: ["§stockDocs.kind", "move"] },
  ),
  chart(["scatter"], "§measurements", {
    dimension: "§measurements.temperature",
    metric: "§measurements.vibration",
    color: KIND,
  }),
  chart(["radialScatter"], "§measurements", {
    dimension: KIND,
    metric: "§measurements.temperature",
  }),
  chart(["histogram", "ecdf"], "§measurements", {
    metric: "§measurements.temperature",
  }),
  chart(["box", "beeswarm", "ridgeline"], "§measurements", {
    dimension: KIND,
    metric: "§measurements.temperature",
  }),
  chart(["histogram", "ecdf"], "§qualityChecks", {
    metric: "§qualityChecks.value",
  }),
  chart(["box", "beeswarm", "ridgeline"], "§qualityChecks", {
    dimension: "§qualityChecks.result",
    metric: "§qualityChecks.value",
  }),
  chart(["parallel"], "§measurements", {}, { lists: READINGS }),
  chart(
    ["hexbin"],
    "§measurements",
    {
      dimension: "§measurements.temperature",
      metric: "§measurements.vibration",
      sizeField: "§measurements.pressure",
    },
    { props: PLAIN },
  ),
  chart(
    ["density2d"],
    "§measurements",
    {
      dimension: "§measurements.vibration",
      metric: "§measurements.pressure",
    },
    { props: PLAIN },
  ),
  chart(["calendar"], "§opRecords", {
    dimension: "§opRecords.date",
    metric: "§opRecords.hours",
  }),
  chart(
    ["treemap", "sunburst"],
    "§items",
    { metric: "§items.safetyStock" },
    {
      lists: {
        pathFields: [
          ["§items.category", "§itemCategories.name"],
          "§items.name",
        ],
      },
    },
  ),
  chart(
    ["treemap", "sunburst"],
    "§budgets",
    { metric: "§budgets.amount" },
    {
      lists: {
        pathFields: [["§budgets.org", "§orgs.name"], "§budgets.account"],
      },
    },
  ),
  chart(["map", "globe"], "§partners", partnerPlace),
  chart(
    ["map", "globe"],
    "§locations",
    {
      dimension: "§locations.longitude",
      metric: "§locations.latitude",
      labelField: "§locations.name",
    },
    { where: ["§locations.kind", "site"] },
  ),
  chart(["bubbleMap"], "§partners", {
    ...partnerPlace,
    sizeField: "§partners.orderTotal",
  }),
  chart(["choropleth"], "§partners", {
    dimension: "§partners.country",
    metric: "§partners.orderTotal",
    longitudeField: "§partners.longitude",
    latitudeField: "§partners.latitude",
    labelField: "§partners.name",
  }),
  chart(["wordCloud"], "§tags", {
    dimension: "§tags.name",
    metric: "§tags.used",
  }),
  chart(["nodeTree"], "§orgs", {
    targetField: "§orgs.code",
    sourceField: "§orgs.parent",
    labelField: "§orgs.name",
    color: "§orgs.kind",
  }),
  chart(["nodeTree"], "§items", {
    targetField: "§items.code",
    sourceField: "§items.parent",
    labelField: "§items.name",
    color: "§items.kind",
  }),
  chart(["nodeLink"], "§personSkills", {
    sourceField: ["§personSkills.person", "§people.name"],
    targetField: ["§personSkills.skill", "§skills.name"],
    metric: "§personSkills.level",
  }),
  chart(["nodeLink"], "§projectMembers", {
    sourceField: ["§projectMembers.person", "§people.name"],
    targetField: ["§projectMembers.project", "§projects.name"],
    metric: "§projectMembers.share",
  }),
  chart(
    ["vectorField"],
    "§shipments",
    {
      dimension: "§shipments.longitude",
      metric: "§shipments.latitude",
      directionField: "§shipments.heading",
      sizeField: "§shipments.speed",
    },
    { props: { dataMode: "bearing" }, where: ["§shipments.status", "moving"] },
  ),
];

/** The charts no business table is for. */
const ALONE: SampleUse[] = [
  chart(["candlestick"], "§prices", {
    dimension: "§prices.date",
    openField: "§prices.open",
    highField: "§prices.high",
    lowField: "§prices.low",
    metric: "§prices.close",
    volumeField: "§prices.volume",
  }),
  chart(["venn"], "§overlaps", {
    dimension: "§overlaps.sets",
    metric: "§overlaps.size",
  }),
];

export const SAMPLE_USES: readonly SampleUse[] = [
  ...LISTS,
  ...DATES,
  ...CHARTS,
  ...ALONE,
];

/** The names of tables and fields a use reads. */
export const sampleUseNames = (use: SampleUse): SampleName[] => [
  use.table,
  ...[
    ...Object.values(use.roles ?? {}),
    ...Object.values(use.lists ?? {}).flat(),
    ...Object.values(use.template ?? {}),
    ...(use.latest ? [use.latest] : []),
    ...(use.where ? [use.where[0]] : []),
  ].flat(),
];

/** The models whose tables and shared fields a use reads (none = the shared tables alone). */
export function sampleUseModels(use: SampleUse): readonly SampleModel[] {
  const names = sampleUseNames(use).map(
    (name) => name.slice(1).split(".") as [string, string?],
  );
  return SAMPLE_MODELS.filter((model) =>
    names.some(
      ([table, key]) =>
        Object.hasOwn(model.tables, table) ||
        (key !== undefined &&
          Object.hasOwn(model.sharedFields?.[table] ?? {}, key)),
    ),
  );
}

/** What fits a component in an industry: its models have every table and field. */
export const sampleUsesOf = (
  industry: SampleIndustryId,
  component: string,
  chartType?: string,
): readonly SampleUse[] =>
  SAMPLE_USES.filter(
    (use) =>
      use.component === component &&
      (!use.charts || use.charts.includes(chartType as ChartType)) &&
      sampleUseModels(use).every((model) =>
        model.industries.includes(industry),
      ),
  );

/** The definition of a use's table. */
export const sampleUseTable = (use: SampleUse) => {
  const name = use.table.slice(1);
  const defined =
    SAMPLE_CONCEPTS.tables[name] ??
    SAMPLE_CHART_TABLES[name]?.tables[name] ??
    SAMPLE_MODELS.find((model) => Object.hasOwn(model.tables, name))!.tables[
      name
    ]!;
  return { name, defined };
};

/** A field's label in both languages; an unknown name throws (a declaration's mistake). */
export function sampleFieldLabel(table: string, key: string): SampleText {
  for (const one of [
    SAMPLE_CONCEPTS,
    ...SAMPLE_MODELS,
    ...Object.values(SAMPLE_CHART_TABLES),
  ]) {
    const field =
      one.tables[table]?.fields[key] ??
      (one as Partial<SampleModel>).sharedFields?.[table]?.[key];
    if (field) return field.label;
  }
  throw new Error(`NAME_UNKNOWN: §${table}.${key}`);
}
