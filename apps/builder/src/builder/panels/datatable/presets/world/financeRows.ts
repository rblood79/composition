/**
 * ADR-355 — the finance model's rows (breakdown §4.8). An invoice is of something that happened: an
 * order all received, an order all shipped, a transport of a carrier. Those are read from
 * the other models' rows, whether or not they are in the document. What was bought and carried is
 * spent of the budget of the department that did it, and the months are the sums of both.
 */
import { conceptRows, moneyOf } from "./conceptRows";
import { inventoryRows } from "./inventoryRows";
import { operationRows } from "./operationRows";
import { purchasingRows } from "./purchasingRows";
import {
  dayAt,
  HOUR,
  isoDay,
  isoTime,
  noteSource,
  numberer,
  oncePerWorld,
} from "./rowText";
import { salesRows, sampleHasCustomers } from "./salesRows";
import type { SampleJobFamily } from "./industries/content";
import type { SampleRow, SampleRows, SampleText } from "./types";
import { workforceRows } from "./workforceRows";
import {
  DAY,
  type SampleWorld,
  type WorldOrg,
  type WorldPerson,
} from "./world";

type Account =
  | "material"
  | "transport"
  | "maintenance"
  | "allowance"
  | "travel"
  | "training"
  | "office";
const ACCOUNTS: Readonly<Record<Account, SampleText>> = {
  material: ["materials", "자재비"],
  transport: ["transport", "운송비"],
  maintenance: ["maintenance", "정비비"],
  allowance: ["allowances", "수당"],
  travel: ["travel", "여비"],
  training: ["training", "교육비"],
  office: ["office", "사무비"],
};
/** What everyone spends on, and for how much at a time (thousand won). */
const DAILY: readonly (readonly [
  account: Account,
  memos: readonly SampleText[],
  least: number,
  most: number,
])[] = [
  [
    "travel",
    [
      ["Site visit", "현장 출장"],
      ["Travel to a meeting", "회의 참석 교통비"],
      ["Lodging", "출장 숙박비"],
    ],
    60,
    900,
  ],
  [
    "training",
    [
      ["Safety course", "안전 교육"],
      ["Outside course", "외부 위탁 교육"],
      ["Course materials", "교육 교재"],
    ],
    150,
    2400,
  ],
  [
    "office",
    [
      ["Office supplies", "사무용품"],
      ["Printing", "인쇄 · 제본"],
      ["Software subscription", "소프트웨어 구독료"],
      ["Communication charges", "통신비"],
    ],
    40,
    1200,
  ],
];
const PROJECTS: readonly SampleText[] = [
  ["Work system renewal", "업무 시스템 교체"],
  ["Warehouse layout change", "창고 재배치"],
  ["Safety management improvement", "안전 관리 개선"],
  ["Condition-based maintenance", "상태 기반 정비 도입"],
  ["Training course renewal", "교육 과정 개편"],
  ["Energy saving", "에너지 절감"],
  ["Paperless records", "기록 문서 전산화"],
  ["Item classification clean-up", "품목 분류 정비"],
  ["Site network upgrade", "현장 통신망 개선"],
  ["Work standard revision", "작업 표준 개정"],
  ["Stock accuracy improvement", "재고 정확도 개선"],
  ["Equipment life extension", "장비 수명 연장"],
  ["Security check", "보안 점검 강화"],
  ["Supply risk review", "공급망 위험 점검"],
  ["Inspection criteria revision", "검사 기준 정비"],
];
const PHASES: readonly SampleText[] = [
  ["Survey and design", "조사 · 설계"],
  ["Build and roll out", "구축 · 시행"],
  ["Verify and hand over", "검증 · 이관"],
];

interface Invoice {
  /** The order it is of. */
  readonly of?: readonly [field: "purchaseOrder" | "salesOrder", id: unknown];
  readonly partner: unknown;
  readonly direction: "sales" | "purchase";
  readonly account: Account;
  readonly org: WorldOrg;
  readonly issuedOn: number;
  readonly amount: number;
}
interface Expense {
  readonly org: WorldOrg;
  readonly account: Account;
  readonly partner?: unknown;
  readonly amount: number;
  readonly day: number;
  readonly memo: SampleText;
}

const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};
const total = <T>(list: readonly T[], of: (item: T) => number) =>
  list.reduce((sum, item) => sum + of(item), 0);
const dayOf = (value: unknown) => dayAt(String(value).slice(0, 10));

export const financeRows = oncePerWorld(makeFinanceRows);

function makeFinanceRows(world: SampleWorld): SampleRows {
  const { start } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const deptOf = departmentsOf(world);
  const invoices = invoicesOf(world, deptOf);
  const expenses = expensesOf(world, deptOf, invoices).sort(
    (a, b) => a.day - b.day,
  );
  const first = new Date(start);
  const monthAt = (index: number) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1);
  const months = Array.from({ length: 12 }, (_, index) =>
    isoDay(monthAt(index)).slice(0, 7),
  );

  // ── budgets: what each department was given for the twelve months
  const budgetRandom = world.stream("budgets");
  const groups = new Map<string, Expense[]>();
  for (const item of expenses)
    pushTo(groups, `${item.org.code} ${item.account}`, item);
  const order = Object.keys(ACCOUNTS);
  const lists = [...groups.values()].sort(
    ([a], [b]) =>
      a!.org.code.localeCompare(b!.org.code) ||
      order.indexOf(a!.account) - order.indexOf(b!.account),
  );
  const step = world.input.locale === "ko" ? 100_000 : 100;
  // (One is past its budget, one all but used up, one near it; the rest have some left.)
  const special = budgetRandom.sample(
    lists.flatMap((list, index) =>
      // (Of enough for a step not to matter.)
      total(list, ({ amount }) => amount) >= step * 30 ? [index] : [],
    ),
    3,
  );
  const budgetId = numberer("BG");
  const budgetOf = new Map<string, string>();
  const budgets = lists.map((list, index): SampleRow => {
    const { org, account } = list[0]!;
    const id = budgetId();
    budgetOf.set(`${org.code} ${account}`, id);
    const spent = total(list, ({ amount }) => amount);
    const used =
      index === special[0]
        ? budgetRandom.float(1.04, 1.12)
        : index === special[1]
          ? 0.97
          : index === special[2]
            ? 0.88
            : budgetRandom.float(0.55, 0.92);
    // (Rounded up, but for the one that is past it.)
    const amount =
      Math.max(
        1,
        (index === special[0] ? Math.floor : Math.ceil)(spent / used / step),
      ) * step;
    // (A budget is of the year it begins in.)
    const year = first.getUTCFullYear();
    return {
      id,
      name: say([
        `${year} ${org.name[0]} ${ACCOUNTS[account][0]}`,
        `${year} ${org.name[1]} ${ACCOUNTS[account][1]}`,
      ]),
      org: org.code,
      year,
      account,
      start: isoDay(start),
      end: isoDay(monthAt(12)),
      amount,
    };
  });

  const expenseRandom = world.stream("expense-times");
  const expenseId = numberer("EX");
  const expenseRows = expenses.map((item): SampleRow => ({
    id: expenseId(),
    budget: budgetOf.get(`${item.org.code} ${item.account}`),
    org: item.org.code,
    ...(item.partner ? { partner: item.partner } : {}),
    amount: item.amount,
    date: isoDay(item.day),
    memo: say(item.memo),
    registeredAt: isoTime(item.day + expenseRandom.int(18, 35) * (HOUR / 2)),
  }));

  // ── each department's months
  const targetRandom = world.stream("finance-targets");
  const sellers = new Set(
    invoices
      .filter(({ direction }) => direction === "sales")
      .map(({ org }) => org),
  );
  /** The months each sold in. */
  const soldIn = (org: WorldOrg) =>
    new Set(
      invoices.flatMap((item) =>
        item.direction === "sales" && item.org === org && item.issuedOn >= start
          ? [isoDay(item.issuedOn).slice(0, 7)]
          : [],
      ),
    ).size;
  const most = Math.max(0, ...[...sellers].map(soldIn));
  /** Who sells month after month has a target; who did once or twice has not. */
  const isSeller = (org: WorldOrg) =>
    soldIn(org) >= Math.min(4, Math.max(1, most));
  const departments = world.orgs.filter(
    (org) =>
      sellers.has(org) || expenses.some((expense) => expense.org === org),
  );
  const monthId = numberer("MF");
  const monthlyFinance = months.flatMap((month) =>
    departments.map((org): SampleRow => {
      const isIn = (day: number) => isoDay(day).slice(0, 7) === month;
      const sold = invoices.filter(
        (item) => item.direction === "sales" && item.org === org,
      );
      const usual =
        total(
          sold.filter(({ issuedOn }) => issuedOn >= start),
          ({ amount }) => amount,
        ) / 12;
      return {
        id: monthId(),
        month,
        org: org.code,
        // (Who sells nothing has no revenue to speak of — not one of 0.)
        ...(isSeller(org) || sold.some(({ issuedOn }) => isIn(issuedOn))
          ? {
              revenue: total(
                sold.filter(({ issuedOn }) => isIn(issuedOn)),
                ({ amount }) => amount,
              ),
            }
          : {}),
        ...(isSeller(org)
          ? {
              target:
                Math.max(
                  1,
                  Math.round(
                    (usual * targetRandom.float(0.9, 1.2)) / (step * 10),
                  ),
                ) *
                step *
                10,
            }
          : {}),
        cost: total(
          expenses.filter((item) => item.org === org && isIn(item.day)),
          ({ amount }) => amount,
        ),
      };
    }),
  );

  return {
    budgets,
    expenses: expenseRows,
    ...paymentRows(world, invoices),
    contracts: contractRows(world, invoices, say),
    ...projectRows(world, budgets, deptOf, say),
    monthlyFinance,
  };
}

/** The department (the root, or a unit right under it) someone was in on a day. */
function departmentsOf(world: SampleWorld) {
  const orgs = new Map(world.orgs.map((org) => [org.code, org]));
  const posts = new Map<unknown, SampleRow[]>();
  for (const row of workforceRows(world).assignments!)
    pushTo(posts, row.person, row);
  return (person: unknown, day: number): WorldOrg => {
    const list = posts.get(person)!;
    const post =
      list.find(
        (row) =>
          dayAt(row.start) <= day &&
          (row.end === undefined || day < dayAt(row.end)),
      ) ?? list[0]!;
    const org = orgs.get(post.org as string)!;
    return org.depth > 1 ? org.parent! : org;
  };
}

function invoicesOf(
  world: SampleWorld,
  deptOf: (person: unknown, day: number) => WorldOrg,
): Invoice[] {
  const { now } = world;
  const random = world.stream("invoices");
  const amounts = (lines: readonly SampleRow[]) => {
    const sums = new Map<unknown, number>();
    for (const line of lines)
      sums.set(
        line.order,
        (sums.get(line.order) ?? 0) +
          (line.quantity as number) * (line.price as number),
      );
    return sums;
  };
  const out: Invoice[] = [];
  const add = (invoice: Invoice) => {
    // (What has not been written yet is not there.)
    if (invoice.issuedOn <= now) out.push(invoice);
  };

  const { purchaseOrders, purchaseLines, receiptChecks } =
    purchasingRows(world);
  const bought = amounts(purchaseLines!);
  const orderOf = new Map(purchaseLines!.map((row) => [row.id, row.order]));
  const lastCheck = new Map<unknown, number>();
  for (const check of receiptChecks!) {
    const order = orderOf.get(check.line);
    lastCheck.set(
      order,
      Math.max(lastCheck.get(order) ?? 0, dayAt(check.date)),
    );
  }
  for (const order of purchaseOrders!)
    if (order.status === "done")
      add({
        of: ["purchaseOrder", order.id],
        partner: order.supplier,
        direction: "purchase",
        account: "material",
        org: deptOf(order.owner, dayAt(order.start)),
        issuedOn: lastCheck.get(order.id)! + random.int(0, 5) * DAY,
        amount: bought.get(order.id)!,
      });

  if (sampleHasCustomers(world)) {
    const { salesOrders, salesLines } = salesRows(world);
    const lastShipped = new Map<unknown, number>();
    for (const line of salesLines!)
      if (line.shippedOn)
        lastShipped.set(
          line.order,
          Math.max(lastShipped.get(line.order) ?? 0, dayAt(line.shippedOn)),
        );
    for (const order of salesOrders!)
      if (order.status === "done")
        add({
          of: ["salesOrder", order.id],
          partner: order.customer,
          direction: "sales",
          account: "office",
          org: deptOf(order.owner, dayAt(order.start)),
          issuedOn: lastShipped.get(order.id)! + random.int(0, 3) * DAY,
          amount: order.amount as number,
        });
  }

  // A carrier writes one for each transport, when it is confirmed.
  const { shipments, stockDocs } = inventoryRows(world);
  const docs = new Map(stockDocs!.map((row) => [row.id, row]));
  for (const row of shipments!) {
    if (!row.carrier || !row.receivedAt) continue;
    const doc = docs.get(row.doc)!;
    add({
      partner: row.carrier,
      direction: "purchase",
      account: "transport",
      org: deptOf(doc.owner, dayAt(doc.date)),
      issuedOn: dayOf(row.receivedAt) + random.int(0, 3) * DAY,
      amount: row.fee as number,
    });
  }
  return out.sort((a, b) => a.issuedOn - b.issuedOn);
}

function expensesOf(
  world: SampleWorld,
  deptOf: (person: unknown, day: number) => WorldOrg,
  invoices: readonly Invoice[],
): Expense[] {
  const { counts, now, start } = world;
  const random = world.stream("expenses");
  const money = moneyOf(world);
  const out = invoices
    .filter(
      ({ direction, issuedOn }) =>
        direction === "purchase" && issuedOn >= start,
    )
    .map(({ org, account, partner, amount, issuedOn }): Expense => ({
      org,
      account,
      partner,
      amount,
      day: issuedOn,
      memo:
        account === "transport"
          ? ["Freight", "운송료"]
          : ["Purchase of materials", "자재 매입"],
    }));
  // The repairs and checks that are finished: outside work and small parts.
  // (Step by step: a repair still going on has cost something already.)
  const { workOrders } = operationRows(world);
  const wholes = new Set(workOrders!.map((work) => work.parent));
  for (const work of workOrders!) {
    if (wholes.has(work.id) || work.status !== "done") continue;
    const day = dayOf(work.end);
    if (day < start) continue;
    out.push({
      org: deptOf(work.owner, dayOf(work.start)),
      account: "maintenance",
      amount: money((work.actualHours as number) * random.float(18, 45)),
      day,
      memo: ["Outside work and small parts", "외주 작업 · 소부품"],
    });
  }
  const departments = world.orgs.filter((org) => org.depth < 2);
  // Overtime and night duty, on the 25th, by how many there were that month.
  const heads = new Map<string, number>();
  for (const row of workforceRows(world).monthlyHeadcount!) {
    const org = world.orgs.find(({ code }) => code === row.org)!;
    const key = `${org.depth > 1 ? org.parent!.code : org.code} ${String(row.month)}`;
    heads.set(key, (heads.get(key) ?? 0) + (row.closing as number));
  }
  const first = new Date(start);
  for (let index = 0; index < 12; index += 1) {
    const day = Date.UTC(
      first.getUTCFullYear(),
      first.getUTCMonth() + index,
      25,
    );
    if (day > now) continue;
    for (const org of departments) {
      const count = heads.get(`${org.code} ${isoDay(day).slice(0, 7)}`) ?? 0;
      if (count)
        out.push({
          org,
          account: "allowance",
          amount: money(count * random.float(22, 38)),
          day,
          memo: ["Overtime and night duty", "초과 · 야간 근무 수당"],
        });
    }
  }
  // The rest is what everyone spends a little on, now and then.
  const days = Math.round((now - start) / DAY);
  const turns = departments.flatMap((org) =>
    DAILY.map((kind) => ({ org, kind })),
  );
  const rest = Math.max(turns.length * 2, counts.expenses - out.length);
  for (let index = 0; index < rest; index += 1) {
    const { org, kind } =
      index < turns.length ? turns[index]! : random.pick(turns);
    const [account, memos, least, most] = kind;
    out.push({
      org,
      account,
      amount: money(random.int(least, most)),
      day: start + random.int(0, days) * DAY,
      memo: random.pick(memos),
    });
  }
  return out;
}

function paymentRows(
  world: SampleWorld,
  invoices: readonly Invoice[],
): SampleRows {
  const { now } = world;
  const random = world.stream("payments");
  const invoiceId = numberer("IV");
  const payments: { day: number; row: SampleRow }[] = [];
  const unit = world.input.locale === "ko" ? 100 : 1;
  const dueDays = invoices.map(
    ({ issuedOn }) => issuedOn + random.pick([30, 45, 60]) * DAY,
  );
  const owed = dueDays.indexOf(Math.max(...dueDays.filter((day) => day < now)));
  const isTrading = sampleHasCustomers(world);
  /** Small sums now and then by card; a note between companies only. */
  const methodOf = (amount: number) => {
    const thousands =
      world.input.locale === "ko" ? amount / 1000 : amount / 0.75;
    const turn = random.next();
    return thousands < 3_000
      ? turn < 0.35
        ? "card"
        : "transfer"
      : isTrading && turn < 0.2
        ? "note"
        : "transfer";
  };
  const rows = invoices.map((invoice, index): SampleRow => {
    const id = invoiceId();
    const { direction, amount, issuedOn, of } = invoice;
    if (of) noteSource(world, `invoices.${of[0]}`, id, of[1]);
    const dueOn = dueDays[index]!;
    // (Most are settled about the day they are due, a few customers let it pass; one in eight in two
    //  parts. The latest of those that are due is not settled yet: someone always owes.)
    const isOwed = index === owed;
    const isSlow = random.bool(direction === "sales" ? 0.15 : 0.04);
    const paidOn = isOwed
      ? now + DAY
      : isSlow
        ? dueOn + random.int(20, 120) * DAY
        : dueOn - random.int(0, 12) * DAY;
    const isHalved = amount > 1 && random.bool(0.13);
    const half = Math.round((amount * random.float(0.3, 0.6)) / unit) * unit;
    const parts =
      isHalved && half > 0 && half < amount
        ? [
            [issuedOn + random.int(8, 25) * DAY, half],
            [paidOn, amount - half],
          ]
        : [[paidOn, amount]];
    const done = (parts as [number, number][]).filter(([day]) => day <= now);
    for (const [day, part] of done)
      payments.push({
        day,
        row: {
          invoice: id,
          partner: invoice.partner,
          date: isoDay(day),
          amount: part,
          method: methodOf(part),
        },
      });
    const paid = total(done, ([, part]) => part);
    const isOverdue = paid < amount && dueOn < now;
    return {
      id,
      partner: invoice.partner,
      direction,
      org: invoice.org.code,
      status:
        paid === amount
          ? "done"
          : isOverdue
            ? "overdue"
            : paid
              ? "partial"
              : "issued",
      issuedOn: isoDay(issuedOn),
      dueOn: isoDay(dueOn),
      amount,
    };
  });
  const paymentId = numberer("PM");
  return {
    invoices: rows,
    payments: payments
      .sort((a, b) => a.day - b.day)
      .map(({ row }) => ({ id: paymentId(), ...row })),
  };
}

/** Everyone in post and at work on a day. */
const freeOn = (world: SampleWorld, day: number) =>
  world.people.filter(
    (person) =>
      person.status === "active" &&
      person.hiredOn <= day &&
      !world.isAbsent(person, day),
  );

/** Yearly contracts with those most is bought from, carried by or sold to. */
function contractRows(
  world: SampleWorld,
  invoices: readonly Invoice[],
  say: (value: SampleText) => string,
): SampleRow[] {
  const { counts, now, start } = world;
  const random = world.stream("contracts");
  const partners = new Map(
    conceptRows(world).partners!.map((row) => [row.code, row]),
  );
  const deals = new Map<unknown, Invoice[]>();
  for (const invoice of invoices) pushTo(deals, invoice.partner, invoice);
  const KINDS = {
    supplier: [
      "purchase",
      ["supply contract", "자재 공급 계약"],
      ["purchasing", "logistics", "admin"],
    ],
    carrier: [
      "service",
      ["transport contract", "운송 용역 계약"],
      ["logistics", "purchasing", "admin"],
    ],
    customer: [
      "sales",
      ["sales contract", "제품 판매 계약"],
      ["sales", "admin"],
    ],
  } as const;
  const step = world.input.locale === "ko" ? 1_000_000 : 1_000;
  const made: SampleRow[] = [];
  const ownerFor = (
    families: readonly SampleJobFamily[],
    day: number,
    before: unknown,
  ) => {
    const free = freeOn(world, day);
    const same = free.find((person) => person.id === before);
    if (same) return same.id;
    const group = families
      .map((family) => free.filter((person) => person.jobFamily === family))
      .find((list) => list.length);
    return random.pick(group ?? free).id;
  };
  const add = (
    list: readonly Invoice[],
    from: number,
    years: string,
    share: number,
    /** Who had the one before it. */
    before?: unknown,
  ) => {
    const partner = partners.get(list[0]!.partner)!;
    const [kind, name, families] = KINDS[partner.kind as keyof typeof KINDS];
    const until = new Date(from);
    const to = Date.UTC(
      until.getUTCFullYear() + 1,
      until.getUTCMonth(),
      until.getUTCDate(),
    );
    // (Never less than what was asked for under it.)
    const least = total(
      list.filter(({ issuedOn }) => from <= issuedOn && issuedOn < to),
      ({ amount }) => amount,
    );
    const about = total(list, ({ amount }) => amount) * share;
    made.push({
      name: say([
        `${String(partner.name)} ${name[0]} (${years})`,
        `${String(partner.name)} ${name[1]} (${years})`,
      ]),
      partner: partner.code,
      owner: ownerFor(families, from, before),
      kind,
      amount:
        Math.max(1, Math.round(about / step), Math.ceil(least / step)) * step,
      start: isoDay(from),
      end: isoDay(to),
      status: from > now ? "review" : to <= now ? "expired" : "active",
    });
  };
  // (Round the kinds, so that each has some, the busiest first.)
  const byKind = (Object.keys(KINDS) as (keyof typeof KINDS)[]).map((kind) =>
    [...deals.values()]
      .filter((list) => partners.get(list[0]!.partner)!.kind === kind)
      .sort(
        // (By how often, not by how much: an amount is of the language's currency.)
        (a, b) =>
          b.length - a.length ||
          String(a[0]!.partner).localeCompare(String(b[0]!.partner)),
      ),
  );
  /** A customer's first opportunity that was won. */
  const wonFrom = new Map<unknown, SampleRow>();
  if (sampleHasCustomers(world))
    for (const row of salesRows(world).opportunities!) {
      if (row.status !== "won" || dayAt(row.closeOn) > now) continue;
      const held = wonFrom.get(row.customer);
      if (!held || String(row.closeOn) < String(held.closeOn))
        wonFrom.set(row.customer, row);
    }
  const of = new Map<SampleRow, unknown>();
  const turn: Invoice[][] = [];
  for (let index = 0; byKind.some((list) => list[index]); index += 1)
    for (const list of byKind) if (list[index]) turn.push(list[index]!);
  for (const list of turn) {
    if (made.length >= counts.contracts) break;
    const partner = partners.get(list[0]!.partner)!;
    const [, , families] = KINDS[partner.kind as keyof typeof KINDS];
    // (With a customer, now and then from the day an opportunity was won: it is the contract of that.)
    const won = random.bool(0.7) ? wonFrom.get(partner.code) : undefined;
    const before = start - random.int(0, 300) * DAY;
    const first = won
      ? dayAt(won.closeOn)
      : Math.max(dayAt(partner.firstDealOn), before);
    // (From a day someone whose work it is was there: a small world may have one or two.)
    let from = first;
    while (
      from < now &&
      !freeOn(world, from).some(({ jobFamily }) =>
        (families as readonly SampleJobFamily[]).includes(jobFamily),
      )
    )
      from += DAY;
    const year = (day: number) => String(new Date(day).getUTCFullYear());
    add(list, from, year(from), random.float(0.9, 1.4));
    if (won) of.set(made.at(-1)!, won.id);
    // (One that has run out was followed by another; one that is to, may be in talks.)
    const end = dayAt(made.at(-1)!.end);
    const { owner } = made.at(-1)!;
    if (end <= now) add(list, end, year(end), random.float(0.9, 1.4), owner);
    else if (end < now + 60 * DAY && random.bool(0.6))
      add(list, end, year(end), random.float(0.9, 1.4), owner);
  }
  const id = numberer("CT");
  return made
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
    .map((row) => {
      const contract = id();
      if (of.has(row))
        noteSource(world, "contracts.opportunity", contract, of.get(row));
      return { id: contract, ...row };
    });
}

function projectRows(
  world: SampleWorld,
  budgets: readonly SampleRow[],
  deptOf: (person: unknown, day: number) => WorldOrg,
  say: (value: SampleText) => string,
): SampleRows {
  const { counts, now } = world;
  const random = world.stream("projects");
  const departments = world.orgs.filter((org) => org.depth < 2);
  const projectId = numberer("PJ");
  const projects: SampleRow[] = [];
  const members: SampleRow[] = [];
  /** What of someone's time is given to which days. */
  const given = new Map<
    WorldPerson,
    { from: number; to: number; share: number }[]
  >();
  const loadOf = (person: WorldPerson, from: number, to: number) => {
    const list = (given.get(person) ?? []).filter(
      (item) => item.from < to && from < item.to,
    );
    // (The most at one time: at the start of one of them, or of this.)
    return Math.max(
      0,
      ...[from, ...list.map((item) => Math.max(from, item.from))].map((day) =>
        total(
          list.filter((item) => item.from <= day && day < item.to),
          ({ share }) => share,
        ),
      ),
    );
  };
  const join = (
    project: string,
    person: WorldPerson,
    role: "lead" | "member",
    share: number,
    from: number,
    to: number,
  ) => {
    pushTo(given, person, { from, to, share });
    members.push({
      project,
      person: person.id,
      role,
      share,
      start: isoDay(from),
      end: isoDay(to),
    });
  };
  const perPhase = Math.max(
    2,
    Math.round(
      (counts.projectMembers - counts.projects) / (counts.projects * 3),
    ),
  );
  const names = random.shuffle(PROJECTS);
  for (let index = 0; index < counts.projects; index += 1) {
    const lengths = [
      random.int(30, 50),
      random.int(80, 120),
      random.int(25, 45),
    ];
    // (The first is in the middle of its work, and late; the second going on.)
    const begin =
      now -
      (index === 0
        ? lengths[0]! + random.int(15, 50)
        : index === 1
          ? random.int(100, 140)
          : random.pick([
              random.int(-60, -10),
              random.int(60, 180),
              random.int(260, 420),
            ])) *
        DAY;
    /** One of a department then, of the first of these grades that has someone with time left. */
    const leadOf = (
      org: WorldOrg,
      from: number,
      to: number,
      load: number,
      not?: WorldPerson,
    ) => {
      const own = freeOn(world, from).filter(
        (person) =>
          person !== not && deptOf(person.id, Math.min(from, now)) === org,
      );
      return [3, 2, 1]
        .map((grade) =>
          own.filter(
            (person) =>
              person.grade >= grade && loadOf(person, from, to) + load <= 100,
          ),
        )
        .find((list) => list.length);
    };
    // (The departments in turn; one that has no one for it leaves it to the next.)
    const over = begin + total(lengths, (length) => length) * DAY;
    const org =
      departments
        .map((_, at) => departments[(index + at) % departments.length]!)
        .find((one) => leadOf(one, begin, over, 20)) ??
      departments[index % departments.length]!;
    const isLate =
      index === 0 || (begin <= now && random.bool(0.2) && index !== 1);
    const whole = projectId();
    const at = projects.length;
    let from = begin;
    let before: string | undefined;
    /** How far behind the plan it is by then. */
    let behind = 0;
    const phases = lengths.map((length, phase) => {
      const id = projectId();
      const start = from;
      const end = start + length * DAY;
      const isDone = end <= now;
      const isActive = start <= now && !isDone;
      // (Late: it ends days after it was to.)
      const slip = isLate && phase === 1 ? random.int(10, 25) : 0;
      from = end;
      const passed = (now - start) / (end - start);
      const row: SampleRow = {
        id,
        name: `${say(names[index % names.length]!)} · ${say(PHASES[phase]!)}`,
        parent: whole,
        org: org.code,
        status: isDone
          ? "done"
          : isActive
            ? behind + slip
              ? "delayed"
              : "active"
            : "planned",
        start: isoDay(start),
        end: isoDay(end),
        allDay: true,
        progress: isDone
          ? 100
          : isActive
            ? Math.max(
                1,
                Math.round(passed * (slip ? 75 : random.int(90, 105))),
              )
            : 0,
        predecessors: before ? [before] : [],
        baselineStart: isoDay(start - behind * DAY),
        baselineEnd: isoDay(end - (behind + slip) * DAY),
      };
      behind += slip;
      if ((row.progress as number) > 99 && !isDone) row.progress = 99;
      before = id;
      return { row, start, end };
    });
    const start = phases[0]!.start;
    const end = phases.at(-1)!.end;
    const leadFor = (
      from: number,
      to: number,
      load: number,
      not?: WorldPerson,
    ) => leadOf(org, from, to, load, not);
    const owner = random.pick(leadFor(start, end, 20) ?? freeOn(world, start));
    const statuses = phases.map(({ row }) => row.status);
    // (One that begins after the budget is over is paid from the next, which is not there yet.)
    const budget = budgets.find(
      (row) =>
        row.org === org.code &&
        row.account === "office" &&
        start < dayAt(row.end) &&
        dayAt(row.start) < end,
    );
    const weights = phases.map((phase) => (phase.end - phase.start) / DAY);
    projects.splice(at, 0, {
      id: whole,
      name: say(names[index % names.length]!),
      org: org.code,
      owner: owner.id,
      ...(budget ? { budget: budget.id } : {}),
      status: statuses.every((status) => status === "done")
        ? "done"
        : statuses.every((status) => status === "planned")
          ? "planned"
          : behind
            ? "delayed"
            : "active",
      start: isoDay(start),
      end: isoDay(end),
      allDay: true,
      progress:
        Math.round(
          (total(
            phases,
            ({ row, start: from, end: to }) =>
              ((row.progress as number) * (to - from)) / DAY,
          ) /
            total(weights, (weight) => weight)) *
            10,
        ) / 10,
      predecessors: [],
      baselineStart: isoDay(start),
      baselineEnd: isoDay(end - behind * DAY),
    });
    join(whole, owner, "lead", 20, start, end);
    for (const phase of phases) {
      const { row } = phase;
      const taken = new Set([owner]);
      // (Where no one else has the time, the owner of the whole leads the phase too.)
      const others = leadFor(phase.start, phase.end, 40, owner);
      const lead = others ? random.pick(others) : owner;
      row.owner = lead.id;
      taken.add(lead);
      if (others)
        join(String(row.id), lead, "lead", 40, phase.start, phase.end);
      projects.push(row);
      for (let count = 1; count < perPhase; count += 1) {
        const share = random.pick([20, 30, 40, 50]);
        const free = freeOn(world, phase.start).filter(
          (one) =>
            !taken.has(one) &&
            loadOf(one, phase.start, phase.end) + share <= 100,
        );
        if (!free.length) continue;
        // (Two in three are of the department itself.)
        const own = free.filter(
          (one) => deptOf(one.id, Math.min(phase.start, now)) === org,
        );
        const person = random.pick(
          own.length && random.bool(0.65) ? own : free,
        );
        taken.add(person);
        join(String(row.id), person, "member", share, phase.start, phase.end);
      }
    }
  }
  const memberId = numberer("PX");
  return {
    projects,
    projectMembers: members.map((row) => ({ id: memberId(), ...row })),
  };
}
