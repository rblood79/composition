/**
 * ADR-355 — operations and maintenance (breakdown §4.1): where each asset stood, what was mounted on
 * it, when it ran, and the inspections and work that kept it running.
 */
import {
  choice,
  code,
  date,
  flag,
  formula,
  HOURS,
  level,
  link,
  number,
  option,
  parent,
  percent,
  rollup,
  text,
} from "./fields";
import {
  allDay,
  baseline,
  count,
  countWhere,
  month,
  period,
  predecessors,
  priority,
  progress,
  registeredAt,
  same,
  schedule,
  kinds,
  states,
  status,
  t,
  table,
  toOrg,
  toPerson,
  toPlace,
  WORK_STATUS,
} from "./modelFields";
import { operationRows } from "./operationRows";
import { SAMPLE_INDUSTRIES, type SampleModel } from "./types";

const tables: SampleModel["tables"] = {
  placements: table(
    "placements",
    t("Placements", "배치 이력"),
    {
      asset: link(
        t("Asset", "자산"),
        "§assets",
        "code",
        { required: true, noOverlap: "§placements#span" },
        { inverse: t("Placements", "배치 이력") },
      ),
      spot: toPlace(t("Spot", "자리"), t("Assets placed", "있는 자산")),
      purpose: choice(
        t("Purpose", "목적"),
        states(
          ["standby", "Standby", "대기"],
          ["operation", "Operation", "운용"],
          ["maintenance", "Maintenance", "정비"],
          ["inspection", "Inspection", "점검"],
        ),
      ),
      ...schedule,
    },
    { periods: period("placements", t("Placed", "배치 기간")) },
  ),
  mounts: table(
    "mounts",
    t("Mount history", "장착 이력"),
    {
      component: link(
        t("Component", "개체"),
        "§components",
        "serial",
        { required: true, noOverlap: "§mounts#span" },
        { inverse: t("Mount history", "장착 이력") },
      ),
      host: link(
        t("Mounted on", "달린 곳"),
        "§components",
        "serial",
        { required: true },
        { inverse: t("Components mounted", "달렸던 구성품") },
      ),
      position: text(t("Position", "자리 이름"), { filterable: true }),
      ...schedule,
      hoursAtMount: number(t("Hours at mount", "장착 때 사용 시간"), {
        unit: HOURS,
      }),
      hoursAtRemoval: number(t("Hours at removal", "탈거 때 사용 시간"), {
        unit: HOURS,
      }),
      reason: choice(t("Removal reason", "탈거 사유"), [
        ...states(
          ["life", "Life limit", "수명 도래"],
          ["defect", "Defect", "결함"],
          ["periodic", "Scheduled", "정기 정비"],
          ["moved", "Moved to another asset", "다른 자산으로 이동"],
        ),
        option("upgrade", t("Upgrade", "개량"), { inactive: true }),
      ]),
      worker: toPerson(t("Worker", "작업자")),
    },
    { periods: period("mounts", t("Mounted", "장착 기간")) },
  ),
  opSchedules: table(
    "opSchedules",
    t("Operation schedule", "운용 일정"),
    {
      title: text(t("Title", "제목")),
      operator: toPerson(
        t("Operator", "담당"),
        { noOverlap: "§opSchedules#span" },
        t("Operation schedule", "운용 일정"),
      ),
      asset: link(
        t("Asset", "자산"),
        "§assets",
        "code",
        { noOverlap: "§opSchedules#span" },
        { inverse: t("Operation schedule", "운용 일정") },
      ),
      kind: choice(
        t("Type", "종류"),
        kinds(
          ["training", "Training", "훈련", "blue"],
          ["check", "Check", "점검", "yellow"],
          ["transfer", "Transfer", "이동", "purple"],
        ),
      ),
      status: status(
        ["planned", "Planned", "예정", "informative"],
        ["done", "Done", "완료", "positive"],
        ["cancelled", "Cancelled", "취소", "neutral"],
      ),
      ...schedule,
      allDay,
    },
    { title: "title", periods: period("opSchedules", t("Schedule", "일정")) },
  ),
  opRecords: table("opRecords", t("Operation records", "운용 기록"), {
    schedule: link(t("Schedule", "일정"), "§opSchedules", "id", { max: 1 }),
    asset: link(
      t("Asset", "자산"),
      "§assets",
      "code",
      {},
      {
        inverse: t("Operation records", "운용 기록"),
      },
    ),
    operator: toPerson(t("Operator", "담당")),
    date: date(t("Date", "운용일")),
    hours: number(t("Hours", "운용 시간"), {
      unit: HOURS,
      aggregate: "sum",
      semantic: t("Operating hours", "운용 시간"),
    }),
    cycles: number(t("Cycles", "사이클")),
    uses: number(t("Uses", "사용 횟수")),
    note: text(t("Note", "특이 사항")),
  }),
  measurements: table("measurements", t("Measurements", "계측"), {
    component: link(
      t("Component", "대상"),
      "§components",
      "serial",
      {},
      {
        inverse: t("Measurements", "계측"),
      },
    ),
    record: link(t("Record", "기록"), "§opRecords", "id"),
    date: date(t("Measured on", "계측일")),
    temperature: number(t("Temperature", "온도"), {
      unit: { text: same("°C") },
      aggregate: "mean",
    }),
    vibration: number(t("Vibration", "진동"), {
      unit: { text: same("mm/s") },
      aggregate: "mean",
      numberFormat: { maximumFractionDigits: 2 },
    }),
    pressure: number(t("Pressure", "압력"), {
      unit: { text: same("kPa") },
      aggregate: "mean",
    }),
    totalHours: number(t("Total hours", "누적 시간"), {
      unit: HOURS,
      aggregate: "none",
    }),
  }),
  inspections: table(
    "inspections",
    t("Inspections", "점검"),
    {
      title: text(t("Title", "제목")),
      asset: link(
        t("Asset", "자산"),
        "§assets",
        "code",
        {},
        {
          inverse: t("Inspections", "점검"),
        },
      ),
      kind: choice(
        t("Type", "종류"),
        states(
          ["daily", "Daily", "일상"],
          ["periodic", "Periodic", "정기"],
          ["detailed", "Detailed", "정밀"],
          ["diagnosis", "Diagnosis", "진단"],
        ),
      ),
      inspector: toPerson(t("Inspector", "점검자")),
      date: date(t("Inspected on", "점검일")),
      condition: choice(t("Condition", "상태 등급"), [
        option("A", same("A"), { tone: "positive" }),
        option("B", same("B"), { tone: "positive" }),
        option("C", same("C"), { tone: "notice" }),
        option("D", same("D"), { tone: "negative" }),
        option("E", same("E"), { tone: "negative" }),
      ]),
      finding: text(t("Finding", "소견")),
      measure: choice(
        t("Measure", "조치"),
        states(
          ["none", "None", "없음"],
          ["repair", "Repair", "보수"],
          ["reinforce", "Reinforce", "보강"],
          ["restrict", "Restrict use", "사용 제한"],
        ),
      ),
      nextOn: date(t("Next inspection", "다음 점검일")),
    },
    { title: "title" },
  ),
  workOrders: table(
    "workOrders",
    t("Maintenance work", "정비 작업"),
    {
      name: text(t("Work", "작업명")),
      parent: parent(t("Parent work", "상위 작업"), "§workOrders", "id", {
        name: t("Work breakdown", "작업 구성"),
        kind: "containment",
      }),
      asset: link(
        t("Asset", "자산"),
        "§assets",
        "code",
        {},
        {
          inverse: t("Maintenance work", "정비 작업"),
        },
      ),
      component: link(t("Component", "대상"), "§components", "serial"),
      inspection: link(t("Based on", "근거 점검"), "§inspections", "id"),
      owner: toPerson(t("Owner", "담당")),
      place: toPlace(t("Place", "장소")),
      kind: choice(t("Type", "종류"), [
        option("daily", t("Daily check", "일상 점검"), { color: "gray" }),
        option("periodic", t("Periodic check", "정기 점검"), {
          color: "blue",
        }),
        option("swap", t("Major component change", "주요 구성품 교체"), {
          color: "purple",
        }),
        option("defect", t("Defect repair", "결함 수리"), { color: "red" }),
        option("repair", t("Repair", "보수"), { color: "orange" }),
        option("reinforce", t("Reinforcement", "보강"), { color: "yellow" }),
      ]),
      status: WORK_STATUS,
      priority,
      ...schedule,
      allDay,
      progress,
      predecessors,
      ...baseline,
      plannedHours: number(t("Planned effort", "예상 공수"), { unit: HOURS }),
      actualHours: number(t("Actual effort", "실제 공수"), { unit: HOURS }),
      hoursGap: formula(
        t("Effort gap", "공수 차이"),
        "if('§workOrders.actualHours' = null(), null(), '§workOrders.actualHours' - '§workOrders.plannedHours')",
        { unit: HOURS },
      ),
      registeredAt,
    },
    { title: "name" },
  ),
  monthlyAvailability: table(
    "monthlyAvailability",
    t("Monthly availability", "월별 가동 실적"),
    {
      month,
      org: toOrg(),
      held: number(t("Assets held", "보유 대수")),
      available: number(t("Assets available", "가동 대수")),
      inMaintenance: number(t("Assets in maintenance", "정비 대기 대수")),
      rate: percent(t("Availability", "가동률"), {
        semantic: t("Availability", "가동률"),
      }),
      hours: {
        type: "number",
        label: t("Operating hours", "운용 시간"),
        sharedDefinition: "§opRecords.hours",
      },
    },
  ),
};

/** What the model adds to the shared tables. */
const sharedFields: SampleModel["sharedFields"] = {
  assets: {
    openWorkCount: countWhere(
      t("Open work", "열린 작업 수"),
      "§workOrders.asset",
      "§workOrders.status",
      ["waiting", "active", "parts"],
    ),
    lastUsedOn: {
      type: "date",
      label: t("Last used on", "마지막 운용일"),
      rollup: {
        from: { collectionId: "§opRecords", field: "§opRecords.asset" },
        fn: "last",
        field: "§opRecords.date",
        orderBy: { field: "§opRecords.date", direction: "ascending" },
      },
    },
    lastCondition: {
      type: "string",
      label: t("Latest condition", "최근 상태 등급"),
      rollup: {
        from: { collectionId: "§inspections", field: "§inspections.asset" },
        fn: "last",
        field: "§inspections.condition",
        orderBy: { field: "§inspections.date", direction: "ascending" },
      },
    },
  },
  components: {
    mountCount: count(t("Times mounted", "장탈착 횟수"), "§mounts.component"),
  },
  people: {
    upcomingOps: countWhere(
      t("Upcoming operations", "예정 운용 일정 수"),
      "§opSchedules.operator",
      "§opSchedules.status",
      ["planned"],
    ),
  },
  locations: {
    assetsNow: rollup(
      t("Assets here now", "지금 있는 자산 수"),
      "§placements.spot",
      { period: "§placements#span" },
      {
        limit: {
          max: ["§locations.capacity"],
          warn: { at: 80, as: "percent" },
        },
      },
    ),
    assetsLevel: level(t("Occupancy", "수용 등급"), "§locations.assetsNow"),
  },
  orgs: { assetCount: count(t("Assets", "자산 수"), "§assets.org") },
};

export const OPERATIONS: SampleModel = {
  id: "operations",
  name: ["Operations and maintenance", "운용 · 정비"],
  description: [
    "Where assets stand, when they run, what is mounted on them, and the work that keeps them running",
    "자산의 배치와 운용, 구성품 장탈착, 점검과 정비",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts O1 ~ O12 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§orgs.code",
    "§people.id",
    "§people.jobFamily",
    "§people.qualification",
    "§people.status",
    "§people.availability",
    "§people.hiredOn",
    "§people.operatingHours",
    "§locations.code",
    "§locations.capacity",
    "§items.code",
    "§items.lifeHours",
    "§assets.code",
    "§assets.kind",
    "§assets.org",
    "§assets.root",
    "§assets.location",
    "§assets.status",
    "§assets.introducedOn",
    "§assets.hours",
    "§assets.initialUses",
    "§assets.uses",
    "§components.serial",
    "§components.item",
    "§components.kind",
    "§components.parent",
    "§components.status",
    "§components.initialHours",
    "§components.initialCycles",
    "§components.hours",
    "§components.cycles",
  ],
  rows: operationRows,
};
