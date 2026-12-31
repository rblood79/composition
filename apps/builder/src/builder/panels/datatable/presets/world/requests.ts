/**
 * ADR-355 — requests and approvals (breakdown §4.7): what someone asked to be bought, issued or
 * repaired, what it asks for, and who decided on it in turn. Approving is not a sample's to do — it
 * needs a server; these are the states and the steps it leaves.
 */
import { choice, date, link, number, text } from "./fields";
import {
  count,
  countWhere,
  CURRENCY,
  itemLine,
  priority,
  registeredAt,
  states,
  status,
  sum,
  t,
  table,
  toOrg,
  toPerson,
  toPlace,
} from "./modelFields";
import { requestRows } from "./requestRows";
import { SAMPLE_INDUSTRIES, type SampleModel } from "./types";

const tables: SampleModel["tables"] = {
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
};

const sharedFields: SampleModel["sharedFields"] = {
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
};

export const REQUESTS: SampleModel = {
  id: "requests",
  name: ["Requests and approvals", "요청 · 승인"],
  description: [
    "Requests to buy, issue and repair, what they ask for, and each step of their approval",
    "구매 · 출고 · 보수 요청과 품목, 결재 단계",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts Q1 ~ Q7 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.org",
    "§people.grade",
    "§people.status",
    "§people.hiredOn",
    "§orgs.code",
    "§orgs.parent",
    "§items.code",
    "§items.unit",
    "§items.price",
    "§items.model",
    "§items.safetyStock",
    "§items.lifeHours",
    "§components.item",
    "§components.status",
    "§components.hours",
    "§assets.code",
    "§assets.org",
    "§assets.item",
    "§assets.introducedOn",
    "§locations.code",
    "§locations.kind",
  ],
  rows: requestRows,
};
