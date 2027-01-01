/**
 * ADR-355 — the inventory model's rows (breakdown §4.2): one run through the year. The shelves are
 * filled just before it, then receipts, issues, transfers and stock counts change them day by day;
 * the stock, the lots and the monthly amounts are what is left of that, never drawn on their own.
 */
import type { SeededRandom } from "@composition/sample-data";
import { conceptRows, moneyOf } from "./conceptRows";
import { COUNTRY_REGIONS } from "./industries/people";
import { operationRows } from "./operationRows";
import {
  dayAt,
  HOUR,
  isoDay,
  isoTime,
  numberer,
  oncePerWorld,
} from "./rowText";
import type { SampleRow, SampleRows, SampleText } from "./types";
import {
  DAY,
  type SampleWorld,
  type WorldItem,
  type WorldLocation,
  type WorldPerson,
} from "./world";

type Kind = "in" | "out" | "move";
type DocStatus = "draft" | "approved" | "active" | "done" | "cancelled";
interface Lot {
  readonly place: Place;
  readonly receivedOn: number;
  readonly madeOn: number;
  readonly expiresOn?: number;
  readonly received: number;
  left: number;
}
/** An item at a storage spot. */
interface Place {
  readonly spot: WorldLocation;
  readonly item: WorldItem;
  /** Who it is bought from; none = the organization makes it. */
  readonly supplier?: string;
  /** Kept by lot: its stock is what its lots have left. */
  readonly byLot: boolean;
  /** Its lots go out of date. */
  readonly expires: boolean;
  /** Whether the organization sells it. */
  readonly sold: boolean;
  readonly safety: number;
  readonly capacity: number;
  /** Not there before the year: a receipt or a transfer brings the first. */
  readonly later: boolean;
  held: number;
  opened: boolean;
  /** Run down to its safety stock and waiting for a receipt: nothing more happens to it. */
  low: boolean;
  /** Promised to issues that are not done. */
  reserved: number;
  readonly lots: Lot[];
}
interface Line {
  readonly place: Place;
  /** A transfer's other end. */
  readonly to?: Place;
  readonly quantity: number;
  readonly lot?: Lot;
}
interface Doc {
  readonly kind: Kind;
  readonly status: DocStatus;
  readonly day: number;
  readonly lines: readonly Line[];
  readonly partner?: SampleRow;
  readonly owner: WorldPerson;
  readonly registeredAt: number;
}

/** What is kept by lot, and of that what goes out of date. */
const NOT_BY_LOT = /tool|safety|packing|electric/;
const EXPIRES = /fluid|seal|resin|filter/;

/**
 * The shortest way over the globe: its kilometres, the point a share of the way along it, and the
 * direction from there to the goal (0 = north).
 */
function way(from: Point, to: Point, share: number) {
  const rad = Math.PI / 180;
  const vector = ({ latitude, longitude }: Point) => [
    Math.cos(latitude * rad) * Math.cos(longitude * rad),
    Math.cos(latitude * rad) * Math.sin(longitude * rad),
    Math.sin(latitude * rad),
  ];
  const [a, b] = [vector(from), vector(to)];
  const angle = Math.acos(
    Math.min(1, a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!),
  );
  const [x, y, z] = a.map(
    (value, index) =>
      (Math.sin((1 - share) * angle) * value +
        Math.sin(share * angle) * b[index]!) /
      Math.sin(angle),
  ) as [number, number, number];
  const round = (value: number) => Math.round(value * 10_000) / 10_000;
  const here = {
    latitude: round(Math.atan2(z, Math.hypot(x, y)) / rad),
    longitude: round(Math.atan2(y, x) / rad),
  };
  const [lat, goal] = [here.latitude * rad, to.latitude * rad];
  const turn = (to.longitude - here.longitude) * rad;
  const heading = Math.atan2(
    Math.sin(turn) * Math.cos(goal),
    Math.cos(lat) * Math.sin(goal) -
      Math.sin(lat) * Math.cos(goal) * Math.cos(turn),
  );
  return {
    distance: 6371 * angle,
    ...here,
    heading: Math.round(heading / rad + 360) % 360,
  };
}
interface Point {
  readonly latitude: number;
  readonly longitude: number;
}

/** What purchasing received is what came in here. */
export const inventoryRows = oncePerWorld(makeInventoryRows);

function makeInventoryRows(world: SampleWorld): SampleRows {
  const { content, counts, now, start } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const money = moneyOf(world);
  const shared = conceptRows(world);
  const itemRows = new Map(shared.items!.map((row) => [row.code, row]));
  const partnerRows = new Map(shared.partners!.map((row) => [row.code, row]));
  const priceOf = (item: WorldItem) => itemRows.get(item.code)!.price as number;
  const days = Math.round((now - start) / DAY);

  // ── who works with it, and with whom
  const active = world.people.filter((person) => person.status === "active");
  const staff = (["logistics", "purchasing", "maintenance"] as const)
    .map((family) => active.filter((person) => person.jobFamily === family))
    .find((group) => group.length > 1)!;
  const heads = world.orgs.map((org) => org.head!);
  /** Someone in post and at work on that day; for what is still open, from then to today. */
  const pickPerson = (
    random: SeededRandom,
    people: readonly WorldPerson[],
    day: number,
    open = false,
    until = day,
  ) => {
    const isFree = (person: WorldPerson) =>
      person.hiredOn <= day &&
      !world.isAbsent(person, day, open ? Math.max(day, now) : until);
    const free = people.filter(isFree);
    const others = free.length ? free : active.filter(isFree);
    return random.pick(others);
  };
  /** The partners of a kind already dealt with by that day. */
  const dealtWith = (kind: string, day: number) =>
    shared.partners!.filter(
      (row) => row.kind === kind && dayAt(row.firstDealOn) <= day,
    );

  const places = makePlaces(world, itemRows);
  const siblings = new Map<WorldItem, Place[]>();
  for (const place of places)
    siblings.set(place.item, [...(siblings.get(place.item) ?? []), place]);

  // ── the documents
  const random = world.stream("stock-docs");
  const docs: Doc[] = [];
  const lots: Lot[] = [];
  /** The site being counted: nothing comes or goes until the count is closed. */
  let counting: number | undefined;
  let lineTotal = 0;
  let shortLived = 0;

  const usable = (place: Place, day: number) =>
    place.lots.filter(
      (lot) =>
        lot.left > 0 && (lot.expiresOn === undefined || lot.expiresOn > day),
    );
  /** What can go out and leave the shelf above its safety stock. */
  const spare = (place: Place, day: number) => {
    const free = place.held - place.reserved - place.safety - 1;
    return place.byLot
      ? Math.min(
          free,
          usable(place, day).reduce((sum, lot) => sum + lot.left, 0),
        )
      : free;
  };
  const isOpen = (place: Place) => !place.low && place.spot.site !== counting;
  const room = (place: Place) => place.capacity - place.held;

  const receive = (place: Place, quantity: number) => {
    place.held += quantity;
    place.opened = true;
  };
  const write = (
    kind: Kind,
    status: DocStatus,
    day: number,
    lines: readonly Line[],
    partner?: SampleRow,
  ) => {
    lineTotal += lines.length;
    docs.push({
      kind,
      status,
      day,
      lines,
      partner,
      owner: pickPerson(
        random,
        staff,
        // (From the day it may have been registered.)
        day - 2 * DAY,
        status !== "done" && status !== "cancelled",
        day,
      ),
      registeredAt:
        day - random.int(1, 2) * DAY + random.int(18, 35) * (HOUR / 2),
    });
  };

  const receipt = (
    status: DocStatus,
    day: number,
    chosen: readonly Place[],
    quantityOf: (place: Place) => number,
    partner?: SampleRow,
  ) => {
    write(
      "in",
      status,
      day,
      chosen.map((place): Line => {
        const quantity = quantityOf(place);
        if (status !== "done") return { place, quantity };
        receive(place, quantity);
        if (!place.byLot) return { place, quantity };
        // (Now and then one that does not keep long.)
        const isShort = place.expires && (shortLived += 1) % 8 === 1;
        const madeOn = day - random.int(10, isShort ? 40 : 120) * DAY;
        const lot: Lot = {
          place,
          receivedOn: day,
          madeOn,
          ...(place.expires
            ? {
                expiresOn:
                  madeOn +
                  (isShort ? random.int(200, 330) : random.int(400, 1100)) *
                    DAY,
              }
            : {}),
          received: quantity,
          left: quantity,
        };
        lots.push(lot);
        place.lots.push(lot);
        return { place, quantity, lot };
      }),
      partner,
    );
  };

  // The shelves as the year begins: what was there is written in over the ten days before it, a spot
  // at a time and from no one.
  const bySpot = new Map<WorldLocation, Place[]>();
  for (const place of places)
    if (!place.later)
      bySpot.set(place.spot, [...(bySpot.get(place.spot) ?? []), place]);
  for (const list of bySpot.values())
    for (let from = 0; from < list.length; from += 12)
      receipt(
        "done",
        start - random.int(1, 10) * DAY,
        // (What is kept by lot came in two.)
        list
          .slice(from, from + 12)
          .flatMap((place) => (place.byLot ? [place, place] : [place])),
        (place) =>
          Math.round(
            (Math.max(place.safety, 4) * random.float(2.4, 4.6)) /
              (place.byLot ? 2 : 1),
          ),
      );
  const rest = counts.stockDocs - docs.length;
  const mostLines = Math.max(
    1,
    Math.round((2 * (counts.stockLines - lineTotal)) / rest - 1),
  );

  /** How many lines the next document may have: one is kept for each still to come. */
  const roomForLines = () =>
    Math.min(
      mostLines,
      Math.max(
        1,
        counts.stockLines - lineTotal - (counts.stockDocs - docs.length - 1),
      ),
    );
  /** The candidates at the spot of one of them, as many as a document has lines. */
  let turn = 0;
  const atOneSpot = (
    candidates: readonly Place[],
    together: (a: Place, b: Place) => boolean = () => true,
  ) => {
    // (The sites take turns: none is idle for months.)
    const site = (turn += 1) % counts.sites;
    const here = candidates.filter((place) => place.spot.site === site);
    const one = random.pick(here.length ? here : candidates);
    return random.sample(
      candidates.filter(
        (place) => place.spot === one.spot && together(one, place),
      ),
      random.int(1, roomForLines()),
    );
  };
  let drained = 0;
  const sellsOn = places.some((place) => place.sold && !place.safety);
  const lay = (
    kind: Kind,
    status: DocStatus,
    day: number,
    late = false,
  ): boolean => {
    const done = status === "done";
    if (kind === "in") {
      // (What is still on order is first of all what has run low.)
      const low = done
        ? []
        : places.filter((place) => place.low && place.spot.site !== counting);
      const candidates = low.length
        ? low
        : places.filter((place) => isOpen(place) && room(place) > 0);
      if (!candidates.length) return false;
      const lowest = candidates.filter(
        (place) => place.held < place.capacity * 0.4,
      );
      // (One receipt is from one supplier — or from the organization's own shop.)
      const chosen = atOneSpot(
        lowest.length ? lowest : candidates,
        (a, b) => a.supplier === b.supplier,
      );
      receipt(
        status,
        day,
        chosen,
        (place) =>
          Math.min(
            Math.max(1, room(place)),
            Math.max(
              1,
              Math.round(Math.max(place.safety, 4) * random.float(0.8, 2)),
            ),
          ),
        partnerRows.get(chosen[0]!.supplier),
      );
      return true;
    }
    if (kind === "move") {
      const other = (place: Place) =>
        siblings
          .get(place.item)!
          .find(
            (item) =>
              item.spot.site !== place.spot.site &&
              isOpen(item) &&
              room(item) > 0,
          );
      const candidates = places.filter(
        (place) =>
          !place.byLot &&
          isOpen(place) &&
          spare(place, day) > 0 &&
          other(place),
      );
      if (!candidates.length) return false;
      // (To a place that has none yet, when there is one.)
      const first = candidates.filter((place) => !other(place)!.opened);
      const from = random.pick(first.length ? first : candidates);
      const target = other(from)!.spot;
      const lines = candidates
        .filter(
          (place) => place.spot === from.spot && other(place)!.spot === target,
        )
        .slice(0, roomForLines())
        .map((place): Line => {
          const to = other(place)!;
          const most = Math.min(Math.ceil(spare(place, day) / 2), room(to));
          const quantity = random.int(Math.ceil(most / 2), most);
          if (done) {
            place.held -= quantity;
            receive(to, quantity);
          } else if (status !== "cancelled") place.reserved += quantity;
          return { place, to, quantity };
        });
      write("move", status, day, lines);
      return true;
    }
    const customers = dealtWith("customer", day);
    const ready = places.filter(
      (place) => isOpen(place) && spare(place, day) > 0,
    );
    const goods = ready.filter((place) => place.sold);
    const isSale =
      !!customers.length && !!goods.length && (!done || random.bool(0.85));
    const supplies = ready.filter((place) => !place.sold);
    const candidates = isSale ? goods : supplies.length ? supplies : ready;
    if (!candidates.length) return false;
    const lines = atOneSpot(candidates).map((place): Line => {
      const open = usable(place, day);
      const whole =
        !place.byLot || (open.length === 1 && open[0]!.left === place.held);
      // (Later in the year some are run down: the first to its urgent point, the next to its safety
      //  stock, and so on.)
      if (
        done &&
        late &&
        place.safety &&
        whole &&
        // (Something is left to sell: what has no safety stock is never run down.)
        (!place.sold || sellsOn || goods.length > 4) &&
        (drained < 2 || random.bool(0.6))
      ) {
        const reorder = place.item.reorderPoint!;
        const urgent = drained === 0 || (drained > 1 && random.bool(0.35));
        drained += 1;
        const left = urgent
          ? random.int(1, reorder)
          : random.int(reorder + 1, place.safety);
        const quantity = place.held - left;
        place.held = left;
        place.low = true;
        const lot = place.byLot ? open[0]! : undefined;
        if (lot) lot.left = left;
        return { place, quantity, lot };
      }
      const lot = place.byLot ? open[0]! : undefined;
      const most = Math.min(
        Math.ceil(spare(place, day) / 2),
        lot?.left ?? Infinity,
      );
      const quantity =
        lot && lot.left <= spare(place, day) && random.bool(0.5)
          ? lot.left
          : random.int(1, most);
      if (done) {
        place.held -= quantity;
        if (lot) lot.left -= quantity;
      } else if (status !== "cancelled") place.reserved += quantity;
      // (Which lot goes out is settled when it does.)
      return { place, quantity, ...(done && lot ? { lot } : {}) };
    });
    write(
      "out",
      status,
      day,
      lines,
      isSale ? random.pick(customers) : undefined,
    );
    return true;
  };
  const layAny = (
    kind: Kind,
    ...[status, day, late]: [DocStatus, number, boolean?]
  ) =>
    [kind, "in" as const, "out" as const].some((item) =>
      lay(item, status, day, late),
    );

  // ── stock counts
  const countRandom = world.stream("stock-counts");
  const roundId = numberer("CR");
  const countLineId = numberer("CL");
  const adjustmentId = numberer("AJ");
  const countRounds: SampleRow[] = [];
  const countLines: SampleRow[] = [];
  const stockAdjustments: SampleRow[] = [];
  const adjusted: { place: Place; quantity: number; day: number }[] = [];
  const closedRounds = counts.countRounds - 2;
  const ROUND_NAMES: Record<string, SampleText> = {
    periodic: ["Periodic count", "정기 조사"],
    spot: ["Spot count", "수시 조사"],
    again: ["Recount", "재조사"],
  };
  const count = (
    round: { kind: string; site: number; from: number; to: number },
    status: "planned" | "active" | "closed",
  ) => {
    const { kind, from, to } = round;
    const site = world.locations.find(
      (item) => item.kind === "site" && item.site === round.site,
    )!;
    const people = [0, 1, 2].map(() =>
      pickPerson(
        countRandom,
        staff,
        from,
        false,
        Math.min(to, Math.max(from, now)),
      ),
    );
    const id = roundId();
    const listed = countRandom
      .shuffle(
        places.filter(
          (place) => place.opened && place.spot.site === round.site,
        ),
      )
      .slice(0, Math.round(counts.countLines / counts.countRounds))
      .sort((a, b) => a.spot.code.localeCompare(b.spot.code));
    const gaps = new Set(
      status === "planned"
        ? []
        : countRandom.sample(
            listed.filter(
              (place) => !place.byLot && !place.low && place.held > 1,
            ),
            status === "active"
              ? 1
              : Math.ceil(counts.stockAdjustments / closedRounds),
          ),
    );
    // (Of the count going on, some lines are left — at least one either way.)
    const counted =
      status === "closed"
        ? listed.length
        : status === "active"
          ? Math.min(
              listed.length - 1,
              Math.max(1, Math.round(listed.length * 0.6)),
            )
          : 0;
    const lastDay = Math.min(to, now) - DAY;
    for (const [index, place] of listed.entries()) {
      const lineId = countLineId();
      const isCounted = index < counted;
      let gap = 0;
      if (isCounted && gaps.has(place)) {
        const most = Math.max(1, Math.floor(place.held * 0.1));
        gap = countRandom.int(1, most) * (countRandom.bool(0.7) ? -1 : 1);
        if (gap > 0) gap = Math.min(gap, room(place)) || -1;
      }
      countLines.push({
        id: lineId,
        round: id,
        location: place.spot.code,
        item: place.item.code,
        // (What the book said as the count began — before then there is nothing to say.)
        ...(status !== "planned" ? { booked: place.held } : {}),
        ...(isCounted
          ? {
              counter: people[index % 2]!.id,
              counted: place.held + gap,
              countedAt: isoTime(
                from +
                  countRandom.int(0, Math.max(0, (lastDay - from) / DAY)) *
                    DAY +
                  countRandom.int(9 * 6, 17 * 6) * (HOUR / 6),
              ),
            }
          : {}),
        unit: place.item.unit,
        price: priceOf(place.item),
        ...(gap && status === "closed"
          ? {
              reason:
                gap > 0
                  ? "entry"
                  : countRandom.pick(["lost", "damaged", "entry"]),
            }
          : {}),
        status: isCounted ? "counted" : "open",
      });
      if (gap && status === "closed") {
        stockAdjustments.push({
          id: adjustmentId(),
          line: lineId,
          quantity: gap,
          unit: place.item.unit,
          approver: pickPerson(countRandom, heads, to).id,
          date: isoDay(to),
        });
        adjusted.push({ place, quantity: gap, day: to });
        place.held += gap;
      }
    }
    countRounds.push({
      id,
      name: `${isoDay(from).slice(0, 7)} ${say(content.sites[round.site]!.name)} ${say(ROUND_NAMES[kind]!)}`,
      site: site.code,
      kind,
      status,
      start: isoDay(from),
      end: isoDay(to),
      progress: Math.round((counted / listed.length) * 1000) / 10,
      owner: people[2]!.id,
    });
  };
  const rounds = Array.from({ length: closedRounds }, (_, index) => {
    const kind =
      index % 4 === 2 ? "spot" : index % 4 === 3 ? "again" : "periodic";
    const from =
      start + Math.floor(((index + 0.6) * (days - 30)) / closedRounds) * DAY;
    return {
      kind,
      // (A recount is of the site counted before it.)
      site: (kind === "again" ? index - 1 : index) % counts.sites,
      from,
      to: from + countRandom.int(3, 6) * DAY,
    };
  });
  const goingOn = {
    kind: "periodic",
    site: closedRounds % counts.sites,
    from: now - 3 * DAY,
    to: now + 3 * DAY,
  };

  // ── the year, day by day: a count is of the shelves as they are when it begins
  const openTotal = Math.min(24, Math.max(5, Math.round(rest * 0.09)));
  const cancelled = Math.max(1, Math.round(rest * 0.04));
  const past = rest - openTotal;
  const outs = Math.round(past * 0.52);
  const moves = Math.round(past * 0.15);
  const kinds = random.shuffle(
    Array.from({ length: past }, (_, index): Kind =>
      index < outs ? "out" : index < outs + moves ? "move" : "in",
    ),
  );
  const dropped = new Set(
    random.sample(
      Array.from({ length: past }, (_, index) => index),
      cancelled,
    ),
  );
  const pending = [...rounds];
  const closing: { site: number; from: number; to: number }[] = [];
  const catchUp = (day: number) => {
    while (pending.length && pending[0]!.from <= day) {
      const round = pending.shift()!;
      count(round, "closed");
      closing.push(round);
    }
    const at = [...closing, goingOn].find(
      (round) => round.from <= day && day <= round.to,
    );
    counting = at?.site;
  };
  let isBegun = false;
  for (const [index, kind] of kinds.entries()) {
    const day =
      start + Math.floor(((index + random.next()) * days) / past) * DAY;
    catchUp(day);
    if (day >= goingOn.from && !isBegun) {
      isBegun = true;
      count(goingOn, "active");
    }
    layAny(
      kind,
      dropped.has(index) ? "cancelled" : "done",
      day,
      index >= past * 0.55,
    );
  }
  catchUp(now);
  if (!isBegun) count(goingOn, "active");
  // What is not finished: on its way, approved, or only written.
  const OPEN: readonly (readonly [Kind, DocStatus])[] = [
    ["out", "active"],
    ["out", "approved"],
    ["in", "approved"],
    ["move", "active"],
    ["in", "draft"],
    ["out", "active"],
    ["in", "active"],
    ["out", "draft"],
  ];
  for (let index = 0; index < openTotal; index += 1) {
    const [kind, status] = OPEN[index % OPEN.length]!;
    layAny(kind, status, now - 3 * DAY);
  }
  count(
    {
      kind: "periodic",
      site: (closedRounds + 1) % counts.sites,
      from: now + 14 * DAY,
      to: now + 18 * DAY,
    },
    "planned",
  );

  // ── the rows, in the order of their days
  const docId = numberer("SD");
  const lineId = numberer("SL");
  const lotId = numberer("LT");
  const lotIds = new Map(
    [...lots]
      .sort((a, b) => a.receivedOn - b.receivedOn)
      .map((lot) => [lot, lotId()]),
  );
  docs.sort((a, b) => a.day - b.day);
  const stockLines: SampleRow[] = [];
  const ids = new Map<Doc, string>();
  const stockDocs = docs.map((doc): SampleRow => {
    const id = docId();
    ids.set(doc, id);
    for (const { place, quantity, lot } of doc.lines)
      stockLines.push({
        id: lineId(),
        doc: id,
        item: place.item.code,
        quantity,
        unit: place.item.unit,
        price: priceOf(place.item),
        ...(lot ? { lot: lotIds.get(lot) } : {}),
      });
    const { place, to } = doc.lines[0]!;
    return {
      id,
      kind: doc.kind,
      status: doc.status,
      ...(doc.partner ? { partner: doc.partner.code } : {}),
      ...(doc.kind !== "in" ? { from: place.spot.code } : {}),
      ...(doc.kind !== "out" ? { to: (to ?? place).spot.code } : {}),
      owner: doc.owner.id,
      date: isoDay(doc.day),
      registeredAt: isoTime(doc.registeredAt),
    };
  });

  const stockId = numberer("SK");
  const stock = places
    .filter((place) => place.opened)
    .sort((a, b) => a.spot.code.localeCompare(b.spot.code))
    .map((place): SampleRow => ({
      id: stockId(),
      location: place.spot.code,
      item: place.item.code,
      quantity: place.held,
      unit: place.item.unit,
      capacity: place.capacity,
    }));

  const lotRandom = world.stream("stock-lots");
  // (Held as they came, waiting for an inspection: the newest one, and a few more.)
  const untouched = lots.filter(
    (lot) =>
      lot.left === lot.received &&
      (lot.expiresOn === undefined || lot.expiresOn >= now),
  );
  const held = new Set([
    ...untouched.slice(-1),
    ...lotRandom.sample(untouched, Math.floor(lots.length * 0.05)),
  ]);
  const lotRows = [...lotIds].map(([lot, id]): SampleRow => {
    return {
      id,
      item: lot.place.item.code,
      supplier: lot.place.supplier,
      location: lot.place.spot.code,
      receivedOn: isoDay(lot.receivedOn),
      madeOn: isoDay(lot.madeOn),
      ...(lot.expiresOn !== undefined
        ? { expiresOn: isoDay(lot.expiresOn) }
        : {}),
      received: lot.received,
      left: lot.left,
      unit: lot.place.item.unit,
      status:
        lot.left === 0
          ? "used"
          : lot.expiresOn !== undefined && lot.expiresOn < now
            ? "expired"
            : held.has(lot)
              ? "hold"
              : "usable",
    };
  });

  return {
    stockDocs,
    stockLines,
    stock,
    lots: lotRows,
    shipments: shipmentRows(world, docs, ids, {
      say,
      money,
      staff,
      dealtWith,
      pickPerson,
    }),
    monthlyLogistics: monthlyRows(world, docs, adjusted, priceOf),
    countRounds,
    countLines,
    stockAdjustments,
  };
}

/** Which items are kept where: what is sold and what is used, some of them at two sites. */
function makePlaces(
  world: SampleWorld,
  itemRows: ReadonlyMap<unknown, SampleRow>,
): Place[] {
  const { content, counts } = world;
  const random = world.stream("stock-places");
  const models = new Set(content.products.map((product) => product.model));
  const isSold = (item: WorldItem) => models.has(item.model);
  // (Bought since before the year, or made by the organization.)
  const newcomers = new Set(
    conceptRows(world)
      .partners!.filter(
        (row) => dayAt(row.firstDealOn) > world.start - 10 * DAY,
      )
      .map((row) => row.code),
  );
  const isNew = (supplier: unknown) => newcomers.has(supplier);
  const kept = random.shuffle(
    world.items.filter(
      (item) =>
        itemRows.get(item.code)!.active &&
        !isNew(itemRows.get(item.code)!.supplier) &&
        // (A unit with a serial number is a row of its own table.)
        !item.node?.serial &&
        (item.safetyStock || (isSold(item) && item.kind === "product")),
    ),
  );
  const goods = [
    ...kept.filter((item) => isSold(item) && item.kind === "product"),
    ...kept.filter((item) => isSold(item) && item.kind !== "product"),
  ];
  const supplies = kept.filter((item) => !isSold(item));
  const items: WorldItem[] = [];
  while (goods.length || supplies.length)
    items.push(...goods.splice(0, 1), ...supplies.splice(0, 2));
  // (One counted another way comes first: some document has two units, however small the world.)
  const other = items.findIndex((item) => item.unit !== "EA");
  if (other > 0) items.unshift(...items.splice(other, 1));
  // (Round the sites, as the spots were laid out.)
  const spots = world.locations.filter(
    (item) => item.kind === "spot" && item.role === "storage",
  );
  const places: Place[] = [];
  const add = (item: WorldItem, spot: WorldLocation, later: boolean) => {
    const safety = item.safetyStock ?? 0;
    // (What it is, not where a small world's few categories put it.)
    const category =
      content.supplies.find((supply) => item.name[0].startsWith(supply.name[0]))
        ?.category ?? item.category;
    const byLot =
      (item.kind === "raw" || item.kind === "consumable") &&
      !NOT_BY_LOT.test(category);
    places.push({
      spot,
      item,
      supplier: itemRows.get(item.code)!.supplier as string | undefined,
      byLot,
      expires: byLot && EXPIRES.test(category),
      sold: isSold(item),
      safety,
      capacity: Math.max(safety, 4) * 6,
      later,
      held: 0,
      opened: false,
      low: false,
      reserved: 0,
      lots: [],
    });
  };
  let turn = 0;
  // (A supplier's items stand together, so that one receipt fills several.)
  const shelves = new Map<unknown, readonly [WorldLocation, WorldLocation]>();
  for (const item of items) {
    if (places.length >= counts.stock) break;
    const from = itemRows.get(item.code)!.supplier ?? item;
    if (!shelves.has(from)) {
      const spot = spots[(turn += 1) % spots.length]!;
      const step = turn * 3 + 1;
      shelves.set(from, [
        spot,
        spots
          .map((_, index) => spots[(step + index) % spots.length]!)
          .find((other) => other.site !== spot.site)!,
      ]);
    }
    const [spot, second] = shelves.get(from)!;
    add(item, spot, false);
    if (places.length < counts.stock && random.bool(0.5))
      add(item, second, random.bool(0.75));
  }
  return places;
}

function shipmentRows(
  world: SampleWorld,
  docs: readonly Doc[],
  ids: ReadonlyMap<Doc, string>,
  by: {
    readonly say: (value: SampleText) => string;
    readonly money: (thousands: number) => number;
    readonly staff: readonly WorldPerson[];
    readonly dealtWith: (kind: string, day: number) => readonly SampleRow[];
    readonly pickPerson: (
      random: SeededRandom,
      people: readonly WorldPerson[],
      day: number,
      open?: boolean,
      until?: number,
    ) => WorldPerson;
  },
): SampleRow[] {
  const { content, counts, now } = world;
  const random = world.stream("shipments");
  const shipmentId = numberer("SH");
  const rides = ridesOf(world);
  const isSelling = content.partners.kinds.some(
    (kind) => kind.kind === "customer",
  );
  const shipped = docs.filter(
    (doc) =>
      doc.kind === "out" &&
      (doc.status === "active" ||
        doc.status === "approved" ||
        (doc.status === "done" && doc.day >= world.start)) &&
      (!isSelling || doc.partner),
  );
  const open = shipped.filter((doc) => doc.status !== "done").length;
  const share = (counts.shipments - open) / Math.max(1, shipped.length - open);
  return shipped.flatMap((doc): SampleRow[] => {
    if (doc.status === "done" && !random.bool(share)) return [];
    const { spot } = doc.lines[0]!.place;
    const site = content.sites[spot.site]!;
    const region = random.pick(COUNTRY_REGIONS["410"]!);
    const goal: Point = doc.partner
      ? {
          latitude: doc.partner.latitude as number,
          longitude: doc.partner.longitude as number,
        }
      : region;
    const abroad = !!doc.partner && doc.partner.country !== "410";
    const distance = Math.max(
      5,
      Math.round(way(site, goal, 0).distance * (abroad ? 1 : 1.25)),
    );
    const speed = abroad ? random.int(640, 820) : random.int(55, 85);
    const weight =
      Math.round(
        doc.lines.reduce(
          (sum, { place, quantity }) =>
            sum +
            quantity *
              (place.item.unit === "kg"
                ? 1
                : place.item.unit === "L"
                  ? 0.9
                  : Math.min(400, 0.05 + place.item.price * 0.02)),
          0,
        ) * 10,
      ) / 10;
    // (The organization's own vehicle goes there and hands it over on one run.)
    const length = (distance / speed) * HOUR;
    const ride =
      abroad || doc.status === "active"
        ? undefined
        : rides.take(
            spot.site,
            // (It waits up to a week for one.)
            doc.status === "done"
              ? [doc.day, Math.min(now, doc.day + 7 * DAY)]
              : [now + DAY, now + 8 * DAY],
            weight,
            length,
            doc.day,
          );
    // (By way of the depots at either end.)
    const hours =
      distance / speed +
      random.int(...((abroad ? [56, 72] : [40, 56]) as [number, number]));
    const total = hours * HOUR;
    // (What is on its way is so all day: it arrives after the day the world stands at.)
    const progress =
      doc.status === "done"
        ? 100
        : doc.status === "active"
          ? random.int(12, Math.floor((1 - 25 / hours) * 100))
          : 0;
    const route = way(site, goal, progress / 100);
    const round = (time: number) => Math.round(time / (HOUR / 6)) * (HOUR / 6);
    const departAt = round(
      ride
        ? ride.start + HOUR / 2
        : doc.status === "done"
          ? doc.day + random.int(0, 1) * DAY + random.int(9, 17) * HOUR
          : doc.status === "active"
            ? now - (total * progress) / 100
            : now + random.int(32, 72) * HOUR,
    );
    const arriveAt = ride
      ? departAt + Math.max(HOUR / 6, round(length))
      : round(departAt + total);
    const receivedAt = round(
      arriveAt + random.int(1, ride ? 3 : 18) * (HOUR / 6),
    );
    // (Issued so late that it could not have arrived: the partner came for it.)
    if (doc.status === "done" && receivedAt > now) return [];
    // (A carrier takes it, or the organization's own driver — with its own vehicle where it has some.)
    const known = by.dealtWith("carrier", doc.day);
    if (rides.any && !ride && !known.length) return [];
    const isOwn =
      !rides.any && (!known.length || (!abroad && random.bool(0.3)));
    return [
      {
        id: shipmentId(),
        doc: ids.get(doc)!,
        ...(ride
          ? { vehicle: ride.vehicle, driver: ride.driver }
          : isOwn
            ? {
                driver: by.pickPerson(
                  random,
                  by.staff,
                  doc.day,
                  false,
                  Math.floor(arriveAt / DAY) * DAY,
                ).id,
              }
            : {
                carrier: random.pick(known).code,
              }),
        from: spot.code,
        city: doc.partner ? doc.partner.region : by.say(region.name),
        status:
          doc.status === "done"
            ? "done"
            : doc.status === "active"
              ? "moving"
              : "ready",
        departAt: isoTime(departAt),
        arriveAt: isoTime(arriveAt),
        ...(doc.status === "done" ? { receivedAt: isoTime(receivedAt) } : {}),
        progress,
        weight,
        distance,
        fee: by.money(
          (30 + Math.min(distance, 3000) * 0.9 + weight * 0.05) *
            (abroad ? 3 : 1),
        ),
        ...(doc.status === "active"
          ? {
              longitude: route.longitude,
              latitude: route.latitude,
              heading: route.heading,
              speed,
            }
          : {}),
      },
    ];
  });
}

/** A run of one of the organization's own vehicles. */
interface Ride {
  readonly vehicle: unknown;
  readonly driver: unknown;
  readonly start: number;
}
/**
 * The runs that can take a delivery (`SampleAssetType.carries`): what an own vehicle delivers, it
 * delivers on a run it made or is to make, with whoever drove it. A run takes one delivery.
 */
function ridesOf(world: SampleWorld) {
  const vehicles = new Map(
    world.assets
      .filter((asset) => asset.type.carries)
      .map((asset) => [asset.code as unknown, asset]),
  );
  const runs = vehicles.size
    ? operationRows(world).opSchedules!.flatMap((row) => {
        const asset = vehicles.get(row.asset);
        // (A test drive delivers nothing.)
        return asset && row.status !== "cancelled" && row.kind !== "check"
          ? [
              {
                asset,
                driver: row.operator,
                start: Date.parse(`${row.start}Z`),
                end: Date.parse(`${row.end}Z`),
              },
            ]
          : [];
      })
    : [];
  const hiredOn = new Map<unknown, number>(
    world.people.map((person) => [person.id, person.hiredOn]),
  );
  const taken = new Set<(typeof runs)[number]>();
  return {
    any: vehicles.size > 0,
    take: (
      site: number,
      [from, to]: readonly [from: number, to: number],
      weight: number,
      /** How long the way there takes. */
      length: number,
      /** The day it was issued: the driver was here by then. */
      issuedOn: number,
    ): Ride | undefined => {
      const fits = runs.filter(
        (one) =>
          !taken.has(one) &&
          one.asset.home.site === site &&
          weight <= one.asset.type.carries! &&
          hiredOn.get(one.driver)! <= issuedOn &&
          from <= one.start &&
          one.start < to &&
          // (Half an hour to load, half an hour to hand over, and the way back.)
          one.start + 2 * length + HOUR <= one.end,
      );
      if (!fits.length) return undefined;
      // (The shortest that will do: a long one is for who is far away.)
      const run = fits.reduce((best, one) =>
        one.end - one.start < best.end - best.start ? one : best,
      );
      taken.add(run);
      return { vehicle: run.asset.code, driver: run.driver, start: run.start };
    },
  };
}

/** A site's twelve months, added up from what was done and adjusted. */
function monthlyRows(
  world: SampleWorld,
  docs: readonly Doc[],
  adjusted: readonly { place: Place; quantity: number; day: number }[],
  priceOf: (item: WorldItem) => number,
): SampleRow[] {
  const { counts, start } = world;
  const random = world.stream("stock-targets");
  const rowId = numberer("ML");
  const first = new Date(start);
  const monthAt = (index: number) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1);
  /** 0 = before the year, 1 ~ 12 = its months. */
  const monthOf = (day: number) => {
    const at = new Date(day);
    return Math.max(
      0,
      (at.getUTCFullYear() - first.getUTCFullYear()) * 12 +
        at.getUTCMonth() -
        first.getUTCMonth() +
        1,
    );
  };
  const sums = Array.from({ length: counts.sites }, () =>
    Array.from({ length: 13 }, () => ({ in: 0, out: 0, move: 0, adjust: 0 })),
  );
  for (const doc of docs) {
    if (doc.status !== "done") continue;
    for (const { place, to, quantity } of doc.lines) {
      const amount = quantity * priceOf(place.item);
      const month = monthOf(doc.day);
      const at = sums[place.spot.site]![month]!;
      if (to) {
        at.move -= amount;
        sums[to.spot.site]![month]!.move += amount;
      } else at[doc.kind] += amount;
    }
  }
  for (const { place, quantity, day } of adjusted)
    sums[place.spot.site]![monthOf(day)]!.adjust +=
      quantity * priceOf(place.item);
  const held = sums.map(([before]) => before!.in);
  // (What each site means to issue in a month: about what it does in one.)
  const step = world.input.locale === "ko" ? 100_000 : 100;
  const usual = sums.map(
    (months) => months.reduce((sum, month) => sum + month.out, 0) / 12,
  );
  return Array.from({ length: 12 }, (_, index) => index).flatMap((index) =>
    sums.map((months, site): SampleRow => {
      const month = months[index + 1]!;
      const opening = held[site]!;
      const closing =
        opening + month.in - month.out + month.move + month.adjust;
      held[site] = closing;
      return {
        id: rowId(),
        month: isoDay(monthAt(index)).slice(0, 7),
        site: world.locations.find(
          (item) => item.kind === "site" && item.site === site,
        )!.code,
        inAmount: month.in,
        outAmount: month.out,
        moveAmount: month.move,
        adjustAmount: month.adjust,
        target:
          Math.max(
            1,
            Math.round((usual[site]! * random.float(0.9, 1.2)) / step),
          ) * step,
        opening,
        closing,
      };
    }),
  );
}
