/**
 * ADR-355 G4 — one person, one day: what the work schedule says of someone and what the other models'
 * rows have them do, read against each other. Each model alone can be right while the two are not.
 */
import type { SampleRow, SampleRows } from "../../types";

const day = (value: unknown) => String(value).slice(0, 10);
/** Who did what when: table · person · from · to (a day; absent = that day only). */
const WORK: readonly (readonly [
  table: string,
  person: string,
  from: string,
  to?: string,
])[] = [
  ["mounts", "worker", "start"],
  ["opSchedules", "operator", "start"],
  ["opRecords", "operator", "date"],
  ["inspections", "inspector", "date"],
  ["workOrders", "owner", "start", "end"],
  ["workOrders", "owner", "registeredAt"],
  ["stockDocs", "owner", "date"],
  ["stockDocs", "owner", "registeredAt"],
  ["shipments", "driver", "departAt", "arriveAt"],
  ["countRounds", "owner", "start"],
  ["countLines", "counter", "countedAt"],
  ["stockAdjustments", "approver", "date"],
  ["purchaseOrders", "owner", "start"],
  ["purchaseOrders", "owner", "registeredAt"],
  ["receiptChecks", "checker", "date"],
  ["requests", "requester", "registeredAt"],
  ["requests", "requester", "requestedOn"],
  ["approvals", "approver", "decidedAt"],
  ["opportunities", "owner", "createdOn"],
  ["activities", "owner", "start", "end"],
  ["salesOrders", "owner", "start"],
  ["inquiries", "owner", "openedAt"],
  ["inquiries", "owner", "closedAt"],
  ["productionPlans", "owner", "start"],
  ["jobOrders", "worker", "start", "end"],
  ["qualityChecks", "checker", "date"],
  ["defectActions", "owner", "openedOn"],
  ["defectActions", "owner", "closedOn"],
  ["contracts", "owner", "start"],
  ["projects", "owner", "start"],
  ["projectMembers", "person", "start"],
  ["contents", "author", "updatedAt"],
  ["reviews", "reviewer", "at"],
  ["comments", "writer", "writtenAt"],
  ["todos", "owner", "doneAt"],
  // (Of the model's own tables, a long leave only: a course may end in a check.)
  ["assignments", "person", "start"],
  ["personSkills", "person", "checkedOn"],
];

export function absenceFacts(rows: SampleRows): string[] {
  const out: string[] = [];
  const hiredOn = new Map(
    rows.people!.map((row) => [row.id, String(row.hiredOn)]),
  );
  const away = new Map<unknown, SampleRow[]>();
  const shifts = new Map<string, SampleRow>();
  for (const row of rows.shifts!)
    if (row.kind === "work") shifts.set(`${row.person} ${day(row.start)}`, row);
    else away.set(row.person, [...(away.get(row.person) ?? []), row]);
  for (const [table, person, from, to] of WORK)
    for (const row of rows[table] ?? []) {
      if (row[from] === undefined || row[person] === undefined) continue;
      if (day(row[from]) < hiredOn.get(row[person])!)
        out.push(`hired ${table}.${from} ${JSON.stringify(row)}`);
      if (table === "opSchedules" && row.status === "cancelled") continue;
      const isAllDay = row.allDay === true;
      const clash = (away.get(row[person]) ?? []).find(
        (item) =>
          day(item.start) <= day(row[from]) && day(row[from]) < day(item.end),
      );
      // (Work over several days: no part of it falls in an absence.)
      const during =
        to &&
        (away.get(row[person]) ?? []).find(
          (item) =>
            day(item.start) < day(row[to]) + (isAllDay ? "" : "~") &&
            day(row[from]) < day(item.end),
        );
      const found = clash ?? during;
      if (found) out.push(`${table} ${JSON.stringify([row, found])}`);
    }
  // What was done in the system — but for a sign-in — was not done by someone away.
  const holder = new Map(rows.users!.map((row) => [row.id, row.person]));
  for (const log of rows.auditLogs ?? []) {
    if (log.action === "login") continue;
    const found = (away.get(holder.get(log.actor)) ?? []).find(
      (item) => day(item.start) <= day(log.at) && day(log.at) < day(item.end),
    );
    if (found) out.push(`auditLogs ${JSON.stringify([log, found])}`);
  }
  // A run is within the shift of that day.
  for (const run of rows.opSchedules ?? []) {
    if (run.status === "cancelled") continue;
    const shift = shifts.get(`${run.operator} ${day(run.start)}`);
    if (
      shift &&
      (String(shift.start) > String(run.start) ||
        String(shift.end) < String(run.end))
    )
      out.push(`shift ${JSON.stringify([run, shift])}`);
  }
  // So is each day of a work order that takes several.
  for (const job of rows.jobOrders ?? []) {
    if (job.worker === undefined) continue;
    const [from, to] = [job.start, job.end].map((time) =>
      String(time).slice(11),
    ) as [string, string];
    for (
      let time = Date.parse(`${day(job.start)}T00:00:00Z`);
      time <= Date.parse(`${day(job.end)}T00:00:00Z`);
      time += 86_400_000
    ) {
      const date = new Date(time).toISOString().slice(0, 10);
      const shift = shifts.get(`${job.worker} ${date}`);
      if (
        shift &&
        (String(shift.start) > `${date}T${from}` ||
          String(shift.end) < `${date}T${to}`)
      )
        out.push(`shift ${JSON.stringify([job, shift])}`);
    }
  }
  return out;
}
