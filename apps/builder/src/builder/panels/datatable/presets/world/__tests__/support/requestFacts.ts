/**
 * ADR-355 G4 — the facts of requests and approvals (breakdown §4.7, Q1 ~ Q7), counted again from the
 * rows of a document. With the other models' tables there, what a request led to is in them (Q7), and
 * who asked and who agreed held that post then (Q3).
 */
import type { SampleRow, SampleRows } from "../../types";

const day = (value: unknown) => String(value).slice(0, 10);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const OPEN = ["draft", "sent", "review", "approved", "active"];

/** The messages of what does not hold (an empty list = every fact holds). */
export function requestFacts(rows: SampleRows, refDate: string): string[] {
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
  const orgs = by("orgs", "code");
  const items = by("items", "code");
  const assets = by("assets", "code");
  const places = by("locations", "code");
  const linesOf = group(rows.requestLines!, "request");
  const stepsOf = group(rows.approvals!, "request");
  const posts = rows.assignments && group(rows.assignments, "person");
  const inPost = (id: unknown, on: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && day(person.hiredOn) <= day(on);
  };
  /** Where someone was that day, when the assignments are there to say. */
  const wasIn = (id: unknown, org: unknown, on: unknown) =>
    !posts ||
    posts
      .get(id)
      ?.some(
        (row) =>
          row.org === org &&
          day(row.start) <= day(on) &&
          (!has(row.end) || day(on) < day(row.end)),
      ) === true;
  const isAbove = (org: unknown, of: unknown) => {
    for (let at = orgs.get(of); at; at = orgs.get(at.parent))
      if (at.code === org) return true;
    return false;
  };

  /** The types a unit's assets are of: it has no use for another type's parts. */
  const typeOf = (asset: SampleRow) => items.get(asset.item)?.model;
  const types = new Set(rows.assets!.map(typeOf));
  const typesOf = new Map<unknown, Set<unknown>>();
  for (const asset of rows.assets!)
    typesOf.set(
      asset.org,
      (typesOf.get(asset.org) ?? new Set()).add(typeOf(asset)),
    );

  let overdue = 0;
  for (const request of rows.requests!) {
    const own = linesOf.get(request.id) ?? [];
    const steps = stepsOf.get(request.id) ?? [];
    const status = String(request.status);
    const isRepair = request.kind === "repair";
    // Q1
    say("Q1 lines", isRepair ? !own.length : own.length > 0, request);
    say(
      "Q1 items once",
      new Set(own.map((row) => row.item)).size === own.length,
      own,
    );
    say("Q1 asset", isRepair === assets.has(request.asset), request);
    say("Q1 place", places.get(request.place)?.kind === "spot", request);
    const held = typesOf.get(request.org);
    say(
      "Q3 own types",
      !held ||
        own.every((row) => {
          const { model } = items.get(row.item)!;
          return !types.has(model) || held.has(model);
        }),
      [request, own],
    );
    // Q2
    say(
      "Q2 order",
      steps.every((step, index) => step.order === index + 1),
      steps,
    );
    const last = steps.at(-1);
    const before = steps.slice(0, -1);
    const isAgreed = (list: readonly SampleRow[]) =>
      list.every((step) => step.decision === "approved");
    say(
      "Q2 state",
      status === "draft"
        ? !steps.length
        : status === "sent"
          ? steps.length === 1 && last!.decision === "waiting"
          : status === "review"
            ? before.length > 0 &&
              isAgreed(before) &&
              last!.decision === "waiting"
            : status === "rejected"
              ? isAgreed(before) && last?.decision === "rejected"
              : steps.length > 0 && isAgreed(steps),
      [request, steps],
    );
    for (const step of steps) {
      const isWaiting = step.decision === "waiting";
      say(
        "Q2 progress",
        step.progress === (isWaiting ? "current" : "completed") &&
          has(step.decidedAt) === !isWaiting,
        step,
      );
      say(
        "Q2 comment",
        step.decision !== "rejected" || has(step.comment),
        step,
      );
      // Q3
      const head = people.get(step.approver)!;
      say("Q3 someone else", step.approver !== request.requester, step);
      say("Q3 above", isAbove(head?.org, request.org), [request, step, head]);
      say(
        "Q3 grade",
        String(head?.grade) >= String(people.get(request.requester)?.grade),
        [request, step],
      );
      const on = step.decidedAt ?? refDate;
      say("Q3 in post", inPost(step.approver, on), step);
      say("Q3 there then", wasIn(step.approver, head?.org, on), step);
    }
    say(
      "Q3 one each",
      new Set(steps.map((step) => step.approver)).size === steps.length,
      steps,
    );
    const asker = people.get(request.requester);
    say("Q3 asker", inPost(request.requester, request.registeredAt), request);
    say("Q3 unit", asker?.org === request.org, request);
    say(
      "Q3 asker there then",
      wasIn(request.requester, request.org, request.registeredAt),
      request,
    );
    if (isRepair)
      say(
        "Q3 own asset",
        assets.get(request.asset)?.org === request.org,
        request,
      );
    if (isRepair) {
      say(
        "Q4 asset was there",
        day(assets.get(request.asset)?.introducedOn) <=
          day(request.registeredAt),
        request,
      );
      // (What is in for repair is not asked to be repaired.)
      say(
        "Q4 asset was in use",
        !(rows.workOrders ?? []).some(
          (work) =>
            work.asset === request.asset &&
            !has(work.parent) &&
            day(work.start) <= day(request.registeredAt) &&
            day(request.registeredAt) < day(work.end),
        ),
        request,
      );
    }
    // Q4
    const times = [
      request.registeredAt,
      ...steps.flatMap((step) => step.decidedAt ?? []),
    ].map(String);
    say(
      "Q4 in turn",
      times.every((time, index) => !index || times[index - 1]! < time),
      times,
    );
    say(
      "Q4 asked",
      status === "draft"
        ? !has(request.requestedOn)
        : day(request.requestedOn) === day(request.registeredAt),
      request,
    );
    say("Q4 by now", day(times.at(-1)) <= refDate, request);
    say(
      "Q4 done",
      status === "done"
        ? day(times.at(-1)) <= day(request.doneOn) &&
            day(request.doneOn) <= refDate
        : !has(request.doneOn),
      request,
    );
    say(
      "Q4 needed",
      day(request.registeredAt) < day(request.neededOn),
      request,
    );
    if (OPEN.includes(status) && day(request.neededOn) < refDate) overdue += 1;
  }
  say("Q4 some overdue", overdue > 0);
  for (const line of rows.requestLines!) {
    const item = items.get(line.item);
    say(
      "Q1 unit and price",
      line.unit === item?.unit && line.price === item?.price,
      line,
    );
    say("Q1 quantity", num(line.quantity) > 0, line);
  }
  // Q6
  if (rows.requests!.length >= 100)
    say(
      "Q6 every state",
      new Set(rows.requests!.map((row) => row.status)).size === 7,
    );

  if (rows.stock) {
    // Q5 — what is asked for now is low, worn out or kept on no shelf; what is to be issued is there
    const low = new Set(
      rows.stock
        .filter((row) => {
          const safety = items.get(row.item)!.safetyStock;
          return has(safety) && num(row.quantity) <= num(safety);
        })
        .map((row) => row.item),
    );
    const worn = new Set(
      rows
        .components!.filter((unit) => {
          const life = items.get(unit.item)!.lifeHours;
          return (
            unit.status === "mounted" &&
            has(life) &&
            num(unit.hours) >= num(life) * 0.9
          );
        })
        .map((unit) => unit.item),
    );
    const kept = new Set(
      [...rows.stock, ...rows.stockLines!].map((row) => row.item),
    );
    const most = new Map<unknown, number>();
    for (const row of rows.stock)
      most.set(row.item, Math.max(most.get(row.item) ?? 0, num(row.quantity)));
    for (const request of rows.requests!) {
      if (!OPEN.includes(String(request.status))) continue;
      for (const line of linesOf.get(request.id) ?? [])
        if (request.kind === "buy")
          say(
            "Q5 needed",
            low.has(line.item) || worn.has(line.item) || !kept.has(line.item),
            [request, line],
          );
        else
          say("Q5 there", num(line.quantity) <= (most.get(line.item) ?? 0), [
            request,
            line,
          ]);
    }
  }

  // Q7 — a request that was met, or is being met, led to something: the same lines, after it was agreed
  const signature = (list: readonly SampleRow[]) =>
    list
      .map((row) => `${row.item}×${row.quantity}`)
      .sort()
      .join(" ");
  const agreedOn = (request: SampleRow) =>
    String(stepsOf.get(request.id)?.at(-1)?.decidedAt);
  const lead = (
    kind: string,
    sources: readonly { row: SampleRow; name: string; doneOn: unknown }[],
    nameOf: (request: SampleRow) => string,
  ) => {
    const used = new Set<SampleRow>();
    for (const request of rows.requests!) {
      if (request.kind !== kind) continue;
      if (!["active", "done"].includes(String(request.status))) continue;
      const source = sources.find(
        ({ row, name, doneOn }) =>
          !used.has(row) &&
          name === nameOf(request) &&
          agreedOn(request) < String(row.registeredAt) &&
          (request.status === "active"
            ? !has(doneOn)
            : day(doneOn) === day(request.doneOn)),
      );
      say(`Q7 ${kind}`, !!source, request);
      if (source) used.add(source.row);
    }
  };
  const ownLines = (request: SampleRow) =>
    `${request.kind === "buy" ? request.place : ""} ${signature(linesOf.get(request.id) ?? [])}`;
  if (rows.purchaseOrders) {
    const lines = group(rows.purchaseLines!, "order");
    const checks = group(rows.receiptChecks!, "line");
    lead(
      "buy",
      rows.purchaseOrders
        .filter((row) =>
          ["ordered", "partial", "done"].includes(String(row.status)),
        )
        .map((row) => ({
          row,
          name: `${row.place} ${signature(lines.get(row.id)!)}`,
          doneOn:
            row.status === "done"
              ? lines
                  .get(row.id)!
                  .flatMap((line) => checks.get(line.id)!)
                  .map((check) => day(check.date))
                  .sort()
                  .at(-1)
              : undefined,
        })),
      ownLines,
    );
  }
  if (rows.stockDocs) {
    const lines = group(rows.stockLines!, "doc");
    lead(
      "issue",
      rows.stockDocs
        .filter(
          (row) =>
            row.kind === "out" &&
            !has(row.partner) &&
            ["active", "done"].includes(String(row.status)),
        )
        .map((row) => ({
          row,
          name: ` ${signature(lines.get(row.id)!)}`,
          doneOn: row.status === "done" ? row.date : undefined,
        })),
      ownLines,
    );
  }
  if (rows.workOrders)
    lead(
      "repair",
      rows.workOrders
        .filter((row) => !has(row.parent))
        .map((row) => ({
          row,
          name: `${row.asset} ${row.place}`,
          doneOn: row.status === "done" ? row.end : undefined,
        })),
      (request) => `${request.asset} ${request.place}`,
    );
  return out;
}
