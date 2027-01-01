/**
 * ADR-355 — inventory and logistics (breakdown §4.2): what came in, went out and moved between sites,
 * what is on the shelves by lot, the shipments, and the counts that put the book right.
 */
import {
  choice,
  date,
  formula,
  level,
  link,
  money,
  number,
  remaining,
  rollup,
  text,
} from "./fields";
import { inventoryRows } from "./inventoryRows";
import {
  count,
  CURRENCY,
  DOC_STATUS,
  itemLine,
  month,
  parentLine,
  price,
  progress,
  quantity,
  registeredAt,
  same,
  schedule,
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
import { SAMPLE_INDUSTRIES, type SampleModel } from "./types";

const tables: SampleModel["tables"] = {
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
      t("Left until empty", "소진까지 남은 양"),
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
      city: text(t("Destination", "도착 지역"), { filterable: true }),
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
        ["planned", "Planned", "예정", "neutral"],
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
};

const sharedFields: SampleModel["sharedFields"] = {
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
};

export const INVENTORY: SampleModel = {
  id: "inventory",
  name: ["Inventory and logistics", "재고 · 물류"],
  description: [
    "What comes in, goes out and moves between sites, the stock by place and lot, shipments and stock counts",
    "입고 · 출고 · 이동, 위치별 재고와 로트, 운송, 재고 조사",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts L1 ~ L14 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§people.id",
    "§people.status",
    "§people.hiredOn",
    "§locations.code",
    "§locations.parent",
    "§locations.kind",
    "§items.code",
    "§items.unit",
    "§items.price",
    "§items.supplier",
    "§items.safetyStock",
    "§items.reorderPoint",
    "§partners.code",
    "§partners.kind",
    "§partners.firstDealOn",
    "§assets.code",
  ],
  rows: inventoryRows,
};
