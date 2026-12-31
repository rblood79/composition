/**
 * ADR-355 G4 — the facts of purchasing and materials (breakdown §4.4, P1 ~ P6), counted again from
 * the rows of a document. With the inventory's tables there, the two say the same of what came in
 * (P7) and of what has run low (P6).
 */
import type { SampleRow, SampleRows } from "../../types";

const at = (value: unknown) =>
  Date.parse(String(value).length > 10 ? `${value}Z` : `${value}T00:00:00Z`);
const day = (value: unknown) => String(value).slice(0, 10);
const month = (value: unknown) => String(value).slice(0, 7);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const total = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);
const PLACED = ["ordered", "partial", "done"];
const OPEN = ["draft", "approved", "ordered", "partial"];

/** The messages of what does not hold (an empty list = every fact holds). */
export function purchasingFacts(rows: SampleRows, refDate: string): string[] {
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
  const places = by("locations", "code");
  const items = by("items", "code");
  const partners = by("partners", "code");
  const orders = by("purchaseOrders", "id");
  const lines = by("purchaseLines", "id");
  const linesOf = group(rows.purchaseLines!, "order");
  const checksOf = group(rows.receiptChecks!, "line");
  const inPost = (id: unknown, on: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && day(person.hiredOn) <= day(on);
  };

  // P1 · P3 — who it is from, and how far it is
  for (const order of rows.purchaseOrders!) {
    const own = linesOf.get(order.id) ?? [];
    const supplier = partners.get(order.supplier);
    say("P1 supplier", supplier?.kind === "supplier", order);
    say("P1 known", day(supplier?.firstDealOn) <= day(order.start), order);
    say("P1 owner", inPost(order.owner, order.registeredAt), order);
    say("P1 place", places.get(order.place)?.kind === "spot", order);
    say("P1 due", at(order.start) < at(order.end), order);
    say("P1 written", day(order.registeredAt) <= day(order.start), order);
    say("P1 written by now", day(order.registeredAt) <= refDate, order);
    say(
      "P1 placed",
      PLACED.includes(String(order.status))
        ? day(order.start) <= refDate
        : order.status === "cancelled" || day(order.start) > refDate,
      order,
    );
    say(
      "P1 lines",
      own.length > 0 && new Set(own.map((row) => row.item)).size === own.length,
      order,
    );
    const checks = own.map((line) => checksOf.get(line.id) ?? []);
    const accepted = checks.map((list) =>
      total(list.map((row) => num(row.accepted))),
    );
    const isWhole = own.every(
      (line, index) => accepted[index] === line.quantity,
    );
    say(
      "P3 state",
      order.status === "done"
        ? isWhole
        : order.status === "partial"
          ? !isWhole && accepted.some((value) => value > 0)
          : order.status === "ordered"
            ? accepted.every((value) => value === 0)
            : checks.every((list) => !list.length),
      [order, own, accepted],
    );
  }
  for (const line of rows.purchaseLines!) {
    const item = items.get(line.item);
    say(
      "P1 line supplier",
      line.supplier === orders.get(line.order)?.supplier &&
        line.supplier === item?.supplier,
      line,
    );
    say(
      "P1 unit and price",
      line.unit === item?.unit && line.price === item?.price,
      line,
    );
    say("P1 quantity", num(line.quantity) > 0, line);
    // P2 — what is accepted never passes what was ordered; what is sent back comes again
    let left = num(line.quantity);
    for (const check of [...(checksOf.get(line.id) ?? [])].sort(
      (a, b) => at(a.date) - at(b.date),
    )) {
      say("P2 within the order", num(check.received) <= left, [line, check]);
      left -= num(check.accepted);
    }
  }
  // P2 · P4
  for (const check of rows.receiptChecks!) {
    const line = lines.get(check.line);
    const order = orders.get(line?.order);
    say(
      "P2 sum",
      num(check.accepted) + num(check.rejected) === num(check.received) &&
        num(check.received) > 0 &&
        num(check.accepted) >= 0 &&
        num(check.rejected) >= 0,
      check,
    );
    say("P2 unit", check.unit === line?.unit, check);
    say("P2 checker", inPost(check.checker, check.date), check);
    say("P2 two people", check.checker !== order?.owner, check);
    say(
      "P2 date",
      day(order?.start) < day(check.date) && day(check.date) <= refDate,
      [order, check],
    );
    say(
      "P4 result",
      check.result ===
        (num(check.rejected) === 0
          ? "pass"
          : num(check.accepted) === 0
            ? "fail"
            : "partial"),
      check,
    );
    say("P4 reason", has(check.reason) === (check.result !== "pass"), check);
  }
  // (A liquid or a weight has no size to be out of.)
  for (const check of rows.receiptChecks!)
    say("P4 size", check.reason !== "size" || check.unit === "EA", check);
  say(
    "P4 some fail",
    rows.receiptChecks!.some((row) => row.result === "fail"),
  );

  // P5 — a supplier's month
  const share = (part: number, whole: number) =>
    whole ? Math.round((part / whole) * 1000) / 10 : undefined;
  for (const score of rows.supplierScores!) {
    const own = rows.purchaseOrders!.filter(
      (row) =>
        row.supplier === score.supplier && PLACED.includes(String(row.status)),
    );
    const checksIn = (order: SampleRow) =>
      (linesOf.get(order.id) ?? []).flatMap(
        (line) => checksOf.get(line.id) ?? [],
      );
    const due = own.filter(
      (row) => month(row.end) === score.month && day(row.end) < refDate,
    );
    const onTime = due.filter(
      (row) =>
        row.status === "done" &&
        checksIn(row).every((check) => day(check.date) <= day(row.end)),
    );
    say(
      "P5 on time",
      (score.onTime ?? undefined) === share(onTime.length, due.length),
      [score, due],
    );
    const checks = own
      .flatMap(checksIn)
      .filter((row) => month(row.date) === score.month);
    say(
      "P5 pass rate",
      (score.passRate ?? undefined) ===
        share(
          checks.filter((row) => row.result === "pass").length,
          checks.length,
        ),
      [score, checks],
    );
    say(
      "P5 ordered",
      num(score.ordered) ===
        total(
          own
            .filter((row) => month(row.start) === score.month)
            .flatMap((row) => linesOf.get(row.id) ?? [])
            .map((line) => num(line.quantity) * num(line.price)),
        ),
      score,
    );
  }
  for (const [table, key] of [
    ["supplierScores", "supplier"],
    ["demandPlans", "item"],
  ] as const)
    for (const list of group(rows[table]!, key).values())
      say(
        "P5 months",
        list.length === 12 && new Set(list.map((row) => row.month)).size === 12,
        list[0],
      );

  // P6 — a month's plan is what was ordered in it
  for (const plan of rows.demandPlans!) {
    say("P6 unit", plan.unit === items.get(plan.item)?.unit, plan);
    say("P6 expected", num(plan.expected) >= 0, plan);
    say(
      "P6 planned",
      num(plan.planned) ===
        total(
          rows
            .purchaseLines!.filter((line) => {
              const order = orders.get(line.order);
              return (
                line.item === plan.item &&
                PLACED.includes(String(order?.status)) &&
                month(order?.start) === plan.month
              );
            })
            .map((line) => num(line.quantity)),
        ),
      plan,
    );
  }

  if (!rows.stock) return out;
  // P6 — what has run low is on order, to where it is low
  const waiting = new Set(
    rows.purchaseLines!.flatMap((line) => {
      const order = orders.get(line.order);
      return OPEN.includes(String(order?.status))
        ? [`${order!.place} ${line.item}`]
        : [];
    }),
  );
  for (const row of rows.stock) {
    const item = items.get(row.item)!;
    if (
      has(item.supplier) &&
      has(item.safetyStock) &&
      num(row.quantity) <= num(item.safetyStock)
    )
      say(
        "P6 low is on order",
        waiting.has(`${row.location} ${row.item}`),
        row,
      );
  }
  // P7 — a supplier's receipt is a check that passed, and the other way round
  const docs = by("stockDocs", "id");
  const kept = new Set(
    [...rows.stock, ...rows.stockLines!].map((row) => row.item),
  );
  const received = rows
    .stockLines!.filter((line) => {
      const doc = docs.get(line.doc)!;
      return doc.kind === "in" && doc.status === "done" && has(doc.partner);
    })
    .map((line) => {
      const doc = docs.get(line.doc)!;
      return `${day(doc.date)} ${doc.partner} ${doc.to} ${line.item} ${line.quantity}`;
    });
  const accepted = rows.receiptChecks!.flatMap((check) => {
    const line = lines.get(check.line)!;
    const order = orders.get(line.order)!;
    return kept.has(line.item) && num(check.accepted) > 0
      ? [
          `${day(check.date)} ${order.supplier} ${order.place} ${line.item} ${check.accepted}`,
        ]
      : [];
  });
  const there = new Set(accepted);
  const came = new Set(received);
  for (const line of received)
    say("P7 receipt is checked", there.has(line), line);
  for (const line of accepted)
    say("P7 check is received", came.has(line), line);
  say("P7 as many", received.length === accepted.length, [
    received.length,
    accepted.length,
  ]);
  for (const doc of rows.stockDocs!)
    if (
      doc.kind === "in" &&
      has(doc.partner) &&
      ["draft", "approved", "active"].includes(String(doc.status))
    )
      for (const line of rows.stockLines!.filter((row) => row.doc === doc.id))
        say("P7 to come is on order", waiting.has(`${doc.to} ${line.item}`), [
          doc,
          line,
        ]);
  return out;
}
