/**
 * ADR-355 G4 — the facts of sales and customers (breakdown §4.6, C1 ~ C9), counted again from the
 * rows of a document. With the inventory's tables there, what was shipped is what left the shelves
 * for that customer (C9).
 */
import { COUNTRY_REGIONS } from "../../industries/people";
import type { SampleRow, SampleRows } from "../../types";

const at = (value: unknown) =>
  Date.parse(String(value).length > 10 ? `${value}Z` : `${value}T00:00:00Z`);
const day = (value: unknown) => String(value).slice(0, 10);
const month = (value: unknown) => String(value).slice(0, 7);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const total = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);
const NAMES = new Map(
  Object.values(COUNTRY_REGIONS)
    .flat()
    .map(({ name }) => [name[0].toLowerCase().replaceAll(" ", "-"), name]),
);

/** When each item reached each customer: as the transport says, or the day it was shipped. */
function arrivalsOf(rows: SampleRows): Map<string, number[]> {
  const orders = new Map(rows.salesOrders!.map((row) => [row.id, row]));
  const docs = new Map((rows.stockDocs ?? []).map((row) => [row.id, row]));
  const received = new Map(
    (rows.shipments ?? []).map((row) => [row.doc, row.receivedAt]),
  );
  const late = new Map<string, number>(
    (rows.stockLines ?? []).flatMap((line) => {
      const doc = docs.get(line.doc)!;
      const time = received.get(doc.id);
      return time && doc.partner
        ? [[`${doc.date} ${doc.partner} ${line.item}`, at(time)] as const]
        : [];
    }),
  );
  const out = new Map<string, number[]>();
  for (const line of rows.salesLines!) {
    if (!has(line.shippedOn)) continue;
    const { customer } = orders.get(line.order)!;
    const key = `${customer} ${line.item}`;
    out.set(key, [
      ...(out.get(key) ?? []),
      late.get(`${line.shippedOn} ${key}`) ?? at(line.shippedOn),
    ]);
  }
  return out;
}

/** The messages of what does not hold (an empty list = every fact holds). */
export function salesFacts(rows: SampleRows, refDate: string): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const by = (table: string, key: string) =>
    new Map(rows[table]!.map((row) => [row[key], row]));
  const group = (list: readonly SampleRow[], key: string) => {
    const groups = new Map<unknown, SampleRow[]>();
    for (const row of list)
      groups.set(row[key], [...(groups.get(row[key]) ?? []), row]);
    return groups;
  };
  const people = by("people", "id");
  const items = by("items", "code");
  const partners = by("partners", "code");
  const contacts = by("partnerContacts", "id");
  const stages = by("salesStages", "code");
  const deals = by("opportunities", "id");
  const orders = by("salesOrders", "id");
  const linesOf = group(rows.salesLines!, "order");
  const inPost = (id: unknown, on: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && day(person.hiredOn) <= day(on);
  };
  const isCustomer = (code: unknown) => partners.get(code)?.kind === "customer";

  let late = 0;
  for (const deal of rows.opportunities!) {
    const stage = stages.get(deal.stage);
    const status = String(deal.status);
    say("C1 customer", isCustomer(deal.customer), deal);
    say(
      "C1 contact",
      contacts.get(deal.contact)?.partner === deal.customer,
      deal,
    );
    say("C1 owner", inPost(deal.owner, deal.createdOn), deal);
    say("C2 reason", has(deal.lostReason) === (status === "lost"), deal);
    say(
      "C2 dates",
      day(deal.createdOn) < day(deal.closeOn) && day(deal.createdOn) <= refDate,
      deal,
    );
    say("C2 quote", num(deal.quote) > 0, deal);
    if (status === "open") {
      if (day(deal.closeOn) < refDate) late += 1;
      say(
        "C2 probability",
        Math.abs(num(deal.probability) - num(stage?.probability)) <= 5 &&
          num(stage?.probability) < 100,
        deal,
      );
    } else {
      say("C3 closed", day(deal.closeOn) <= refDate, deal);
      say(
        "C2 probability",
        deal.probability === (status === "won" ? 100 : 0) &&
          (num(stage?.probability) === 100) === (status === "won"),
        deal,
      );
    }
  }
  const open = rows.opportunities!.filter((row) => row.status === "open");
  say(
    "C3 a few late",
    late > 0 && late <= Math.max(1, open.length * 0.1),
    late,
  );
  // C4
  let before = Infinity;
  for (const stage of [...rows.salesStages!].sort(
    (a, b) => num(a.order) - num(b.order),
  )) {
    say(
      "C4 reached",
      stage.reached ===
        rows.opportunities!.filter(
          (row) => num(stages.get(row.stage)?.order) >= num(stage.order),
        ).length,
      stage,
    );
    say("C4 fewer", num(stage.reached) <= before, stage);
    before = num(stage.reached);
  }
  // C2
  const busy = new Map<unknown, SampleRow[]>();
  for (const row of rows.activities!) {
    const deal = deals.get(row.opportunity);
    say("C2 whose", row.owner === deal?.owner, [row, deal]);
    say(
      "C2 while open",
      day(deal?.createdOn) < day(row.start) &&
        day(row.start) < day(deal?.closeOn),
      [row, deal],
    );
    say("C2 time", at(row.start) < at(row.end), row);
    say("C2 result", has(row.result) === day(row.start) < refDate, row);
    busy.set(row.owner, [...(busy.get(row.owner) ?? []), row]);
  }
  for (const list of busy.values()) {
    list.sort((a, b) => at(a.start) - at(b.start));
    for (const [index, row] of list.entries())
      say(
        "C2 one at a time",
        !index || at(list[index - 1]!.end) <= at(row.start),
        [list[index - 1], row],
      );
  }

  // C5 ~ C7
  const amountOf = (list: readonly SampleRow[], qty = "quantity") =>
    total(list.map((row) => num(row[qty]) * num(row.price)));
  const won = new Set<unknown>();
  for (const order of rows.salesOrders!) {
    const own = linesOf.get(order.id) ?? [];
    const status = String(order.status);
    const customer = partners.get(order.customer);
    say("C1 customer", isCustomer(order.customer), order);
    say("C1 known", day(customer?.firstDealOn) <= day(order.start), order);
    say("C1 owner", inPost(order.owner, order.start), order);
    say(
      "C6 dates",
      day(order.start) < day(order.end) && day(order.start) <= refDate,
      order,
    );
    if (has(order.opportunity)) {
      const deal = deals.get(order.opportunity);
      say(
        "C5 won",
        deal?.status === "won" &&
          deal.customer === order.customer &&
          deal.owner === order.owner &&
          deal.closeOn === order.start &&
          status !== "cancelled",
        [order, deal],
      );
      say(
        "C5 near the quote",
        Math.abs(num(deal?.quote) - num(order.amount)) <=
          num(order.amount) * 0.1 + 10_000,
        [order, deal],
      );
      say("C5 once", !won.has(order.opportunity), order);
      won.add(order.opportunity);
    }
    const sent = own.filter((row) => num(row.shipped) > 0);
    say(
      "C6 state",
      own.length > 0 &&
        (status === "done"
          ? own.every((row) => row.shipped === row.quantity)
          : status === "partial"
            ? sent.length > 0 && own.some((row) => row.shipped !== row.quantity)
            : !sent.length),
      [order, own],
    );
    say(
      "C6 items once",
      new Set(own.map((row) => row.item)).size === own.length,
      own,
    );
    say("C7 amount", order.amount === amountOf(own), [order, own]);
    say(
      "C7 region",
      NAMES.get(String(order.region))?.includes(String(customer?.region)) ===
        true,
      [order, customer],
    );
  }
  for (const deal of rows.opportunities!)
    if (deal.status === "won") say("C5 ordered", won.has(deal.id), deal);
  for (const line of rows.salesLines!) {
    const item = items.get(line.item);
    say(
      "C6 unit and price",
      line.unit === item?.unit && line.price === item?.price,
      line,
    );
    say(
      "C6 shipped",
      num(line.quantity) > 0 &&
        num(line.shipped) >= 0 &&
        num(line.shipped) <= num(line.quantity) &&
        num(line.shipped) > 0 === has(line.shippedOn),
      line,
    );
    if (has(line.shippedOn))
      say(
        "C6 shipped after",
        day(orders.get(line.order)?.start) <= day(line.shippedOn) &&
          day(line.shippedOn) <= refDate,
        [line, orders.get(line.order)],
      );
  }
  const live = rows.salesOrders!.filter((row) => row.status !== "cancelled");
  for (const row of rows.monthlySales!) {
    const own = live.filter((order) => order.owner === row.owner);
    say(
      "C7 ordered",
      row.ordered ===
        total(
          own
            .filter((order) => month(order.start) === row.month)
            .map((order) => num(order.amount)),
        ),
      row,
    );
    say(
      "C7 shipped",
      row.shipped ===
        amountOf(
          own
            .flatMap((order) => linesOf.get(order.id)!)
            .filter(
              (line) =>
                has(line.shippedOn) && month(line.shippedOn) === row.month,
            ),
          "shipped",
        ),
      row,
    );
    say(
      "C7 new deals",
      row.newDeals ===
        rows.opportunities!.filter(
          (deal) =>
            deal.owner === row.owner && month(deal.createdOn) === row.month,
        ).length,
      row,
    );
    say("C7 target", num(row.target) > 0, row);
    say(
      "C7 was here",
      month(people.get(row.owner)?.hiredOn) <= String(row.month),
      row,
    );
  }
  // (Everyone with an order is there, so that the months add up to the orders.)
  const months = new Set(rows.monthlySales!.map((row) => row.month));
  say(
    "C7 everyone",
    months.size === 12 &&
      total(rows.monthlySales!.map((row) => num(row.ordered))) ===
        total(
          live
            .filter((order) => months.has(month(order.start)))
            .map((order) => num(order.amount)),
        ),
  );

  // C8
  let over = 0;
  for (const row of rows.inquiries!) {
    const isDone = row.status === "done";
    say("C1 customer", isCustomer(row.customer), row);
    say("C1 owner", inPost(row.owner, row.openedAt), row);
    say(
      "C1 known",
      day(partners.get(row.customer)?.firstDealOn) <= day(row.openedAt),
      row,
    );
    say("C8 item", items.has(row.item), row);
    say(
      "C8 closed",
      isDone === has(row.closedAt) && isDone === has(row.hours),
      row,
    );
    say(
      "C8 by now",
      day(row.openedAt) <= refDate && (!isDone || day(row.closedAt) <= refDate),
      row,
    );
    if (!isDone) continue;
    say(
      "C8 hours",
      row.hours === (at(row.closedAt) - at(row.openedAt)) / 3_600_000 &&
        num(row.hours) > 0,
      row,
    );
    if (num(row.hours) > num(row.target)) over += 1;
  }
  // (What is claimed or serviced had arrived — and a damaged one is claimed soon after.)
  const arrivals = arrivalsOf(rows);
  for (const row of rows.inquiries!) {
    if (row.kind === "ask") continue;
    const came = (arrivals.get(`${row.customer} ${row.item}`) ?? []).filter(
      (time) => time < at(row.openedAt),
    );
    say("C8 had arrived", came.length > 0, row);
    if (/damaged on arrival|도착 때 파손/.test(String(row.title)))
      say(
        "C8 damaged is soon",
        // (Where no transport says when it arrived: some days on the way.)
        at(row.openedAt) - Math.max(...came) <=
          (rows.shipments ? 15 : 30) * 86_400_000,
        row,
      );
  }
  say("C8 some over", over > 0);

  // C9
  if (!rows.stockDocs) return out;
  const docs = by("stockDocs", "id");
  const kept = new Set(
    [...rows.stock!, ...rows.stockLines!].map((row) => row.item),
  );
  const toCustomer = (statuses: readonly string[]) =>
    rows.stockLines!.flatMap((line) => {
      const doc = docs.get(line.doc)!;
      return doc.kind === "out" &&
        isCustomer(doc.partner) &&
        statuses.includes(String(doc.status))
        ? [{ doc, line }]
        : [];
    });
  const issued = toCustomer(["done"])
    .map(
      ({ doc, line }) =>
        `${doc.date} ${doc.partner} ${line.item} ${line.quantity}`,
    )
    .sort();
  const shipped = rows
    .salesLines!.filter((line) => has(line.shippedOn) && kept.has(line.item))
    .map(
      (line) =>
        `${line.shippedOn} ${orders.get(line.order)!.customer} ${line.item} ${line.shipped}`,
    )
    .sort();
  say("C9 shipped is issued", issued.join() === shipped.join(), [
    issued.filter((line) => !shipped.includes(line)),
    shipped.filter((line) => !issued.includes(line)),
  ]);
  for (const { doc, line } of toCustomer(["draft", "approved", "active"]))
    say(
      "C9 to go is ordered",
      live.some(
        (order) =>
          order.customer === doc.partner &&
          linesOf
            .get(order.id)!
            .some(
              (one) =>
                one.item === line.item &&
                one.quantity === line.quantity &&
                !has(one.shippedOn),
            ),
      ),
      [doc, line],
    );
  return out;
}
