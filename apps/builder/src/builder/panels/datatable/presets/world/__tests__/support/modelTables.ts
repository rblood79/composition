/**
 * ADR-355 Phase 0 — the nine business models' 65 tables as declarations only (breakdown §4): the
 * tables, keys and derived fields that Phase 2 ~ 4 will make with rows. Test support: a model moves
 * to `presets/world/<model>.ts` when its rows and facts are written. The references between models
 * (breakdown §5 — 사용자 결정 11, open) are left out.
 */
import {
  audit,
  choice,
  code,
  date,
  flag,
  formula,
  HOURS,
  level,
  link,
  money,
  number,
  option,
  parent,
  PEOPLE,
  percent,
  ratio,
  remaining,
  rollup,
  text,
} from "../../fields";
import type {
  SampleField,
  SampleIndustryId,
  SampleModel,
  SampleName,
  SampleTable,
  SampleText,
} from "../../types";

const t = (en: string, ko: string): SampleText => [en, ko];
const same = (value: string): SampleText => [value, value];

/** A table with its own number as the key (`code`), titled by `title` when it has a name. */
const table = (
  name: string,
  label: SampleText,
  fields: Record<string, SampleField>,
  extra: Partial<SampleTable> & { title?: string; key?: string } = {},
): SampleTable => {
  const { title, key = "id", ...rest } = extra;
  return {
    name: label,
    description: label,
    keyField: `§${name}.${key}`,
    ...(title ? { titleField: `§${name}.${title}` as SampleName } : {}),
    fields: {
      [key]: code(t(`${label[0]} no.`, `${label[1]} 번호`)),
      ...fields,
    },
    ...rest,
  };
};
const period = (name: string, label: SampleText, dateOnly = false) => ({
  span: {
    start: `§${name}.start` as SampleName,
    end: `§${name}.end` as SampleName,
    label,
    ...(dateOnly ? { dateOnly: true as const } : {}),
  },
});

// ── fields several tables share ─────────────────────────────────────────────
const toPerson = (label: SampleText, constraints = {}, inverse?: SampleText) =>
  link(label, "§people", "id", constraints, inverse ? { inverse } : {});
const toOrg = (label: SampleText = t("Unit", "조직")) =>
  link(label, "§orgs", "code");
const toItem = (label: SampleText = t("Item", "품목"), inverse?: SampleText) =>
  link(label, "§items", "code", {}, inverse ? { inverse } : {});
const toPlace = (label: SampleText, inverse?: SampleText) =>
  link(label, "§locations", "code", {}, inverse ? { inverse } : {});
const toPartner = (label: SampleText = t("Partner", "거래처")) =>
  link(label, "§partners", "code");
const unit: SampleField = {
  type: "string",
  label: t("Unit", "단위"),
  sharedDefinition: "§items.unit",
};
const quantity = (name: string, label: SampleText, extra = {}): SampleField =>
  number(label, { unit: { fieldId: `§${name}.unit` as SampleName }, ...extra });
const amount = (name: string, qty = "quantity") =>
  formula(t("Amount", "금액"), `'§${name}.${qty}' * '§${name}.price'`, {
    numberFormat: "currency",
    aggregate: "sum",
  });
const month = text(t("Month", "월"));
const states = (...values: [string, string, string, string?][]) =>
  values.map(([value, en, ko, tone]) =>
    option(value, t(en, ko), tone ? { tone: tone as never } : {}),
  );
const status = (...values: [string, string, string, string?][]) =>
  choice(t("Status", "상태"), states(...values));
const price = money(t("Unit price", "단가"), { aggregate: "none" });
const progress = percent(t("Progress", "진행률"));
const priority = choice(
  t("Priority", "우선순위"),
  states(
    ["low", "Low", "낮음"],
    ["mid", "Normal", "보통"],
    ["high", "High", "높음"],
  ),
);
const schedule = {
  start: date(t("Start", "시작")),
  end: date(t("End", "종료")),
};
const allDay = flag(t("All day", "하루 종일"));
const baseline = {
  baselineStart: date(t("Planned start", "기준 시작"), {
    visibility: "detail",
  }),
  baselineEnd: date(t("Planned end", "기준 종료"), { visibility: "detail" }),
};
const predecessors: SampleField = {
  type: "array",
  label: t("Predecessors", "선행 작업"),
};
const registeredAt = audit(t("Registered at", "등록 일시"));
const count = (label: SampleText, field: SampleName) => rollup(label, field);
const countWhere = (
  label: SampleText,
  field: SampleName,
  by: SampleName,
  values: string[],
) =>
  rollup(label, field, { where: [{ field: by, op: "oneOf", value: values }] });
const sum = (
  label: SampleText,
  from: SampleName,
  field: SampleName,
  extra = {},
) => rollup(label, from, { fn: "sum", field }, extra);
const CURRENCY = { numberFormat: "currency" } as const;

const ALL: readonly SampleIndustryId[] = [
  "enterprise",
  "manufacturing",
  "logistics",
  "infrastructure",
  "defense",
];
const model = (
  id: string,
  tables: Record<string, SampleTable>,
  sharedFields: SampleModel["sharedFields"] = {},
  industries: readonly SampleIndustryId[] = ALL,
): SampleModel => ({ id, tables, sharedFields, industries, rows: () => ({}) });

// ── 4.1 operations and maintenance ──────────────────────────────────────────
const WORK_STATUS = status(
  ["waiting", "Waiting", "대기"],
  ["active", "In progress", "진행", "informative"],
  ["parts", "Waiting for parts", "부품 대기", "negative"],
  ["done", "Done", "완료", "positive"],
);
export const OPERATIONS = model(
  "operations",
  {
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
          states(
            ["training", "Training", "훈련"],
            ["check", "Check", "점검"],
            ["transfer", "Transfer", "이동"],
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
          "'§workOrders.actualHours' - '§workOrders.plannedHours'",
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
  },
  {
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
  },
);

// ── 4.2 inventory and logistics ─────────────────────────────────────────────
const DOC_STATUS = status(
  ["draft", "Draft", "작성", "neutral"],
  ["approved", "Approved", "승인", "informative"],
  ["active", "In progress", "진행", "notice"],
  ["done", "Done", "완료", "positive"],
  ["cancelled", "Cancelled", "취소", "negative"],
);
const parentLine = (doc: SampleName, label: SampleText) =>
  link(
    label,
    doc,
    "id",
    { required: true, min: 1 },
    {
      inverse: t("Lines", "품목 줄"),
    },
  );
const itemLine = (name: string) => ({
  item: toItem(),
  quantity: quantity(name, t("Quantity", "수량"), {
    semantic: t("Quantity", "수량"),
  }),
  unit,
  price,
  amount: amount(name),
});
export const INVENTORY = model(
  "inventory",
  {
    stockDocs: table(
      "stockDocs",
      t("Stock documents", "입출고 문서"),
      {
        kind: choice(
          t("Type", "종류"),
          states(
            ["in", "Receipt", "입고"],
            ["out", "Issue", "출고"],
            ["move", "Transfer", "이동"],
          ),
        ),
        status: DOC_STATUS,
        partner: toPartner(),
        from: toPlace(t("From", "출발")),
        to: toPlace(t("To", "도착")),
        owner: toPerson(t("Owner", "담당")),
        date: date(t("Document date", "문서일")),
        registeredAt,
        lineCount: count(t("Lines", "줄 수"), "§stockLines.doc"),
        total: sum(
          t("Total", "총액"),
          "§stockLines.doc",
          "§stockLines.amount",
          CURRENCY,
        ),
      },
      { title: "id" },
    ),
    stockLines: table("stockLines", t("Document lines", "문서 줄"), {
      doc: parentLine("§stockDocs", t("Document", "문서")),
      ...itemLine("stockLines"),
      lot: link(t("Lot", "로트"), "§lots", "id"),
    }),
    stock: table("stock", t("Stock", "재고"), {
      location: toPlace(t("Location", "위치")),
      item: toItem(),
      quantity: quantity("stock", t("Quantity", "수량"), {
        limit: {
          max: ["§stock.capacity"],
          warn: { at: ["§stock.item", "§items.safetyStock"] },
          action: { at: ["§stock.item", "§items.reorderPoint"] },
          direction: "down",
        },
      }),
      unit,
      capacity: quantity("stock", t("Maximum stock", "최대 재고")),
      level: level(t("Level", "등급"), "§stock.quantity"),
      left: remaining(
        t("Left to the floor", "기준까지 남은 양"),
        "§stock.quantity",
      ),
    }),
    lots: table(
      "lots",
      t("Lots", "로트"),
      {
        item: toItem(undefined, t("Lots", "로트")),
        supplier: toPartner(t("Supplier", "공급사")),
        location: toPlace(t("Location", "위치")),
        receivedOn: date(t("Received on", "입고일")),
        madeOn: date(t("Made on", "제조일")),
        expiresOn: date(t("Expires on", "유효 기한")),
        received: quantity("lots", t("Received", "입고 수량")),
        left: quantity("lots", t("Left", "남은 수량")),
        unit,
        status: status(
          ["usable", "Usable", "사용 가능", "positive"],
          ["hold", "On hold", "보류", "notice"],
          ["used", "Used up", "소진", "neutral"],
          ["expired", "Expired", "기한 지남", "negative"],
        ),
      },
      { title: "id" },
    ),
    shipments: table(
      "shipments",
      t("Shipments", "운송"),
      {
        doc: link(t("Document", "문서"), "§stockDocs", "id", { max: 1 }),
        carrier: toPartner(t("Carrier", "운송사")),
        vehicle: link(t("Vehicle", "차량"), "§assets", "code"),
        driver: toPerson(t("Driver", "운전자")),
        from: toPlace(t("From", "출발")),
        city: text(t("Destination", "도착 도시"), { filterable: true }),
        status: status(
          ["ready", "Ready", "준비"],
          ["moving", "Moving", "운송 중", "informative"],
          ["done", "Delivered", "도착", "positive"],
        ),
        departAt: date(t("Departs", "출발 예정")),
        arriveAt: date(t("Arrives", "도착 예정")),
        receivedAt: date(t("Confirmed at", "인수 확인 일시")),
        progress,
        weight: number(t("Weight", "중량"), {
          unit: { text: same("kg") },
          numberFormat: { maximumFractionDigits: 1 },
        }),
        distance: number(t("Distance", "거리"), { unit: { text: same("km") } }),
        fee: money(t("Fee", "운임")),
        longitude: number(t("Longitude", "지금 경도")),
        latitude: number(t("Latitude", "지금 위도")),
        heading: number(t("Heading", "진행 방향"), {
          unit: { text: same("°") },
        }),
        speed: number(t("Speed", "속도"), { unit: { text: same("km/h") } }),
      },
      { title: "id" },
    ),
    monthlyLogistics: table(
      "monthlyLogistics",
      t("Monthly logistics", "월별 물류 실적"),
      {
        month,
        site: toPlace(t("Site", "거점")),
        inAmount: money(t("Received", "입고액")),
        outAmount: money(t("Issued", "출고액")),
        moveAmount: money(t("Net transfer", "이동 순액")),
        adjustAmount: money(t("Adjusted", "조정액")),
        target: money(t("Target", "목표액")),
        opening: money(t("Opening stock", "월초 재고액"), {
          aggregate: "none",
        }),
        closing: money(t("Closing stock", "월말 재고액"), {
          aggregate: "none",
        }),
        net: formula(
          t("Net change", "순증감"),
          "'§monthlyLogistics.closing' - '§monthlyLogistics.opening'",
          CURRENCY,
        ),
      },
    ),
    countRounds: table(
      "countRounds",
      t("Count rounds", "조사 회차"),
      {
        name: text(t("Name", "이름")),
        site: toPlace(t("Site", "거점")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["periodic", "Periodic", "정기"],
            ["spot", "Spot", "수시"],
            ["again", "Recount", "재조사"],
          ),
        ),
        status: status(
          ["planned", "Planned", "예정"],
          ["active", "In progress", "진행", "informative"],
          ["closed", "Closed", "확정", "positive"],
        ),
        ...schedule,
        progress,
        owner: toPerson(t("Owner", "책임자")),
        lineCount: count(t("Lines", "줄 수"), "§countLines.round"),
        gapLines: rollup(
          t("Lines with a gap", "차이 난 줄 수"),
          "§countLines.round",
          {
            where: [
              { field: "§countLines.counted", op: "exists" },
              { field: "§countLines.gap", op: "notEquals", value: 0 },
            ],
          },
        ),
        gapAmount: sum(
          t("Gap amount", "차이 금액 합"),
          "§countLines.round",
          "§countLines.gapAmount",
          CURRENCY,
        ),
      },
      { title: "name" },
    ),
    countLines: table("countLines", t("Count lines", "조사 줄"), {
      round: parentLine("§countRounds", t("Round", "회차")),
      location: toPlace(t("Location", "위치")),
      item: toItem(),
      counter: toPerson(t("Counted by", "조사자")),
      booked: quantity("countLines", t("Booked", "장부 수량")),
      counted: quantity("countLines", t("Counted", "실제 수량")),
      unit,
      price,
      gap: formula(
        t("Gap", "차이"),
        "if('§countLines.counted' = null(), null(), '§countLines.counted' - '§countLines.booked')",
      ),
      gapAmount: formula(
        t("Gap amount", "차이 금액"),
        "if('§countLines.counted' = null(), null(), ('§countLines.counted' - '§countLines.booked') * '§countLines.price')",
        CURRENCY,
      ),
      reason: choice(
        t("Reason", "차이 사유"),
        states(
          ["lost", "Lost", "분실"],
          ["damaged", "Damaged", "파손"],
          ["entry", "Entry error", "기재 오류"],
        ),
      ),
      status: status(
        ["open", "Not counted", "미조사"],
        ["counted", "Counted", "조사", "positive"],
      ),
      countedAt: date(t("Counted at", "조사 일시")),
    }),
    stockAdjustments: table(
      "stockAdjustments",
      t("Stock adjustments", "재고 조정"),
      {
        line: link(t("Count line", "조사 줄"), "§countLines", "id", { max: 1 }),
        quantity: quantity(
          "stockAdjustments",
          t("Adjusted quantity", "조정 수량"),
        ),
        unit,
        approver: toPerson(t("Approved by", "승인자")),
        date: date(t("Adjusted on", "조정일")),
      },
      { title: "id" },
    ),
  },
  {
    items: {
      stockTotal: sum(
        t("Stock total", "재고 합"),
        "§stock.item",
        "§stock.quantity",
      ),
      stockLineCount: count(
        t("Document lines", "문서 줄 수"),
        "§stockLines.item",
      ),
    },
    partners: {
      stockDocCount: count(t("Documents", "문서 수"), "§stockDocs.partner"),
    },
    locations: {
      stockItemCount: count(
        t("Items stocked", "재고 품목 수"),
        "§stock.location",
      ),
    },
  },
);

// ── 4.3 organization and people ─────────────────────────────────────────────
const plans = {
  planned: number(t("Target", "목표 인원"), { unit: PEOPLE }),
  hired: number(t("Hired", "채용 인원"), { unit: PEOPLE }),
};
const headcount = (label: SampleText) =>
  number(label, { unit: PEOPLE, aggregate: "none" });
export const PEOPLE_MODEL = model(
  "people",
  {
    jobs: table(
      "jobs",
      t("Jobs", "직무"),
      {
        name: text(t("Name", "이름")),
        parent: parent(t("Job group", "상위 직군"), "§jobs", "code", {
          name: t("Job classification", "직무 분류"),
          kind: "classification",
        }),
        description: text(t("Description", "설명")),
        people: rollup(t("People", "담당 인원"), "§assignments.job", {
          period: "§assignments#span",
        }),
      },
      { key: "code", title: "name" },
    ),
    assignments: table(
      "assignments",
      t("Assignments", "발령 이력"),
      {
        person: toPerson(
          t("Person", "사람"),
          { required: true, noOverlap: "§assignments#span" },
          t("Assignments", "발령"),
        ),
        org: toOrg(),
        job: link(t("Job", "직무"), "§jobs", "code"),
        kind: choice(
          t("Type", "종류"),
          states(
            ["join", "Joined", "입사"],
            ["move", "Moved", "이동"],
            ["promote", "Promoted", "승진"],
          ),
        ),
        ...schedule,
      },
      { periods: period("assignments", t("Assigned", "발령 기간"), true) },
    ),
    skills: table(
      "skills",
      t("Skills", "역량"),
      {
        name: text(t("Name", "이름")),
        field: choice(
          t("Field", "분야"),
          states(["tech", "Technical", "기술"], ["work", "Business", "업무"]),
        ),
        holders: count(t("Holders", "보유 인원"), "§personSkills.skill"),
      },
      { key: "code", title: "name" },
    ),
    personSkills: table("personSkills", t("Person skills", "사람 역량"), {
      person: toPerson(
        t("Person", "사람"),
        { required: true },
        t("Skills", "보유 역량"),
      ),
      skill: link(t("Skill", "역량"), "§skills", "code", { required: true }),
      level: number(t("Level", "수준"), { aggregate: "mean" }),
      checkedOn: date(t("Checked on", "확인일")),
      expiresOn: date(t("Expires on", "만료일")),
    }),
    hiringPlans: table(
      "hiringPlans",
      t("Hiring plans", "채용 계획"),
      {
        title: text(t("Title", "제목")),
        org: toOrg(),
        job: link(t("Job", "직무"), "§jobs", "code"),
        owner: toPerson(t("Owner", "담당")),
        status: WORK_STATUS,
        ...schedule,
        ...plans,
        progress,
      },
      { title: "title" },
    ),
    shifts: table(
      "shifts",
      t("Work schedule", "근무 일정"),
      {
        title: text(t("Title", "제목")),
        person: toPerson(
          t("Person", "사람"),
          { required: true, noOverlap: "§shifts#span" },
          t("Work schedule", "근무 일정"),
        ),
        kind: choice(
          t("Type", "종류"),
          states(
            ["work", "Work", "근무"],
            ["leave", "Leave", "휴가"],
            ["training", "Training", "교육"],
            ["trip", "Trip", "출장"],
          ),
        ),
        ...schedule,
        allDay,
      },
      { title: "title", periods: period("shifts", t("Shift", "근무")) },
    ),
    monthlyHeadcount: table(
      "monthlyHeadcount",
      t("Monthly headcount", "월별 인원"),
      {
        month,
        org: toOrg(),
        opening: headcount(t("Opening", "월초 인원")),
        joined: headcount(t("Joined", "입사")),
        left: headcount(t("Left", "퇴사")),
        movedIn: headcount(t("Moved in", "전입")),
        movedOut: headcount(t("Moved out", "전출")),
        closing: headcount(t("Closing", "월말 인원")),
        capacity: headcount(t("Authorized", "정원")),
      },
    ),
  },
  {
    people: {
      skillCount: count(t("Skills", "역량 수"), "§personSkills.person"),
    },
  },
);

// ── 4.4 purchasing ──────────────────────────────────────────────────────────
export const PURCHASING = model(
  "purchasing",
  {
    demandPlans: table("demandPlans", t("Demand plans", "수요 계획"), {
      item: toItem(),
      month,
      expected: quantity("demandPlans", t("Expected demand", "예상 소요")),
      planned: quantity("demandPlans", t("Planned orders", "계획 발주")),
      unit,
    }),
    purchaseOrders: table(
      "purchaseOrders",
      t("Purchase orders", "발주"),
      {
        supplier: toPartner(t("Supplier", "공급사")),
        owner: toPerson(t("Owner", "담당")),
        place: toPlace(t("Receive at", "입고 위치")),
        status: DOC_STATUS,
        start: date(t("Ordered on", "발주일")),
        end: date(t("Due on", "납기일")),
        registeredAt,
        lineCount: count(t("Lines", "줄 수"), "§purchaseLines.order"),
        total: sum(
          t("Total", "총액"),
          "§purchaseLines.order",
          "§purchaseLines.amount",
          CURRENCY,
        ),
      },
      {
        title: "id",
        periods: period("purchaseOrders", t("Lead time", "납기"), true),
      },
    ),
    purchaseLines: table("purchaseLines", t("Order lines", "발주 줄"), {
      order: parentLine("§purchaseOrders", t("Order", "발주")),
      supplier: toPartner(t("Supplier", "공급사")),
      ...itemLine("purchaseLines"),
      accepted: sum(
        t("Accepted", "합격 수량 합"),
        "§receiptChecks.line",
        "§receiptChecks.accepted",
      ),
    }),
    receiptChecks: table("receiptChecks", t("Receipt checks", "입고 검수"), {
      line: link(
        t("Order line", "발주 줄"),
        "§purchaseLines",
        "id",
        {},
        {
          inverse: t("Checks", "검수"),
        },
      ),
      checker: toPerson(t("Checked by", "검수자")),
      date: date(t("Checked on", "검수일")),
      received: quantity("receiptChecks", t("Received", "입고 수량")),
      accepted: quantity("receiptChecks", t("Accepted", "합격 수량")),
      rejected: quantity("receiptChecks", t("Rejected", "불합격 수량")),
      unit,
      result: choice(
        t("Result", "판정"),
        states(
          ["pass", "Pass", "합격", "positive"],
          ["partial", "Conditional", "조건부", "notice"],
          ["fail", "Fail", "불합격", "negative"],
        ),
      ),
      reason: choice(
        t("Reason", "불합격 사유"),
        states(["size", "Size", "치수"], ["finish", "Finish", "외관"]),
      ),
    }),
    supplierScores: table(
      "supplierScores",
      t("Supplier scores", "공급사 평가"),
      {
        supplier: toPartner(t("Supplier", "공급사")),
        month,
        onTime: percent(t("On time", "납기 준수율")),
        passRate: percent(t("Pass rate", "합격률")),
        ordered: money(t("Ordered", "발주액")),
      },
    ),
  },
  {
    partners: {
      orderCount: count(
        t("Purchase orders", "발주 수"),
        "§purchaseOrders.supplier",
      ),
      orderTotal: sum(
        t("Ordered total", "발주액 합"),
        "§purchaseLines.supplier",
        "§purchaseLines.amount",
        CURRENCY,
      ),
    },
    items: {
      orderLineCount: count(
        t("Order lines", "발주 줄 수"),
        "§purchaseLines.item",
      ),
    },
  },
);

// ── 4.5 production and quality ──────────────────────────────────────────────
export const PRODUCTION = model(
  "production",
  {
    productionPlans: table(
      "productionPlans",
      t("Production plans", "생산 계획"),
      {
        name: text(t("Name", "이름")),
        product: toItem(t("Product", "제품")),
        line: toPlace(t("Line", "라인")),
        owner: toPerson(t("Owner", "담당")),
        status: DOC_STATUS,
        ...schedule,
        planned: number(t("Planned", "계획 수량")),
        progress,
        good: sum(
          t("Good units", "양품 수량"),
          "§outputs.plan",
          "§outputs.good",
          {
            limit: { max: ["§productionPlans.planned"] },
          },
        ),
        rate: ratio(t("Achieved", "달성률"), "§productionPlans.good"),
      },
      {
        title: "name",
        periods: period("productionPlans", t("Production", "생산 기간"), true),
      },
    ),
    jobOrders: table(
      "jobOrders",
      t("Work orders", "작업 지시"),
      {
        name: text(t("Work", "작업명")),
        plan: link(
          t("Plan", "계획"),
          "§productionPlans",
          "id",
          {},
          {
            inverse: t("Work orders", "작업 지시"),
          },
        ),
        parent: parent(t("Parent order", "상위 지시"), "§jobOrders", "id", {
          name: t("Order breakdown", "지시 구성"),
          kind: "containment",
        }),
        process: choice(
          t("Process", "공정"),
          states(["cut", "Cutting", "가공"], ["assemble", "Assembly", "조립"]),
        ),
        machine: link(t("Machine", "설비"), "§assets", "code", {
          noOverlap: "§jobOrders#span",
        }),
        worker: toPerson(t("Worker", "작업자")),
        status: WORK_STATUS,
        ...schedule,
        progress,
        predecessors,
        ...baseline,
        planned: number(t("Ordered quantity", "지시 수량")),
      },
      { title: "name", periods: period("jobOrders", t("Work", "작업")) },
    ),
    materialUses: table("materialUses", t("Material use", "자재 투입"), {
      job: link(
        t("Work order", "지시"),
        "§jobOrders",
        "id",
        {},
        {
          inverse: t("Materials", "투입 자재"),
        },
      ),
      item: toItem(),
      lotNo: text(t("Lot no.", "로트 번호"), { role: "identifier" }),
      quantity: quantity("materialUses", t("Quantity", "수량")),
      unit,
    }),
    outputs: table("outputs", t("Production results", "생산 실적"), {
      job: link(
        t("Work order", "지시"),
        "§jobOrders",
        "id",
        {},
        {
          inverse: t("Results", "실적"),
        },
      ),
      plan: link(t("Plan", "계획"), "§productionPlans", "id"),
      item: toItem(),
      date: date(t("Produced on", "생산일")),
      good: quantity("outputs", t("Good", "양품 수량")),
      bad: quantity("outputs", t("Defective", "불량 수량")),
      unit,
      hours: number(t("Hours", "작업 시간"), { unit: HOURS }),
      lotNo: text(t("Lot no.", "로트 번호"), { role: "identifier" }),
    }),
    qualityChecks: table("qualityChecks", t("Quality checks", "품질 검사"), {
      output: link(
        t("Result", "실적"),
        "§outputs",
        "id",
        {},
        {
          inverse: t("Checks", "검사"),
        },
      ),
      checker: toPerson(t("Checked by", "검사자")),
      kind: choice(
        t("Type", "종류"),
        states(["process", "In process", "공정"], ["final", "Final", "출하"]),
      ),
      date: date(t("Checked on", "검사일")),
      checked: number(t("Checked", "검사 수량")),
      bad: number(t("Defective", "불량 수량")),
      badRate: formula(
        t("Defect rate", "불량률"),
        "'§qualityChecks.bad' / '§qualityChecks.checked'",
        { aggregate: "none" },
      ),
      value: number(t("Measured", "측정값"), {
        aggregate: "mean",
        numberFormat: { maximumFractionDigits: 3 },
        limit: { max: ["§qualityChecks.upper"], min: ["§qualityChecks.lower"] },
      }),
      upper: number(t("Upper limit", "규격 상한")),
      lower: number(t("Lower limit", "규격 하한")),
      result: choice(
        t("Result", "판정"),
        states(
          ["pass", "Pass", "합격", "positive"],
          ["partial", "Conditional", "조건부", "notice"],
          ["fail", "Fail", "불합격", "negative"],
        ),
      ),
      valueLevel: level(t("Spec level", "규격 등급"), "§qualityChecks.value"),
    }),
    defectActions: table(
      "defectActions",
      t("Defect actions", "불량 조치"),
      {
        title: text(t("Title", "제목")),
        check: link(t("Check", "검사"), "§qualityChecks", "id", { max: 1 }),
        kind: choice(
          t("Defect", "불량 유형"),
          states(["size", "Size", "치수"], ["finish", "Finish", "외관"]),
        ),
        cause: choice(
          t("Cause", "원인"),
          states(
            ["material", "Material", "자재"],
            ["machine", "Machine", "설비"],
            ["work", "Work", "작업"],
            ["design", "Design", "설계"],
          ),
        ),
        owner: toPerson(t("Owner", "담당")),
        status: WORK_STATUS,
        openedOn: date(t("Opened on", "접수일")),
        closedOn: date(t("Closed on", "종결일")),
        action: text(t("Action", "조치 내용")),
      },
      { title: "title" },
    ),
    monthlyProduction: table(
      "monthlyProduction",
      t("Monthly production", "월별 생산 실적"),
      {
        month,
        line: toPlace(t("Line", "라인")),
        planned: number(t("Planned", "계획 수량")),
        good: number(t("Good", "양품")),
        bad: number(t("Defective", "불량")),
        badRate: percent(t("Defect rate", "불량률")),
        hours: number(t("Running hours", "가동 시간"), { unit: HOURS }),
      },
    ),
  },
  {
    items: {
      producedTotal: sum(
        t("Produced", "생산 양품 합"),
        "§outputs.item",
        "§outputs.good",
      ),
    },
    assets: {
      activeJobs: countWhere(
        t("Work orders in progress", "진행 중 지시 수"),
        "§jobOrders.machine",
        "§jobOrders.status",
        ["active"],
      ),
    },
  },
  ["manufacturing"],
);

// ── 4.6 sales and customers ─────────────────────────────────────────────────
export const SALES = model(
  "sales",
  {
    salesStages: table(
      "salesStages",
      t("Sales stages", "영업 단계"),
      {
        name: text(t("Name", "이름")),
        order: number(t("Order", "순서"), { aggregate: "none" }),
        probability: percent(t("Base probability", "기본 확률")),
        reached: number(t("Reached", "도달 기회 수")),
        now: count(
          t("Here now", "지금 이 단계의 기회 수"),
          "§opportunities.stage",
        ),
      },
      { key: "code", title: "name" },
    ),
    opportunities: table(
      "opportunities",
      t("Opportunities", "영업 기회"),
      {
        name: text(t("Name", "이름")),
        customer: toPartner(t("Customer", "고객사")),
        contact: link(t("Contact", "고객 담당자"), "§partnerContacts", "id"),
        owner: toPerson(t("Owner", "담당")),
        stage: link(t("Stage", "단계"), "§salesStages", "code"),
        status: status(
          ["open", "Open", "진행", "informative"],
          ["won", "Won", "수주", "positive"],
          ["lost", "Lost", "실주", "negative"],
        ),
        quote: money(t("Quote", "견적 금액")),
        probability: percent(t("Probability", "확률")),
        weighted: formula(
          t("Weighted amount", "가중 금액"),
          "'§opportunities.quote' * '§opportunities.probability' / 100",
          CURRENCY,
        ),
        createdOn: date(t("Created on", "생성일")),
        closeOn: date(t("Expected close", "예상 마감일")),
        lostReason: choice(
          t("Lost because", "실주 사유"),
          states(["price", "Price", "가격"], ["time", "Timing", "일정"]),
        ),
      },
      { title: "name" },
    ),
    activities: table(
      "activities",
      t("Activities", "활동"),
      {
        title: text(t("Title", "제목")),
        opportunity: link(
          t("Opportunity", "기회"),
          "§opportunities",
          "id",
          {},
          {
            inverse: t("Activities", "활동"),
          },
        ),
        owner: toPerson(t("Owner", "담당")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["call", "Call", "전화"],
            ["visit", "Visit", "방문"],
            ["mail", "Mail", "메일"],
            ["demo", "Demo", "시연"],
          ),
        ),
        ...schedule,
        allDay,
        result: text(t("Result", "결과")),
      },
      { title: "title" },
    ),
    salesOrders: table(
      "salesOrders",
      t("Sales orders", "수주"),
      {
        opportunity: link(t("Opportunity", "기회"), "§opportunities", "id", {
          max: 1,
        }),
        customer: toPartner(t("Customer", "고객사")),
        owner: toPerson(t("Owner", "담당")),
        status: DOC_STATUS,
        region: choice(
          t("Delivery region", "납품 지역"),
          states(["north", "North", "북부"], ["south", "South", "남부"]),
          {
            filterable: true,
            semantic: t("Region", "지역"),
          },
        ),
        start: date(t("Ordered on", "수주일")),
        end: date(t("Due on", "납기일")),
        amount: money(t("Order amount", "수주 금액")),
        lineCount: count(t("Lines", "줄 수"), "§salesLines.order"),
        lineTotal: sum(
          t("Line total", "줄 금액 합"),
          "§salesLines.order",
          "§salesLines.amount",
          CURRENCY,
        ),
      },
      {
        title: "id",
        periods: period("salesOrders", t("Lead time", "납기"), true),
      },
    ),
    salesLines: table("salesLines", t("Sales lines", "수주 줄"), {
      order: parentLine("§salesOrders", t("Order", "수주")),
      ...itemLine("salesLines"),
      shipped: quantity("salesLines", t("Shipped", "출하 수량")),
      shippedOn: date(t("Shipped on", "출하일")),
      shippedAmount: formula(
        t("Shipped amount", "출하 금액"),
        "'§salesLines.shipped' * '§salesLines.price'",
        CURRENCY,
      ),
    }),
    inquiries: table(
      "inquiries",
      t("Inquiries", "문의"),
      {
        title: text(t("Title", "제목")),
        customer: toPartner(t("Customer", "고객사")),
        owner: toPerson(t("Owner", "담당")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["ask", "Inquiry", "문의"],
            ["service", "Service", "AS"],
            ["claim", "Claim", "클레임"],
          ),
        ),
        item: toItem(t("Item", "대상 품목")),
        priority,
        status: status(
          ["open", "Open", "접수", "notice"],
          ["done", "Resolved", "해결", "positive"],
        ),
        openedAt: date(t("Opened at", "접수 일시")),
        closedAt: date(t("Resolved at", "해결 일시")),
        hours: number(t("Handling time", "처리 시간"), {
          unit: HOURS,
          limit: { max: ["§inquiries.target"] },
        }),
        target: number(t("Target time", "목표 시간"), { unit: HOURS }),
        level: level(t("Handling level", "처리 등급"), "§inquiries.hours"),
      },
      { title: "title" },
    ),
    monthlySales: table("monthlySales", t("Monthly sales", "월별 판매 실적"), {
      month,
      owner: toPerson(t("Owner", "담당")),
      target: money(t("Target", "목표액")),
      ordered: money(t("Ordered", "수주액")),
      shipped: money(t("Shipped", "출하액")),
      newDeals: number(t("New opportunities", "신규 기회 수")),
      rate: formula(
        t("Sales rate", "판매율"),
        "'§monthlySales.ordered' / '§monthlySales.target'",
        {
          aggregate: "none",
        },
      ),
    }),
  },
  {
    partners: {
      dealCount: count(
        t("Opportunities", "기회 수"),
        "§opportunities.customer",
      ),
      orderedTotal: sum(
        t("Ordered total", "수주 금액 합"),
        "§salesOrders.customer",
        "§salesOrders.amount",
        CURRENCY,
      ),
      openInquiries: countWhere(
        t("Open inquiries", "열린 문의 수"),
        "§inquiries.customer",
        "§inquiries.status",
        ["open"],
      ),
    },
    people: {
      openDeals: countWhere(
        t("Open opportunities", "열린 기회 수"),
        "§opportunities.owner",
        "§opportunities.status",
        ["open"],
      ),
    },
    items: {
      soldTotal: sum(
        t("Quantity sold", "수주 수량 합"),
        "§salesLines.item",
        "§salesLines.quantity",
      ),
    },
  },
  ["enterprise", "manufacturing", "logistics"],
);

// ── 4.7 requests and approvals ──────────────────────────────────────────────
export const REQUESTS = model(
  "requests",
  {
    requests: table(
      "requests",
      t("Requests", "요청"),
      {
        title: text(t("Title", "제목")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["buy", "Purchase", "구매"],
            ["issue", "Issue", "출고"],
            ["repair", "Repair", "보수"],
          ),
        ),
        requester: toPerson(t("Requested by", "요청자")),
        org: toOrg(t("Requesting unit", "요청 조직")),
        asset: link(t("Asset", "대상 자산"), "§assets", "code"),
        place: toPlace(t("Deliver to", "받을 위치")),
        status: status(
          ["draft", "Draft", "작성", "neutral"],
          ["sent", "Submitted", "상신", "informative"],
          ["review", "In review", "검토", "notice"],
          ["approved", "Approved", "승인", "positive"],
          ["rejected", "Rejected", "반려", "negative"],
          ["active", "In progress", "처리 중", "informative"],
          ["done", "Done", "완료", "positive"],
        ),
        priority,
        requestedOn: date(t("Requested on", "요청일")),
        neededOn: date(t("Needed by", "필요일")),
        doneOn: date(t("Done on", "완료일")),
        reason: text(t("Reason", "사유")),
        registeredAt,
        lineCount: count(t("Lines", "줄 수"), "§requestLines.request"),
        total: sum(
          t("Total", "총액"),
          "§requestLines.request",
          "§requestLines.amount",
          CURRENCY,
        ),
        waiting: countWhere(
          t("Approvals waiting", "대기 중인 결재 수"),
          "§approvals.request",
          "§approvals.decision",
          ["waiting"],
        ),
      },
      { title: "title" },
    ),
    requestLines: table("requestLines", t("Request lines", "요청 줄"), {
      request: link(
        t("Request", "요청"),
        "§requests",
        "id",
        { required: true },
        {
          inverse: t("Lines", "품목 줄"),
        },
      ),
      ...itemLine("requestLines"),
    }),
    approvals: table("approvals", t("Approval steps", "결재 단계"), {
      request: link(
        t("Request", "요청"),
        "§requests",
        "id",
        { required: true },
        {
          inverse: t("Approvals", "결재"),
        },
      ),
      order: number(t("Order", "순서"), { aggregate: "none" }),
      approver: toPerson(t("Approver", "결재자"), {}, t("Approvals", "결재")),
      decision: choice(
        t("Decision", "결정"),
        states(
          ["waiting", "Waiting", "대기", "notice"],
          ["approved", "Approved", "승인", "positive"],
          ["rejected", "Rejected", "반려", "negative"],
        ),
      ),
      progress: choice(
        t("Progress", "진행 상태"),
        states(
          ["completed", "Completed", "완료"],
          ["current", "Current", "진행 중"],
          ["upcoming", "Upcoming", "예정"],
        ),
      ),
      comment: text(t("Comment", "의견")),
      decidedAt: date(t("Decided at", "결정 일시")),
    }),
  },
  {
    people: {
      approvalsWaiting: countWhere(
        t("Approvals waiting", "결재 대기 수"),
        "§approvals.approver",
        "§approvals.decision",
        ["waiting"],
      ),
    },
    assets: {
      openRequests: countWhere(
        t("Open requests", "열린 요청 수"),
        "§requests.asset",
        "§requests.status",
        ["sent", "review", "approved", "active"],
      ),
    },
    items: {
      requestedTotal: sum(
        t("Quantity requested", "요청 수량 합"),
        "§requestLines.item",
        "§requestLines.quantity",
      ),
    },
  },
);

// ── 4.8 finance ─────────────────────────────────────────────────────────────
export const FINANCE = model(
  "finance",
  {
    budgets: table(
      "budgets",
      t("Budgets", "예산"),
      {
        name: text(t("Name", "이름")),
        org: toOrg(),
        year: number(t("Year", "연도"), {
          aggregate: "none",
          numberFormat: { useGrouping: false },
        }),
        account: choice(
          t("Account", "계정"),
          states(
            ["labor", "Labor", "인건비"],
            ["material", "Material", "자재비"],
            ["maintenance", "Maintenance", "정비비"],
            ["transport", "Transport", "운송비"],
            ["other", "Other", "경비"],
          ),
        ),
        amount: money(t("Budget", "예산액")),
        spent: sum(
          t("Spent", "집행액"),
          "§expenses.budget",
          "§expenses.amount",
          {
            ...CURRENCY,
            limit: {
              max: ["§budgets.amount"],
              warn: { at: 80, as: "percent" },
              action: { at: 95, as: "percent" },
            },
          },
        ),
        spentLevel: level(t("Spending level", "집행 등급"), "§budgets.spent"),
        left: remaining(t("Balance", "잔액"), "§budgets.spent", CURRENCY),
      },
      { title: "name" },
    ),
    expenses: table("expenses", t("Expenses", "집행 내역"), {
      budget: link(
        t("Budget", "예산"),
        "§budgets",
        "id",
        {},
        {
          inverse: t("Expenses", "집행"),
        },
      ),
      org: toOrg(),
      partner: toPartner(),
      amount: money(t("Amount", "금액"), { semantic: t("Amount", "금액") }),
      date: date(t("Date", "거래일")),
      memo: text(t("Memo", "적요")),
      registeredAt,
    }),
    invoices: table(
      "invoices",
      t("Invoices", "청구서"),
      {
        partner: toPartner(),
        direction: choice(
          t("Direction", "방향"),
          states(["sales", "Sales", "매출"], ["purchase", "Purchase", "매입"]),
        ),
        org: toOrg(t("Owning unit", "귀속 조직")),
        status: DOC_STATUS,
        issuedOn: date(t("Issued on", "발행일")),
        dueOn: date(t("Due on", "만기일")),
        amount: money(t("Amount", "금액")),
        paid: sum(
          t("Settled", "처리액"),
          "§payments.invoice",
          "§payments.amount",
          {
            ...CURRENCY,
            limit: { max: ["§invoices.amount"] },
          },
        ),
        left: remaining(t("Left", "남은 금액"), "§invoices.paid", CURRENCY),
      },
      { title: "id" },
    ),
    payments: table("payments", t("Payments", "수금과 지급"), {
      invoice: link(
        t("Invoice", "청구서"),
        "§invoices",
        "id",
        {},
        {
          inverse: t("Payments", "수금과 지급"),
        },
      ),
      partner: toPartner(),
      date: date(t("Date", "일자")),
      amount: money(t("Amount", "금액")),
      method: choice(
        t("Method", "수단"),
        states(["transfer", "Transfer", "이체"], ["note", "Note", "어음"]),
      ),
    }),
    contracts: table(
      "contracts",
      t("Contracts", "계약"),
      {
        name: text(t("Name", "이름")),
        partner: toPartner(),
        owner: toPerson(t("Owner", "담당")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["sales", "Sales", "판매"],
            ["purchase", "Purchase", "구매"],
            ["service", "Service", "용역"],
          ),
        ),
        amount: money(t("Amount", "금액")),
        ...schedule,
        status: DOC_STATUS,
      },
      {
        title: "name",
        periods: period("contracts", t("Contract", "계약 기간"), true),
      },
    ),
    projects: table(
      "projects",
      t("Projects", "프로젝트"),
      {
        name: text(t("Name", "이름")),
        parent: parent(
          t("Parent project", "상위 프로젝트"),
          "§projects",
          "id",
          {
            name: t("Project breakdown", "프로젝트 구성"),
            kind: "containment",
          },
        ),
        org: toOrg(t("Lead unit", "주관 조직")),
        owner: toPerson(t("Owner", "책임자")),
        budget: link(t("Budget", "예산"), "§budgets", "id"),
        status: WORK_STATUS,
        ...schedule,
        allDay,
        progress,
        predecessors,
        ...baseline,
        memberCount: count(
          t("Members", "구성원 수"),
          "§projectMembers.project",
        ),
      },
      { title: "name" },
    ),
    projectMembers: table(
      "projectMembers",
      t("Project members", "프로젝트 구성원"),
      {
        project: link(
          t("Project", "프로젝트"),
          "§projects",
          "id",
          {},
          {
            inverse: t("Members", "구성원"),
          },
        ),
        person: toPerson(t("Person", "사람"), {}, t("Projects", "프로젝트")),
        role: choice(
          t("Role", "역할"),
          states(["lead", "Lead", "책임"], ["member", "Member", "구성원"]),
        ),
        share: percent(t("Share", "투입률")),
        ...schedule,
      },
      { periods: period("projectMembers", t("Assigned", "투입 기간"), true) },
    ),
    monthlyFinance: table(
      "monthlyFinance",
      t("Monthly finance", "월별 경영 실적"),
      {
        month,
        org: toOrg(),
        revenue: money(t("Revenue", "매출")),
        cost: money(t("Cost", "비용")),
        target: money(t("Target revenue", "목표 매출")),
        profit: formula(
          t("Profit", "손익"),
          "'§monthlyFinance.revenue' - '§monthlyFinance.cost'",
          CURRENCY,
        ),
      },
    ),
  },
  {
    orgs: {
      budgetTotal: sum(
        t("Budget total", "예산 합"),
        "§budgets.org",
        "§budgets.amount",
        CURRENCY,
      ),
      spentTotal: sum(
        t("Spent total", "집행 합"),
        "§expenses.org",
        "§expenses.amount",
        CURRENCY,
      ),
    },
    partners: {
      invoiced: sum(
        t("Invoiced", "청구액 합"),
        "§invoices.partner",
        "§invoices.amount",
        CURRENCY,
      ),
      settled: sum(
        t("Settled", "처리액 합"),
        "§payments.partner",
        "§payments.amount",
        CURRENCY,
      ),
      receivable: formula(
        t("Left to settle", "남은 청구액"),
        "'§partners.invoiced' - '§partners.settled'",
        CURRENCY,
      ),
    },
  },
);

// ── 4.9 common ──────────────────────────────────────────────────────────────
export const COMMON = model(
  "common",
  {
    contentCategories: table(
      "contentCategories",
      t("Content categories", "카테고리"),
      {
        name: text(t("Name", "이름")),
        parent: parent(
          t("Parent category", "상위 카테고리"),
          "§contentCategories",
          "code",
          {
            name: t("Content classification", "콘텐츠 분류"),
            kind: "classification",
          },
        ),
        slug: text(t("Address name", "주소 이름")),
        order: number(t("Order", "순서"), { aggregate: "none" }),
        contentCount: count(t("Contents", "콘텐츠 수"), "§contents.category"),
      },
      { key: "code", title: "name" },
    ),
    contents: table(
      "contents",
      t("Contents", "콘텐츠"),
      {
        title: text(t("Title", "제목")),
        category: link(t("Category", "카테고리"), "§contentCategories", "code"),
        author: toPerson(t("Author", "작성자")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["news", "News", "소식"],
            ["doc", "Document", "문서"],
            ["notice", "Notice", "공지"],
          ),
        ),
        status: status(
          ["draft", "Draft", "작성", "neutral"],
          ["review", "In review", "검토", "notice"],
          ["reserved", "Scheduled", "예약", "informative"],
          ["live", "Published", "게시", "positive"],
          ["archived", "Archived", "보관", "neutral"],
        ),
        summary: text(t("Summary", "요약")),
        body: text(t("Body", "본문"), { visibility: "detail" }),
        start: date(t("Published on", "게시일")),
        end: date(t("Published until", "게시 종료")),
        pinned: flag(t("Pinned", "상단 고정")),
        views: number(t("Views", "조회 수")),
        updatedAt: audit(t("Updated at", "수정 일시")),
        commentCount: count(t("Comments", "댓글 수"), "§comments.content"),
      },
      {
        title: "title",
        periods: period("contents", t("Published", "게시 기간"), true),
      },
    ),
    tags: table(
      "tags",
      t("Tags", "태그"),
      {
        name: text(t("Name", "이름")),
        used: count(t("Contents", "쓰인 콘텐츠 수"), "§contentTags.tag"),
      },
      { key: "code", title: "name" },
    ),
    contentTags: table("contentTags", t("Content tags", "콘텐츠 태그"), {
      content: link(
        t("Content", "콘텐츠"),
        "§contents",
        "id",
        { required: true },
        {
          inverse: t("Tags", "태그"),
        },
      ),
      tag: link(
        t("Tag", "태그"),
        "§tags",
        "code",
        { required: true },
        {
          inverse: t("Contents", "콘텐츠"),
        },
      ),
    }),
    comments: table("comments", t("Comments", "댓글"), {
      content: link(t("Content", "콘텐츠"), "§contents", "id", {
        required: true,
      }),
      parent: parent(t("Reply to", "상위 댓글"), "§comments", "id", {
        name: t("Replies", "답글"),
        kind: "other",
      }),
      writer: toPerson(t("Written by", "쓴 사람")),
      body: text(t("Comment", "내용")),
      status: status(
        ["shown", "Shown", "공개"],
        ["waiting", "Waiting", "대기"],
        ["hidden", "Hidden", "숨김"],
      ),
      writtenAt: date(t("Written at", "쓴 일시")),
    }),
    reviews: table("reviews", t("Review history", "검토 이력"), {
      content: link(
        t("Content", "콘텐츠"),
        "§contents",
        "id",
        {},
        {
          inverse: t("Reviews", "검토"),
        },
      ),
      reviewer: toPerson(t("Reviewer", "검토자")),
      decision: choice(
        t("Decision", "결정"),
        states(
          ["approved", "Approved", "승인"],
          ["changes", "Changes asked", "수정 요청"],
        ),
      ),
      comment: text(t("Comment", "의견")),
      at: date(t("Reviewed at", "일시")),
    }),
    media: table(
      "media",
      t("Media", "미디어"),
      {
        name: text(t("File name", "파일 이름")),
        content: link(t("Content", "콘텐츠"), "§contents", "id"),
        kind: choice(
          t("Type", "종류"),
          states(["image", "Image", "이미지"], ["file", "File", "파일"]),
        ),
        size: number(t("Size", "크기"), { unit: { text: same("MB") } }),
        alt: text(t("Alternative text", "대체 글자")),
        uploadedAt: audit(t("Uploaded at", "올린 일시")),
      },
      { title: "name" },
    ),
    weeklyVisits: table("weeklyVisits", t("Weekly visits", "주별 방문"), {
      week: date(t("Week of", "주 시작일")),
      content: link(t("Content", "콘텐츠"), "§contents", "id"),
      visits: number(t("Visits", "방문")),
      views: number(t("Views", "조회")),
    }),
    auditLogs: table("auditLogs", t("Audit log", "감사 로그"), {
      actor: link(t("Actor", "행위자"), "§users", "id"),
      org: toOrg(),
      action: choice(
        t("Action", "동작"),
        states(
          ["login", "Sign in", "로그인"],
          ["read", "View", "조회"],
          ["create", "Create", "등록"],
          ["update", "Update", "수정"],
          ["delete", "Delete", "삭제"],
          ["approve", "Approve", "승인"],
        ),
      ),
      area: choice(
        t("Business area", "대상 업무"),
        states(["people", "People", "인력"], ["stock", "Inventory", "재고"]),
      ),
      target: text(t("Target", "대상 이름")),
      result: choice(
        t("Result", "결과"),
        states(
          ["ok", "Success", "성공", "positive"],
          ["fail", "Failure", "실패", "negative"],
        ),
      ),
      at: audit(t("At", "일시")),
    }),
    todos: table(
      "todos",
      t("To-dos", "할 일"),
      {
        title: text(t("Title", "제목")),
        owner: toPerson(t("Owner", "담당"), {}, t("To-dos", "할 일")),
        givenBy: toPerson(t("Given by", "맡긴 사람")),
        status: status(
          ["todo", "To do", "할 일"],
          ["doing", "Doing", "진행", "informative"],
          ["done", "Done", "완료", "positive"],
        ),
        priority,
        dueOn: date(t("Due on", "기한")),
        doneAt: date(t("Done at", "완료 일시")),
      },
      { title: "title" },
    ),
    commonCodes: table(
      "commonCodes",
      t("Common codes", "공통 코드"),
      {
        name: text(t("Name", "이름")),
        parent: parent(t("Code group", "상위 코드"), "§commonCodes", "code", {
          name: t("Code groups", "코드 묶음"),
          kind: "classification",
        }),
        order: number(t("Order", "순서"), { aggregate: "none" }),
        active: flag(t("In use", "사용 여부")),
        description: text(t("Description", "설명")),
      },
      { key: "code", title: "name" },
    ),
  },
  {
    people: {
      publishedCount: countWhere(
        t("Contents published", "게시한 콘텐츠 수"),
        "§contents.author",
        "§contents.status",
        ["live"],
      ),
      openTodos: countWhere(
        t("Open to-dos", "열린 할 일 수"),
        "§todos.owner",
        "§todos.status",
        ["todo", "doing"],
      ),
    },
  },
);

export const ALL_MODELS: readonly SampleModel[] = [
  OPERATIONS,
  INVENTORY,
  PEOPLE_MODEL,
  PURCHASING,
  PRODUCTION,
  SALES,
  REQUESTS,
  FINANCE,
  COMMON,
];

/** Breakdown §6 — the target row counts at 「크게」 (shared 14, then each model's tables in order). */
export const LARGE_ROWS: Readonly<Record<string, number>> = {
  orgs: 60,
  people: 800,
  users: 600,
  roles: 12,
  permissions: 40,
  userRoles: 800,
  rolePermissions: 200,
  locations: 240,
  itemCategories: 40,
  items: 600,
  assets: 60,
  components: 900,
  partners: 400,
  partnerContacts: 700,
  placements: 240,
  mounts: 980,
  opSchedules: 980,
  opRecords: 880,
  measurements: 960,
  inspections: 400,
  workOrders: 220,
  monthlyAvailability: 240,
  stockDocs: 330,
  stockLines: 990,
  stock: 600,
  lots: 400,
  shipments: 120,
  monthlyLogistics: 72,
  countRounds: 10,
  countLines: 990,
  stockAdjustments: 90,
  jobs: 40,
  assignments: 980,
  skills: 40,
  personSkills: 990,
  hiringPlans: 30,
  shifts: 980,
  monthlyHeadcount: 480,
  demandPlans: 720,
  purchaseOrders: 300,
  purchaseLines: 900,
  receiptChecks: 950,
  supplierScores: 360,
  productionPlans: 80,
  jobOrders: 480,
  materialUses: 990,
  outputs: 900,
  qualityChecks: 900,
  defectActions: 120,
  monthlyProduction: 96,
  salesStages: 6,
  opportunities: 700,
  activities: 990,
  salesOrders: 300,
  salesLines: 900,
  inquiries: 500,
  monthlySales: 360,
  requests: 400,
  requestLines: 900,
  approvals: 900,
  budgets: 160,
  expenses: 990,
  invoices: 500,
  payments: 640,
  contracts: 170,
  projects: 60,
  projectMembers: 400,
  monthlyFinance: 360,
  contentCategories: 30,
  contents: 400,
  tags: 60,
  contentTags: 960,
  comments: 900,
  reviews: 600,
  media: 500,
  weeklyVisits: 990,
  auditLogs: 990,
  todos: 300,
  commonCodes: 160,
};
