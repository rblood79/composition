/**
 * ADR-355 — the production model's rows (breakdown §4.5). What was made is what was needed: the
 * products the shelves received from the organization itself, and the assemblies sold straight from
 * the line. Those are read from the inventory's and the sales' rows, whether or not they are in the
 * document. A machine's work order is a run it had (`opSchedules`) while the plan was being
 * prepared; the assembly after it is by hand, and only that has results — each unit is counted once.
 */
import type { SeededRandom } from "@composition/sample-data";
import { conceptRows } from "./conceptRows";
import type { SampleJobFamily } from "./industries/content";
import { inventoryRows } from "./inventoryRows";
import { operationRows } from "./operationRows";
import {
  dayAt,
  HOUR,
  isoDay,
  isoTime,
  noteSource,
  numberer,
  oncePerWorld,
} from "./rowText";
import { salesRows } from "./salesRows";
import type { SampleRow, SampleRows, SampleText } from "./types";
import { workforceRows } from "./workforceRows";
import {
  DAY,
  type SampleWorld,
  type WorldLocation,
  type WorldPerson,
} from "./world";

type PlanStatus = "planned" | "confirmed" | "active" | "done";
interface Need {
  /** The receipt on the shelves. */
  readonly doc?: unknown;
  readonly item: SampleRow;
  readonly quantity: number;
  /** The day it left the line for the customer or the shelves. */
  readonly day: number;
  /** When it was asked for. */
  readonly since?: number;
  /** Where the shelves are; none = straight to the customer. */
  readonly site?: number;
}
interface Plan {
  readonly docs?: readonly unknown[];
  readonly item: SampleRow;
  readonly line: WorldLocation;
  readonly status: PlanStatus;
  /** `[start, end)`, whole days: the machines first, the assembly from `assembly` on, the inspection last. */
  readonly start: number;
  readonly assembly: number;
  readonly end: number;
  /** Good units it is for. */
  readonly quantity: number;
}
interface Output {
  readonly day: number;
  readonly good: number;
  readonly bad: number;
}

/** The step a machine's kind does. */
const STEPS: Readonly<Record<string, readonly [string, SampleText]>> = {
  machining: ["cut", ["Machining", "가공"]],
  press: ["form", ["Pressing", "성형"]],
  robot: ["join", ["Joining", "접합"]],
};
const DEFECTS: Readonly<Record<string, SampleText>> = {
  size: ["out of tolerance", "치수 불량"],
  finish: ["surface defect", "외관 불량"],
  fit: ["assembly defect", "조립 불량"],
};
const ACTIONS: Readonly<Record<string, SampleText>> = {
  material: [
    "Sent the parts of that lot back to the supplier",
    "투입한 자재 로트를 공급사에 반품",
  ],
  machine: [
    "Reset the machine and checked the tools",
    "설비를 다시 맞추고 공구 교체",
  ],
  work: ["Went through the work standard again", "작업 표준 재교육"],
  design: [
    "Widened the fit and issued the drawing again",
    "끼워맞춤 공차 조정, 도면 개정",
  ],
};
const CAUSES: Readonly<Record<string, readonly string[]>> = {
  size: ["machine", "material"],
  finish: ["material", "work"],
  fit: ["work", "design"],
};

const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};
const total = <T>(list: readonly T[], of: (item: T) => number) =>
  list.reduce((sum, item) => sum + of(item), 0);
const share = (part: number, whole: number) =>
  Math.round((part / whole) * 1000) / 10;

export const productionRows = oncePerWorld(makeProductionRows);

function makeProductionRows(world: SampleWorld): SampleRows {
  const { now } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const lines = linesOf(world);
  const plans = plansOf(world, lines).sort((a, b) => a.start - b.start);
  const random = world.stream("production");
  const { picker, hoursOf } = peopleOf(world, random);
  const materialsOf = structureOf(world);
  const runs = runsOf(world, lines);
  const assets = new Map(
    conceptRows(world).assets!.map((row) => [row.code, String(row.name)]),
  );

  const planId = numberer("PP");
  const jobId = numberer("JO");
  const useId = numberer("MU");
  const outputId = numberer("output");
  const checkId = numberer("check");
  const actionId = numberer("DA");
  const lotId = numberer("PB");
  const productionPlans: SampleRow[] = [];
  const jobOrders: SampleRow[] = [];
  const materialUses: SampleRow[] = [];
  const outputs: { row: SampleRow; day: number; line: WorldLocation }[] = [];
  const qualityChecks: { row: SampleRow; day: number }[] = [];
  const defects: { row: SampleRow; day: number }[] = [];
  const shares: {
    line: WorldLocation;
    from: number;
    to: number;
    planned: number;
  }[] = [];
  /** The whole orders a receipt is of. */
  const jobsOf = new Map<unknown, string[]>();
  let isFlawed = false;
  let running = 0;

  for (const plan of plans) {
    const { item, line, status, start, assembly, end } = plan;
    const id = planId();
    const name = String(item.name);
    const isDone = status === "done";
    const counter = item.kind === "product" ? "대" : "개";
    const inspection = end - DAY;

    // ── the days of the assembly, and what came of each
    const days = Math.round((inspection - assembly) / DAY);
    const parts = split(plan.quantity, Math.min(days, 10, plan.quantity));
    const made: Output[] = parts.map((good, index) => ({
      day: assembly + Math.floor((index * days) / parts.length) * DAY,
      good,
      // (The first one ever has a flaw: some check always finds something.)
      bad:
        (!isFlawed && index === 0) || random.bool(Math.min(0.4, good * 0.03))
          ? 1
          : 0,
    }));
    const past = isDone
      ? made
      : status === "active"
        ? made.filter(({ day }) => day < now)
        : [];
    if (past.some(({ bad }) => bad)) isFlawed = true;
    const planned = plan.quantity + total(past, ({ bad }) => bad);
    shares.push({ line, from: assembly, to: inspection, planned });
    const progress = isDone
      ? 100
      : share(
          total(past, ({ good, bad }) => good + bad),
          planned,
        );
    const owner = picker(["production", "admin"], [start], { grade: 2 });
    productionPlans.push({
      id,
      name: say([
        `${isoDay(start).slice(0, 7)} ${name} production, ${planned} units`,
        `${isoDay(start).slice(0, 7)} ${name} ${planned}${counter} 생산`,
      ]),
      product: item.code,
      line: line.code,
      owner: owner.id,
      status,
      start: isoDay(start),
      end: isoDay(end),
      planned,
      progress,
    });

    // ── the work orders
    const whole = jobId();
    for (const doc of plan.docs ?? []) pushTo(jobsOf, doc, whole);
    const at = jobOrders.length;
    const order = (value: {
      readonly name: SampleText;
      readonly process: string;
      readonly start: number;
      readonly end: number;
      readonly worker: string;
      readonly machine?: unknown;
      readonly status: string;
      readonly progress: number;
      readonly after: readonly string[];
      readonly late?: boolean;
    }) => {
      const job = jobId();
      jobOrders.push({
        id: job,
        name: `${name} · ${say(value.name)}`,
        plan: id,
        parent: whole,
        process: value.process,
        ...(value.machine ? { machine: value.machine } : {}),
        worker: value.worker,
        status: value.status,
        start: isoTime(value.start),
        end: isoTime(value.end),
        progress: value.progress,
        predecessors: [...value.after],
        baselineStart: isoTime(value.start),
        baselineEnd: isoTime(value.end - (value.late ? DAY : 0)),
        planned,
      });
      return job;
    };
    const before = runs(line, start, assembly).map((run) => {
      const [process, step] = STEPS[run.kind]!;
      const isPast = run.end < now;
      return order({
        name: [
          `${step[0]} (${assets.get(run.asset)!})`,
          `${step[1]} (${assets.get(run.asset)!})`,
        ],
        process,
        start: run.start,
        end: run.end,
        worker: run.operator,
        machine: run.asset,
        status: isPast ? "done" : "waiting",
        progress: isPast ? 100 : 0,
        after: [],
      });
    });
    const workDays = Array.from(
      { length: days },
      (_, index) => assembly + index * DAY,
    );
    const worker = picker(["production", "maintenance"], workDays, {
      isBusy: true,
    });
    const [from, to] = hoursOf(worker, workDays)!;
    // (One of the running ones waits for something.)
    const isHeld = status === "active" && (running += 1) % 3 === 2;
    const assembled = order({
      name: ["Assembly", "조립"],
      process: "assemble",
      start: assembly + from * HOUR,
      end: inspection - DAY + to * HOUR,
      worker: worker.id,
      status: isDone
        ? "done"
        : status === "active"
          ? isHeld
            ? "hold"
            : "active"
          : "waiting",
      progress,
      after: before,
      late: isDone && days > 3 && random.bool(0.25),
    });
    const inspector = picker(["quality", "production"], [inspection], {
      not: worker,
      isBusy: true,
    });
    const [opens] = hoursOf(inspector, [inspection])!;
    order({
      name: ["Final inspection", "출하 검사"],
      process: "inspect",
      start: inspection + opens * HOUR,
      end: inspection + (opens + 8) * HOUR,
      worker: inspector.id,
      status: isDone ? "done" : "waiting",
      progress: isDone ? 100 : 0,
      after: [assembled],
    });
    const steps = jobOrders.slice(at);
    const times = steps.flatMap((job) => [String(job.start), String(job.end)]);
    times.sort();
    jobOrders.splice(at, 0, {
      id: whole,
      name: say([
        `${name} · whole order of ${planned}`,
        `${name} ${planned}${counter} 전체`,
      ]),
      plan: id,
      process: "lot",
      status: isDone ? "done" : status === "active" ? "active" : "waiting",
      start: times[0],
      end: times.at(-1),
      progress,
      predecessors: [],
      baselineStart: times[0],
      baselineEnd: times.at(-1),
      planned,
    });

    // ── what went into it, once it has begun
    if (isDone || status === "active")
      for (const { item: part, each } of materialsOf(item))
        materialUses.push({
          id: useId(),
          job: assembled,
          item: part.code,
          lotNo: lotId(),
          quantity: each * planned,
          unit: part.unit,
        });

    // ── the results, their checks, and what was done about the defects
    const spec = specOf(item);
    for (const [index, { day, good, bad }] of past.entries()) {
      const output = outputId();
      outputs.push({
        day,
        line,
        row: {
          id: output,
          job: assembled,
          plan: id,
          item: item.code,
          date: isoDay(day),
          good,
          bad,
          unit: item.unit,
          // (Most of the shift: it is one person's day.)
          hours: random.float(5.5, 7.8, 1),
          lotNo: `${id}-${String(index + 1).padStart(2, "0")}`,
        },
      });
      const check = (
        kind: "process" | "final",
        checked: number,
        flaws: number,
        isOut: boolean,
        on = day,
        checker = picker(["quality", "admin"], [day], { not: worker }),
      ) => {
        const row = {
          id: checkId(),
          output,
          checker: checker.id,
          kind,
          date: isoDay(on),
          checked,
          bad: flaws,
          value: fixed(
            isOut
              ? spec.upper + random.float(0.004, 0.03, 3)
              : spec.nominal + random.float(-0.04, 0.04, 3),
          ),
          upper: spec.upper,
          lower: spec.lower,
          result: isOut ? "fail" : flaws ? "partial" : "pass",
        };
        qualityChecks.push({ row, day: on });
        return row;
      };
      const isOut = bad > 0 && (!defects.length || random.bool(0.4));
      const daily = check("process", good + bad, bad, isOut);
      // (Of the last lot, before it leaves.)
      if (isDone && index === past.length - 1)
        check(
          "final",
          total(past, (part) => part.good),
          0,
          false,
          inspection,
          inspector,
        );
      if (!bad || (!isOut && random.bool(0.2))) continue;
      const defect = isOut ? "size" : random.pick(["finish", "fit"]);
      // (No machine had a hand in it: not a machine's fault.)
      const cause = random.pick(
        CAUSES[defect]!.filter((one) => one !== "machine" || before.length),
      );
      const age = Math.round((now - day) / DAY);
      const closedOn = day + random.int(4, 21) * DAY;
      const isClosed = closedOn <= now;
      const who = picker(
        ["quality", "production"],
        isClosed ? [day, closedOn] : [day],
      );
      defects.push({
        day,
        row: {
          title: say([
            `${name}: ${DEFECTS[defect]![0]}`,
            `${name} ${DEFECTS[defect]![1]}`,
          ]),
          check: daily.id,
          kind: defect,
          // (What is only received has no cause yet.)
          ...(isClosed || age > 6 ? { cause } : {}),
          owner: who.id,
          status: isClosed
            ? "closed"
            : age > 6
              ? "action"
              : age > 2
                ? "analysis"
                : "received",
          openedOn: isoDay(day),
          ...(isClosed
            ? { closedOn: isoDay(closedOn), action: say(ACTIONS[cause]!) }
            : {}),
        },
      });
    }
  }

  // (Numbered in the order of their days.)
  const inOrder = (
    list: readonly { readonly row: SampleRow; readonly day: number }[],
    number: () => string,
  ) => {
    const ids = new Map<unknown, string>();
    const rows = [...list]
      .sort((a, b) => a.day - b.day)
      .map(({ row }): SampleRow => {
        const id = number();
        ids.set(row.id, id);
        return { ...row, id };
      });
    return { ids, rows };
  };
  const results = inOrder(outputs, numberer("PR"));
  const checks = inOrder(qualityChecks, numberer("QC"));
  // (A receipt of several items may be of several orders: then no one of them is its order.)
  for (const [doc, jobs] of jobsOf)
    if (new Set(jobs).size === 1)
      noteSource(world, "stockDocs.jobOrder", doc, jobs[0]);
  return {
    productionPlans,
    jobOrders,
    materialUses,
    outputs: results.rows,
    qualityChecks: checks.rows.map((row) => ({
      ...row,
      output: results.ids.get(row.output),
    })),
    defectActions: defects
      .sort((a, b) => a.day - b.day)
      .map(({ row }) => ({
        id: actionId(),
        ...row,
        check: checks.ids.get(row.check),
      })),
    monthlyProduction: monthlyRows(world, lines, shares, outputs),
  };
}

const fixed = (value: number) => Math.round(value * 1000) / 1000;
/** What is measured of an item: a size and how far off it may be. */
const specOf = (item: SampleRow) => {
  const code = [...String(item.code)].reduce(
    (sum, letter) => sum + letter.charCodeAt(0),
    0,
  );
  const nominal = 20 + (code % 12) * 5;
  return {
    nominal,
    upper: fixed(nominal + 0.05),
    lower: fixed(nominal - 0.05),
  };
};
/** A quantity over so many days, as evenly as it goes. */
const split = (quantity: number, days: number) =>
  Array.from(
    { length: days },
    (_, index) =>
      Math.floor(((index + 1) * quantity) / days) -
      Math.floor((index * quantity) / days),
  );

/** The lines: the zones machines stand in. */
const linesOf = (world: SampleWorld) =>
  world.locations.filter(
    (zone) =>
      zone.kind === "zone" &&
      world.locations.some(
        (spot) => spot.parent === zone && spot.role === "standby",
      ),
  );

/** The parts an item is built of, however deep, and how many of each are in one. */
function structureOf(world: SampleWorld) {
  const items = conceptRows(world).items!;
  const children = new Map<unknown, SampleRow[]>();
  for (const row of items) if (row.parent) pushTo(children, row.parent, row);
  const walk = (
    item: SampleRow,
    each: number,
  ): { readonly item: SampleRow; readonly each: number }[] =>
    (children.get(item.code) ?? []).flatMap((child) => {
      const count = each * (child.perParent as number);
      return children.has(child.code)
        ? walk(child, count)
        : [{ item: child, each: count }];
    });
  return (item: SampleRow) => walk(item, 1);
}

/** The production runs of a line's machines between two days, each given out once. */
function runsOf(world: SampleWorld, lines: readonly WorldLocation[]) {
  const assets = new Map(world.assets.map((asset) => [asset.code, asset]));
  const byLine = new Map<
    WorldLocation,
    {
      asset: string;
      kind: string;
      operator: string;
      start: number;
      end: number;
    }[]
  >();
  for (const row of operationRows(world).opSchedules!) {
    if (row.kind !== "training" || row.status === "cancelled") continue;
    const asset = assets.get(row.asset as string)!;
    const line = lines.find((zone) => zone === asset.home.parent);
    if (line)
      pushTo(byLine, line, {
        asset: asset.code,
        kind: asset.type.kind,
        operator: row.operator as string,
        start: Date.parse(`${String(row.start)}Z`),
        end: Date.parse(`${String(row.end)}Z`),
      });
  }
  return (line: WorldLocation, from: number, to: number) => {
    const list = byLine.get(line) ?? [];
    const found = list
      .filter((run) => run.start >= from && run.end <= to)
      .slice(0, 3);
    byLine.set(
      line,
      list.filter((run) => !found.includes(run)),
    );
    return found;
  };
}

function peopleOf(world: SampleWorld, random: SeededRandom) {
  const active = world.people.filter((person) => person.status === "active");
  const busy = new Map<WorldPerson, Set<number>>();
  const shifts = new Map(
    workforceRows(world)
      .shifts!.filter((row) => row.kind === "work")
      .map((row) => [
        `${String(row.person)} ${String(row.start).slice(0, 10)}`,
        [row.start, row.end].map((time) =>
          Number(String(time).slice(11, 13)),
        ) as [number, number],
      ]),
  );
  /** The hours someone works on those days (one shift); none = they change from day to day. */
  const hoursOf = (
    person: WorldPerson,
    days: readonly number[],
  ): readonly [from: number, to: number] | undefined => {
    const own = days.flatMap((day) => {
      const shift = shifts.get(`${person.id} ${isoDay(day)}`);
      return shift ? [shift] : [];
    });
    const [first] = own;
    if (!first) return person.jobFamily === "production" ? [6, 14] : [9, 18];
    return own.every(
      ([from, to]) => from === first[0] && to === first[1] && to - from >= 8,
    )
      ? first
      : undefined;
  };
  /** Someone of the first of these families that has one at work, and free, on all of those days. */
  const picker = (
    families: readonly SampleJobFamily[],
    days: readonly number[],
    {
      grade = 1,
      not,
      isBusy = false,
    }: {
      readonly grade?: number;
      readonly not?: WorldPerson;
      /** The work takes the days: no other of the kind on them. */
      readonly isBusy?: boolean;
    } = {},
  ) => {
    const free = active.filter(
      (person) =>
        person !== not &&
        (!isBusy || hoursOf(person, days)) &&
        days.every(
          (day) =>
            person.hiredOn <= day &&
            !world.isAbsent(person, day) &&
            !(isBusy && busy.get(person)?.has(day)),
        ),
    );
    const groups = families.map((family) =>
      free.filter((person) => person.jobFamily === family),
    );
    const group =
      groups
        .map((list) => list.filter((person) => person.grade >= grade))
        .find((list) => list.length) ??
      groups.find((list) => list.length) ??
      free;
    const person = random.pick(group);
    if (isBusy) {
      const held = busy.get(person) ?? new Set<number>();
      for (const day of days) held.add(day);
      busy.set(person, held);
    }
    return person;
  };
  return { picker, hoursOf };
}

function plansOf(world: SampleWorld, lines: readonly WorldLocation[]): Plan[] {
  const { counts, now, start: yearStart } = world;
  const random = world.stream("production-plans");
  const items = new Map(
    conceptRows(world).items!.map((row) => [row.code, row]),
  );
  const sites = new Map(world.locations.map((spot) => [spot.code, spot.site]));
  const { stock, stockDocs, stockLines } = inventoryRows(world);
  const { salesOrders, salesLines } = salesRows(world);
  const docs = new Map(stockDocs!.map((row) => [row.id, row]));
  const orders = new Map(salesOrders!.map((row) => [row.id, row]));
  const kept = new Set([...stock!, ...stockLines!].map((row) => row.item));

  const received = stockLines!.flatMap((line): Need[] => {
    const doc = docs.get(line.doc)!;
    const day = dayAt(doc.date);
    return doc.kind === "in" &&
      doc.status === "done" &&
      !doc.partner &&
      day >= yearStart
      ? [
          {
            doc: doc.id,
            item: items.get(line.item)!,
            quantity: line.quantity as number,
            day,
            site: sites.get(doc.to as string)!,
          },
        ]
      : [];
  });
  // (Not on the shelves and from no supplier: it goes from the line to the customer.)
  const own = salesLines!.filter(
    (line) => !kept.has(line.item) && !items.get(line.item)!.supplier,
  );
  const sent = own.flatMap((line): Need[] =>
    line.shippedOn
      ? [
          {
            item: items.get(line.item)!,
            quantity: line.quantity as number,
            day: dayAt(line.shippedOn),
            since: dayAt(orders.get(line.order)!.start),
          },
        ]
      : [],
  );
  const lineOf = (item: SampleRow, site?: number) => {
    const here =
      site === undefined ? lines : lines.filter((line) => line.site === site);
    const list = here.length ? here : lines;
    const code = [...String(item.code)].reduce(
      (sum, letter) => sum + letter.charCodeAt(0),
      0,
    );
    return list[code % list.length]!;
  };

  // ── what is finished: needs of one item close together were one plan
  const plans: Plan[] = [];
  const groups = new Map<string, Need[]>();
  for (const need of [...received, ...sent])
    pushTo(groups, `${need.item.code} ${need.site ?? ""}`, need);
  for (const list of groups.values()) {
    list.sort((a, b) => a.day - b.day);
    while (list.length) {
      const first = list[0]!;
      const group = list.filter(
        (need) =>
          need.day <= first.day + 12 * DAY &&
          (need.since === undefined || need.since < first.day),
      );
      for (const need of group) list.splice(list.indexOf(need), 1);
      const quantity = total(group, (need) => need.quantity);
      // (Done the day before the first of it left; begun after that was asked for.)
      const end = first.day;
      const most =
        first.since === undefined
          ? 18
          : Math.max(5, Math.round((end - first.since) / DAY) - 1);
      const length = Math.min(most, 7 + Math.min(9, Math.ceil(quantity / 8)));
      plans.push({
        docs: group.flatMap(({ doc }) => (doc === undefined ? [] : [doc])),
        item: first.item,
        line: lineOf(first.item, first.site),
        status: "done",
        start: end - length * DAY,
        assembly: end - Math.ceil(length * 0.6) * DAY,
        end,
        quantity,
      });
    }
  }

  // ── what is going on, and what is to come
  const models = new Set<unknown>(
    world.content.products.map((product) => product.model),
  );
  const makes = [
    ...new Set(own.map((line) => items.get(line.item)!)),
    ...[...items.values()].filter(
      (item) => item.kind === "product" && models.has(item.model),
    ),
  ];
  /** As many as a plan of the kind was for so far. */
  const usual = (item: SampleRow) => {
    const past = plans.filter(
      (plan) => plan.status === "done" && plan.item.kind === item.kind,
    );
    const like = past.length
      ? random.pick(past).quantity * random.float(0.8, 1.2)
      : item.kind === "product"
        ? random.int(4, 8)
        : random.int(12, 40);
    return Math.max(4, Math.round(like));
  };
  const open = (status: PlanStatus, from: number, length: number) => {
    const start = now + from * DAY;
    const item = random.pick(makes);
    plans.push({
      item,
      line: lineOf(item),
      status,
      start,
      assembly: start + Math.ceil(length * 0.35) * DAY,
      end: start + length * DAY,
      quantity: usual(item),
    });
  };
  // What someone waits for is made to be there by the day it is due — or as soon as it can be.
  const waiting = [
    ...own.flatMap((line) => {
      const order = orders.get(line.order)!;
      return line.shippedOn || order.status === "cancelled"
        ? []
        : [
            {
              item: items.get(line.item)!,
              quantity: line.quantity as number,
              since: dayAt(order.start),
              due: dayAt(order.end),
              site: undefined,
            },
          ];
    }),
    ...stockLines!.flatMap((line) => {
      const doc = docs.get(line.doc)!;
      return doc.kind === "in" &&
        !doc.partner &&
        doc.status !== "done" &&
        doc.status !== "cancelled"
        ? [
            {
              item: items.get(line.item)!,
              quantity: line.quantity as number,
              since: undefined,
              due: now + random.int(4, 9) * DAY,
              site: sites.get(doc.to as string)!,
            },
          ]
        : [];
    }),
  ];
  for (const { item, quantity, since, due, site } of waiting) {
    const end = Math.max(now + 4 * DAY, due - random.int(0, 2) * DAY);
    const length = random.int(8, 13);
    const start = Math.max(
      end - length * DAY,
      since === undefined ? -Infinity : Math.min(since, end - 4 * DAY),
    );
    // (Begun already, with something made and something left — or not begun.)
    const isBegun = start < now - DAY && quantity > 1;
    const from = isBegun ? start : Math.max(start, now + DAY);
    plans.push({
      item,
      line: lineOf(item, site),
      status: isBegun ? "active" : "confirmed",
      start: from,
      assembly: isBegun
        ? now - DAY
        : from + Math.floor(((end - DAY - from) / DAY) * 0.35) * DAY,
      end,
      quantity,
    });
  }
  const some = (part: number) =>
    Math.max(1, Math.round(counts.productionPlans / part));
  for (let index = 0; index < some(10); index += 1)
    open("active", -random.int(8, 11), random.int(14, 18));
  for (let index = 0; index < some(15); index += 1)
    open("confirmed", random.int(1, 9), random.int(9, 15));
  for (let index = 0; index < some(12); index += 1)
    open("planned", random.int(10, 35), random.int(9, 15));
  return plans;
}

/** Each line's twelve months: what was to be finished, what was made and how long it took. */
function monthlyRows(
  world: SampleWorld,
  lines: readonly WorldLocation[],
  /** Each plan's units, over the days of its assembly. */
  plans: readonly {
    readonly line: WorldLocation;
    readonly from: number;
    readonly to: number;
    readonly planned: number;
  }[],
  outputs: readonly {
    readonly row: SampleRow;
    readonly day: number;
    readonly line: WorldLocation;
  }[],
): SampleRow[] {
  const first = new Date(world.start);
  const id = numberer("MP");
  return Array.from({ length: 12 }, (_, index) =>
    isoDay(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1),
    ).slice(0, 7),
  ).flatMap((month) =>
    lines.map((line): SampleRow => {
      const [year, index] = month.split("-").map(Number) as [number, number];
      const nextMonth = Date.UTC(year, index, 1);
      const own = outputs.filter(
        (output) =>
          output.line === line && isoDay(output.day).slice(0, 7) === month,
      );
      const good = total(own, ({ row }) => row.good as number);
      const bad = total(own, ({ row }) => row.bad as number);
      return {
        id: id(),
        month,
        line: line.code,
        planned: total(
          plans.filter((plan) => plan.line === line),
          ({ from, to, planned }) => {
            const until = (time: number) =>
              Math.round(
                (planned * Math.min(Math.max(time - from, 0), to - from)) /
                  (to - from),
              );
            return until(nextMonth) - until(dayAt(`${month}-01`));
          },
        ),
        good,
        bad,
        ...(good + bad ? { badRate: share(bad, good + bad) } : {}),
        hours:
          Math.round(total(own, ({ row }) => row.hours as number) * 10) / 10,
      };
    }),
  );
}
