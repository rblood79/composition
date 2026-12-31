/**
 * ADR-355 — purchasing and materials (breakdown §4.4): what each month needs, the orders to the
 * suppliers, the check of what they deliver, and how each supplier did by month.
 */
import { choice, date, link, money, percent } from "./fields";
import {
  count,
  CURRENCY,
  itemLine,
  month,
  parentLine,
  period,
  quantity,
  registeredAt,
  states,
  status,
  sum,
  t,
  table,
  toItem,
  toPartner,
  toPerson,
  toPlace,
  unit,
} from "./modelFields";
import { purchasingRows } from "./purchasingRows";
import { SAMPLE_INDUSTRIES, type SampleModel } from "./types";

const tables: SampleModel["tables"] = {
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
      status: status(
        ["draft", "Draft", "작성", "neutral"],
        ["approved", "Approved", "승인", "informative"],
        ["ordered", "Ordered", "발주", "informative"],
        ["partial", "Partly received", "부분 입고", "notice"],
        ["done", "Received", "입고 완료", "positive"],
        ["cancelled", "Cancelled", "취소", "negative"],
      ),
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
      { inverse: t("Checks", "검수") },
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
      states(
        ["size", "Out of tolerance", "치수 불량"],
        ["finish", "Surface defect", "외관 불량"],
        ["damaged", "Damaged on the way", "운송 중 파손"],
        ["papers", "Papers missing", "서류 누락"],
      ),
    ),
  }),
  supplierScores: table("supplierScores", t("Supplier scores", "공급사 평가"), {
    supplier: toPartner(t("Supplier", "공급사")),
    month,
    onTime: percent(t("On time", "납기 준수율")),
    passRate: percent(t("Pass rate", "합격률")),
    ordered: money(t("Ordered", "발주액")),
  }),
};

const sharedFields: SampleModel["sharedFields"] = {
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
};

export const PURCHASING: SampleModel = {
  id: "purchasing",
  name: ["Purchasing and materials", "구매 · 자재"],
  description: [
    "Demand plans, orders to suppliers, checks of what arrives and each supplier's score by month",
    "수요 계획, 발주, 입고 검수, 월별 공급사 평가",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts P1 ~ P6 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.status",
    "§people.hiredOn",
    "§locations.code",
    "§locations.kind",
    "§items.code",
    "§items.unit",
    "§items.price",
    "§items.supplier",
    "§items.safetyStock",
    "§partners.code",
    "§partners.kind",
    "§partners.firstDealOn",
  ],
  rows: purchasingRows,
};
