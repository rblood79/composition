/**
 * ADR-355 — production and quality (breakdown §4.5): what was made on which line, the work orders and
 * materials of it, each day's results and their checks, and what was done about the defects.
 */
import {
  choice,
  date,
  formula,
  HOURS,
  level,
  link,
  number,
  parent,
  percent,
  ratio,
  text,
} from "./fields";
import {
  baseline,
  countWhere,
  month,
  period,
  predecessors,
  progress,
  quantity,
  schedule,
  states,
  status,
  sum,
  t,
  table,
  toItem,
  toPerson,
  toPlace,
  unit,
} from "./modelFields";
import { productionRows } from "./productionRows";
import type { SampleModel } from "./types";

const tables: SampleModel["tables"] = {
  productionPlans: table(
    "productionPlans",
    t("Production plans", "생산 계획"),
    {
      name: text(t("Name", "이름")),
      product: toItem(t("Product", "제품")),
      line: toPlace(t("Line", "라인")),
      owner: toPerson(t("Owner", "담당")),
      status: status(
        ["planned", "Planned", "계획", "neutral"],
        ["confirmed", "Confirmed", "확정", "informative"],
        ["active", "In progress", "진행", "notice"],
        ["done", "Done", "완료", "positive"],
      ),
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
        states(
          ["lot", "Whole order", "전체"],
          ["cut", "Machining", "가공"],
          ["form", "Pressing", "성형"],
          ["join", "Joining", "접합"],
          ["assemble", "Assembly", "조립"],
          ["inspect", "Final inspection", "출하 검사"],
        ),
      ),
      machine: link(t("Machine", "설비"), "§assets", "code", {
        noOverlap: "§jobOrders#span",
      }),
      worker: toPerson(t("Worker", "작업자")),
      status: status(
        ["waiting", "Waiting", "대기", "neutral"],
        ["active", "In progress", "진행", "informative"],
        ["hold", "On hold", "보류", "negative"],
        ["done", "Done", "완료", "positive"],
      ),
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
      {
        aggregate: "none",
        numberFormat: { style: "percent", maximumFractionDigits: 1 },
      },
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
        states(
          ["size", "Out of tolerance", "치수 불량"],
          ["finish", "Surface defect", "외관 불량"],
          ["fit", "Assembly defect", "조립 불량"],
        ),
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
      status: status(
        ["received", "Received", "접수", "notice"],
        ["analysis", "Analysis", "분석", "informative"],
        ["action", "In action", "조치", "informative"],
        ["closed", "Closed", "종결", "positive"],
      ),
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
      hours: number(t("Labor hours", "작업 시간"), { unit: HOURS }),
    },
  ),
};

const sharedFields: SampleModel["sharedFields"] = {
  items: {
    producedTotal: sum(
      t("Produced", "생산 양품 합"),
      "§outputs.item",
      "§outputs.good",
    ),
  },
  assets: {
    openJobs: countWhere(
      t("Work orders to do", "남은 작업 지시 수"),
      "§jobOrders.machine",
      "§jobOrders.status",
      ["waiting", "active", "hold"],
    ),
  },
};

export const PRODUCTION: SampleModel = {
  id: "production",
  name: ["Production and quality", "생산 · 품질"],
  description: [
    "Plans by line, work orders and materials, daily results, quality checks and defect actions",
    "라인별 생산 계획, 작업 지시와 투입 자재, 생산 실적, 품질 검사, 불량 조치",
  ],
  industries: ["manufacturing"],
  tables,
  sharedFields,
  // (What the facts M1 ~ M9 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.status",
    "§people.hiredOn",
    "§locations.code",
    "§locations.kind",
    "§locations.parent",
    "§items.code",
    "§items.kind",
    "§items.unit",
    "§items.parent",
    "§items.perParent",
    "§items.supplier",
    "§assets.code",
  ],
  rows: productionRows,
};
