/**
 * ADR-355 — the shared concepts: 14 tables every business model points at (breakdown §3.2). The
 * structure is the same in every industry; `industries/` names the tables and fills the choices.
 */
import {
  audit,
  choice,
  code,
  date,
  email,
  flag,
  HOURS,
  level,
  link,
  money,
  number,
  option,
  parent,
  PEOPLE,
  ratio,
  remaining,
  rollup,
  text,
  TIMES,
} from "./fields";
import { conceptRows } from "./conceptRows";
import type { SampleConcepts, SampleTable } from "./types";

const detail = { visibility: "detail" } as const;

const orgs: SampleTable = {
  name: ["Organization", "조직"],
  description: ["Units and their headcount", "조직 단위와 정원 · 현재 인원"],
  keyField: "§orgs.code",
  titleField: "§orgs.name",
  fields: {
    code: code(["Unit code", "조직 코드"]),
    name: text(["Name", "이름"], { required: true }),
    parent: parent(["Parent unit", "상위 조직"], "§orgs", "code", {
      name: ["Organization chart", "조직도"],
      kind: "membership",
    }),
    kind: choice(["Type", "종류"], { content: "orgKinds" }),
    head: link(
      ["Head", "조직장"],
      "§people",
      "id",
      {},
      {
        inverse: ["Units headed", "맡은 조직"],
      },
    ),
    location: link(
      ["Location", "위치"],
      "§locations",
      "code",
      {},
      {
        inverse: ["Units here", "있는 조직"],
      },
    ),
    capacity: number(["Authorized", "정원"], { unit: PEOPLE }),
    headcount: rollup(
      ["Headcount", "현재 인원"],
      "§people.org",
      { where: [{ field: "§people.status", op: "equals", value: "active" }] },
      {
        unit: PEOPLE,
        limit: {
          max: ["§orgs.capacity"],
          warn: { at: 90, as: "percent" },
        },
      },
    ),
    capacityLevel: level(["Headcount level", "정원 등급"], "§orgs.headcount"),
  },
};

const people: SampleTable = {
  name: ["People", "사람"],
  description: [
    "Everyone in the organization — roles differ by job family and qualification",
    "조직의 모든 사람 — 역할은 직군과 자격으로 가른다",
  ],
  keyField: "§people.id",
  titleField: "§people.name",
  fields: {
    id: code(["Employee no.", "사번"]),
    name: text(["Name", "이름"], { required: true }),
    org: link(
      ["Unit", "소속"],
      "§orgs",
      "code",
      { required: true },
      {
        inverse: ["People", "소속 인원"],
      },
    ),
    manager: parent(["Manager", "상사"], "§people", "id", {
      name: ["Reporting line", "보고 계통"],
      kind: "membership",
    }),
    jobFamily: choice(
      ["Job family", "직군"],
      [
        option("admin", ["Administration", "경영 지원"], { color: "gray" }),
        option("sales", ["Sales", "영업"], { color: "magenta" }),
        option("purchasing", ["Purchasing", "구매"], { color: "orange" }),
        option("production", ["Production", "생산"], { color: "blue" }),
        option("quality", ["Quality", "품질"], { color: "purple" }),
        option("logistics", ["Logistics", "물류"], { color: "cyan" }),
        option("maintenance", ["Maintenance", "정비"], { color: "yellow" }),
        option("operations", ["Operations", "운용"], { color: "green" }),
      ],
    ),
    grade: choice(["Grade", "직급"], { content: "grades" }),
    qualification: choice(["Qualification", "자격"], {
      content: "qualifications",
    }),
    employment: choice(
      ["Employment", "고용 형태"],
      [
        option("regular", ["Regular", "정규"]),
        option("contract", ["Contract", "계약"]),
        option("dispatched", ["Dispatched", "파견"]),
      ],
    ),
    status: choice(
      ["Employment status", "재직 상태"],
      [
        option("active", ["Active", "재직"], { tone: "positive" }),
        option("leave", ["On leave", "휴직"], { tone: "notice" }),
        option("retired", ["Left", "퇴직"], { tone: "neutral" }),
      ],
    ),
    availability: choice(
      ["Availability", "근무 상태"],
      [
        option("available", ["Available", "가능"], { tone: "positive" }),
        option("off", ["Off duty", "휴무"], { tone: "neutral" }),
        option("training", ["Training", "교육"], { tone: "informative" }),
      ],
    ),
    hiredOn: date(["Hired on", "입사일"]),
    leftOn: date(["Left on", "퇴사일"], detail),
    email: email(["Email", "이메일"]),
    operatingHours: number(["Operating hours", "누적 운용 시간"], {
      unit: HOURS,
    }),
  },
};

const users: SampleTable = {
  name: ["Users", "사용자"],
  description: ["Sign-in accounts of people", "사람의 접속 계정"],
  keyField: "§users.id",
  titleField: "§users.name",
  fields: {
    id: code(["Account no.", "계정 번호"]),
    name: text(["Account name", "계정 이름"], { required: true }),
    person: link(
      ["Person", "사람"],
      "§people",
      "id",
      { required: true, max: 1 },
      {
        inverse: ["Account", "계정"],
      },
    ),
    email: email(["Email", "이메일"]),
    status: choice(
      ["Status", "상태"],
      [
        option("active", ["Active", "활성"], { tone: "positive" }),
        option("locked", ["Locked", "잠김"], { tone: "negative" }),
        option("invited", ["Invited", "초대 중"], { tone: "informative" }),
      ],
    ),
    invitedBy: link(
      ["Invited by", "초대한 사람"],
      "§people",
      "id",
      {},
      {
        inverse: ["Accounts invited", "초대한 계정"],
        ...detail,
      },
    ),
    inviteExpiresOn: date(["Invitation expires", "초대 만료일"], detail),
    lastSignInAt: date(["Last sign-in", "마지막 접속"]),
    createdAt: audit(["Created at", "등록 일시"]),
    roleCount: rollup(["Roles", "역할 수"], "§userRoles.user"),
  },
};

const roles: SampleTable = {
  name: ["Roles", "역할"],
  description: ["What a user may do, by role", "사용자에게 주는 역할"],
  keyField: "§roles.code",
  titleField: "§roles.name",
  fields: {
    code: code(["Role code", "역할 코드"]),
    name: text(["Name", "이름"], { required: true }),
    description: text(["Description", "설명"]),
    scope: choice(
      ["Scope", "범위"],
      [
        option("all", ["Whole organization", "전사"]),
        option("unit", ["Own unit", "조직"]),
        option("self", ["Own records", "본인"]),
      ],
    ),
    userCount: rollup(["Users", "사용자 수"], "§userRoles.role"),
    permissionCount: rollup(
      ["Permissions", "권한 수"],
      "§rolePermissions.role",
    ),
  },
};

/** The business areas a permission is of and the log is about. */
export const SAMPLE_AREAS = [
  option("people", ["People", "조직 · 인력"]),
  option("purchasing", ["Purchasing", "구매 · 자재"]),
  option("production", ["Production", "생산"]),
  option("quality", ["Quality", "품질"]),
  option("inventory", ["Inventory", "재고 · 물류"]),
  option("sales", ["Sales", "판매 · 고객"]),
  option("operations", ["Operations", "운용 · 정비"]),
  option("requests", ["Requests", "요청 · 승인"]),
  option("finance", ["Finance", "재무 · 경영"]),
  option("common", ["Common", "공통"]),
];
const permissions: SampleTable = {
  name: ["Permissions", "권한"],
  description: ["Business area × action", "대상 업무와 동작"],
  keyField: "§permissions.code",
  titleField: "§permissions.name",
  fields: {
    code: code(["Permission code", "권한 코드"]),
    name: text(["Name", "이름"], { required: true }),
    area: choice(["Business area", "대상 업무"], SAMPLE_AREAS),
    action: choice(
      ["Action", "동작"],
      [
        option("read", ["View", "조회"]),
        option("write", ["Register", "등록"]),
        option("approve", ["Approve", "승인"]),
        option("manage", ["Manage", "관리"]),
      ],
    ),
    description: text(["Description", "설명"]),
  },
};

const userRoles: SampleTable = {
  name: ["User roles", "사용자 역할"],
  description: ["Which user holds which role", "사용자와 역할의 관계"],
  keyField: "§userRoles.id",
  periods: {
    granted: {
      start: "§userRoles.grantedOn",
      end: "§userRoles.expiresOn",
      label: ["Granted period", "부여 기간"],
      dateOnly: true,
    },
  },
  fields: {
    id: code(["User role no.", "사용자 역할 번호"]),
    user: link(
      ["User", "사용자"],
      "§users",
      "id",
      { required: true },
      {
        inverse: ["Roles", "역할"],
      },
    ),
    role: link(
      ["Role", "역할"],
      "§roles",
      "code",
      { required: true },
      {
        inverse: ["Users", "사용자"],
      },
    ),
    grantedOn: date(["Granted on", "부여일"]),
    expiresOn: date(["Expires on", "만료일"]),
  },
};

const rolePermissions: SampleTable = {
  name: ["Role permissions", "역할 권한"],
  description: ["Which role holds which permission", "역할과 권한의 관계"],
  keyField: "§rolePermissions.id",
  fields: {
    id: code(["Role permission no.", "역할 권한 번호"]),
    role: link(
      ["Role", "역할"],
      "§roles",
      "code",
      { required: true },
      {
        inverse: ["Permissions", "권한"],
      },
    ),
    permission: link(
      ["Permission", "권한"],
      "§permissions",
      "code",
      {
        required: true,
      },
      { inverse: ["Roles", "역할"] },
    ),
  },
};

const locations: SampleTable = {
  name: ["Locations", "위치"],
  description: [
    "Sites, buildings, zones and spots",
    "거점 · 건물 · 구역 · 자리",
  ],
  keyField: "§locations.code",
  titleField: "§locations.name",
  fields: {
    code: code(["Location code", "위치 코드"]),
    name: text(["Name", "이름"], { required: true }),
    parent: parent(["Parent location", "상위 위치"], "§locations", "code", {
      name: ["Location tree", "위치 구조"],
      kind: "containment",
      hasChildren: "§locations.hasChildren",
    }),
    kind: choice(
      ["Type", "종류"],
      [
        option("site", ["Site", "거점"]),
        option("building", ["Building", "건물"]),
        option("zone", ["Zone", "구역"]),
        option("spot", ["Spot", "자리"]),
      ],
    ),
    hasChildren: flag(["Has children", "하위 있음"], { visibility: "hidden" }),
    org: link(
      ["Managed by", "관리 조직"],
      "§orgs",
      "code",
      {},
      {
        inverse: ["Locations managed", "관리하는 위치"],
      },
    ),
    capacity: number(["Capacity", "수용량"]),
    address: text(["Address", "주소"], detail),
    latitude: number(["Latitude", "위도"], { ...detail, aggregate: "none" }),
    longitude: number(["Longitude", "경도"], { ...detail, aggregate: "none" }),
  },
};

const itemCategories: SampleTable = {
  name: ["Item categories", "품목 분류"],
  description: ["How items are classified", "품목을 나누는 분류"],
  keyField: "§itemCategories.code",
  titleField: "§itemCategories.name",
  fields: {
    code: code(["Category code", "분류 코드"]),
    name: text(["Name", "이름"], { required: true }),
    parent: parent(
      ["Parent category", "상위 분류"],
      "§itemCategories",
      "code",
      {
        name: ["Item classification", "품목 분류 체계"],
        kind: "classification",
      },
    ),
    description: text(["Description", "설명"]),
    itemCount: rollup(["Items", "품목 수"], "§items.category"),
  },
};

const items: SampleTable = {
  name: ["Items", "품목"],
  description: [
    "Part numbers and their design structure",
    "품목 코드와 설계상의 구성",
  ],
  keyField: "§items.code",
  titleField: "§items.name",
  fields: {
    code: code(["Item code", "품목 코드"]),
    name: text(["Name", "이름"], { required: true }),
    category: link(
      ["Category", "분류"],
      "§itemCategories",
      "code",
      {
        required: true,
      },
      { inverse: ["Items", "품목"] },
    ),
    parent: parent(["Parent assembly", "상위 구성"], "§items", "code", {
      name: ["Design structure", "설계 구성"],
      kind: "containment",
    }),
    kind: choice(
      ["Type", "구분"],
      [
        option("raw", ["Raw material", "원자재"]),
        option("part", ["Part", "부품"]),
        option("assembly", ["Assembly", "조립품"]),
        option("module", ["Module", "모듈"]),
        option("product", ["Product", "제품"]),
        option("consumable", ["Consumable", "소모품"]),
      ],
    ),
    model: choice(["Applies to", "적용 모델"], { content: "itemModels" }),
    system: choice(["System", "계통"], { content: "itemSystems" }),
    perParent: number(["Quantity per parent", "상위 하나당 수량"]),
    unit: choice(
      ["Unit", "단위"],
      [
        option("EA", ["EA", "EA"]),
        option("kg", ["kg", "kg"]),
        option("L", ["L", "L"]),
      ],
      { semantic: ["Quantity unit", "수량 단위"] },
    ),
    price: money(["Unit price", "단가"], {
      aggregate: "none",
      semantic: ["Unit price", "단가"],
    }),
    supplier: link(
      ["Main supplier", "주 공급사"],
      "§partners",
      "code",
      {},
      {
        inverse: ["Items supplied", "공급 품목"],
      },
    ),
    safetyStock: number(["Safety stock", "안전 재고"], {
      unit: { fieldId: "§items.unit" },
    }),
    reorderPoint: number(["Urgent reorder point", "긴급 보충 기준"], {
      unit: { fieldId: "§items.unit" },
    }),
    lifeHours: number(["Life limit (hours)", "수명 한계 시간"], {
      unit: HOURS,
      aggregate: "none",
    }),
    lifeCycles: number(["Life limit (cycles)", "수명 한계 사이클"], {
      unit: TIMES,
      aggregate: "none",
    }),
    serialized: flag(["Serial-tracked", "일련번호 관리"]),
    active: flag(["In use", "사용 여부"]),
    unitCount: rollup(["Units held", "보유 개체 수"], "§components.item"),
    worstLevel: {
      type: "string",
      label: ["Most urgent level", "가장 급한 등급"],
      options: "limitLevels",
      rollup: {
        from: { collectionId: "§components", field: "§components.item" },
        fn: "max",
        field: "§components.hoursLevel",
        where: [
          {
            field: "§components.status",
            op: "oneOf",
            value: ["mounted", "inService"],
          },
        ],
      },
    },
  },
};

const assets: SampleTable = {
  name: ["Assets", "자산"],
  description: ["What the organization operates", "운용하는 단위와 지금 상태"],
  keyField: "§assets.code",
  titleField: "§assets.name",
  fields: {
    code: code(["Asset no.", "자산 번호"]),
    name: text(["Display name", "표시 이름"], { required: true }),
    kind: choice(["Type", "종류"], { content: "assetKinds" }),
    item: link(
      ["Item", "품목"],
      "§items",
      "code",
      { required: true },
      {
        inverse: ["Assets", "자산"],
      },
    ),
    org: link(
      ["Unit", "소속"],
      "§orgs",
      "code",
      { required: true },
      {
        inverse: ["Assets", "자산"],
      },
    ),
    root: link(
      ["Root component", "뿌리 개체"],
      "§components",
      "serial",
      {
        required: true,
        max: 1,
      },
      { inverse: ["Asset", "자산"] },
    ),
    location: link(
      ["Current location", "지금 위치"],
      "§locations",
      "code",
      {
        required: true,
      },
      { inverse: ["Assets here now", "지금 있는 자산"] },
    ),
    status: choice(
      ["Operating status", "운용 상태"],
      [
        option("available", ["Available", "운용 가능"], { tone: "positive" }),
        option("inspection", ["In inspection", "점검 중"], {
          tone: "informative",
        }),
        option("maintenance", ["In maintenance", "정비 중"], {
          tone: "notice",
        }),
        option("waitingParts", ["Waiting for parts", "부품 대기"], {
          tone: "negative",
        }),
      ],
    ),
    introducedOn: date(["Introduced on", "도입일"]),
    hours: number(["Total hours", "누적 사용 시간"], {
      unit: HOURS,
      aggregate: "none",
    }),
    initialUses: number(["Uses at acceptance", "인수 때 사용 횟수"], {
      ...detail,
      unit: TIMES,
      aggregate: "none",
    }),
    uses: number(["Total uses", "누적 사용 횟수"], {
      unit: TIMES,
      aggregate: "none",
    }),
    inspectionInterval: number(["Inspection interval", "점검 주기"], {
      ...detail,
      unit: HOURS,
      aggregate: "none",
    }),
    untilInspection: number(["Until next inspection", "다음 점검까지"], {
      unit: HOURS,
      aggregate: "none",
      limit: {
        max: ["§assets.inspectionInterval"],
        warn: { at: 80, as: "percent" },
        action: { at: 95, as: "percent" },
        direction: "down",
      },
    }),
    inspectionLevel: level(
      ["Inspection level", "점검 등급"],
      "§assets.untilInspection",
    ),
  },
};

const life = (max: "lifeHours" | "lifeCycles") =>
  ({
    max: ["§components.item", `§items.${max}`],
    warn: { at: 80, as: "percent" },
    action: { at: 95, as: "percent" },
  }) as const;
const components: SampleTable = {
  name: ["Components", "구성 개체"],
  description: [
    "Serial-numbered units, where they are mounted and how much life is used",
    "일련번호가 있는 실물 — 달린 곳과 사용한 수명",
  ],
  keyField: "§components.serial",
  titleField: "§components.serial",
  fields: {
    serial: code(["Serial no.", "일련번호"]),
    item: link(
      ["Item", "품목"],
      "§items",
      "code",
      { required: true },
      {
        inverse: ["Units", "개체"],
      },
    ),
    kind: choice(
      ["Type", "구분"],
      [
        option("asset", ["Whole asset", "자산 본체"]),
        option("major", ["Major component", "주요 구성품"]),
        option("module", ["Module", "모듈"]),
        option("assembly", ["Assembly", "조립품"]),
        option("part", ["Part", "부품"]),
      ],
    ),
    parent: parent(["Mounted on", "지금 달린 곳"], "§components", "serial", {
      name: ["As-built structure", "실물 구성"],
      kind: "containment",
    }),
    storedAt: link(
      ["Stored at", "보관 위치"],
      "§locations",
      "code",
      {},
      {
        inverse: ["Components stored", "보관 중인 개체"],
      },
    ),
    status: choice(
      ["Status", "상태"],
      [
        option("inService", ["In service", "운용"], { tone: "positive" }),
        option("mounted", ["Mounted", "장착"], { tone: "positive" }),
        option("stored", ["In storage", "창고"], { tone: "neutral" }),
        option("repair", ["In repair", "수리"], { tone: "notice" }),
        option("scrapped", ["Scrapped", "폐기"], { tone: "negative" }),
      ],
    ),
    madeOn: date(["Made on", "제조일"], detail),
    initialHours: number(["Hours at acceptance", "인수 때 시간"], {
      ...detail,
      unit: HOURS,
      aggregate: "none",
    }),
    initialCycles: number(["Cycles at acceptance", "인수 때 사이클"], {
      ...detail,
      unit: TIMES,
      aggregate: "none",
    }),
    hours: number(["Hours used", "사용 시간"], {
      unit: HOURS,
      aggregate: "none",
      limit: life("lifeHours"),
    }),
    cycles: number(["Cycles used", "사용 사이클"], {
      unit: TIMES,
      aggregate: "none",
      limit: life("lifeCycles"),
    }),
    hoursLevel: level(["Hours level", "시간 등급"], "§components.hours"),
    hoursLeft: remaining(["Hours left", "잔여 시간"], "§components.hours", {
      unit: HOURS,
    }),
    // (A Table's tree total is one row under the table, not a value on each parent: the most urgent
    //  level at or below a unit is stored — ADR-355 Phase 0.)
    worstBelow: choice(
      ["Most urgent below", "하위의 가장 급한 등급"],
      [
        option("normal", ["Normal", "정상"], { tone: "positive" }),
        option("warn", ["Caution", "주의"], { tone: "notice" }),
        option("action", ["Action needed", "조치"], { tone: "negative" }),
        option("over", ["Over limit", "초과"], { tone: "negative" }),
      ],
    ),
    hoursRatio: ratio(["Life used", "사용률"], "§components.hours"),
    cyclesLevel: level(["Cycles level", "사이클 등급"], "§components.cycles"),
    cyclesLeft: remaining(
      ["Cycles left", "잔여 사이클"],
      "§components.cycles",
      {
        unit: TIMES,
      },
    ),
  },
};

const partners: SampleTable = {
  name: ["Partners", "거래처"],
  description: [
    "Suppliers, customers and carriers",
    "공급사 · 고객사 · 운송사",
  ],
  keyField: "§partners.code",
  titleField: "§partners.name",
  fields: {
    code: code(["Partner code", "거래처 코드"]),
    name: text(["Name", "이름"], { required: true }),
    parent: parent(["Parent company", "모회사"], "§partners", "code", {
      name: ["Company group", "기업 집단"],
      kind: "membership",
    }),
    kind: choice(
      ["Type", "구분"],
      [
        option("supplier", ["Supplier", "공급사"], { color: "blue" }),
        option("customer", ["Customer", "고객사"], { color: "green" }),
        option("carrier", ["Carrier", "운송사"], { color: "orange" }),
      ],
    ),
    industry: choice(["Industry", "업종"], { content: "partnerIndustries" }),
    tier: choice(
      ["Tier", "등급"],
      [
        option("A", ["Tier A", "A 등급"], { color: "seafoam" }),
        option("B", ["Tier B", "B 등급"], { color: "indigo" }),
        option("C", ["Tier C", "C 등급"], { color: "silver" }),
      ],
    ),
    owner: link(
      ["Owner", "담당"],
      "§people",
      "id",
      {},
      {
        inverse: ["Partners owned", "담당 거래처"],
      },
    ),
    address: text(["Address", "주소"], detail),
    country: choice(
      ["Country", "국가"],
      [
        option("410", ["South Korea", "대한민국"]),
        option("392", ["Japan", "일본"]),
        option("704", ["Vietnam", "베트남"]),
        option("276", ["Germany", "독일"]),
        option("840", ["United States", "미국"]),
      ],
      { filterable: true },
    ),
    region: text(["Region", "지역"], {
      filterable: true,
      semantic: ["Region", "지역"],
    }),
    latitude: number(["Latitude", "위도"], { ...detail, aggregate: "none" }),
    longitude: number(["Longitude", "경도"], { ...detail, aggregate: "none" }),
    firstDealOn: date(["First deal on", "첫 거래일"], detail),
  },
};

const partnerContacts: SampleTable = {
  name: ["Partner contacts", "거래처 담당자"],
  description: ["People to reach at a partner", "거래처에서 연락할 사람"],
  keyField: "§partnerContacts.id",
  titleField: "§partnerContacts.name",
  fields: {
    id: code(["Contact no.", "담당자 번호"]),
    name: text(["Name", "이름"], { required: true }),
    partner: link(
      ["Partner", "거래처"],
      "§partners",
      "code",
      {
        required: true,
      },
      { inverse: ["Contacts", "담당자"] },
    ),
    title: text(["Title", "직책"]),
    email: email(["Email", "이메일"]),
    phone: text(["Phone", "전화"], detail),
    primary: flag(["Primary contact", "주 담당"]),
  },
};

export const SAMPLE_CONCEPTS: SampleConcepts = {
  tables: {
    orgs,
    people,
    users,
    roles,
    permissions,
    userRoles,
    rolePermissions,
    locations,
    itemCategories,
    items,
    assets,
    components,
    partners,
    partnerContacts,
  },
  rows: conceptRows,
};
/** The tables a document must all hold to be a world. */
export const SAMPLE_CONCEPT_TABLES: readonly string[] = Object.keys(
  SAMPLE_CONCEPTS.tables,
);
