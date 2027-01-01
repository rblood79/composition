/**
 * ADR-355 G3 — the facts of inventory and logistics (breakdown §4.2, L1 ~ L14), counted again from
 * the rows of a document: nothing the maker added up is read. An item · place · partner someone added
 * to the shared tables has no stock or document, and says nothing about them.
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
const at = (value: unknown) =>
  Date.parse(String(value).length > 10 ? `${value}Z` : `${value}T00:00:00Z`);
const month = (value: unknown) => String(value).slice(0, 7);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const total = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);

/** A stock row's grade, as `stock.quantity`'s limit is declared (counting down). */
export const stockLevel = (row: SampleRow, item: SampleRow) =>
  num(row.quantity) <= 0
    ? "over"
    : has(item.reorderPoint) && num(row.quantity) <= num(item.reorderPoint)
      ? "action"
      : has(item.safetyStock) && num(row.quantity) <= num(item.safetyStock)
        ? "warn"
        : "normal";

/** The messages of what does not hold (an empty list = every fact holds). */
export function inventoryFacts(
  rows: SampleRows,
  refDate: string,
  { levels = true }: { readonly levels?: boolean } = {},
): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const now = at(refDate);
  const by = (table: string, key: string) =>
    new Map(rows[table]!.map((row) => [row[key], row]));
  const group = (table: string, key: string) => {
    const groups = new Map<unknown, SampleRow[]>();
    for (const row of rows[table]!)
      groups.set(row[key], [...(groups.get(row[key]) ?? []), row]);
    return groups;
  };
  const people = by("people", "id");
  const items = by("items", "code");
  const places = by("locations", "code");
  const partners = by("partners", "code");
  const docs = by("stockDocs", "id");
  const lots = by("lots", "id");
  const rounds = by("countRounds", "id");
  const countLines = by("countLines", "id");
  const linesOf = group("stockLines", "doc");
  const siteOf = (code: unknown): unknown => {
    let place = places.get(code);
    while (place && has(place.parent)) place = places.get(place.parent);
    return place?.kind === "site" ? place.code : undefined;
  };
  const inPost = (id: unknown, day: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && at(person.hiredOn) <= at(day);
  };

  // What moved, by place and item, in the order it did (a count's correction before the day's papers).
  interface Move {
    readonly day: number;
    readonly place: unknown;
    readonly item: unknown;
    readonly quantity: number;
    readonly adjust: boolean;
  }
  const moves: Move[] = [];
  for (const row of rows.stockAdjustments!) {
    const line = countLines.get(row.line)!;
    moves.push({
      day: at(row.date),
      place: line.location,
      item: line.item,
      quantity: num(row.quantity),
      adjust: true,
    });
  }
  for (const doc of rows.stockDocs!) {
    if (doc.status !== "done") continue;
    for (const line of linesOf.get(doc.id) ?? []) {
      const move = { day: at(doc.date), item: line.item, adjust: false };
      const quantity = num(line.quantity);
      if (has(doc.from))
        moves.push({ ...move, place: doc.from, quantity: -quantity });
      if (has(doc.to)) moves.push({ ...move, place: doc.to, quantity });
    }
  }
  moves.sort((a, b) => a.day - b.day);
  const key = (place: unknown, item: unknown) => `${place} ${item}`;
  const heldAt = (until: number) => {
    const held = new Map<string, number>();
    for (const move of moves)
      if (move.day < until) {
        const name = key(move.place, move.item);
        held.set(name, (held.get(name) ?? 0) + move.quantity);
      }
    return held;
  };

  // L1
  const running = new Map<string, number>();
  for (const move of moves) {
    const name = key(move.place, move.item);
    const next = (running.get(name) ?? 0) + move.quantity;
    running.set(name, next);
    say("L1 never below 0", next >= 0, move);
  }
  say(
    "L1 rows",
    running.size === rows.stock!.length &&
      new Set(rows.stock!.map((row) => key(row.location, row.item))).size ===
        rows.stock!.length,
    [running.size, rows.stock!.length],
  );
  for (const row of rows.stock!) {
    say(
      "L1 stock",
      running.get(key(row.location, row.item)) === row.quantity,
      row,
    );
    say("L1 capacity", num(row.quantity) <= num(row.capacity), row);
  }
  // L2
  for (const [table, isPriced] of [
    ["stockLines", true],
    ["countLines", true],
    ["stock", false],
    ["lots", false],
  ] as const)
    for (const row of rows[table]!) {
      const item = items.get(row.item);
      say("L2 unit", item?.unit === row.unit, row);
      if (isPriced) say("L2 price", item?.price === row.price, row);
    }
  for (const row of rows.stockLines!)
    say(
      "L2 quantity",
      Number.isInteger(row.quantity) && num(row.quantity) > 0,
      row,
    );
  // L3 · L9 · L14
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now);
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 11 + index, 1),
    )
      .toISOString()
      .slice(0, 7);
  });
  const sites = [
    ...new Set(rows.stock!.map((row) => siteOf(row.location))),
  ].sort();
  const monthly = rows.monthlyLogistics!;
  say("L9 months", monthly.length === months.length * sites.length, [
    monthly.length,
    sites,
  ]);
  const priceOf = (item: unknown) => num(items.get(item)!.price);
  for (const site of sites) {
    let before: SampleRow | undefined;
    for (const name of months) {
      const row = monthly.find((m) => m.month === name && m.site === site);
      say("L9 month", !!row, [name, site]);
      if (!row) continue;
      const amount = (kind: string, end: "from" | "to") =>
        total(
          rows
            .stockDocs!.filter(
              (doc) =>
                doc.status === "done" &&
                doc.kind === kind &&
                month(doc.date) === name &&
                siteOf(doc[end]) === site,
            )
            .flatMap((doc) => linesOf.get(doc.id) ?? [])
            .map((line) => num(line.quantity) * num(line.price)),
        );
      const adjusted = total(
        rows
          .stockAdjustments!.filter((item) => month(item.date) === name)
          .map((item) => [item, countLines.get(item.line)!] as const)
          .filter(([, line]) => siteOf(line.location) === site)
          .map(([item, line]) => num(item.quantity) * priceOf(line.item)),
      );
      say("L3 in", row.inAmount === amount("in", "to"), row);
      say("L3 out", row.outAmount === amount("out", "from"), row);
      say(
        "L3 move",
        row.moveAmount === amount("move", "to") - amount("move", "from"),
        row,
      );
      say("L3 adjust", row.adjustAmount === adjusted, row);
      say(
        "L3 closing",
        row.closing ===
          num(row.opening) +
            num(row.inAmount) -
            num(row.outAmount) +
            num(row.moveAmount) +
            num(row.adjustAmount),
        row,
      );
      if (before) say("L3 opening", row.opening === before.closing, row);
      before = row;
      const [year, number] = name.split("-").map(Number) as [number, number];
      say(
        "L14 closing",
        row.closing ===
          total(
            [...heldAt(Date.UTC(year, number, 1))]
              .map(([name, quantity]) => [...name.split(" "), quantity])
              .filter(([place]) => siteOf(place) === site)
              .map(([, item, quantity]) => num(quantity) * priceOf(item)),
          ),
        row,
      );
    }
  }
  // L4 · L5
  for (const doc of rows.stockDocs!) {
    const kind = has(doc.partner)
      ? (partners.get(doc.partner)?.kind ?? "nobody")
      : undefined;
    say(
      "L4 partner",
      doc.kind === "in"
        ? // (What was there as the year began, and what the organization makes itself, came from no one.)
          kind === "supplier" ||
            (kind === undefined &&
              (month(doc.date) < months[0]! ||
                (linesOf.get(doc.id) ?? []).every(
                  (line) => !has(items.get(line.item)!.supplier),
                )))
        : doc.kind === "out"
          ? kind === undefined || kind === "customer"
          : kind === undefined,
      doc,
    );
    if (doc.kind === "in" && has(doc.partner))
      say(
        "L4 main supplier",
        (linesOf.get(doc.id) ?? []).every(
          (line) => items.get(line.item)!.supplier === doc.partner,
        ),
        doc,
      );
    if (has(doc.partner))
      say(
        "L4 since",
        at(partners.get(doc.partner)?.firstDealOn) <= at(doc.date),
        doc,
      );
    say(
      "L5 ends",
      has(doc.from) === (doc.kind !== "in") &&
        has(doc.to) === (doc.kind !== "out"),
      doc,
    );
    if (doc.kind === "move")
      say(
        "L5 two sites",
        !!siteOf(doc.from) && siteOf(doc.from) !== siteOf(doc.to),
        doc,
      );
    say("doc lines", !!linesOf.get(doc.id)?.length, doc);
    say("doc day", at(doc.date) < now, doc);
    say("doc registered", at(doc.registeredAt) <= at(doc.date) + DAY, doc);
    say("doc owner", inPost(doc.owner, doc.date), doc);
  }
  // L6
  const vehicles = new Map(rows.assets!.map((row) => [row.code, row]));
  for (const row of rows.shipments!) {
    const doc = docs.get(row.doc)!;
    say("L6 issue", doc.kind === "out" && doc.from === row.from, row);
    if (has(row.carrier))
      say(
        "L4 carrier",
        partners.get(row.carrier)?.kind === "carrier" &&
          at(partners.get(row.carrier)!.firstDealOn) <= at(doc.date),
        row,
      );
    say("L6 who", has(row.carrier) !== has(row.driver), row);
    if (has(row.driver)) say("L6 driver", inPost(row.driver, doc.date), row);
    if (has(row.vehicle)) {
      const vehicle = vehicles.get(row.vehicle);
      say("L6 vehicle", has(row.driver) && !!vehicle, row);
      say(
        "L6 one delivery at a time",
        !rows.shipments!.some(
          (other) =>
            other !== row &&
            other.vehicle === row.vehicle &&
            at(other.departAt) < at(row.arriveAt) &&
            at(row.departAt) < at(other.arriveAt),
        ),
        row,
      );
    }
    say(
      "L6 after",
      at(row.departAt) >= at(doc.date) && at(row.arriveAt) > at(row.departAt),
      row,
    );
    const { status, progress } = row;
    say(
      "L6 state",
      status === "done"
        ? doc.status === "done" &&
            progress === 100 &&
            has(row.receivedAt) &&
            at(row.receivedAt) <= now &&
            at(row.receivedAt) >= at(row.arriveAt)
        : status === "moving"
          ? doc.status === "active" &&
            num(progress) > 0 &&
            num(progress) < 100 &&
            !has(row.receivedAt) &&
            at(row.departAt) < now &&
            // (All of that day.)
            now + DAY <= at(row.arriveAt)
          : doc.status === "approved" &&
            progress === 0 &&
            !has(row.receivedAt) &&
            at(row.departAt) >= now + DAY,
      row,
    );
    say(
      "L6 position",
      ["longitude", "latitude", "heading", "speed"].every(
        (name) => has(row[name]) === (status === "moving"),
      ),
      row,
    );
  }
  // L7
  if (levels) {
    const seen = new Set<string>(
      rows.stock!.map((row) => stockLevel(row, items.get(row.item)!)),
    );
    for (const level of ["normal", "warn", "action"])
      say("L7", seen.has(level), level);
  }
  // L8
  say(
    "L8",
    [...linesOf.values()].some(
      (lines) => new Set(lines.map((line) => line.unit)).size > 1,
    ),
  );
  // L10
  const lotLeft = new Map<string, number>();
  const issued = new Map<unknown, number>();
  const received = new Map<unknown, SampleRow[]>();
  for (const line of rows.stockLines!) {
    if (!has(line.lot)) continue;
    const doc = docs.get(line.doc)!;
    const lot = lots.get(line.lot)!;
    say(
      "L10 line",
      doc.status === "done" &&
        doc.kind !== "move" &&
        lot.item === line.item &&
        lot.location === (doc.kind === "in" ? doc.to : doc.from),
      line,
    );
    if (doc.kind === "in")
      received.set(line.lot, [...(received.get(line.lot) ?? []), line]);
    else {
      issued.set(line.lot, (issued.get(line.lot) ?? 0) + num(line.quantity));
      say(
        "L10 in date",
        at(doc.date) >= at(lot.receivedOn) &&
          (!has(lot.expiresOn) || at(doc.date) < at(lot.expiresOn)),
        line,
      );
    }
  }
  for (const lot of rows.lots!) {
    const [line, ...others] = received.get(lot.id) ?? [];
    const doc = docs.get(line?.doc);
    say(
      "L10 receipt",
      !!doc &&
        !others.length &&
        line!.quantity === lot.received &&
        items.get(lot.item)!.supplier === lot.supplier &&
        doc.date === lot.receivedOn &&
        at(lot.madeOn) < at(lot.receivedOn),
      lot,
    );
    say(
      "L10 left",
      num(lot.left) >= 0 &&
        lot.left === num(lot.received) - (issued.get(lot.id) ?? 0),
      lot,
    );
    const isPast = has(lot.expiresOn) && at(lot.expiresOn) < now;
    say(
      "L10 state",
      lot.left === 0
        ? lot.status === "used"
        : isPast
          ? lot.status === "expired"
          : lot.status === "usable" ||
            // (Held as it came: nothing of it went out.)
            (lot.status === "hold" && lot.left === lot.received),
      lot,
    );
    const name = key(lot.location, lot.item);
    lotLeft.set(name, (lotLeft.get(name) ?? 0) + num(lot.left));
  }
  for (const [name, left] of lotLeft)
    say("L10 stock", running.get(name) === left, [name, left]);
  // L11 · L12 · L13
  const adjustments = group("stockAdjustments", "line");
  for (const doc of rows.stockDocs!)
    for (const round of rows.countRounds!)
      if (doc.status !== "cancelled")
        say(
          "L11 at rest",
          !(at(round.start) <= at(doc.date) && at(doc.date) <= at(round.end)) ||
            (siteOf(doc.from) !== round.site && siteOf(doc.to) !== round.site),
          [doc, round.id],
        );
  const roundLines = group("countLines", "round");
  for (const round of rows.countRounds!) {
    const lines = roundLines.get(round.id) ?? [];
    say("L11 lines", lines.length > 0, round);
    say(
      "L11 one line",
      new Set(lines.map((line) => key(line.location, line.item))).size ===
        lines.length,
      round,
    );
    const isPlanned = round.status === "planned";
    const booked = heldAt(at(round.start));
    for (const line of lines) {
      say("L11 site", siteOf(line.location) === round.site, line);
      say(
        "L11 booked",
        isPlanned
          ? !has(line.booked)
          : line.booked === booked.get(key(line.location, line.item)),
        line,
      );
      const isCounted = has(line.counted);
      say(
        "L13 line",
        isCounted === (line.status === "counted") &&
          isCounted === has(line.counter) &&
          isCounted === has(line.countedAt),
        line,
      );
      if (isCounted)
        say(
          "L13 when",
          at(line.countedAt) >= at(round.start) &&
            at(line.countedAt) < Math.min(now, at(round.end) + DAY) &&
            inPost(line.counter, round.start),
          line,
        );
      const gap = isCounted ? num(line.counted) - num(line.booked) : 0;
      const made = adjustments.get(line.id) ?? [];
      const isSettled = round.status === "closed" && gap !== 0;
      say(
        "L12",
        made.length === (isSettled ? 1 : 0) && has(line.reason) === isSettled,
        line,
      );
      for (const row of made) {
        say(
          "L12 quantity",
          row.quantity === gap && row.unit === line.unit,
          row,
        );
        say(
          "L12 day",
          at(row.date) >= at(line.countedAt) - DAY && at(row.date) <= now,
          row,
        );
        say("L12 approver", inPost(row.approver, row.date), row);
      }
    }
    const counted = lines.filter((line) => has(line.counted)).length;
    say(
      "L13 progress",
      round.progress === Math.round((counted / lines.length) * 1000) / 10,
      round,
    );
    say(
      "L13 state",
      round.status === "closed"
        ? counted === lines.length && at(round.end) <= now
        : round.status === "active"
          ? counted > 0 &&
            counted < lines.length &&
            at(round.start) <= now &&
            now <= at(round.end)
          : counted === 0 && at(round.start) > now,
      round,
    );
    say("L13 owner", people.get(round.owner)?.status === "active", round);
  }
  say(
    "L13 one going on",
    [...rounds.values()].filter((round) => round.status === "active").length ===
      1,
  );
  return out;
}
