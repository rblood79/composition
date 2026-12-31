/**
 * ADR-355 — the references between two models' documents (breakdown §5, a closed list): an order's
 * request, an invoice's order. A field is there only where both tables are — a reference to a table
 * that is not would be 「unknown」 — whichever came first.
 */
import { link } from "./fields";
import { financeRows } from "./financeRows";
import { t } from "./modelFields";
import { productionRows } from "./productionRows";
import { purchasingRows } from "./purchasingRows";
import { requestRows } from "./requestRows";
import { sourcesOf } from "./rowText";
import { salesRows } from "./salesRows";
import type { SampleField, SampleName, SampleRows } from "./types";
import { workIssues } from "./workIssues";
import type { SampleWorld } from "./world";

export interface SampleLink {
  /** The table the field is on, its key, and the table it points at. */
  readonly table: string;
  readonly key: string;
  readonly target: string;
  readonly field: SampleField;
  /** What the two rows agree on: compared where the row is a document's (`§table.field`). */
  readonly rests: readonly SampleName[];
  /** A row's key → its target's. */
  readonly values: (world: SampleWorld) => ReadonlyMap<unknown, unknown>;
}

/** The sources a maker told while it made its rows. */
const told =
  (field: string, make: (world: SampleWorld) => SampleRows) =>
  (world: SampleWorld) => {
    make(world);
    return sourcesOf(world, field);
  };
const basis = (
  what: readonly [en: string, ko: string],
  target: SampleName,
  inverse: readonly [en: string, ko: string],
  constraints = {},
) =>
  link(t(`Based on ${what[0]}`, `근거 ${what[1]}`), target, "id", constraints, {
    inverse,
  });

const ORDERS = ["Purchase orders", "발주"] as const;
const STOCK_DOCS = ["Stock documents", "입출고 문서"] as const;
const REQUEST = ["request", "요청"] as const;

export const SAMPLE_LINKS: readonly SampleLink[] = [
  {
    table: "purchaseOrders",
    key: "request",
    target: "requests",
    field: basis(REQUEST, "§requests", ORDERS),
    rests: ["§purchaseOrders.place", "§requests.kind", "§requests.place"],
    values: told("purchaseOrders.request", requestRows),
  },
  {
    table: "stockDocs",
    key: "request",
    target: "requests",
    field: basis(REQUEST, "§requests", STOCK_DOCS),
    rests: ["§stockDocs.kind", "§requests.kind"],
    values: told("stockDocs.request", requestRows),
  },
  {
    table: "stockDocs",
    key: "salesOrder",
    target: "salesOrders",
    field: basis(["sales order", "수주"], "§salesOrders", STOCK_DOCS),
    rests: [
      "§stockDocs.kind",
      "§stockDocs.partner",
      "§stockDocs.date",
      "§salesOrders.customer",
    ],
    values: told("stockDocs.salesOrder", salesRows),
  },
  {
    table: "stockDocs",
    key: "workOrder",
    target: "workOrders",
    field: basis(["maintenance work", "작업"], "§workOrders", STOCK_DOCS),
    rests: [
      "§stockDocs.kind",
      "§stockDocs.date",
      "§stockDocs.from",
      "§workOrders.asset",
      "§workOrders.place",
      "§workOrders.start",
      "§workOrders.end",
    ],
    values: workIssues,
  },
  {
    table: "stockDocs",
    key: "jobOrder",
    target: "jobOrders",
    field: basis(["job order", "지시"], "§jobOrders", STOCK_DOCS),
    rests: ["§stockDocs.kind", "§stockDocs.date", "§jobOrders.end"],
    values: told("stockDocs.jobOrder", productionRows),
  },
  {
    table: "receiptChecks",
    key: "stockDoc",
    target: "stockDocs",
    field: link(
      t("Receipt", "입고 문서"),
      "§stockDocs",
      "id",
      {},
      {
        inverse: ["Receiving checks", "입고 검수"],
      },
    ),
    rests: [
      "§receiptChecks.date",
      "§receiptChecks.accepted",
      "§stockDocs.kind",
      "§stockDocs.partner",
      "§stockDocs.date",
    ],
    values: told("receiptChecks.stockDoc", purchasingRows),
  },
  {
    table: "workOrders",
    key: "request",
    target: "requests",
    field: basis(REQUEST, "§requests", ["Maintenance work", "정비 작업"]),
    rests: [
      "§workOrders.asset",
      "§workOrders.place",
      "§requests.kind",
      "§requests.asset",
      "§requests.place",
    ],
    values: told("workOrders.request", requestRows),
  },
  {
    table: "invoices",
    key: "salesOrder",
    target: "salesOrders",
    field: basis(["sales order", "수주"], "§salesOrders", [
      "Invoices",
      "청구서",
    ]),
    rests: [
      "§invoices.partner",
      "§invoices.amount",
      "§salesOrders.customer",
      "§salesOrders.amount",
    ],
    values: told("invoices.salesOrder", financeRows),
  },
  {
    table: "invoices",
    key: "purchaseOrder",
    target: "purchaseOrders",
    field: basis(["purchase order", "발주"], "§purchaseOrders", [
      "Invoices",
      "청구서",
    ]),
    rests: [
      "§invoices.partner",
      "§invoices.amount",
      "§purchaseOrders.supplier",
    ],
    values: told("invoices.purchaseOrder", financeRows),
  },
  {
    table: "contracts",
    key: "opportunity",
    target: "opportunities",
    // (One contract at most of an opportunity.)
    field: link(
      t("Opportunity", "기회"),
      "§opportunities",
      "id",
      { max: 1 },
      { inverse: ["Contract", "계약"] },
    ),
    rests: [
      "§contracts.partner",
      "§contracts.start",
      "§opportunities.customer",
      "§opportunities.status",
      "§opportunities.closeOn",
    ],
    values: told("contracts.opportunity", financeRows),
  },
];

/** The lines of a document: what it is of, so what is based on it is too. */
export const SAMPLE_LINES: Readonly<
  Record<
    string,
    {
      readonly table: string;
      /** The field that says whose line it is. */
      readonly parent: string;
      readonly rests: readonly string[];
    }
  >
> = {
  requests: {
    table: "requestLines",
    parent: "request",
    rests: ["item", "quantity"],
  },
  purchaseOrders: {
    table: "purchaseLines",
    parent: "order",
    rests: ["item", "quantity", "price"],
  },
  salesOrders: {
    table: "salesLines",
    parent: "order",
    rests: ["item", "quantity", "price"],
  },
  stockDocs: {
    table: "stockLines",
    parent: "doc",
    rests: ["item", "quantity"],
  },
};
