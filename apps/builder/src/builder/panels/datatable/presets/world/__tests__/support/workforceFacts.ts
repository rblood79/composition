/**
 * ADR-355 G4 — the facts of organization and people (breakdown §4.3, H1 ~ H5), counted again from the
 * rows of a document. They are of the people the assignments cover — someone added to the shared
 * table has no assignment, and says nothing about them.
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
const at = (value: unknown) =>
  value === undefined || value === null
    ? Infinity
    : Date.parse(
        String(value).length > 10 ? `${value}Z` : `${value}T00:00:00Z`,
      );
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;

/** The messages of what does not hold (an empty list = every fact holds). */
export function workforceFacts(rows: SampleRows, refDate: string): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const now = at(refDate);
  const by = (table: string, key: string) =>
    new Map(rows[table]!.map((row) => [row[key], row]));
  const people = by("people", "id");
  const orgs = by("orgs", "code");
  const jobs = by("jobs", "code");
  const skills = by("skills", "code");
  const own = new Map<unknown, SampleRow[]>();
  for (const row of rows.assignments!)
    own.set(row.person, [...(own.get(row.person) ?? []), row]);

  // H1 — an unbroken line from the day each came to where each is
  for (const [id, list] of own) {
    const person = people.get(id)!;
    const steps = [...list].sort((a, b) => at(a.start) - at(b.start));
    const [first, last] = [steps[0]!, steps.at(-1)!];
    say("H1 first", first.kind === "join", first);
    say("H1 hired", first.start === person.hiredOn, first);
    say("H1 now", last.org === person.org, last);
    say(
      "H1 end",
      (last.end ?? undefined) === (person.leftOn ?? undefined) &&
        (person.status === "retired") === has(last.end),
      last,
    );
    say(
      "H1 job",
      jobs.get(last.job)?.parent ===
        `J-${String(person.jobFamily).slice(0, 3).toUpperCase()}`,
      last,
    );
    // (The higher the grade, the higher the job: four and above lead.)
    const top = Math.max(
      ...[...jobs.values()]
        .filter((job) => job.parent === jobs.get(last.job)?.parent)
        .map((job) => Number(String(job.code).split("-")[2])),
    );
    const grade = Number(String(person.grade).slice(1));
    say(
      "H1 grade",
      Number(String(last.job).split("-")[2]) ===
        (top === 4 ? Math.min(grade, 4) : grade >= 4 ? 2 : 1),
      [last, person.grade],
    );
    for (const [index, step] of steps.entries()) {
      say(
        "H1 span",
        at(step.end) > at(step.start) && at(step.start) <= now,
        step,
      );
      if (!index) continue;
      const before = steps[index - 1]!;
      say("H1 unbroken", before.end === step.start, step);
      say(
        "H1 change",
        step.kind === "move"
          ? before.org !== step.org && before.job === step.job
          : step.kind === "promote" &&
              before.org === step.org &&
              String(before.job) < String(step.job) &&
              jobs.get(before.job)?.parent === jobs.get(step.job)?.parent,
        step,
      );
    }
  }
  const covered = [...own.keys()].map((id) => people.get(id)!);

  // H2
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(now);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 11 + index, 1);
  });
  const units = new Set(rows.monthlyHeadcount!.map((row) => row.org));
  say(
    "H2 months",
    rows.monthlyHeadcount!.length === units.size * 12 &&
      [...own.values()].flat().every((row) => units.has(row.org)),
    units.size,
  );
  const inUnit = new Map<unknown, SampleRow[]>();
  for (const row of rows.assignments!)
    inUnit.set(row.org, [...(inUnit.get(row.org) ?? []), row]);
  const before = new Map(
    [...own].flatMap(([, list]) =>
      list.map(
        (row) =>
          [
            row,
            list.find((item) => has(item.end) && item.end === row.start),
          ] as const,
      ),
    ),
  );
  const sums = new Map<string, { in: number; out: number }>();
  for (const unit of units) {
    let previous: SampleRow | undefined;
    for (const month of months) {
      const name = new Date(month).toISOString().slice(0, 7);
      const row = rows.monthlyHeadcount!.find(
        (item) => item.org === unit && item.month === name,
      );
      say("H2 month", !!row, [unit, name]);
      if (!row) continue;
      const next = new Date(month);
      const until = Math.min(
        Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 1),
        now + DAY,
      );
      const here = inUnit.get(unit) ?? [];
      // (On the last day: come by then, and not gone by then.)
      const there = here.filter(
        (item) => at(item.start) <= until - DAY && at(item.end) > until - DAY,
      ).length;
      const within = (value: unknown) =>
        at(value) >= month && at(value) < until;
      const came = here.filter((item) => within(item.start));
      say("H2 closing", row.closing === there, row);
      say(
        "H2 sum",
        row.closing ===
          num(row.opening) +
            num(row.joined) -
            num(row.left) +
            num(row.movedIn) -
            num(row.movedOut),
        row,
      );
      say(
        "H2 joined",
        row.joined === came.filter((item) => item.kind === "join").length,
        row,
      );
      say(
        "H2 moved in",
        row.movedIn === came.filter((item) => item.kind === "move").length,
        row,
      );
      say(
        "H2 moved out",
        row.movedOut ===
          rows.assignments!.filter(
            (item) =>
              item.kind === "move" &&
              within(item.start) &&
              before.get(item)?.org === unit,
          ).length,
        row,
      );
      if (previous) say("H2 opening", row.opening === previous.closing, row);
      say("H2 capacity", row.capacity === orgs.get(unit)!.capacity, row);
      previous = row;
      const sum = sums.get(name) ?? { in: 0, out: 0 };
      sums.set(name, {
        in: sum.in + num(row.movedIn),
        out: sum.out + num(row.movedOut),
      });
    }
  }
  for (const [month, sum] of sums)
    say("H2 moves meet", sum.in === sum.out, [month, sum]);

  // H3
  const pairs = new Set<string>();
  for (const row of rows.personSkills!) {
    const pair = `${row.person} ${row.skill}`;
    say("H3 once", !pairs.has(pair), row);
    pairs.add(pair);
    const person = people.get(row.person);
    say(
      "H3 checked",
      !!person &&
        !!skills.get(row.skill) &&
        person.status !== "retired" &&
        at(row.checkedOn) >= at(person.hiredOn) &&
        at(row.checkedOn) < now &&
        at(row.expiresOn) > at(row.checkedOn),
      row,
    );
    say(
      "H3 level",
      Number.isInteger(row.level) && num(row.level) >= 1 && num(row.level) <= 5,
      row,
    );
  }
  say(
    "H3 lapsed",
    rows.personSkills!.some((row) => at(row.expiresOn) < now),
  );

  // H4 — who is away today is who the shared table says
  const away = new Map<unknown, unknown>();
  const shifts = new Map<unknown, SampleRow[]>();
  for (const row of rows.shifts!) {
    const person = people.get(row.person)!;
    say(
      "H4 in post",
      person.status !== "retired" && at(row.start) >= at(person.hiredOn),
      row,
    );
    say(
      "H4 span",
      at(row.end) > at(row.start) &&
        row.allDay === (String(row.start).length === 10),
      row,
    );
    shifts.set(row.person, [...(shifts.get(row.person) ?? []), row]);
    if (
      (row.kind === "leave" || row.kind === "training") &&
      at(row.start) <= now &&
      now < at(row.end)
    )
      away.set(row.person, row.kind);
  }
  for (const [id, list] of shifts) {
    const spans = [...list].sort((a, b) => at(a.start) - at(b.start));
    say(
      "H4 one at a time",
      spans.every(
        (row, index) => !index || at(spans[index - 1]!.end) <= at(row.start),
      ),
      id,
    );
  }
  for (const person of covered) {
    if (person.status === "retired") continue;
    const kind = away.get(person.id);
    say(
      "H4 today",
      person.availability ===
        (kind === "leave"
          ? "off"
          : kind === "training"
            ? "training"
            : "available"),
      [person.id, person.availability, kind],
    );
  }

  // H5
  for (const row of rows.hiringPlans!) {
    const hired = rows.assignments!.filter(
      (item) =>
        item.kind === "join" &&
        item.org === row.org &&
        item.job === row.job &&
        at(item.start) >= at(row.start) &&
        at(item.start) < at(row.end),
    ).length;
    say("H5 hired", row.hired === hired, row);
    say("H5 target", num(row.planned) > 0 && num(row.planned) >= hired, row);
    say(
      "H5 progress",
      row.progress === Math.round((hired / num(row.planned)) * 1000) / 10,
      row,
    );
    const isOver = at(row.end) <= now;
    say(
      "H5 state",
      row.status ===
        (at(row.start) > now
          ? "planned"
          : !isOver
            ? "active"
            : hired < num(row.planned)
              ? "short"
              : "done"),
      row,
    );
    const owner = people.get(row.owner);
    say(
      "H5 owner",
      owner?.status === "active" &&
        at(owner.hiredOn) <= Math.min(at(row.start), now),
      row,
    );
  }
  return out;
}
