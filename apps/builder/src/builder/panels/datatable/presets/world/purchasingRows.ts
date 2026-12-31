/**
 * ADR-355 — the purchasing model's rows (breakdown §4.4). What came in to the shelves is the
 * inventory's run through the year, whether or not that model is in the document: every receipt from
 * a supplier was ordered here and passed its check that day, and what has run low is on order. The
 * other orders are of items no shelf keeps — they go straight to where they are used.
 */
import type { SeededRandom } from "@composition/sample-data";
import { conceptRows } from "./conceptRows";
import type { SampleJobFamily } from "./industries/content";
import { inventoryRows } from "./inventoryRows";
import {
  dayAt,
  HOUR,
  isoDay,
  isoTime,
  noteSource,
  numberer,
  oncePerWorld,
} from "./rowText";
import type { SampleRow, SampleRows } from "./types";
import { DAY, type SampleWorld, type WorldPerson } from "./world";

type OrderStatus =
  "draft" | "approved" | "ordered" | "partial" | "done" | "cancelled";
interface Delivery {
  /** The receipt that put it on the shelf. */
  readonly doc?: unknown;
  readonly day: number;
  readonly received: number;
  readonly accepted: number;
}
interface Line {
  readonly item: SampleRow;
  quantity: number;
  readonly deliveries: Delivery[];
}
interface Order {
  readonly supplier: SampleRow;
  readonly place: unknown;
  readonly status: OrderStatus;
  readonly orderedOn: number;
  readonly dueOn: number;
  readonly lines: readonly Line[];
}

const isPlaced = ({ status }: Order) =>
  status === "ordered" || status === "partial" || status === "done";
const isOpen = ({ status }: Order) =>
  status !== "done" && status !== "cancelled";
const total = <T>(list: readonly T[], of: (item: T) => number) =>
  list.reduce((sum, item) => sum + of(item), 0);
const groupBy = <T>(list: readonly T[], keyOf: (item: T) => unknown) => {
  const groups = new Map<unknown, T[]>();
  for (const item of list) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
};
/** How far an order is: what its lines took in by now. */
const statusOf = (lines: readonly Line[]): OrderStatus => {
  const accepted = lines.map((line) =>
    total(line.deliveries, (item) => item.accepted),
  );
  return accepted.every((value, index) => value === lines[index]!.quantity)
    ? "done"
    : accepted.some(Boolean)
      ? "partial"
      : "ordered";
};

export const purchasingRows = oncePerWorld(makePurchasingRows);

function makePurchasingRows(world: SampleWorld): SampleRows {
  const { counts } = world;
  const shared = conceptRows(world);
  const suppliers = new Map(shared.partners!.map((row) => [row.code, row]));
  const items = new Map(shared.items!.map((row) => [row.code, row]));
  const stocked = stockedOrders(world, suppliers, items);
  const direct = directOrders(world, suppliers, stocked);
  const orders = [...stocked, ...direct].sort(
    (a, b) => a.orderedOn - b.orderedOn,
  );

  const random = world.stream("purchase-people");
  const active = world.people.filter((person) => person.status === "active");
  /** Someone of the first of these families that has one at work on those days. */
  const pickPerson = (
    families: readonly SampleJobFamily[],
    days: readonly number[],
    not?: WorldPerson,
  ) => {
    const free = active.filter(
      (person) =>
        person !== not &&
        days.every(
          (day) => person.hiredOn <= day && !world.isAbsent(person, day),
        ),
    );
    const group = families
      .map((family) => free.filter((person) => person.jobFamily === family))
      .find((list) => list.length);
    return random.pick(group ?? free);
  };

  const orderId = numberer("PO");
  const lineId = numberer("PL");
  const purchaseOrders: SampleRow[] = [];
  const purchaseLines: SampleRow[] = [];
  const checks: { row: SampleRow; day: number; doc: unknown }[] = [];
  for (const order of orders) {
    const id = orderId();
    // (Written before it was placed; what is not placed yet was written these days.)
    const written =
      Math.min(order.orderedOn, world.now) - random.int(1, 4) * DAY;
    const owner = pickPerson(
      ["purchasing", "logistics", "admin"],
      [written, order.orderedOn],
    );
    purchaseOrders.push({
      id,
      supplier: order.supplier.code,
      owner: owner.id,
      place: order.place,
      status: order.status,
      start: isoDay(order.orderedOn),
      end: isoDay(order.dueOn),
      registeredAt: isoTime(written + random.int(18, 35) * (HOUR / 2)),
    });
    // (What comes on one day is checked by one person.)
    const checkers = new Map<number, WorldPerson>();
    for (const line of order.lines) {
      const at = lineId();
      const { unit, price, code } = line.item;
      purchaseLines.push({
        id: at,
        order: id,
        supplier: order.supplier.code,
        item: code,
        quantity: line.quantity,
        unit,
        price,
      });
      for (const { day, received, accepted, doc } of line.deliveries) {
        if (!checkers.has(day))
          checkers.set(
            day,
            pickPerson(["quality", "logistics", "purchasing"], [day], owner),
          );
        checks.push({
          day,
          doc,
          row: {
            line: at,
            checker: checkers.get(day)!.id,
            date: isoDay(day),
            received,
            accepted,
            rejected: received - accepted,
            unit,
            result:
              accepted === received ? "pass" : accepted ? "partial" : "fail",
            ...(accepted < received
              ? {
                  reason: random.pick(
                    unit === "EA"
                      ? ["size", "finish", "damaged", "papers"]
                      : ["damaged", "papers"],
                  ),
                }
              : {}),
          },
        });
      }
    }
  }
  const checkId = numberer("RC");
  const placed = orders.filter(isPlaced);
  return {
    demandPlans: demandRows(world, placed),
    purchaseOrders,
    purchaseLines,
    receiptChecks: checks
      .sort((a, b) => a.day - b.day)
      .map(({ row, doc }) => {
        const id = checkId();
        if (doc !== undefined)
          noteSource(world, "receiptChecks.stockDoc", id, doc);
        return { id, ...row };
      }),
    supplierScores: scoreRows(
      world,
      [...groupBy(placed, (order) => order.supplier).values()]
        // (One whose first deal was within the year has no year to score.)
        .filter(([first]) => dayAt(first!.supplier.firstDealOn) <= world.start)
        .sort((a, b) => b.length - a.length)
        .slice(0, counts.scoredSuppliers),
    ),
  };
}

/** The day an order was due, by when its goods were to come: one in five came after it. */
const dueFor = (random: SeededRandom, orderedOn: number, coming: number) =>
  Math.max(
    orderedOn + 3 * DAY,
    coming + (random.bool(0.8) ? random.int(0, 10) : -random.int(2, 8)) * DAY,
  );

/** The orders behind the shelves' receipts, and those for what has run low. */
function stockedOrders(
  world: SampleWorld,
  suppliers: ReadonlyMap<unknown, SampleRow>,
  items: ReadonlyMap<unknown, SampleRow>,
): Order[] {
  const { now } = world;
  const random = world.stream("purchase-stocked");
  const { stockDocs, stockLines, stock } = inventoryRows(world);
  const linesOf = groupBy(stockLines!, (row) => row.doc);
  const orders: Order[] = [];
  // Receipts of one supplier at one place that follow each other were now and then one order.
  const receipts = groupBy(
    stockDocs!.filter((doc) => doc.kind === "in" && doc.partner),
    (doc) => `${doc.partner} ${doc.to}`,
  );
  for (const list of receipts.values())
    for (let index = 0; index < list.length; index += 1) {
      const docs = [list[index]!];
      const next = list[index + 1];
      if (
        docs[0]!.status === "done" &&
        next &&
        next.status !== "cancelled" &&
        dayAt(next.date) - dayAt(docs[0]!.date) <= 45 * DAY &&
        random.bool(0.6)
      ) {
        docs.push(next);
        index += 1;
      }
      const supplier = suppliers.get(docs[0]!.partner)!;
      const since = dayAt(supplier.firstDealOn);
      const first = dayAt(docs[0]!.date);
      const lines: Line[] = [];
      for (const doc of docs)
        for (const row of linesOf.get(doc.id)!) {
          const quantity = row.quantity as number;
          let line = lines.find((one) => one.item.code === row.item);
          if (line) line.quantity += quantity;
          else
            lines.push(
              (line = {
                item: items.get(row.item)!,
                quantity,
                deliveries: [],
              }),
            );
          if (doc.status === "done")
            line.deliveries.push({
              doc: doc.id,
              day: dayAt(doc.date),
              received: quantity,
              accepted: quantity,
            });
        }
      // (Now and then the first delivery was sent back whole: it never reached the shelf.)
      let coming = dayAt(docs.at(-1)!.date);
      const sentBack = first - random.int(6, 14) * DAY;
      if (
        docs.length === 1 &&
        docs[0]!.status === "done" &&
        sentBack - 4 * DAY >= since &&
        random.bool(0.12)
      ) {
        const [delivery] = lines[0]!.deliveries;
        lines[0]!.deliveries.unshift({
          day: sentBack,
          received: delivery!.received,
          accepted: 0,
        });
        coming = sentBack;
      }
      const start = Math.min(first, coming);
      const orderedOn = Math.max(since, start - random.int(14, 45) * DAY);
      const last = docs.at(-1)!.status;
      const isWaiting = last !== "done" && last !== "cancelled";
      orders.push({
        supplier,
        place: docs[0]!.to,
        status: last === "cancelled" ? "cancelled" : statusOf(lines),
        orderedOn,
        // (What is still to come is due these weeks — some of it was last week.)
        dueOn: isWaiting
          ? Math.max(orderedOn + 3 * DAY, now + random.int(-6, 20) * DAY)
          : dueFor(random, orderedOn, coming),
        lines,
      });
    }

  // What stands at its safety stock or under it, and is not on order yet.
  const onOrder = new Set(
    orders
      .filter(isOpen)
      .flatMap((order) =>
        order.lines.map((line) => `${order.place} ${line.item.code}`),
      ),
  );
  const low = stock!.filter((row) => {
    const item = items.get(row.item)!;
    return (
      item.supplier !== undefined &&
      item.safetyStock !== undefined &&
      (row.quantity as number) <= (item.safetyStock as number) &&
      !onOrder.has(`${row.location} ${row.item}`)
    );
  });
  const STATUS = ["ordered", "approved", "ordered", "draft"] as const;
  const needs = groupBy(
    low,
    (row) => `${items.get(row.item)!.supplier} ${row.location}`,
  );
  for (const [index, rows] of [...needs.values()].entries()) {
    const status = STATUS[index % STATUS.length]!;
    const orderedOn =
      now +
      (status === "ordered" ? -random.int(3, 25) : random.int(1, 10)) * DAY;
    orders.push({
      supplier: suppliers.get(items.get(rows[0]!.item)!.supplier)!,
      place: rows[0]!.location,
      status,
      orderedOn,
      dueOn: orderedOn + random.int(14, 45) * DAY,
      lines: rows.map((row): Line => {
        const item = items.get(row.item)!;
        const room = (row.capacity as number) - (row.quantity as number);
        const usual = (item.safetyStock as number) * random.float(1, 2.5);
        return {
          item,
          quantity: Math.max(1, Math.min(room, Math.round(usual))),
          deliveries: [],
        };
      }),
    });
  }
  return orders;
}

/** The dearest item ordered one by one, in thousand won. */
const MOST_EXPENSIVE = 100_000;

/** The orders of what no shelf keeps, one after another through the year. */
function directOrders(
  world: SampleWorld,
  suppliers: ReadonlyMap<unknown, SampleRow>,
  stocked: readonly Order[],
): Order[] {
  const { counts, now, start } = world;
  const random = world.stream("purchase-direct");
  const { stock, stockLines } = inventoryRows(world);
  const kept = new Set([...stock!, ...stockLines!].map((row) => row.item));
  // (A unit with a serial number is a row of its own table: a new one would be missing there.)
  const serial = new Set(
    world.items.filter((item) => item.node?.serial).map((item) => item.code),
  );
  const offers = [
    ...groupBy(
      conceptRows(world).items!.filter(
        (row) =>
          row.supplier &&
          row.active &&
          !kept.has(row.code) &&
          !serial.has(row.code as string) &&
          // (A fuselage or a wing is part of an aircraft's purchase, not an order of its own.)
          thousands(world, row) <= MOST_EXPENSIVE,
      ),
      (row) => row.supplier,
    ),
  ]
    .map(([code, list]) => ({ supplier: suppliers.get(code)!, list }))
    .sort((a, b) => b.list.length - a.list.length);
  const main = offers
    .filter(({ supplier }) => dayAt(supplier.firstDealOn) <= start)
    .slice(0, counts.scoredSuppliers);
  const spots = world.locations.filter(
    (place) => place.kind === "spot" && place.role === "maintenance",
  );
  const amount = Math.max(6, counts.purchaseOrders - stocked.length);
  let room =
    counts.purchaseLines - total(stocked, (order) => order.lines.length);
  const from = start - 20 * DAY;
  const span = now - 3 * DAY - from;
  let turn = 0;
  return Array.from({ length: amount }, (_, index): Order => {
    const left = amount - index;
    // (The last three: one on its way in two parts, one approved, one only written.)
    const isSplit = left === 3;
    const isAhead = left <= 2;
    let orderedOn = isAhead
      ? now + random.int(1, 10) * DAY
      : isSplit
        ? now - 35 * DAY
        : from +
          Math.floor(((index + random.next()) * span) / (amount - 3) / DAY) *
            DAY;
    const known = (list: typeof offers) =>
      list.filter(({ supplier }) => dayAt(supplier.firstDealOn) <= orderedOn);
    // (The main ones take turns, so that a score has something to say most months.)
    const often = random.bool(0.8) ? known(main) : [];
    let spotOffers = known(offers);
    if (!often.length && !spotOffers.length) {
      // (No supplier was known yet: the first order is on the day the first one was.)
      const [first] = [...offers].sort((a, b) =>
        String(a.supplier.firstDealOn).localeCompare(
          String(b.supplier.firstDealOn),
        ),
      );
      spotOffers = [first!];
      orderedOn = dayAt(first!.supplier.firstDealOn);
    }
    const { supplier, list } = often.length
      ? often[(turn += 1) % often.length]!
      : random.pick(spotOffers);
    const most = Math.max(
      1,
      Math.min(list.length, 8, Math.floor((2 * room) / left - 1)),
    );
    const chosen = random.sample(list, random.int(Math.ceil(most / 2), most));
    room -= chosen.length;
    // (The first two are sent back: in part, and whole. The third is called off.)
    const isCancelled = index % 25 === 2 && !isSplit && !isAhead;
    const coming = orderedOn + (isSplit ? 29 : random.int(14, 45)) * DAY;
    let latest = coming;
    const lines = chosen.map((item, at): Line => {
      const budget = random.float(2_000, 40_000);
      const quantity = Math.max(
        at === 0 && (index === 0 || isSplit) ? 2 : 1,
        Math.min(
          random.int(40, 200),
          Math.round(budget / thousands(world, item)),
        ),
      );
      const deliveries: Delivery[] = [];
      if (isAhead || isCancelled) return { item, quantity, deliveries };
      const returned = coming + random.int(7, 21) * DAY;
      const isForced = at === 0 && index < 2;
      if (at === 0 && isSplit) {
        const part = Math.ceil(quantity / 2);
        deliveries.push(
          { day: coming, received: part, accepted: part },
          {
            day: now + 9 * DAY,
            received: quantity - part,
            accepted: quantity - part,
          },
        );
      } else if (isForced || random.bool(0.09)) {
        const bad =
          index === 1 || quantity === 1 || (!isForced && random.bool(0.3))
            ? quantity
            : random.int(1, Math.ceil(quantity * 0.3));
        deliveries.push(
          { day: coming, received: quantity, accepted: quantity - bad },
          { day: returned, received: bad, accepted: bad },
        );
      } else if (quantity > 1 && random.bool(0.15)) {
        const part = random.int(1, quantity - 1);
        latest = Math.max(latest, returned);
        deliveries.push(
          { day: coming, received: part, accepted: part },
          {
            day: returned,
            received: quantity - part,
            accepted: quantity - part,
          },
        );
      } else
        deliveries.push({
          day: coming,
          received: quantity,
          accepted: quantity,
        });
      return {
        item,
        quantity,
        // (What is to come after today has not come.)
        deliveries: deliveries.filter(({ day }) => day <= now),
      };
    });
    return {
      supplier,
      place: random.pick(spots).code,
      status: isAhead
        ? left === 2
          ? "approved"
          : "draft"
        : isCancelled
          ? "cancelled"
          : statusOf(lines),
      orderedOn,
      dueOn: dueFor(random, orderedOn, latest),
      lines,
    };
  });
}

/** An item's price in thousand won — the same in both languages. */
const thousands = (world: SampleWorld, item: SampleRow) =>
  world.items.find((one) => one.code === item.code)!.price;

/** The first days of the year's twelve months, and the day after the last. */
const monthsOf = (world: SampleWorld) => {
  const first = new Date(world.start);
  return Array.from({ length: 13 }, (_, index) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1),
  );
};

/** What the most ordered items need by month — what went out or was ordered, evened over the year. */
function demandRows(world: SampleWorld, placed: readonly Order[]): SampleRow[] {
  const random = world.stream("demand-plans");
  const months = monthsOf(world);
  const { stockDocs, stockLines } = inventoryRows(world);
  const issued = new Set(
    stockDocs!
      .filter((doc) => doc.kind === "out" && doc.status === "done")
      .map((doc) => doc.id),
  );
  const outOf = groupBy(
    stockLines!.filter((line) => issued.has(line.doc)),
    (line) => line.item,
  );
  const ordered = groupBy(
    placed.flatMap((order) =>
      order.lines.map((line) => ({ ...line, day: order.orderedOn })),
    ),
    (line) => line.item,
  );
  const id = numberer("DP");
  return (
    [...ordered.values()]
      .map((lines) => lines.filter((line) => line.day >= world.start))
      .filter((lines) => lines.length)
      .map((lines) => ({
        lines,
        need: Math.max(
          total(lines, (line) => line.quantity),
          total(
            outOf.get(lines[0]!.item.code) ?? [],
            (line) => line.quantity as number,
          ),
        ),
      }))
      // (What is needed every month comes first, then what is ordered most often.)
      .sort(
        (a, b) =>
          Number(b.need >= 12) - Number(a.need >= 12) ||
          b.lines.length - a.lines.length,
      )
      .slice(0, world.counts.plannedItems)
      .flatMap(({ lines, need }): SampleRow[] => {
        const { item } = lines[0]!;
        const shares = months.slice(1).map(() => random.float(0.7, 1.3));
        const whole = total(shares, (share) => share);
        let sum = 0;
        return shares.map((share, index) => {
          const before = Math.round((need * sum) / whole);
          sum += share;
          return {
            id: id(),
            item: item.code,
            month: isoDay(months[index]!).slice(0, 7),
            expected: Math.round((need * sum) / whole) - before,
            planned: total(
              lines.filter(
                (line) =>
                  line.day >= months[index]! && line.day < months[index + 1]!,
              ),
              (line) => line.quantity,
            ),
            unit: item.unit,
          };
        });
      })
  );
}

/** Each scored supplier's twelve months: what was due, what was checked, what was ordered. */
function scoreRows(
  world: SampleWorld,
  groups: readonly (readonly Order[])[],
): SampleRow[] {
  const months = monthsOf(world);
  const id = numberer("SS");
  const share = (part: number, whole: number) =>
    Math.round((part / whole) * 1000) / 10;
  return groups.flatMap((orders) =>
    months.slice(1).map((end, index): SampleRow => {
      const within = (day: number) => day >= months[index]! && day < end;
      // (An order due today or later is neither late nor on time yet.)
      const due = orders.filter(
        ({ dueOn }) => within(dueOn) && dueOn < world.now,
      );
      const onTime = due.filter(
        (order) =>
          order.status === "done" &&
          order.lines.every((line) =>
            line.deliveries.every(({ day }) => day <= order.dueOn),
          ),
      );
      const checks = orders.flatMap((order) =>
        order.lines.flatMap((line) =>
          line.deliveries.filter(({ day }) => within(day)),
        ),
      );
      const passed = checks.filter(
        ({ received, accepted }) => received === accepted,
      );
      return {
        id: id(),
        supplier: orders[0]!.supplier.code,
        month: isoDay(months[index]!).slice(0, 7),
        ...(due.length ? { onTime: share(onTime.length, due.length) } : {}),
        ...(checks.length
          ? { passRate: share(passed.length, checks.length) }
          : {}),
        ordered: total(
          orders.filter(({ orderedOn }) => within(orderedOn)),
          (order) =>
            total(
              order.lines,
              ({ quantity, item }) => quantity * (item.price as number),
            ),
        ),
      };
    }),
  );
}
