/**
 * ADR-355 G4 — the facts of finance and management (breakdown §4.8, R1 ~ R7), counted again from the
 * rows of a document. With the other models' tables there, an invoice is of an order all received,
 * an order all shipped or a carrier's month (R7).
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
const at = (value: unknown) =>
  Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
const day = (value: unknown) => String(value).slice(0, 10);
const month = (value: unknown) => String(value).slice(0, 7);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const total = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);

/** The messages of what does not hold (an empty list = every fact holds). */
export function financeFacts(rows: SampleRows, refDate: string): string[] {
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
  const partners = by("partners", "code");
  const budgets = by("budgets", "id");
  const invoices = by("invoices", "id");
  const projects = by("projects", "id");
  const spentOf = group(rows.expenses!, "budget");
  const paidOf = group(rows.payments!, "invoice");
  const inPost = (id: unknown, on: unknown) => {
    const person = people.get(id);
    return person?.status === "active" && day(person.hiredOn) <= day(on);
  };
  const isDepartment = (code: unknown) => {
    const org = orgs.get(code);
    return !!org && (!has(org.parent) || !has(orgs.get(org.parent)?.parent));
  };
  /** The department someone was in on a day, when the assignments are there to say. */
  const posts = rows.assignments && group(rows.assignments, "person");
  const departmentOf = (person: unknown, on: unknown) => {
    const post = posts
      ?.get(person)
      ?.find(
        (row) =>
          day(row.start) <= day(on) &&
          (!has(row.end) || day(on) < day(row.end)),
      );
    if (!post) return undefined;
    const org = orgs.get(post.org)!;
    return has(org.parent) && has(orgs.get(org.parent)?.parent)
      ? org.parent
      : org.code;
  };
  const isOf = (org: unknown, person: unknown, on: unknown) =>
    !posts || departmentOf(person, on) === org;
  const sum = (list: readonly SampleRow[] | undefined) =>
    total((list ?? []).map((row) => num(row.amount)));

  // R1
  let past = 0;
  let below = 0;
  for (const budget of rows.budgets!) {
    const own = spentOf.get(budget.id) ?? [];
    say("R1 department", isDepartment(budget.org), budget);
    say("R1 amounts", num(budget.amount) > 0 && own.length > 0, [
      budget,
      own.length,
    ]);
    if (sum(own) > num(budget.amount)) past += 1;
    if (sum(own) < num(budget.amount)) below += 1;
    say("R1 span", day(budget.start) < day(budget.end), budget);
    say(
      "R1 year",
      String(budget.year) === day(budget.start).slice(0, 4),
      budget,
    );
  }
  say("R1 past and below", past > 0 && below > 0, [past, below]);
  say(
    "R1 one of a kind",
    new Set(rows.budgets!.map((row) => `${row.org} ${row.account}`)).size ===
      rows.budgets!.length,
  );
  for (const expense of rows.expenses!) {
    const budget = budgets.get(expense.budget);
    say("R1 unit", !!budget && expense.org === budget.org, [expense, budget]);
    say("R1 amount", num(expense.amount) > 0, expense);
    say(
      "R1 in time",
      day(budget?.start) <= day(expense.date) &&
        day(expense.date) < day(budget?.end) &&
        day(expense.date) <= refDate &&
        day(expense.registeredAt) === day(expense.date),
      [expense, budget],
    );
  }

  // R2 · R3
  for (const invoice of rows.invoices!) {
    const own = paidOf.get(invoice.id) ?? [];
    const paid = sum(own);
    const left = num(invoice.amount) - paid;
    const isPast = day(invoice.dueOn) < refDate;
    const kind = partners.get(invoice.partner)?.kind;
    say("R2 within", num(invoice.amount) > 0 && left >= 0, [invoice, paid]);
    say(
      "R2 state",
      invoice.status ===
        (left === 0
          ? "done"
          : isPast
            ? "overdue"
            : paid > 0
              ? "partial"
              : "issued"),
      [invoice, paid],
    );
    say(
      "R2 dates",
      day(invoice.issuedOn) < day(invoice.dueOn) &&
        day(invoice.issuedOn) <= refDate,
      invoice,
    );
    say(
      "R3 partner",
      invoice.direction === "sales"
        ? kind === "customer"
        : kind === "supplier" || kind === "carrier",
      invoice,
    );
    say("R3 department", isDepartment(invoice.org), invoice);
    say(
      "R3 known",
      day(partners.get(invoice.partner)?.firstDealOn) <= day(invoice.issuedOn),
      invoice,
    );
  }
  say(
    "R2 some overdue",
    rows.invoices!.some((row) => row.status === "overdue"),
  );
  for (const payment of rows.payments!) {
    const invoice = invoices.get(payment.invoice);
    say(
      "R2 same partner",
      !!invoice && payment.partner === invoice.partner,
      payment,
    );
    say(
      "R2 paid after",
      num(payment.amount) > 0 &&
        day(invoice?.issuedOn) < day(payment.date) &&
        day(payment.date) <= refDate,
      [payment, invoice],
    );
    // (Millions are not put on a card, and a unit of the forces writes no notes.)
    say(
      "R2 method",
      payment.method === "transfer" ||
        (payment.method === "card"
          ? num(payment.amount) <= 3_100_000
          : rows.invoices!.some((row) => row.direction === "sales")),
      payment,
    );
  }

  // contracts
  for (const contract of rows.contracts!) {
    const kind = partners.get(contract.partner)?.kind;
    say(
      "R3 contract",
      contract.kind ===
        { customer: "sales", supplier: "purchase", carrier: "service" }[
          String(kind)
        ],
      contract,
    );
    say(
      "R3 contract state",
      contract.status ===
        (day(contract.start) > refDate
          ? "review"
          : day(contract.end) <= refDate
            ? "expired"
            : "active") &&
        day(contract.start) < day(contract.end) &&
        num(contract.amount) > 0,
      contract,
    );
    say(
      "R3 contract known",
      day(partners.get(contract.partner)?.firstDealOn) <= day(contract.start),
      contract,
    );
    say(
      "R3 contract covers",
      sum(
        rows.invoices!.filter(
          (row) =>
            row.partner === contract.partner &&
            day(contract.start) <= day(row.issuedOn) &&
            day(row.issuedOn) < day(contract.end),
        ),
      ) <= num(contract.amount),
      contract,
    );
    say("R3 contract owner", inPost(contract.owner, contract.start), contract);
    say(
      "R3 contract family",
      !rows.assignments ||
        ["purchasing", "logistics", "sales", "admin"].includes(
          String(people.get(contract.owner)?.jobFamily),
        ),
      contract,
    );
  }
  for (const list of group(rows.contracts!, "partner").values()) {
    list.sort((a, b) => at(a.start) - at(b.start));
    for (const [index, contract] of list.entries())
      say(
        "R3 one contract at a time",
        !index || day(list[index - 1]!.end) <= day(contract.start),
        list,
      );
  }

  // R4
  const phasesOf = group(
    rows.projects!.filter((row) => has(row.parent)),
    "parent",
  );
  for (const project of rows.projects!) {
    const phases = phasesOf.get(project.id);
    const status = String(project.status);
    say("R4 owner", inPost(project.owner, project.start), project);
    say(
      "R4 owner's unit",
      isOf(
        project.org,
        project.owner,
        day(project.start) < refDate ? project.start : refDate,
      ),
      project,
    );
    say(
      "R4 not late yet",
      // (A phase after a late one is put off with it.)
      status !== "planned" ||
        has(project.parent) ||
        project.baselineEnd === project.end,
      project,
    );
    say(
      "R4 state",
      day(project.start) < day(project.end) &&
        (status === "done"
          ? project.progress === 100 && day(project.end) <= refDate
          : status === "planned"
            ? project.progress === 0 && day(project.start) > refDate
            : num(project.progress) >= 0 &&
              num(project.progress) < 100 &&
              day(project.start) <= refDate &&
              day(project.end) > refDate),
      project,
    );
    say(
      "R4 delayed",
      (status !== "delayed" && status !== "active") ||
        (status === "delayed") === day(project.baselineEnd) < day(project.end),
      project,
    );
    for (const id of project.predecessors as unknown[])
      say("R4 in turn", day(projects.get(id)?.end) <= day(project.start), [
        project,
        projects.get(id),
      ]);
    if (!phases) {
      say("R4 parent", projects.has(project.parent), project);
      continue;
    }
    say(
      "R4 covers",
      phases.every(
        (phase) =>
          day(project.start) <= day(phase.start) &&
          day(phase.end) <= day(project.end) &&
          phase.org === project.org,
      ),
      [project, phases],
    );
    const days = phases.map((phase) => (at(phase.end) - at(phase.start)) / DAY);
    say(
      "R4 progress",
      Math.abs(
        num(project.progress) -
          total(phases.map((phase, i) => num(phase.progress) * days[i]!)) /
            total(days),
      ) < 0.051,
      [project, phases],
    );
    if (has(project.budget))
      say(
        "R4 budget",
        budgets.get(project.budget)?.org === project.org &&
          day(budgets.get(project.budget)?.start) < day(project.end) &&
          day(project.start) < day(budgets.get(project.budget)?.end),
        project,
      );
  }
  say(
    "R4 some delayed",
    rows.projects!.some((row) => row.status === "delayed"),
  );
  // R5
  const loads = group(rows.projectMembers!, "person");
  for (const member of rows.projectMembers!) {
    const project = projects.get(member.project);
    say(
      "R5 within",
      day(project?.start) <= day(member.start) &&
        day(member.end) <= day(project?.end) &&
        day(member.start) < day(member.end),
      [member, project],
    );
    say("R5 in post", inPost(member.person, member.start), member);
    say("R5 lead", member.role !== "lead" || member.person === project?.owner, [
      member,
      project,
    ]);
    const own = loads.get(member.person)!;
    say(
      "R5 load",
      total(
        own
          .filter(
            (other) =>
              day(other.start) <= day(member.start) &&
              day(member.start) < day(other.end),
          )
          .map((other) => num(other.share)),
      ) <= 100 && num(member.share) > 0,
      own,
    );
  }
  for (const list of group(rows.projectMembers!, "project").values())
    say(
      "R5 once",
      new Set(list.map((row) => row.person)).size === list.length,
      list,
    );

  // R6
  const soldIn = new Map<unknown, Set<string>>();
  const period = new Set(rows.monthlyFinance!.map((row) => row.month));
  for (const row of rows.invoices!)
    if (row.direction === "sales" && period.has(month(row.issuedOn)))
      soldIn.set(
        row.org,
        (soldIn.get(row.org) ?? new Set()).add(month(row.issuedOn)),
      );
  // (Who sells month after month has a target; who did once or twice, only those months.)
  const most = Math.max(0, ...[...soldIn.values()].map((list) => list.size));
  const isSeller = (org: unknown) =>
    (soldIn.get(org)?.size ?? 0) >= Math.min(4, Math.max(1, most));
  for (const row of rows.monthlyFinance!) {
    say(
      "R6 cost",
      row.cost ===
        sum(
          rows.expenses!.filter(
            (item) => item.org === row.org && month(item.date) === row.month,
          ),
        ),
      row,
    );
    const sold = rows.invoices!.filter(
      (item) =>
        item.direction === "sales" &&
        item.org === row.org &&
        month(item.issuedOn) === row.month,
    );
    say(
      "R6 revenue",
      isSeller(row.org) || sold.length
        ? row.revenue === sum(sold)
        : !has(row.revenue),
      row,
    );
    say(
      "R6 target",
      isSeller(row.org) ? num(row.target) > 0 : !has(row.target),
      row,
    );
  }
  const months = new Set(rows.monthlyFinance!.map((row) => row.month));
  say(
    "R6 everyone",
    months.size === 12 &&
      total(rows.monthlyFinance!.map((row) => num(row.cost))) ===
        sum(rows.expenses),
  );

  // R7
  const key = (partner: unknown, amount: number) => `${partner} ${amount}`;
  const since = [...months].map(String).sort()[0]!;
  const spent = rows
    .expenses!.filter((row) => has(row.partner))
    .map((row) => `${key(row.partner, num(row.amount))} ${row.date} ${row.org}`)
    .sort();
  const bought = rows
    .invoices!.filter(
      (row) => row.direction === "purchase" && month(row.issuedOn) >= since,
    )
    .map(
      (row) =>
        `${key(row.partner, num(row.amount))} ${row.issuedOn} ${row.org}`,
    )
    .sort();
  say("R7 bought is spent", spent.join() === bought.join(), [
    spent.length,
    bought.length,
  ]);
  /** Each source has its invoice, but for those too new to have one; and no other is there. */
  const match = (
    fact: string,
    sources: readonly { key: string; on: string; org?: unknown }[],
    list: readonly SampleRow[],
    late: number,
  ) => {
    const left = [...list].sort((a, b) => at(a.issuedOn) - at(b.issuedOn));
    // (In the order of the days: two alike orders each have their own.)
    const inTurn = [...sources].sort((a, b) => a.on.localeCompare(b.on));
    for (const source of inTurn) {
      const index = left.findIndex(
        (row) =>
          key(row.partner, num(row.amount)) === source.key &&
          (source.org === undefined || source.org === row.org) &&
          source.on <= day(row.issuedOn) &&
          at(row.issuedOn) - at(source.on) <= late * DAY,
      );
      if (index >= 0) left.splice(index, 1);
      else say(fact, at(refDate) - at(source.on) < late * DAY, source);
    }
    say(`${fact} only`, !left.length, left);
  };
  const amounts = (lines: readonly SampleRow[]) => {
    const sums = new Map<unknown, number>();
    for (const line of lines)
      sums.set(
        line.order,
        (sums.get(line.order) ?? 0) + num(line.quantity) * num(line.price),
      );
    return sums;
  };
  const latest = (dates: readonly unknown[]) => dates.map(day).sort().at(-1)!;
  const isFrom = (row: SampleRow, kind: string) =>
    partners.get(row.partner)?.kind === kind;
  if (rows.purchaseOrders) {
    const sums = amounts(rows.purchaseLines!);
    const lines = group(rows.purchaseLines!, "order");
    const checks = group(rows.receiptChecks!, "line");
    match(
      "R7 received is invoiced",
      rows.purchaseOrders
        .filter((row) => row.status === "done")
        .map((row) => ({
          key: key(row.supplier, sums.get(row.id)!),
          org: departmentOf(row.owner, row.start),
          on: latest(
            lines
              .get(row.id)!
              .flatMap((line) => checks.get(line.id)!)
              .map((check) => check.date),
          ),
        })),
      rows.invoices!.filter((row) => isFrom(row, "supplier")),
      5,
    );
  }
  if (rows.salesOrders) {
    const lines = group(rows.salesLines!, "order");
    match(
      "R7 shipped is invoiced",
      rows.salesOrders
        .filter((row) => row.status === "done")
        .map((row) => ({
          key: key(row.customer, num(row.amount)),
          org: departmentOf(row.owner, row.start),
          on: latest(lines.get(row.id)!.map((line) => line.shippedOn)),
        })),
      rows.invoices!.filter((row) => row.direction === "sales"),
      3,
    );
  }
  if (rows.shipments) {
    match(
      "R7 carried is invoiced",
      rows.shipments
        .filter((row) => has(row.carrier) && has(row.receivedAt))
        .map((row) => ({
          key: key(row.carrier, num(row.fee)),
          on: day(row.receivedAt),
        })),
      rows.invoices!.filter((row) => isFrom(row, "carrier")),
      3,
    );
  }
  return out;
}
