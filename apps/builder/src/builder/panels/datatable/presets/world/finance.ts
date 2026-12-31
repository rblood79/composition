/**
 * ADR-355 — finance and management (breakdown §4.8): budgets and what was spent of them, invoices
 * both ways and their payments, contracts, projects and who is on them, and each unit's months.
 * Salaries are not in it: the world's sales are a sample, and a payroll beside them says nothing.
 */
import {
  choice,
  date,
  formula,
  level,
  link,
  money,
  number,
  parent,
  percent,
  remaining,
  text,
} from "./fields";
import {
  allDay,
  baseline,
  count,
  CURRENCY,
  month,
  period,
  predecessors,
  progress,
  registeredAt,
  schedule,
  states,
  status,
  sum,
  t,
  table,
  toOrg,
  toPartner,
  toPerson,
} from "./modelFields";
import { financeRows } from "./financeRows";
import { SAMPLE_INDUSTRIES, type SampleModel } from "./types";

const tables: SampleModel["tables"] = {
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
          ["material", "Materials", "자재비"],
          ["transport", "Transport", "운송비"],
          ["maintenance", "Maintenance", "정비비"],
          ["allowance", "Allowances", "수당"],
          ["travel", "Travel", "여비"],
          ["training", "Training", "교육비"],
          ["office", "Office", "사무비"],
        ),
      ),
      ...schedule,
      amount: money(t("Budget", "예산액")),
      spent: sum(t("Spent", "집행액"), "§expenses.budget", "§expenses.amount", {
        ...CURRENCY,
        limit: {
          max: ["§budgets.amount"],
          warn: { at: 80, as: "percent" },
          action: { at: 95, as: "percent" },
        },
      }),
      spentLevel: level(t("Spending level", "집행 등급"), "§budgets.spent"),
      left: remaining(t("Balance", "잔액"), "§budgets.spent", CURRENCY),
    },
    {
      title: "name",
      periods: period("budgets", t("Budget period", "예산 기간"), true),
    },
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
      status: status(
        ["issued", "Issued", "발행", "informative"],
        ["partial", "Partly settled", "부분 처리", "notice"],
        ["done", "Settled", "완료", "positive"],
        ["overdue", "Overdue", "연체", "negative"],
      ),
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
      states(
        ["transfer", "Transfer", "이체"],
        ["card", "Card", "카드"],
        ["note", "Note", "어음"],
      ),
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
      status: status(
        ["review", "In review", "검토", "neutral"],
        ["active", "In force", "유효", "positive"],
        ["expired", "Expired", "만료", "neutral"],
      ),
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
      parent: parent(t("Parent project", "상위 프로젝트"), "§projects", "id", {
        name: t("Project breakdown", "프로젝트 구성"),
        kind: "containment",
      }),
      org: toOrg(t("Lead unit", "주관 조직")),
      owner: toPerson(t("Owner", "책임자")),
      budget: link(t("Budget", "예산"), "§budgets", "id"),
      status: status(
        ["planned", "Planned", "계획", "neutral"],
        ["active", "In progress", "진행", "informative"],
        ["delayed", "Delayed", "지연", "negative"],
        ["done", "Done", "완료", "positive"],
      ),
      ...schedule,
      allDay,
      progress,
      predecessors,
      ...baseline,
      memberCount: count(t("Members", "구성원 수"), "§projectMembers.project"),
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
        // (A unit that sells nothing has no profit or loss to speak of.)
        "if('§monthlyFinance.revenue' = null(), null(), '§monthlyFinance.revenue' - '§monthlyFinance.cost')",
        CURRENCY,
      ),
    },
  ),
};

const sharedFields: SampleModel["sharedFields"] = {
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
};

export const FINANCE: SampleModel = {
  id: "finance",
  name: ["Finance and management", "재무 · 경영"],
  description: [
    "Budgets and spending, invoices and payments, contracts, projects and each unit's months",
    "예산과 집행, 청구와 수금 · 지급, 계약, 프로젝트, 월별 경영 실적",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts R1 ~ R7 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.status",
    "§people.jobFamily",
    "§people.hiredOn",
    "§orgs.code",
    "§orgs.parent",
    "§partners.code",
    "§partners.kind",
    "§partners.firstDealOn",
  ],
  dependsOnAll: ["§orgs"],
  rows: financeRows,
};
