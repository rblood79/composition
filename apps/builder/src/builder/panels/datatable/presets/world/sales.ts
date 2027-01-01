/**
 * ADR-355 — sales and customers (breakdown §4.6): the opportunities by stage and what was done on
 * them, the orders and what was shipped of them, the customers' inquiries, and each month's sales.
 */
import {
  choice,
  date,
  formula,
  HOURS,
  level,
  link,
  money,
  number,
  option,
  percent,
  text,
} from "./fields";
import { COUNTRY_REGIONS } from "./industries/people";
import {
  allDay,
  count,
  countWhere,
  CURRENCY,
  itemLine,
  month,
  parentLine,
  period,
  priority,
  quantity,
  schedule,
  kinds,
  states,
  status,
  sum,
  t,
  table,
  toItem,
  toPartner,
  toPerson,
} from "./modelFields";
import { regionCode, salesRows } from "./salesRows";
import type { SampleModel } from "./types";

/** Every region a partner may be in, by its code. */
const REGIONS = Object.values(COUNTRY_REGIONS)
  .flat()
  .map(({ name }) => option(regionCode(name), name));

const tables: SampleModel["tables"] = {
  salesStages: table(
    "salesStages",
    t("Sales stages", "영업 단계"),
    {
      name: text(t("Name", "이름")),
      order: number(t("Order", "순서"), { aggregate: "none" }),
      probability: percent(t("Base probability", "기본 확률")),
      reached: number(t("Reached", "도달 기회 수")),
      now: countWhere(
        t("Here now", "지금 이 단계의 기회 수"),
        "§opportunities.stage",
        "§opportunities.status",
        ["open"],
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
        states(
          ["price", "Price", "가격"],
          ["time", "Lead time", "납기"],
          ["spec", "Specification", "사양"],
          ["rival", "Went to another", "경쟁사 선정"],
          ["dropped", "Plan dropped", "고객 계획 취소"],
        ),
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
        kinds(
          ["call", "Call", "전화", "blue"],
          ["visit", "Visit", "방문", "green"],
          ["mail", "Mail", "메일", "gray"],
          ["demo", "Demo", "시연", "purple"],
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
      status: status(
        ["received", "Received", "접수", "neutral"],
        ["confirmed", "Confirmed", "확정", "informative"],
        ["partial", "Partly shipped", "부분 출하", "notice"],
        ["done", "Shipped", "출하 완료", "positive"],
        ["cancelled", "Cancelled", "취소", "negative"],
      ),
      region: choice(t("Delivery region", "납품 지역"), REGIONS, {
        filterable: true,
        semantic: t("Region", "지역"),
      }),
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
        ["active", "In progress", "처리 중", "informative"],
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
        numberFormat: { style: "percent", maximumFractionDigits: 0 },
      },
    ),
  }),
};

const sharedFields: SampleModel["sharedFields"] = {
  partners: {
    dealCount: count(t("Opportunities", "기회 수"), "§opportunities.customer"),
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
      ["open", "active"],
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
};

export const SALES: SampleModel = {
  id: "sales",
  name: ["Sales and customers", "판매 · 고객"],
  description: [
    "Opportunities and activities, orders and shipments, inquiries and each month's sales",
    "영업 기회와 활동, 수주와 출하, 고객 문의, 월별 판매 실적",
  ],
  // (A world without customers has nothing to sell.)
  industries: ["enterprise", "manufacturing", "logistics"],
  tables,
  sharedFields,
  // (What the facts C1 ~ C9 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.status",
    "§people.hiredOn",
    "§items.code",
    "§items.unit",
    "§items.price",
    "§partners.code",
    "§partners.kind",
    "§partners.region",
    "§partners.firstDealOn",
    "§partnerContacts.id",
    "§partnerContacts.partner",
  ],
  rows: salesRows,
};
