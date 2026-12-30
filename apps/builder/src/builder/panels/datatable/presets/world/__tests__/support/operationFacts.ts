/**
 * ADR-355 G2 — the facts of operations and maintenance (breakdown §4.1, O1 ~ O12), counted again
 * from the rows of a document: nothing the maker added up is read. The facts are of the rows the
 * model's tables cover — an asset · unit · person someone added to the shared tables has no
 * placement or record, and says nothing about them.
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
/** A date or a wall time with no zone, as one number (its wall day is `Math.floor(at / DAY)`). */
const at = (value: unknown) =>
  value === undefined || value === null
    ? Infinity
    : Date.parse(
        String(value).length > 10 ? `${value}Z` : `${value}T00:00:00Z`,
      );
const dayOf = (value: unknown) => Math.floor(at(value) / DAY) * DAY;
const tenths = (value: unknown) => Math.round((value as number) * 10);
const holds = (row: SampleRow, moment: number) =>
  at(row.start) <= moment && moment < at(row.end);
const group = (rows: readonly SampleRow[], key: string) => {
  const groups = new Map<unknown, SampleRow[]>();
  for (const row of rows)
    groups.set(row[key], [...(groups.get(row[key]) ?? []), row]);
  return groups;
};
/** What kind of inspection comes again after how many days. */
export const NEXT_DAYS: Record<string, number> = {
  daily: 1,
  periodic: 180,
  detailed: 365,
  diagnosis: 90,
};
const ACTIVE = ["active", "parts"];

/** The messages of what does not hold (an empty list = every fact holds). */
export function operationFacts(rows: SampleRows, refDate: string): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const now = at(refDate);
  const by = (table: string, key: string) =>
    new Map(rows[table]!.map((row) => [row[key], row]));
  const people = by("people", "id");
  const assets = by("assets", "code");
  const items = by("items", "code");
  const places = by("locations", "code");
  const orgRows = by("orgs", "code");
  const units = by("components", "serial");
  const inspections = by("inspections", "id");
  const orders = by("workOrders", "id");
  const schedules = by("opSchedules", "id");
  const placements = group(rows.placements!, "asset");
  const stays = group(rows.mounts!, "component");
  const records = group(rows.opRecords!, "asset");
  const work = group(rows.workOrders!, "asset");
  const covered = [...placements.keys()].map((code) => assets.get(code)!);
  const byRoot = new Map(covered.map((asset) => [asset.root, asset]));
  const share = (unit: SampleRow, hours: unknown) =>
    (hours as number) / (items.get(unit.item)!.lifeHours as number);

  /** The asset a unit was on at a day. */
  const assetOn = (serial: unknown, day: number): SampleRow | undefined =>
    byRoot.get(serial) ??
    (stays.get(serial) ?? [])
      .filter((stay) => holds(stay, day))
      .map((stay) => assetOn(stay.host, day))[0];
  const used = (serial: unknown, until: number) => {
    let hours = 0;
    let cycles = 0;
    for (const [code, runs] of records)
      for (const run of runs)
        if (
          at(run.date) < until &&
          assetOn(serial, at(run.date))?.code === code
        ) {
          hours += tenths(run.hours);
          cycles += run.cycles as number;
        }
    return { hours, cycles };
  };

  // O1 · O2
  const known = new Set([...stays.keys(), ...byRoot.keys()]);
  for (const serial of known) {
    const unit = units.get(serial)!;
    const open = (stays.get(serial) ?? []).filter((stay) => !stay.end);
    say("O1 one place", open.length <= 1, serial);
    say(
      "O1 host",
      (open[0]?.host ?? undefined) === (unit.parent ?? undefined),
      unit,
    );
    say("O1 status", (unit.status === "mounted") === !!open.length, unit);
    const run = used(serial, Infinity);
    say(
      "O2 hours",
      tenths(unit.initialHours) + run.hours === tenths(unit.hours),
      unit,
    );
    say(
      "O2 cycles",
      (unit.initialCycles as number) + run.cycles === unit.cycles,
      unit,
    );
    for (const stay of stays.get(serial) ?? []) {
      const before =
        tenths(unit.initialHours) + used(serial, at(stay.start)).hours;
      say("O2 at mount", before === tenths(stay.hoursAtMount), stay);
      say(
        "O2 removal",
        !stay.end === (stay.hoursAtRemoval === undefined) &&
          !stay.end === (stay.reason === undefined),
        stay,
      );
      if (stay.end)
        say(
          "O2 at removal",
          tenths(unit.initialHours) + used(serial, at(stay.end)).hours ===
            tenths(stay.hoursAtRemoval),
          stay,
        );
      say(
        "O2 worker",
        people.get(stay.worker)?.jobFamily === "maintenance",
        stay,
      );
    }
  }
  // O3
  for (const asset of covered) {
    const runs = records.get(asset.code) ?? [];
    say(
      "O3 uses",
      (asset.initialUses as number) +
        runs.reduce((n, run) => n + (run.uses as number), 0) ===
        asset.uses,
      asset,
    );
    say("O3 hours", units.get(asset.root)!.hours === asset.hours, asset);
  }
  for (const [id, runs] of group(rows.opRecords!, "operator"))
    say(
      "O3 person",
      runs.reduce((n, run) => n + tenths(run.hours), 0) ===
        tenths(people.get(id)!.operatingHours),
      id,
    );
  // O4: every place a unit was taken from holds one again on every day the asset ran
  const slots = new Map<string, SampleRow[]>();
  for (const stay of rows.mounts!) {
    const slot = `${stay.host} ${units.get(stay.component)!.item} ${stay.position}`;
    slots.set(slot, [...(slots.get(slot) ?? []), stay]);
  }
  for (const [slot, list] of slots) {
    const asset = byRoot.get(list[0]!.host);
    if (!asset || list.length < 2) continue;
    for (const run of records.get(asset.code) ?? [])
      say("O4", list.filter((stay) => holds(stay, at(run.date))).length === 1, [
        slot,
        run,
      ]);
  }
  // O5
  for (const stay of rows.mounts!)
    if (stay.reason === "life")
      say(
        "O5 life",
        share(units.get(stay.component)!, stay.hoursAtRemoval) >= 0.95,
        stay,
      );
  const majorHosts = [...stays].filter(
    ([serial, list]) =>
      units.get(serial)!.kind === "major" &&
      new Set(list.map((stay) => stay.host).filter((host) => byRoot.has(host)))
        .size > 1,
  );
  say("O5 moved", majorHosts.length > 0);
  // O6
  for (const asset of covered) {
    const list = [...placements.get(asset.code)!].sort(
      (a, b) => at(a.start) - at(b.start),
    );
    list.forEach((stay, index) => {
      const next = list[index + 1];
      say(
        "O6 one spot",
        next ? at(stay.end) === at(next.start) : !stay.end,
        stay,
      );
      say(
        "O6 span",
        at(stay.start) < at(stay.end) && at(stay.start) <= now,
        stay,
      );
    });
    const open = list.at(-1)!;
    say("O6 now", open.spot === asset.location, asset);
    const down =
      open.purpose === "maintenance" || open.purpose === "inspection";
    say("O6 purpose", down === (asset.status !== "available"), asset);
    for (const stay of list)
      say(
        "O6 maintenance spot",
        places.get(stay.spot)!.capacity !== undefined,
        stay,
      );
    for (const run of records.get(asset.code) ?? []) {
      const stay = list.find((item) => holds(item, at(run.date)));
      say(
        "O6 ran while ready",
        stay?.purpose === "standby" || stay?.purpose === "operation",
        run,
      );
    }
  }
  for (const [spot, list] of group(rows.placements!, "spot"))
    for (const stay of list)
      say(
        "O6 room",
        list.filter((other) => holds(other, at(stay.start))).length <=
          (places.get(spot)!.capacity as number),
        stay,
      );
  // O7
  for (const key of ["operator", "asset"])
    for (const [id, list] of group(rows.opSchedules!, key)) {
      const sorted = [...list].sort((a, b) => at(a.start) - at(b.start));
      sorted.forEach((item, index) => {
        say("O7 overlap", at(item.end) <= at(sorted[index + 1]?.start), [
          id,
          item,
        ]);
        say("O7 span", at(item.start) < at(item.end), item);
      });
    }
  for (const item of rows.opSchedules!) {
    const person = people.get(item.operator)!;
    say(
      "O7 qualified",
      person.qualification === assets.get(item.asset)!.kind,
      item,
    );
    say("O7 joined", at(person.hiredOn) <= at(item.start), item);
    if (item.status === "planned") {
      say("O7 ahead", at(item.start) > now, item);
      say(
        "O7 in post",
        person.status === "active" && person.availability === "available",
        item,
      );
      say(
        "O7 asset ready",
        assets.get(item.asset)!.status === "available",
        item,
      );
      say(
        "O7 no work then",
        !(work.get(item.asset) ?? []).some(
          (order) =>
            order.status !== "done" &&
            at(order.start) < at(item.end) &&
            at(item.start) < at(order.end),
        ),
        item,
      );
    } else say("O7 past", at(item.end) <= now, item);
  }
  // O8
  const recorded = group(rows.opRecords!, "schedule");
  for (const item of rows.opSchedules!)
    say(
      "O8",
      (recorded.get(item.id)?.length ?? 0) === (item.status === "done" ? 1 : 0),
      item,
    );
  for (const run of rows.opRecords!) {
    const item = schedules.get(run.schedule)!;
    say(
      "O8 same",
      !!item &&
        item.asset === run.asset &&
        item.operator === run.operator &&
        dayOf(item.start) === at(run.date) &&
        at(item.end) - at(item.start) === tenths(run.hours) * 360_000,
      run,
    );
  }
  // O9
  for (const asset of covered) {
    const open = (work.get(asset.code) ?? []).filter((order) =>
      ACTIVE.includes(String(order.status)),
    );
    say("O9", (asset.status === "available") === !open.length, asset);
    say(
      "O9 parts",
      (asset.status === "waitingParts") ===
        open.some((order) => order.status === "parts"),
      asset,
    );
  }
  // O10
  const children = group(
    rows.workOrders!.filter((order) => order.parent),
    "parent",
  );
  for (const order of rows.workOrders!) {
    for (const child of children.get(order.id) ?? []) {
      say(
        "O10 cover",
        at(order.start) <= at(child.start) && at(child.end) <= at(order.end),
        child,
      );
      say("O10 same asset", child.asset === order.asset, child);
      say(
        "O10 plan covers",
        at(order.baselineStart) <= at(child.baselineStart) &&
          at(child.baselineEnd) <= at(order.baselineEnd),
        child,
      );
    }
    for (const id of order.predecessors as string[])
      say("O10 before", at(orders.get(id)!.end) <= at(order.start), order);
    say(
      "O10 span",
      at(order.start) < at(order.end) &&
        at(order.baselineStart) < at(order.baselineEnd),
      order,
    );
    const progress = order.progress as number;
    say(
      "O10 state",
      order.status === "done"
        ? progress === 100 &&
            at(order.end) <= now &&
            order.actualHours !== undefined
        : order.status === "waiting"
          ? progress === 0 &&
            at(order.end) > now &&
            order.actualHours === undefined
          : progress > 0 &&
            progress < 100 &&
            at(order.start) <= now &&
            at(order.end) > now &&
            order.actualHours === undefined,
      order,
    );
    say(
      "O10 registered",
      at(order.registeredAt) <= Math.min(at(order.start), now),
      order,
    );
    say("O10 place", places.get(order.place)?.capacity !== undefined, order);
    if (order.status !== "waiting" || order.parent) {
      const stay = placements
        .get(order.asset)!
        .find((item) => holds(item, dayOf(order.start)));
      say("O10 at its spot", stay?.spot === order.place, order);
    }
    if (order.kind === "swap") {
      const root = assets.get(order.asset)!.root;
      say(
        "O10 swap",
        rows.mounts!.some(
          (stay) =>
            stay.host === root &&
            units.get(stay.component)!.kind === "major" &&
            dayOf(order.start) <= at(stay.start) &&
            at(stay.start) < at(order.end) &&
            rows.mounts!.some(
              (gone) => gone.host === root && gone.end === stay.start,
            ),
        ),
        order,
      );
    }
    if (order.component && order.kind !== "swap")
      say(
        "O10 on the asset",
        order.status === "waiting" ||
          !!assetOn(order.component, dayOf(order.start)) ||
          (stays.get(order.component) ?? []).some(
            (stay) => at(stay.start) === dayOf(order.start),
          ),
        order,
      );
  }
  for (const stay of rows.mounts!)
    if (stay.reason === "periodic" || stay.reason === "moved")
      say(
        "O10 every swap",
        rows.workOrders!.some(
          (order) =>
            order.kind === "swap" &&
            assets.get(order.asset)!.root === stay.host &&
            dayOf(order.start) <= at(stay.end) &&
            at(stay.end) < at(order.end),
        ),
        stay,
      );
  // O11
  for (const row of rows.inspections!) {
    say(
      "O11 next",
      at(row.nextOn) - at(row.date) === NEXT_DAYS[String(row.kind)]! * DAY,
      row,
    );
    say("O11 past", at(row.date) <= now, row);
    const poor = row.condition === "D" || row.condition === "E";
    const after = rows.workOrders!.filter(
      (order) => order.inspection === row.id,
    );
    say(
      "O11 work",
      poor ===
        after.some(
          (order) => order.kind === "repair" || order.kind === "reinforce",
        ),
      row,
    );
    say("O11 measure", poor === (row.measure !== "none"), row);
  }
  for (const order of rows.workOrders!)
    if (order.inspection) {
      const source = inspections.get(order.inspection)!;
      say(
        "O11 source",
        source.asset === order.asset && at(source.date) <= at(order.start),
        order,
      );
    }
  say(
    "O11 some",
    rows.inspections!.some(
      (row) => row.condition === "D" || row.condition === "E",
    ),
  );
  // O12
  const months = new Set(rows.monthlyAvailability!.map((row) => row.month));
  say("O12 months", months.size === 12, [...months]);
  const orgs = new Set(covered.map((asset) => asset.org));
  for (const month of months) {
    const [year, number] = String(month).split("-").map(Number);
    // (The month the world stands in is counted as of its date.)
    const end = Math.min(Date.UTC(year!, number!, 0), now);
    for (const org of orgs) {
      const own = covered.filter(
        (asset) => asset.org === org && at(asset.introducedOn) <= end,
      );
      const line = rows.monthlyAvailability!.filter(
        (row) => row.month === month && row.org === org,
      );
      say("O12 a row", line.length === (own.length ? 1 : 0), [month, org]);
      const row = line[0];
      if (!row) continue;
      const count = (...purposes: string[]) =>
        own.filter((asset) =>
          placements
            .get(asset.code)!
            .some(
              (stay) =>
                holds(stay, end) && purposes.includes(String(stay.purpose)),
            ),
        ).length;
      say("O12 unit", orgRows.has(row.org), row);
      say("O12 held", row.held === own.length, row);
      say(
        "O12 available",
        row.available === count("standby", "operation"),
        row,
      );
      say(
        "O12 down",
        row.inMaintenance === count("maintenance", "inspection"),
        row,
      );
      say(
        "O12 rate",
        row.rate ===
          Math.round(
            ((row.available as number) / (row.held as number)) * 1000,
          ) /
            10,
        row,
      );
      const hours = covered
        .filter((asset) => asset.org === org)
        .flatMap((asset) => records.get(asset.code) ?? [])
        .filter((run) => String(run.date).startsWith(String(month)))
        .reduce((n, run) => n + tenths(run.hours), 0);
      say("O12 hours", tenths(row.hours) === hours, row);
    }
  }
  // The readings are of a unit on the asset that ran
  for (const row of rows.measurements!) {
    const run = rows.opRecords!.find((item) => item.id === row.record);
    if (!run) {
      say("reading record", false, row);
      continue;
    }
    const unit = units.get(row.component)!;
    say(
      "reading",
      row.date === run.date &&
        assetOn(row.component, at(run.date))?.code === run.asset,
      row,
    );
    const total = tenths(row.totalHours);
    const before =
      tenths(unit.initialHours) + used(row.component, at(run.date)).hours;
    say(
      "reading hours",
      total > before &&
        total <= before + used(row.component, at(run.date) + DAY).hours,
      row,
    );
  }
  for (const [name, list] of Object.entries(rows))
    say("a table's size", list.length > 0 && list.length <= 1000, [
      name,
      list.length,
    ]);
  return out;
}
