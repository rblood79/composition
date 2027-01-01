/**
 * ADR-355 G4 — the references between two models' documents (breakdown §5), counted again from the
 * rows: what a document is based on is of the same items, partner and days. A field is looked at only
 * where both tables are.
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
const day = (value: unknown) => String(value).slice(0, 10);
const at = (value: unknown) => Date.parse(`${day(value)}T00:00:00Z`);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;

export function linkFacts(rows: SampleRows): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const by = (table: string, key = "id") =>
    new Map((rows[table] ?? []).map((row) => [row[key], row]));
  const group = (table: string, key: string) => {
    const groups = new Map<unknown, SampleRow[]>();
    for (const row of rows[table] ?? [])
      groups.set(row[key], [...(groups.get(row[key]) ?? []), row]);
    return groups;
  };
  const items = by("items", "code");
  const assets = by("assets", "code");
  const places = by("locations", "code");
  const siteOf = (code: unknown): unknown => {
    const place = places.get(code);
    return has(place?.parent) ? siteOf(place!.parent) : place?.code;
  };
  const docLines = group("stockLines", "doc");
  const of = (list: readonly SampleRow[] | undefined) =>
    (list ?? [])
      .map((row) => `${row.item}×${row.quantity}`)
      .sort()
      .join(" ");
  /** Each row that has a source, with that row. */
  const each = (
    table: string,
    key: string,
    target: string,
    check: (row: SampleRow, source: SampleRow) => void,
  ) => {
    if (!rows[table] || !rows[target]) {
      say(
        `K0 ${table}.${key} only with both`,
        !(rows[table] ?? []).some((row) => has(row[key])),
      );
      return;
    }
    const targets = by(target);
    for (const row of rows[table]) {
      if (!has(row[key])) continue;
      const source = targets.get(row[key]);
      say(`K0 ${table}.${key} there`, !!source, row);
      if (source) check(row, source);
    }
  };
  const lastStep = new Map<unknown, SampleRow>();
  for (const step of rows.approvals ?? []) lastStep.set(step.request, step);
  const requestLines = group("requestLines", "request");
  const agreed = (request: SampleRow, row: SampleRow) =>
    ["approved", "active", "done"].includes(String(request.status)) &&
    lastStep.get(request.id)?.decision === "approved" &&
    String(lastStep.get(request.id)!.decidedAt) < String(row.registeredAt);

  // K1 ~ K3 what was asked for
  const orderLines = group("purchaseLines", "order");
  each("purchaseOrders", "request", "requests", (order, request) => {
    say("K1 a purchase", request.kind === "buy", [order, request]);
    say("K1 agreed before", agreed(request, order), [order, request]);
    say(
      "K1 same lines",
      of(orderLines.get(order.id)) === of(requestLines.get(request.id)) &&
        order.place === request.place,
      [order, request],
    );
  });
  each("stockDocs", "request", "requests", (doc, request) => {
    say("K2 an issue", request.kind === "issue" && doc.kind === "out", [
      doc,
      request,
    ]);
    say("K2 agreed before", agreed(request, doc), [doc, request]);
    say(
      "K2 same lines",
      of(docLines.get(doc.id)) === of(requestLines.get(request.id)),
      [doc, request],
    );
  });
  each("workOrders", "request", "requests", (work, request) => {
    say("K3 a repair", request.kind === "repair" && !has(work.parent), [
      work,
      request,
    ]);
    say("K3 agreed before", agreed(request, work), [work, request]);
    say(
      "K3 same asset",
      work.asset === request.asset && work.place === request.place,
      [work, request],
    );
  });
  // Each request that was met is what one document is based on.
  const based = new Map<unknown, number>();
  for (const table of ["purchaseOrders", "stockDocs", "workOrders"])
    for (const row of rows[table] ?? [])
      if (has(row.request))
        based.set(row.request, (based.get(row.request) ?? 0) + 1);
  const WHERE: Record<string, string> = {
    buy: "purchaseOrders",
    issue: "stockDocs",
    repair: "workOrders",
  };
  for (const request of rows.requests ?? []) {
    if (!rows[WHERE[String(request.kind)]!]) continue;
    const isMet = ["active", "done"].includes(String(request.status));
    const count = based.get(request.id) ?? 0;
    say("K3 one of each", isMet ? count === 1 : count <= 1, [request, count]);
  }

  // K10 what an own vehicle delivered: on a run of it from there, with whoever drove it
  const runs = group("opSchedules", "asset");
  const stays = group("placements", "asset");
  if (rows.opSchedules)
    for (const row of rows.shipments ?? []) {
      if (!has(row.vehicle)) continue;
      const time = (value: unknown) => Date.parse(`${value}Z`);
      const run = (runs.get(row.vehicle) ?? []).find(
        (one) =>
          one.kind !== "check" &&
          one.status === (row.status === "done" ? "done" : "planned") &&
          time(one.start) <= time(row.departAt) &&
          time(row.arriveAt) <= time(one.end),
      );
      say("K10 on a run", run?.operator === row.driver && !!run, [row, run]);
      // (As long as the way there, less the ten minutes the times are rounded to.)
      say(
        "K10 back by the end",
        !!run &&
          2 * time(row.arriveAt) - time(row.departAt) - 600_000 <=
            time(run.end),
        [row, run],
      );
      const stay = (stays.get(row.vehicle) ?? []).find(
        (one) =>
          at(one.start) <= at(row.departAt) &&
          (!has(one.end) || at(row.departAt) < at(one.end)),
      );
      say("K10 from its site", siteOf(stay?.spot) === siteOf(row.from), [
        row,
        stay,
      ]);
    }

  // K4 what was sold
  const salesLines = group("salesLines", "order");
  each("stockDocs", "salesOrder", "salesOrders", (doc, order) => {
    say(
      "K4 same customer",
      doc.kind === "out" && doc.partner === order.customer,
      [doc, order],
    );
    const lines = salesLines.get(order.id) ?? [];
    say(
      "K4 same lines",
      (docLines.get(doc.id) ?? []).every((line) =>
        lines.some(
          (one) =>
            one.item === line.item &&
            one.quantity === line.quantity &&
            (doc.status !== "done" || day(one.shippedOn) === day(doc.date)),
        ),
      ),
      [doc, order, lines],
    );
  });
  if (rows.stockDocs && rows.salesOrders) {
    const customers = by("partners", "code");
    for (const doc of rows.stockDocs)
      if (doc.kind === "out" && customers.get(doc.partner)?.kind === "customer")
        say("K4 each issue sold", has(doc.salesOrder), doc);
  }

  // K5 what was repaired with it
  const types = new Set(
    rows.assets!.map((asset) => items.get(asset.item)?.model),
  );
  each("stockDocs", "workOrder", "workOrders", (doc, work) => {
    say(
      "K5 in time",
      doc.kind === "out" &&
        !has(doc.partner) &&
        at(work.start) - 14 * DAY <= at(doc.date) &&
        at(doc.date) <= at(work.end),
      [doc, work],
    );
    // (What a document is based on was there when it was written.)
    say(
      "K5 written after",
      String(work.registeredAt) <= String(doc.registeredAt),
      [doc, work],
    );
    say("K5 same site", siteOf(doc.from) === siteOf(work.place), [doc, work]);
    say(
      "K5 fits",
      (docLines.get(doc.id) ?? []).every((line) => {
        const model = items.get(line.item)?.model;
        return (
          !types.has(model) ||
          model === items.get(assets.get(work.asset)?.item)?.model
        );
      }),
      [doc, work],
    );
  });

  // K6 what was made
  const plans = by("productionPlans");
  each("stockDocs", "jobOrder", "jobOrders", (doc, job) => {
    say(
      "K6 made before",
      doc.kind === "in" &&
        !has(doc.partner) &&
        job.status === "done" &&
        day(job.end) <= day(doc.date) &&
        !has(job.parent),
      [doc, job],
    );
    say(
      "K6 same item",
      (docLines.get(doc.id) ?? []).every(
        (line) => line.item === plans.get(job.plan)?.product,
      ),
      [doc, job],
    );
  });

  // K7 what was checked
  const purchaseLines = by("purchaseLines");
  each("receiptChecks", "stockDoc", "stockDocs", (check, doc) => {
    const line = purchaseLines.get(check.line)!;
    say(
      "K7 same receipt",
      doc.kind === "in" &&
        doc.partner === line.supplier &&
        day(doc.date) === day(check.date) &&
        (docLines.get(doc.id) ?? []).some((one) => one.item === line.item),
      [check, line, doc],
    );
    say("K7 accepted", num(check.accepted) > 0, check);
  });
  if (rows.receiptChecks && rows.stockDocs) {
    const checked = new Set(rows.receiptChecks.map((row) => row.stockDoc));
    for (const doc of rows.stockDocs)
      if (doc.kind === "in" && has(doc.partner) && doc.status === "done")
        say("K7 each receipt checked", checked.has(doc.id), doc);
  }

  // K8 what was invoiced
  const kinds = by("partners", "code");
  const total = (list: readonly SampleRow[] | undefined) =>
    (list ?? []).reduce(
      (sum, line) => sum + num(line.quantity) * num(line.price),
      0,
    );
  each("invoices", "salesOrder", "salesOrders", (invoice, order) =>
    say(
      "K8 same sale",
      invoice.partner === order.customer &&
        invoice.amount === order.amount &&
        invoice.direction === "sales" &&
        order.status === "done",
      [invoice, order],
    ),
  );
  each("invoices", "purchaseOrder", "purchaseOrders", (invoice, order) =>
    say(
      "K8 same purchase",
      invoice.partner === order.supplier &&
        invoice.amount === total(orderLines.get(order.id)) &&
        order.status === "done",
      [invoice, order],
    ),
  );
  for (const invoice of rows.invoices ?? []) {
    const kind = kinds.get(invoice.partner)?.kind;
    if (rows.salesOrders)
      say(
        "K8 each sale",
        has(invoice.salesOrder) === (kind === "customer"),
        invoice,
      );
    if (rows.purchaseOrders)
      say(
        "K8 each purchase",
        has(invoice.purchaseOrder) === (kind === "supplier"),
        invoice,
      );
  }

  // K9 what was won
  const contracted = new Set<unknown>();
  each("contracts", "opportunity", "opportunities", (contract, deal) => {
    say(
      "K9 was won",
      deal.status === "won" &&
        deal.customer === contract.partner &&
        contract.kind === "sales" &&
        day(deal.closeOn) <= day(contract.start),
      [contract, deal],
    );
    say("K9 one contract", !contracted.has(deal.id), contract);
    contracted.add(deal.id);
  });
  return out;
}
