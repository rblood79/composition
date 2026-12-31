/**
 * ADR-355 G4 — the facts of production and quality (breakdown §4.5, M1 ~ M9), counted again from the
 * rows of a document. With the other models' tables there, what was finished is what the shelves
 * received and the customers were sent (M8), and a machine's order is a run it had (M9).
 */
import type { SampleRow, SampleRows } from "../../types";

const day = (value: unknown) => String(value).slice(0, 10);
const month = (value: unknown) => String(value).slice(0, 7);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const total = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);
const near = (a: unknown, b: number) => Math.abs(num(a) - b) < 0.051;

/** What of a plan falls in a month: as many as the days of its assembly in it, evenly. */
function plannedIn(plan: SampleRow, job: SampleRow | undefined, of: string) {
  const at = (value: unknown) => Date.parse(`${day(value)}T00:00:00Z`);
  const [from, to] = [at(job?.start), at(job?.end) + 86_400_000];
  const [year, index] = of.split("-").map(Number) as [number, number];
  const until = (time: number) =>
    Math.round(
      (num(plan.planned) * Math.min(Math.max(time - from, 0), to - from)) /
        (to - from),
    );
  return until(Date.UTC(year, index, 1)) - until(Date.UTC(year, index - 1, 1));
}

/** The messages of what does not hold (an empty list = every fact holds). */
export function productionFacts(rows: SampleRows, refDate: string): string[] {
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
  const places = by("locations", "code");
  const assets = by("assets", "code");
  const plans = by("productionPlans", "id");
  const jobs = by("jobOrders", "id");
  const outputs = by("outputs", "id");
  const checks = by("qualityChecks", "id");
  const jobsOf = group(rows.jobOrders!, "plan");
  const outputsOf = group(rows.outputs!, "plan");
  const usesOf = group(rows.materialUses!, "job");
  const checksOf = group(rows.qualityChecks!, "output");
  const children = group(
    rows.items!.filter((row) => has(row.parent)),
    "parent",
  );
  const inPost = (id: unknown, on: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && day(person.hiredOn) <= day(on);
  };
  const siteOf = (code: unknown): unknown => {
    let place = places.get(code);
    while (place && has(place.parent)) place = places.get(place.parent);
    return place?.code;
  };
  /** How many of each part are in one, however deep. */
  const partsOf = (code: unknown, each = 1): [unknown, number][] =>
    (children.get(code) ?? []).flatMap((row) => {
      const count = each * num(row.perParent);
      return children.has(row.code)
        ? partsOf(row.code, count)
        : [[row.code, count] as [unknown, number]];
    });

  const busy = new Map<unknown, SampleRow[]>();
  for (const plan of rows.productionPlans!) {
    const own = jobsOf.get(plan.id) ?? [];
    const made = outputsOf.get(plan.id) ?? [];
    const status = String(plan.status);
    const isBegun = status === "active" || status === "done";
    // M1
    const product = items.get(plan.product);
    say(
      "M1 made here",
      ["product", "assembly"].includes(String(product?.kind)) &&
        !has(product?.supplier) &&
        children.has(plan.product),
      plan,
    );
    say("M1 line", places.get(plan.line)?.kind === "zone", plan);
    say("M1 owner", inPost(plan.owner, plan.start), plan);
    // M2
    say("M2 dates", day(plan.start) < day(plan.end), plan);
    say(
      "M2 state",
      status === "done"
        ? day(plan.end) <= refDate
        : status === "active"
          ? day(plan.start) < refDate && day(plan.end) > refDate
          : day(plan.start) > refDate,
      plan,
    );
    const whole = own.filter((job) => !has(job.parent));
    const steps = own.filter((job) => has(job.parent));
    say(
      "M2 one whole",
      whole.length === 1 &&
        steps.length > 1 &&
        steps.every((job) => job.parent === whole[0]!.id),
      own,
    );
    for (const job of own) {
      say(
        "M2 within the plan",
        day(job.start) >= day(plan.start) &&
          String(job.start) < String(job.end) &&
          day(job.end) < day(plan.end),
        [job, plan],
      );
      say("M2 quantity", job.planned === plan.planned, [job, plan]);
      say(
        "M2 progress",
        job.status === "done"
          ? job.progress === 100 && day(job.end) <= refDate
          : job.status === "waiting"
            ? job.progress === 0
            : num(job.progress) > 0 && num(job.progress) < 100,
        job,
      );
      say(
        "M2 done together",
        status === "done"
          ? job.status === "done"
          : isBegun || job.status === "waiting",
        [job, plan],
      );
    }
    for (const job of steps) {
      say("M2 worker", inPost(job.worker, job.start), job);
      for (const id of job.predecessors as unknown[])
        say(
          "M2 in turn",
          String(jobs.get(id)?.end) <= String(job.start) &&
            jobs.get(id)?.plan === plan.id,
          [job, jobs.get(id)],
        );
      if (has(job.machine))
        busy.set(job.machine, [...(busy.get(job.machine) ?? []), job]);
      busy.set(job.worker, [...(busy.get(job.worker) ?? []), job]);
    }
    // M4
    const good = total(made.map((row) => num(row.good)));
    const all = good + total(made.map((row) => num(row.bad)));
    say(
      "M4 made",
      status === "done"
        ? all === plan.planned && good >= num(plan.planned) * 0.5
        : status === "active"
          ? all > 0 && all < num(plan.planned)
          : !made.length,
      [plan, all],
    );
    say("M4 progress", near(plan.progress, (all / num(plan.planned)) * 100), [
      plan,
      all,
    ]);
    // M3
    const uses = own.flatMap((job) => usesOf.get(job.id) ?? []);
    const expected = isBegun
      ? partsOf(plan.product).map(
          ([code, each]) => `${code}×${each * num(plan.planned)}`,
        )
      : [];
    say(
      "M3 parts",
      uses
        .map((row) => `${row.item}×${row.quantity}`)
        .sort()
        .join() === expected.sort().join(),
      [plan, uses.length, expected.length],
    );
  }
  for (const list of busy.values()) {
    list.sort((a, b) => String(a.start).localeCompare(String(b.start)));
    for (const [index, job] of list.entries())
      if (index)
        say(
          "M2 one at a time",
          String(list[index - 1]!.end) <= String(job.start),
          [list[index - 1], job],
        );
  }
  for (const use of rows.materialUses!)
    say("M3 unit", use.unit === items.get(use.item)?.unit, use);
  for (const row of rows.outputs!) {
    const job = jobs.get(row.job);
    say(
      "M4 same plan",
      row.plan === job?.plan && row.item === plans.get(row.plan)?.product,
      row,
    );
    say("M4 by hand once", job?.process === "assemble", [row, job]);
    say(
      "M4 in its days",
      day(job?.start) <= day(row.date) &&
        day(row.date) <= day(job?.end) &&
        day(row.date) <= refDate,
      [row, job],
    );
    say(
      "M4 amounts",
      num(row.good) > 0 &&
        num(row.bad) >= 0 &&
        num(row.hours) > 0 &&
        num(row.hours) <= 12 &&
        row.unit === items.get(row.item)?.unit,
      row,
    );
    const daily = (checksOf.get(row.id) ?? []).filter(
      (check) => check.kind === "process",
    );
    say(
      "M7 checked whole",
      daily.length === 1 &&
        daily[0]!.checked === num(row.good) + num(row.bad) &&
        daily[0]!.bad === row.bad &&
        daily[0]!.date === row.date,
      [row, daily],
    );
  }
  for (const plan of rows.productionPlans!) {
    // (What leaves is inspected once, by whoever the order says, on that day.)
    const final = (outputsOf.get(plan.id) ?? []).flatMap((row) =>
      (checksOf.get(row.id) ?? []).filter((check) => check.kind === "final"),
    );
    const job = (jobsOf.get(plan.id) ?? []).find(
      (row) => row.process === "inspect",
    );
    say(
      "M7 inspected once",
      plan.status === "done"
        ? final.length === 1 &&
            final[0]!.checked ===
              total(
                (outputsOf.get(plan.id) ?? []).map((row) => num(row.good)),
              ) &&
            final[0]!.checker === job?.worker &&
            day(final[0]!.date) === day(job?.start)
        : !final.length,
      [plan, job, final],
    );
  }
  // M7
  for (const check of rows.qualityChecks!) {
    const output = outputs.get(check.output);
    const isIn =
      num(check.lower) <= num(check.value) &&
      num(check.value) <= num(check.upper);
    say("M7 limits", num(check.lower) < num(check.upper), check);
    say(
      "M7 result",
      check.result === (!isIn ? "fail" : num(check.bad) ? "partial" : "pass"),
      check,
    );
    say(
      "M7 amounts",
      num(check.checked) > 0 &&
        num(check.bad) <= num(check.checked) &&
        (check.kind === "final" ||
          num(check.checked) <= num(output?.good) + num(output?.bad)),
      [check, output],
    );
    say(
      "M7 checker",
      inPost(check.checker, check.date) &&
        check.checker !== jobs.get(output?.job)?.worker,
      check,
    );
    say(
      "M7 date",
      day(output?.date) <= day(check.date) && day(check.date) <= refDate,
      [check, output],
    );
  }
  say(
    "M7 some out of tolerance",
    rows.qualityChecks!.some((row) => num(row.value) > num(row.upper)),
  );
  // M5
  for (const action of rows.defectActions!) {
    const check = checks.get(action.check);
    const isClosed = action.status === "closed";
    say("M5 of a flaw", !!check && check.result !== "pass", [action, check]);
    say(
      "M5 closed",
      isClosed === has(action.closedOn) &&
        isClosed === has(action.action) &&
        (!isClosed || has(action.cause)),
      action,
    );
    say(
      "M5 dates",
      day(check?.date) <= day(action.openedOn) &&
        (!isClosed ||
          (day(action.openedOn) <= day(action.closedOn) &&
            day(action.closedOn) <= refDate)),
      [action, check],
    );
    const plan = outputs.get(check?.output)?.plan;
    say(
      "M5 cause",
      action.cause !== "machine" ||
        (jobsOf.get(plan) ?? []).some((job) => has(job.machine)),
      [action, plan],
    );
    say("M5 owner", inPost(action.owner, action.openedOn), action);
  }
  say(
    "M5 once",
    new Set(rows.defectActions!.map((row) => row.check)).size ===
      rows.defectActions!.length,
  );
  // M6
  const lineOf = (output: SampleRow) => plans.get(output.plan)?.line;
  for (const row of rows.monthlyProduction!) {
    const own = rows.outputs!.filter(
      (output) =>
        lineOf(output) === row.line && month(output.date) === row.month,
    );
    const good = total(own.map((output) => num(output.good)));
    const bad = total(own.map((output) => num(output.bad)));
    say("M6 good", row.good === good && row.bad === bad, row);
    say(
      "M6 rate",
      good + bad
        ? near(row.badRate, (bad / (good + bad)) * 100)
        : !has(row.badRate),
      row,
    );
    say(
      "M6 hours",
      near(row.hours, total(own.map((output) => num(output.hours)))),
      row,
    );
    say(
      "M6 planned",
      row.planned ===
        total(
          rows
            .productionPlans!.filter((plan) => plan.line === row.line)
            .map((plan) =>
              plannedIn(
                plan,
                (jobsOf.get(plan.id) ?? []).find(
                  (job) => job.process === "assemble",
                ),
                String(row.month),
              ),
            ),
        ),
      row,
    );
  }
  for (const list of group(rows.monthlyProduction!, "line").values())
    say(
      "M6 months",
      list.length === 12 && new Set(list.map((row) => row.month)).size === 12,
      list[0],
    );

  // M8
  if (rows.stockDocs && rows.salesOrders) {
    const docs = by("stockDocs", "id");
    const kept = new Set(
      [...rows.stock!, ...rows.stockLines!].map((row) => row.item),
    );
    const first = [...rows.monthlyProduction!].map((row) => String(row.month));
    const since = first.sort()[0]!;
    const gone = [
      ...rows.stockLines!.flatMap((line) => {
        const doc = docs.get(line.doc)!;
        return doc.kind === "in" &&
          doc.status === "done" &&
          !has(doc.partner) &&
          month(doc.date) >= since
          ? [
              {
                key: `${line.item} ${siteOf(doc.to)}`,
                day: day(doc.date),
                quantity: num(line.quantity),
              },
            ]
          : [];
      }),
      ...rows.salesLines!.flatMap((line) =>
        has(line.shippedOn) &&
        !kept.has(line.item) &&
        !has(items.get(line.item)?.supplier)
          ? [
              {
                key: String(line.item),
                day: day(line.shippedOn),
                quantity: num(line.shipped),
              },
            ]
          : [],
      ),
    ];
    const done = rows
      .productionPlans!.filter((plan) => plan.status === "done")
      .map((plan) => ({
        key: kept.has(plan.product)
          ? `${plan.product} ${siteOf(plan.line)}`
          : String(plan.product),
        day: day(plan.end),
        quantity: total(
          (outputsOf.get(plan.id) ?? []).map((row) => num(row.good)),
        ),
      }));
    for (const key of new Set([...gone, ...done].map((row) => row.key))) {
      const left = gone.filter((row) => row.key === key);
      const made = done.filter((row) => row.key === key);
      const sum = (list: typeof gone, until = "9999") =>
        total(
          list.filter((row) => row.day <= until).map((row) => row.quantity),
        );
      say("M8 as many", sum(left) === sum(made), [key, sum(left), sum(made)]);
      for (const { day: until } of left)
        say("M8 made before", sum(left, until) <= sum(made, until), [
          key,
          until,
        ]);
    }
  }
  // M8 — what a customer waits for is on its way: finished by the day it is due, if that can be
  if (rows.stockDocs && rows.salesOrders) {
    const kept = new Set(
      [...rows.stock!, ...rows.stockLines!].map((row) => row.item),
    );
    const orders = by("salesOrders", "id");
    const soon = new Date(Date.parse(`${refDate}T00:00:00Z`) + 4 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    for (const line of rows.salesLines!) {
      const order = orders.get(line.order)!;
      if (
        has(line.shippedOn) ||
        order.status === "cancelled" ||
        kept.has(line.item) ||
        has(items.get(line.item)?.supplier)
      )
        continue;
      say(
        "M8 in time",
        rows.productionPlans!.some(
          (plan) =>
            plan.product === line.item &&
            plan.status !== "done" &&
            num(plan.planned) >= num(line.quantity) &&
            (day(plan.end) <= day(order.end) ||
              (day(order.end) < soon && day(plan.end) <= soon)),
        ),
        [line, order],
      );
    }
  }
  // M9
  if (rows.opSchedules) {
    const runs = new Set(
      rows.opSchedules
        .filter((run) => run.status !== "cancelled" && run.kind === "training")
        .map((run) => `${run.asset} ${run.operator} ${run.start} ${run.end}`),
    );
    for (const job of rows.jobOrders!)
      if (has(job.machine))
        say(
          "M9 is a run",
          runs.has(`${job.machine} ${job.worker} ${job.start} ${job.end}`),
          job,
        );
  }
  return out;
}
