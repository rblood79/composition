/**
 * ADR-355 — the sales model's rows (breakdown §4.6). What was shipped is what left the shelves for a
 * customer in the inventory's year, whether or not that model is in the document: every such issue
 * was ordered before it. The other orders are of goods no shelf keeps, or not shipped yet. Before
 * many an order there was an opportunity; the rest of those are still open, or were lost.
 */
import type { SeededRandom } from "@composition/sample-data";
import { conceptRows } from "./conceptRows";
import type { SampleJobFamily } from "./industries/content";
import { COUNTRY_REGIONS } from "./industries/people";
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
import type { SampleRow, SampleRows, SampleText } from "./types";
import { DAY, type SampleWorld, type WorldPerson } from "./world";

/** 「korea-north」 — a region's code, the same in both languages. */
export const regionCode = (name: SampleText) =>
  name[0].toLowerCase().replaceAll(" ", "-");

const STAGES: readonly (readonly [
  code: string,
  name: SampleText,
  probability: number,
])[] = [
  ["lead", ["Lead", "발굴"], 10],
  ["contact", ["Contact", "상담"], 25],
  ["proposal", ["Proposal", "제안"], 50],
  ["talks", ["Negotiation", "협상"], 70],
  ["agreed", ["Verbal agreement", "구두 합의"], 90],
  ["won", ["Won", "수주"], 100],
];
const WON = STAGES.length - 1;

type OrderStatus = "received" | "confirmed" | "partial" | "done" | "cancelled";
interface Line {
  readonly item: SampleRow;
  readonly quantity: number;
  readonly shippedOn?: number;
  /** When it reached the customer. */
  readonly arrivedAt?: number;
}
interface Order {
  /** The issues that sent it. */
  readonly docs?: readonly unknown[];
  readonly customer: SampleRow;
  readonly status: OrderStatus;
  readonly orderedOn: number;
  readonly dueOn: number;
  readonly lines: readonly Line[];
}
interface Deal {
  readonly customer: SampleRow;
  readonly owner: WorldPerson;
  readonly status: "open" | "won" | "lost";
  readonly stage: number;
  readonly item: SampleRow;
  readonly quote: number;
  readonly probability: number;
  readonly createdOn: number;
  readonly closeOn: number;
  readonly order?: Order;
}

const ACTIVITY_NAMES = {
  call: ["Call", "전화"],
  visit: ["Visit", "방문"],
  mail: ["Mail", "메일"],
  demo: ["Demo", "시연"],
} as const satisfies Record<string, SampleText>;
type ActivityKind = keyof typeof ACTIVITY_NAMES;
/** Minutes. */
const LENGTHS: Record<ActivityKind, readonly number[]> = {
  call: [30],
  mail: [30],
  visit: [60, 120],
  demo: [90, 120],
};
const RESULTS: Record<ActivityKind, readonly SampleText[]> = {
  call: [
    ["Agreed on the next date", "다음 일정 합의"],
    ["To call again next week", "다음 주 재통화"],
  ],
  mail: [
    ["Sent the specification", "사양서 보냄"],
    ["Sent the material they asked for", "요청 자료 보냄"],
  ],
  visit: [
    ["Went through the requirements", "요구 사항 확인"],
    ["Talked over the delivery date", "납기 협의"],
  ],
  demo: [
    ["Good response from the site", "현장 반응 좋음"],
    ["To add what was asked for", "추가 요구 반영 예정"],
  ],
};
/** Only of an opportunity that got that far (the proposal). */
const QUOTED: SampleText = ["Sent the quote", "견적서 보냄"];
const INQUIRY_NAMES: Record<string, readonly SampleText[]> = {
  ask: [
    ["Lead time of {item}", "{item} 납기 문의"],
    ["Specification of {item}", "{item} 사양 문의"],
  ],
  service: [
    ["{item}: how to fit it", "{item} 설치 지원 요청"],
    ["{item}: noise in use", "{item} 사용 중 소음"],
  ],
  claim: [
    ["{item}: damaged on arrival", "{item} 도착 때 파손"],
    ["{item}: out of tolerance", "{item} 치수 불량"],
  ],
};
/** Of goods it did not make: neither their noise nor their size is its own. */
const GOODS_INQUIRY_NAMES: Record<string, readonly SampleText[]> = {
  ...INQUIRY_NAMES,
  service: [
    INQUIRY_NAMES.service![0]!,
    ["{item}: does not work as it should", "{item} 사용 중 이상"],
  ],
  claim: [
    INQUIRY_NAMES.claim![0]!,
    ["{item}: not what was ordered", "{item} 주문과 다른 상품 도착"],
  ],
};

const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};
const amountOf = (lines: readonly Line[]) =>
  lines.reduce(
    (sum, { item, quantity }) => sum + quantity * (item.price as number),
    0,
  );

/** A world without customers has no sales (`SALES.industries`). */
export const sampleHasCustomers = (world: SampleWorld) =>
  world.content.partners.kinds.some(({ kind }) => kind === "customer");

export const salesRows = oncePerWorld(makeSalesRows);

function makeSalesRows(world: SampleWorld): SampleRows {
  const { counts, now, start } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const shared = conceptRows(world);
  const customers = shared.partners!.filter((row) => row.kind === "customer");
  const pickOwner = ownersOf(world);
  const orders = ordersOf(world, customers);

  // ── the opportunities, and whose each order is
  const random = world.stream("sales-deals");
  const ownerOf = new Map<Order, WorldPerson>();
  const deals: Deal[] = [];
  const quoteOf = (amount: number) => {
    const step = world.input.locale === "ko" ? 10_000 : 10;
    return Math.max(step, Math.round(amount / step) * step);
  };
  const wins = new Set(
    random.sample(
      orders.filter((order) => order.status !== "cancelled"),
      Math.min(
        Math.round(counts.opportunities * 0.4),
        Math.round(orders.length * 0.65),
      ),
    ),
  );
  for (const order of orders) {
    const createdOn = order.orderedOn - random.int(15, 90) * DAY;
    const isWin = wins.has(order);
    const owner = pickOwner(
      random,
      order.customer,
      isWin ? [createdOn, order.orderedOn] : [order.orderedOn],
    );
    ownerOf.set(order, owner);
    if (isWin)
      deals.push({
        customer: order.customer,
        owner,
        status: "won",
        stage: WON,
        item: order.lines[0]!.item,
        // (Half were ordered as quoted, the rest a little under it.)
        quote: random.bool(0.5)
          ? amountOf(order.lines)
          : quoteOf(amountOf(order.lines) * random.float(1.01, 1.08)),
        probability: 100,
        createdOn,
        closeOn: order.orderedOn,
        order,
      });
  }
  const goods = goodsOf(world);
  const rest = counts.opportunities - deals.length;
  const openTotal = Math.round(rest * 0.45);
  const late = Math.max(1, Math.round(openTotal * 0.06));
  for (let index = 0; index < rest; index += 1) {
    const isOpen = index < openTotal;
    const customer = random.pick(customers);
    const lines = likeOne(random, orders);
    // (The further on, the fewer.)
    const stage = random.weighted(
      [6, 5, 4, 3, isOpen ? 2 : 1].map((weight, value) => ({ value, weight })),
    );
    const createdOn = isOpen
      ? now - random.int(index < late ? 40 : stage * 8, 120 + stage * 25) * DAY
      : start + random.int(-20, Math.round((now - start) / DAY) - 30) * DAY;
    const closeOn = isOpen
      ? index < late
        ? now - random.int(2, 20) * DAY
        : now + random.int(5, 90) * DAY
      : Math.min(now - DAY, createdOn + random.int(20, 100) * DAY);
    const base = STAGES[stage]![2];
    deals.push({
      customer,
      owner: pickOwner(random, customer, [createdOn]),
      status: isOpen ? "open" : "lost",
      stage,
      item: lines[0]!.item,
      quote: quoteOf(amountOf(lines)),
      probability: isOpen ? base + random.int(-1, 1) * 5 : 0,
      createdOn,
      closeOn,
    });
  }
  deals.sort((a, b) => a.createdOn - b.createdOn);
  orders.sort((a, b) => a.orderedOn - b.orderedOn);

  const contactsOf = new Map<unknown, SampleRow[]>();
  for (const row of shared.partnerContacts!)
    pushTo(contactsOf, row.partner, row);
  const dealId = numberer("OP");
  const ids = new Map<Deal | Order, string>();
  const opportunities = deals.map((deal): SampleRow => {
    const id = dealId();
    ids.set(deal, id);
    if (deal.order) ids.set(deal.order, id);
    const [customer, item] = [deal.customer.name, deal.item.name];
    return {
      id,
      name: say([`${customer} · ${item} supply`, `${customer} · ${item} 공급`]),
      customer: deal.customer.code,
      contact: random.pick(contactsOf.get(deal.customer.code)!).id,
      owner: deal.owner.id,
      stage: STAGES[deal.stage]![0],
      status: deal.status,
      quote: deal.quote,
      probability: deal.probability,
      createdOn: isoDay(deal.createdOn),
      closeOn: isoDay(deal.closeOn),
      ...(deal.status === "lost"
        ? {
            lostReason: random.pick([
              "price",
              "time",
              "spec",
              "rival",
              "dropped",
            ]),
          }
        : {}),
    };
  });

  const orderId = numberer("SO");
  const lineId = numberer("SI");
  const salesLines: SampleRow[] = [];
  const salesOrders = orders.map((order): SampleRow => {
    const id = orderId();
    for (const doc of order.docs ?? [])
      noteSource(world, "stockDocs.salesOrder", doc, id);
    for (const { item, quantity, shippedOn } of order.lines)
      salesLines.push({
        id: lineId(),
        order: id,
        item: item.code,
        quantity,
        unit: item.unit,
        price: item.price,
        shipped: shippedOn === undefined ? 0 : quantity,
        ...(shippedOn !== undefined ? { shippedOn: isoDay(shippedOn) } : {}),
      });
    return {
      id,
      ...(ids.has(order) ? { opportunity: ids.get(order) } : {}),
      customer: order.customer.code,
      owner: ownerOf.get(order)!.id,
      status: order.status,
      region: regionOf(world, order.customer),
      start: isoDay(order.orderedOn),
      end: isoDay(order.dueOn),
      amount: amountOf(order.lines),
    };
  });

  return {
    salesStages: STAGES.map(([code, name, probability], order) => ({
      code,
      name: say(name),
      order: order + 1,
      probability,
      reached: deals.filter((deal) => deal.stage >= order).length,
    })),
    opportunities,
    activities: activityRows(world, deals, ids, opportunities, say),
    salesOrders,
    salesLines,
    inquiries: inquiryRows(world, customers, orders, goods, pickOwner, say),
    monthlySales: monthlyRows(world, orders, ownerOf, deals),
  };
}

/** The code of the region a customer is in — the shared table has its name. */
const regionOf = (world: SampleWorld, customer: SampleRow) =>
  regionCode(
    COUNTRY_REGIONS[String(customer.country)]!.find(
      ({ name }) =>
        name[world.input.locale === "ko" ? 1 : 0] === customer.region,
    )!.name,
  );

/**
 * Who looks after a customer (`partners.owner`), when they were here and at work on those days — or
 * someone else in sales, or of the office where no one is.
 */
function ownersOf(world: SampleWorld) {
  const active = world.people.filter((person) => person.status === "active");
  const byId = new Map(active.map((person) => [person.id, person]));
  return (
    random: SeededRandom,
    customer: SampleRow,
    days: readonly number[],
    families: readonly SampleJobFamily[] = ["sales", "admin"],
  ) => {
    const isFree = (person: WorldPerson) =>
      days.every(
        (day) => person.hiredOn <= day && !world.isAbsent(person, day),
      );
    const own = byId.get(customer.owner as string);
    if (own && own.jobFamily === families[0] && isFree(own)) return own;
    const free = active.filter(isFree);
    const group = families
      .map((family) => free.filter((person) => person.jobFamily === family))
      .find((list) => list.length);
    return random.pick(group ?? free);
  };
}

/** What the organization sells, its products first. */
const goodsOf = (world: SampleWorld) => {
  const models = new Set<unknown>(
    world.content.products.map((product) => product.model),
  );
  return conceptRows(world).items!.filter(
    (row) => models.has(row.model) && row.active,
  );
};
/** Some goods, a few dear ones or many cheap ones. */
const basketOf = (random: SeededRandom, goods: readonly SampleRow[]): Line[] =>
  random
    .sample(goods, Math.min(goods.length, random.int(1, 4)))
    .map((item) => ({
      item,
      quantity:
        item.kind === "product"
          ? random.int(2, 20)
          : item.kind === "assembly"
            ? random.int(5, 40)
            : random.int(20, 200),
    }));

/** What one of these orders was of, a little more or less of each. */
const likeOne = (random: SeededRandom, orders: readonly Order[]): Line[] =>
  random.pick(orders).lines.map(({ item, quantity }) => ({
    item,
    quantity: Math.max(1, Math.round(quantity * random.float(0.7, 1.3))),
  }));

function ordersOf(
  world: SampleWorld,
  customers: readonly SampleRow[],
): Order[] {
  const { counts, now, start } = world;
  const random = world.stream("sales-orders");
  const shared = conceptRows(world);
  const items = new Map(shared.items!.map((row) => [row.code, row]));
  const partners = new Map(customers.map((row) => [row.code, row]));
  const { stock, stockDocs, stockLines, shipments } = inventoryRows(world);
  const received = new Map(
    shipments!.flatMap((row) =>
      row.receivedAt ? [[row.doc, Date.parse(`${row.receivedAt}Z`)]] : [],
    ),
  );
  const linesOf = new Map<unknown, SampleRow[]>();
  for (const line of stockLines!) pushTo(linesOf, line.doc, line);
  const since = (customer: SampleRow) => dayAt(customer.firstDealOn);
  const dueFor = (orderedOn: number, coming: number) =>
    Math.max(
      orderedOn + 3 * DAY,
      coming + (random.bool(0.8) ? random.int(0, 9) : -random.int(1, 7)) * DAY,
    );

  // ── what left the shelves: issues to one customer that follow each other were now and then one order
  const issues = new Map<unknown, SampleRow[]>();
  for (const doc of stockDocs!)
    if (doc.kind === "out" && partners.has(doc.partner))
      pushTo(issues, doc.partner, doc);
  const orders: Order[] = [];
  for (const [code, docs] of issues)
    for (let index = 0; index < docs.length; index += 1) {
      const customer = partners.get(code)!;
      const doc = docs[index]!;
      const next = docs[index + 1];
      const own = linesOf.get(doc.id)!;
      const together = [doc];
      if (
        next &&
        doc.status === "done" &&
        next.status !== "cancelled" &&
        dayAt(next.date) - dayAt(doc.date) <= 40 * DAY &&
        // (A line is shipped at once: no item is in both.)
        !linesOf
          .get(next.id)!
          .some((line) => own.some((one) => one.item === line.item)) &&
        random.bool(0.7)
      ) {
        together.push(next);
        index += 1;
      }
      const lines = together.flatMap((one) =>
        linesOf.get(one.id)!.map((line): Line => ({
          item: items.get(line.item)!,
          quantity: line.quantity as number,
          ...(one.status === "done"
            ? {
                shippedOn: dayAt(one.date),
                arrivedAt: received.get(one.id) ?? dayAt(one.date),
              }
            : {}),
        })),
      );
      const last = together.at(-1)!;
      const orderedOn = Math.max(
        since(customer),
        dayAt(doc.date) - random.int(6, 30) * DAY,
      );
      const isWaiting = last.status !== "done" && last.status !== "cancelled";
      orders.push({
        docs: together.map((one) => one.id),
        customer,
        status:
          last.status === "cancelled"
            ? "cancelled"
            : !isWaiting
              ? "done"
              : together.length > 1
                ? "partial"
                : "confirmed",
        orderedOn,
        dueOn: isWaiting
          ? Math.max(orderedOn + 3 * DAY, now + random.int(-3, 14) * DAY)
          : dueFor(orderedOn, dayAt(last.date)),
        lines,
      });
    }

  // Of the last ones sent, some have a line that is still to follow.
  const lastSent = orders
    .filter((order) => order.status === "done")
    .sort((a, b) => b.lines[0]!.shippedOn! - a.lines[0]!.shippedOn!)
    .slice(0, Math.max(1, Math.round(orders.length / 25)));
  for (const order of lastSent) {
    const more = random
      .shuffle(orders.flatMap(({ lines }) => lines))
      .find(({ item }) => order.lines.every((line) => line.item !== item));
    // (A small world may have sent all it keeps in that one.)
    if (!more) continue;
    orders[orders.indexOf(order)] = {
      ...order,
      status: "partial",
      dueOn: Math.max(order.dueOn, now + random.int(2, 15) * DAY),
      lines: [...order.lines, { item: more.item, quantity: more.quantity }],
    };
  }

  // ── goods no shelf keeps, shipped as they are made; and what came in these weeks
  const kept = new Set([...stock!, ...stockLines!].map((row) => row.item));
  const goods = goodsOf(world);
  const direct = goods.filter((item) => !kept.has(item.code));
  // (What is new is of the size of what came before it.)
  const past = orders.filter((order) => order.status === "done");
  const left = Math.max(3, counts.salesOrders - orders.length);
  const newer = Math.min(
    left,
    Math.max(2, Math.round(counts.salesOrders / 14)),
  );
  const days = Math.round((now - start) / DAY);
  for (let index = 0; index < left; index += 1) {
    const isNew = index < newer || !direct.length;
    if (isNew && index >= newer) break;
    const isReceived = isNew && index % 2 === 0;
    const orderedOn = isNew
      ? now - (isReceived ? random.int(0, 6) : random.int(5, 20)) * DAY
      : start + random.int(-10, days - 25) * DAY;
    const known = customers.filter((row) => since(row) <= orderedOn);
    if (!known.length) continue;
    const isCancelled = !isNew && random.bool(0.06);
    const coming = orderedOn + random.int(8, 30) * DAY;
    const lines = (
      isNew ? likeOne(random, past) : basketOf(random, direct)
    ).map((line) =>
      isNew || isCancelled || coming >= now
        ? line
        : { ...line, shippedOn: coming, arrivedAt: coming },
    );
    orders.push({
      customer: random.pick(known),
      status: isReceived
        ? "received"
        : isCancelled
          ? "cancelled"
          : lines[0]!.shippedOn !== undefined
            ? "done"
            : "confirmed",
      orderedOn,
      dueOn: isNew
        ? orderedOn + random.int(21, 60) * DAY
        : dueFor(orderedOn, coming),
      lines,
    });
  }
  return orders;
}

function activityRows(
  world: SampleWorld,
  deals: readonly Deal[],
  ids: ReadonlyMap<Deal | Order, string>,
  opportunities: readonly SampleRow[],
  say: (value: SampleText) => string,
): SampleRow[] {
  const { counts, now } = world;
  const random = world.stream("sales-activities");
  const made: { readonly at: number; readonly row: SampleRow }[] = [];
  /** The half hours someone is taken, so that no one is at two places. */
  const taken = new Map<WorldPerson, Set<number>>();
  const HALF = HOUR / 2;
  const add = (deal: Deal, index: number) => {
    const { owner } = deal;
    const from = deal.createdOn + DAY;
    // (To the day before it closed; of an open one, also the weeks ahead.)
    const to = Math.min(deal.closeOn - DAY, now + 14 * DAY);
    if (to < from) return;
    const kind = random.weighted<ActivityKind>([
      { value: "call", weight: 4 },
      { value: "mail", weight: 3 },
      { value: "visit", weight: 3 },
      { value: "demo", weight: deal.stage >= 2 ? 2 : 0 },
    ]);
    const length = (random.pick(LENGTHS[kind]) * HOUR) / 60;
    const held = taken.get(owner) ?? new Set<number>();
    taken.set(owner, held);
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const day = from + random.int(0, Math.round((to - from) / DAY)) * DAY;
      const at = day + random.int(18, 32) * HALF;
      const slots = Array.from(
        { length: length / HALF },
        (_, slot) => at + slot * HALF,
      );
      if (world.isAbsent(owner, day) || slots.some((slot) => held.has(slot)))
        continue;
      for (const slot of slots) held.add(slot);
      made.push({
        at,
        row: {
          title: `${say(ACTIVITY_NAMES[kind])} · ${String(opportunities[index]!.name)}`,
          opportunity: ids.get(deal),
          owner: owner.id,
          kind,
          start: isoTime(at),
          end: isoTime(at + length),
          allDay: false,
          ...(day < now
            ? {
                result: say(
                  random.pick([
                    ...RESULTS[kind],
                    ...(kind === "mail" && deal.stage >= 2 ? [QUOTED] : []),
                  ]),
                ),
              }
            : {}),
        },
      });
      return;
    }
  };
  // Round the opportunities, those still open and those won more often.
  const turn = deals.flatMap((deal, index) =>
    Array.from({ length: deal.status === "lost" ? 1 : 2 }, () => index),
  );
  for (const [index, deal] of deals.entries())
    if (made.length < counts.activities) add(deal, index);
  for (let round = 0; round < counts.activities * 2; round += 1) {
    if (made.length >= counts.activities) break;
    const index = random.pick(turn);
    add(deals[index]!, index);
  }
  const id = numberer("AC");
  return made
    .sort((a, b) => a.at - b.at)
    .map(({ row }) => ({ id: id(), ...row }));
}

function inquiryRows(
  world: SampleWorld,
  customers: readonly SampleRow[],
  orders: readonly Order[],
  goods: readonly SampleRow[],
  pickOwner: ReturnType<typeof ownersOf>,
  say: (value: SampleText) => string,
): SampleRow[] {
  const { counts, now, start } = world;
  const random = world.stream("sales-inquiries");
  const TARGETS = { high: 24, mid: 48, low: 96 } as const;
  /** What reached each customer, and when. */
  const sent = orders.flatMap(({ customer, lines }) =>
    lines.flatMap(({ item, arrivedAt }) =>
      arrivedAt === undefined ? [] : [{ customer, item, arrivedAt }],
    ),
  );
  /** The last day each customer asked the same of an item. */
  const asked = new Map<string, number[]>();
  const isNew = (
    customer: SampleRow,
    item: SampleRow,
    about: string,
    day: number,
  ) =>
    !(asked.get(`${customer.code} ${item.code} ${about}`) ?? []).some(
      (other) => Math.abs(other - day) < 61 * DAY,
    );
  const span = Math.round((now - start) / DAY);
  const openTotal = Math.max(2, Math.round(counts.inquiries * 0.12));
  const made = Array.from({ length: counts.inquiries }, (_, index) => {
    const isOpen = index < openTotal;
    const day = isOpen
      ? now - random.int(1, 6) * DAY
      : start + random.int(0, span - 14) * DAY;
    // (A claim is made within two weeks of the arrival, help is asked for within half a year.)
    const since = (days: number, about: string) =>
      sent.filter(
        ({ customer, item, arrivedAt }) =>
          arrivedAt < day &&
          arrivedAt > day - days * DAY &&
          isNew(customer, item, about, day),
      );
    const pools = {
      ask: [],
      service: since(180, "service"),
      claim: since(14, "claim"),
    };
    const kind = random.weighted<keyof typeof pools>([
      { value: "ask", weight: 4 },
      ...(pools.service.length
        ? [{ value: "service" as const, weight: 3 }]
        : []),
      ...(pools.claim.length ? [{ value: "claim" as const, weight: 2 }] : []),
    ]);
    const known = customers.filter((row) => dayAt(row.firstDealOn) <= day);
    const askOf = () => {
      const customer = random.pick(known.length ? known : customers);
      const fresh = goods.filter((item) => isNew(customer, item, "ask", day));
      return { customer, item: random.pick(fresh.length ? fresh : goods) };
    };
    const { customer, item } =
      kind === "ask" ? askOf() : random.pick(pools[kind]);
    pushTo(asked, `${customer.code} ${item.code} ${kind}`, day);
    const priority = random.weighted<keyof typeof TARGETS>(
      kind === "claim"
        ? [
            { value: "high", weight: 3 },
            { value: "mid", weight: 2 },
          ]
        : [
            { value: "low", weight: 3 },
            { value: "mid", weight: 5 },
            { value: "high", weight: 1 },
          ],
    );
    const target = TARGETS[priority];
    const isQuick = kind === "ask";
    // (What takes hours to put right came in the morning.)
    const openedAt = day + random.int(18, isQuick ? 34 : 26) * (HOUR / 2);
    // (Within the target, or — the first one and one in seven — past it; answered in the daytime.)
    const isLate = index === openTotal || random.bool(0.15);
    const whole = target / 24;
    const later = isLate
      ? whole + random.int(1, 3)
      : random.int(0, Math.max(0, whole - 1));
    const closedAt =
      later === 0
        ? openedAt +
          (isQuick ? random.int(1, 4) : random.int(5, 10)) * (HOUR / 2)
        : day + later * DAY + random.int(18, 34) * (HOUR / 2);
    const closedOn = Math.floor(closedAt / DAY) * DAY;
    const owner = pickOwner(
      random,
      customer,
      isOpen ? [day] : [day, closedOn],
      isQuick ? ["sales", "admin"] : ["quality", "sales", "admin"],
    );
    // (Only what turns makes a noise.)
    const names = (
      item.system === "goods" ? GOODS_INQUIRY_NAMES : INQUIRY_NAMES
    )[kind]!;
    const [en, ko] =
      kind === "service" && item.kind !== "product" && item.kind !== "assembly"
        ? names[0]!
        : random.pick(names);
    const title = say([
      en.replace("{item}", String(item.name)),
      ko.replace("{item}", String(item.name)),
    ]);
    return {
      at: openedAt,
      row: {
        title,
        customer: customer.code,
        owner: owner.id,
        kind,
        item: item.code,
        priority,
        status: isOpen ? (index % 2 ? "open" : "active") : "done",
        openedAt: isoTime(openedAt),
        ...(isOpen
          ? {}
          : {
              closedAt: isoTime(closedAt),
              hours: (closedAt - openedAt) / HOUR,
            }),
        target,
      },
    };
  });
  const id = numberer("IQ");
  return made
    .sort((a, b) => a.at - b.at)
    .map(({ row }): SampleRow => ({ id: id(), ...row }));
}

/** The twelve months of everyone who has an order or an opportunity. */
function monthlyRows(
  world: SampleWorld,
  orders: readonly Order[],
  ownerOf: ReadonlyMap<Order, WorldPerson>,
  deals: readonly Deal[],
): SampleRow[] {
  const random = world.stream("sales-targets");
  const first = new Date(world.start);
  const months = Array.from({ length: 13 }, (_, index) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1),
  );
  const owners = [
    ...new Set([...ownerOf.values(), ...deals.map((deal) => deal.owner)]),
  ].sort((a, b) => a.id.localeCompare(b.id));
  const step = world.input.locale === "ko" ? 100_000 : 100;
  const id = numberer("MS");
  const usual = new Map(
    owners.map((owner) => {
      const own = orders.filter(
        (order) =>
          ownerOf.get(order) === owner &&
          order.status !== "cancelled" &&
          order.orderedOn >= world.start,
      );
      return [
        owner,
        own.reduce((sum, order) => sum + amountOf(order.lines), 0) /
          months.slice(1).filter((end) => owner.hiredOn < end).length,
      ];
    }),
  );
  const team =
    [...usual.values()].reduce((sum, value) => sum + value, 0) / owners.length;
  return months.slice(1).flatMap((end, index) =>
    // (From the month each came.)
    owners
      .filter((owner) => owner.hiredOn < end)
      .map((owner): SampleRow => {
        const within = (day: number | undefined) =>
          day !== undefined && day >= months[index]! && day < end;
        const own = orders.filter(
          (order) =>
            ownerOf.get(order) === owner && order.status !== "cancelled",
        );
        return {
          id: id(),
          month: isoDay(months[index]!).slice(0, 7),
          owner: owner.id,
          // (Between what the team does in a month and what this one does.)
          target:
            Math.max(
              1,
              Math.round(
                (((usual.get(owner)! + team) / 2) * random.float(0.9, 1.2)) /
                  step,
              ),
            ) * step,
          ordered: own
            .filter((order) => within(order.orderedOn))
            .reduce((sum, order) => sum + amountOf(order.lines), 0),
          shipped: amountOf(
            own.flatMap((order) =>
              order.lines.filter((line) => within(line.shippedOn)),
            ),
          ),
          newDeals: deals.filter(
            (deal) => deal.owner === owner && within(deal.createdOn),
          ).length,
        };
      }),
  );
}
