/**
 * ADR-355 — the requests model's rows (breakdown §4.7). Most requests are what came before something
 * that happened: an order to a supplier, an issue from the shelves, a repair. Those are read from
 * the other models' rows, whether or not they are in the document, and were approved before it. The
 * rest are still waiting, turned down, or approved with nothing done yet.
 */
import type { SeededRandom } from "@composition/sample-data";
import { conceptRows } from "./conceptRows";
import type { SampleJobFamily } from "./industries/content";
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
import type { SampleRow, SampleRows, SampleText } from "./types";
import { workforceRows } from "./workforceRows";
import { workIssues } from "./workIssues";
import {
  DAY,
  type SampleWorld,
  type WorldOrg,
  type WorldPerson,
} from "./world";

type Kind = "buy" | "issue" | "repair";
type RequestStatus =
  "draft" | "sent" | "review" | "approved" | "rejected" | "active" | "done";
interface Line {
  readonly item: SampleRow;
  readonly quantity: number;
}
/** What a request asks for, and what became of it. */
interface Need {
  /** What it led to: the field that says so, and that row. */
  readonly led?: readonly [field: string, row: unknown];
  readonly kind: Kind;
  readonly status: RequestStatus;
  readonly lines: readonly Line[];
  readonly asset?: SampleRow;
  readonly place: unknown;
  /** The first and the last day it could have been asked; the last one it was decided on. */
  readonly asked: readonly [from: number, to: number];
  readonly decidedBy: number;
  readonly neededOn: (asked: number) => number;
  readonly doneOn?: number;
  readonly reason: SampleText;
  readonly priority?: "low" | "mid" | "high";
  readonly families: readonly SampleJobFamily[];
  /** Whoever did it did not ask for it. */
  readonly not?: unknown;
}

const REPAIRS = ["defect", "repair", "reinforce"];
/** What was seen before each kind of repair. */
const REPAIR_REASONS: Readonly<Record<string, readonly SampleText[]>> = {
  repair: [
    ["Wear seen at the daily check", "일상 점검에서 마모 확인"],
    ["Abnormal vibration in use", "운용 중 이상 진동"],
  ],
  reinforce: [
    ["Fine crack suspected in the structure", "구조부 미세 균열 의심"],
    ["Fixing point out of shape", "고정부 변형 확인"],
  ],
  defect: [
    ["Leak found", "누유 발견"],
    ["Warning light keeps coming on", "경고등 반복 점등"],
  ],
};
const ANY_REPAIR = Object.values(REPAIR_REASONS).flat();
const ISSUE_REASONS: readonly SampleText[] = [
  ["To have at hand at the bench", "작업대에 비치"],
  ["To refill the bench stock", "작업대 비치분 보충"],
  ["For maintenance work", "정비 작업에 사용"],
];
/** What went out for a work says so, and only that does. */
const issueReason = (drawn: SampleText, isForWork: boolean): SampleText =>
  isForWork
    ? ISSUE_REASONS[2]!
    : drawn === ISSUE_REASONS[2]
      ? ISSUE_REASONS[1]!
      : drawn;
const DIRECT_REASONS: readonly SampleText[] = [
  ["Not kept in stock", "재고에 두지 않는 품목"],
  ["For the work planned next", "다음 예정 작업에 사용"],
];
const LATER: SampleText = ["Put off to the next quarter", "다음 분기로 조정"];
const TURNED_DOWN: Readonly<Record<Kind, readonly SampleText[]>> = {
  buy: [
    LATER,
    ["Say what it is for and ask again", "용도를 보완해 다시 상신"],
    ["Over this quarter's budget", "이번 분기 예산 초과"],
  ],
  issue: [
    ["Wait for the next receipt", "다음 입고 뒤에 다시 상신"],
    ["Say what it is for and ask again", "용도를 보완해 다시 상신"],
  ],
  repair: [
    ["Do it at the next periodic check", "다음 정기 점검 때 함께 처리"],
    [
      "Could not be seen again: watch it",
      "증상이 다시 나타나지 않아 지켜보기로 함",
    ],
  ],
};
const AGREED: readonly SampleText[] = [
  ["Agreed", "이상 없음"],
  ["Keep to the needed date", "필요일 준수 바람"],
];

const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};
const groupBy = (rows: readonly SampleRow[], key: string) => {
  const groups = new Map<unknown, SampleRow[]>();
  for (const row of rows) pushTo(groups, row[key], row);
  return groups;
};
/** The day of a day or a time. */
const dayOf = (value: unknown) => dayAt(String(value).slice(0, 10));

export const requestRows = oncePerWorld(makeRequestRows);

function makeRequestRows(world: SampleWorld): SampleRows {
  const { content, now } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const random = world.stream("requests");
  const pickSeat = seatsOf(world);
  const KINDS: Record<Kind, SampleText> = {
    buy: ["Purchase", "구매"],
    issue: ["Issue", "출고"],
    repair: ["Repair", "보수"],
  };
  const titleOf = ({ kind, asset, lines }: Need) => {
    const [en, ko] = content.names[`§requests.kind=${kind}`] ?? KINDS[kind];
    const what = String((asset ?? lines[0]!.item).name);
    const more = asset ? 0 : lines.length - 1;
    return say([
      `${en}: ${what}${more ? ` and ${more} more` : ""}`,
      `${what}${more ? ` 외 ${more}건` : ""} ${ko}`,
    ]);
  };

  interface Made {
    readonly led: Need["led"];
    readonly row: SampleRow;
    readonly at: number;
    readonly lines: readonly Line[];
    readonly steps: readonly SampleRow[];
  }
  const write = (need: Need): Made | undefined => {
    const { kind, status, lines, asset } = need;
    // (In thousand won: who has to agree to it.)
    const cost = lines.reduce(
      (sum, { item, quantity }) => sum + thousands(world, item) * quantity,
      0,
    );
    const most = kind !== "repair" && cost < 3_000 ? 1 : cost < 30_000 ? 2 : 3;
    const seat = pickSeat(
      random,
      need,
      status === "review" ? 2 : 1,
      kind === "repair" ? 1 : most,
    );
    if (!seat) return undefined;
    const { person, asked } = seat;
    const chain = seat.heads.slice(
      0,
      status === "review" ? Math.max(2, most) : most,
    );
    const steps: SampleRow[] = [];
    let from = asked;
    // (Turned down by the first or a later one; in review = agreed to by some and waiting for one.)
    const end =
      status === "draft"
        ? 0
        : status === "sent"
          ? 1
          : status === "rejected"
            ? random.int(1, chain.length)
            : status === "review"
              ? random.int(2, chain.length)
              : chain.length;
    for (const [index, head] of chain.slice(0, end).entries()) {
      const isLast = index === end - 1;
      const isWaiting = isLast && (status === "sent" || status === "review");
      if (isWaiting) {
        steps.push({
          order: index + 1,
          approver: head.id,
          decision: "waiting",
          progress: "current",
        });
        break;
      }
      const days: number[] = [];
      for (let day = from; day <= need.decidedBy; day += DAY)
        if (!world.isAbsent(head, day)) days.push(day);
      if (!days.length) return undefined;
      // (Room is left for those after: one of the first few days.)
      from = random.pick(days.slice(0, 3));
      const isRejected = isLast && status === "rejected";
      steps.push({
        order: index + 1,
        approver: head.id,
        decision: isRejected ? "rejected" : "approved",
        progress: "completed",
        ...(isRejected
          ? { comment: say(random.pick(TURNED_DOWN[kind])) }
          : random.bool(0.2)
            ? { comment: say(random.pick(AGREED)) }
            : {}),
        // (Asked by nine, decided from ten: in turn also on one day.)
        decidedAt: isoTime(
          from + (10 + index * 2) * HOUR + random.int(0, 11) * (HOUR / 6),
        ),
      });
    }
    const at = asked + random.int(48, 54) * (HOUR / 6);
    return {
      at,
      lines,
      steps,
      led: need.led,
      row: {
        title: titleOf(need),
        kind,
        requester: person.id,
        org: person.org.code,
        ...(asset ? { asset: asset.code } : {}),
        place: need.place,
        status,
        priority:
          need.priority ??
          random.weighted([
            { value: "low", weight: 3 },
            { value: "mid", weight: 5 },
            { value: "high", weight: 1 },
          ]),
        // (What is only written has not been asked yet.)
        ...(status !== "draft" ? { requestedOn: isoDay(asked) } : {}),
        neededOn: isoDay(Math.max(asked + 2 * DAY, need.neededOn(asked))),
        ...(need.doneOn !== undefined ? { doneOn: isoDay(need.doneOn) } : {}),
        reason: say(need.reason),
        registeredAt: isoTime(at),
      },
    };
  };

  const made = needsOf(world, now)
    .flatMap((need) => write(need) ?? [])
    .sort((a, b) => a.at - b.at);
  const id = numberer("RQ");
  const lineId = numberer("RL");
  const stepId = numberer("AP");
  const requests: SampleRow[] = [];
  const requestLines: SampleRow[] = [];
  const approvals: SampleRow[] = [];
  for (const { row, lines, steps, led } of made) {
    const request = id();
    if (led) noteSource(world, led[0], led[1], request);
    requests.push({ id: request, ...row });
    for (const { item, quantity } of lines)
      requestLines.push({
        id: lineId(),
        request,
        item: item.code,
        quantity,
        unit: item.unit,
        price: item.price,
      });
    for (const step of steps)
      approvals.push({ id: stepId(), request, ...step });
  }
  return { requests, requestLines, approvals };
}

/** An item's price in thousand won — the same in both languages. */
const thousands = (world: SampleWorld, item: SampleRow) =>
  world.items.find((one) => one.code === item.code)!.price;

/**
 * Who asked, on which day, and the heads above them from the nearest: all of them in the same post
 * then as now (`assignments`), and the one who asked at work that day.
 */
function seatsOf(world: SampleWorld) {
  const since = new Map(
    workforceRows(world)
      .assignments!.filter((row) => row.end === undefined)
      .map((row) => [row.person, dayAt(row.start)]),
  );
  const sitsBy = (person: WorldPerson, day: number) =>
    person.status === "active" && since.get(person.id)! <= day;
  const active = world.people.filter((person) => person.status === "active");
  const above = (org: WorldOrg | undefined): WorldPerson[] =>
    org ? [org.head!, ...above(org.parent)] : [];
  const modelOf = new Map(
    world.content.assetTypes.map((type) => [type.kind, type.model]),
  );
  const models = new Set<unknown>(modelOf.values());
  /** A unit asks for no parts of a type it does not have. */
  const hasUseFor = (org: WorldOrg, { lines }: Need) =>
    !org.assets.length ||
    lines.every(
      ({ item: { model } }) =>
        !models.has(model) ||
        org.assets.some((kind) => modelOf.get(kind) === model),
    );
  return (
    random: SeededRandom,
    need: Need,
    fewest: number,
    /** Whoever asks for much is not the newest. */
    grade: number,
  ) => {
    const [from, to] = need.asked;
    const asked = from + random.int(0, Math.round((to - from) / DAY)) * DAY;
    const seats = active
      .filter(
        (person) =>
          person.id !== need.not &&
          sitsBy(person, asked) &&
          hasUseFor(person.org, need) &&
          !world.isAbsent(person, asked) &&
          (!need.asset || person.org.code === need.asset.org),
      )
      .map((person) => ({
        person,
        asked,
        heads: above(person.org).filter(
          (head) => head !== person && sitsBy(head, asked),
        ),
      }))
      .filter(({ heads }) => heads.length >= fewest);
    if (!seats.length) return undefined;
    const senior = seats.filter(({ person }) => person.grade >= grade);
    const own = (senior.length ? senior : seats).filter(({ person }) =>
      need.families.includes(person.jobFamily),
    );
    return random.pick(own.length ? own : senior.length ? senior : seats);
  };
}

/** The needs of the year: those that were met or are being met, then those that are not. */
function needsOf(world: SampleWorld, now: number): Need[] {
  const { counts, start } = world;
  const random = world.stream("request-needs");
  const shared = conceptRows(world);
  const items = new Map(shared.items!.map((row) => [row.code, row]));
  const assets = new Map(shared.assets!.map((row) => [row.code, row]));
  const sites = new Map(world.locations.map((spot) => [spot.code, spot.site]));
  const { stock, stockDocs, stockLines } = inventoryRows(world);
  const { purchaseOrders, purchaseLines, receiptChecks } =
    purchasingRows(world);
  const kept = new Set([...stock!, ...stockLines!].map((row) => row.item));
  const low = new Set(
    stock!
      .filter((row) => {
        const safety = items.get(row.item)!.safetyStock as number | undefined;
        return safety !== undefined && (row.quantity as number) <= safety;
      })
      .map((row) => row.item),
  );
  /** Asked and agreed to in the days before the document was written. */
  const before = (written: number) =>
    ({
      asked: [written - 12 * DAY, written - 6 * DAY],
      decidedBy: written - DAY,
    }) as const;
  const linesOf = (rows: readonly SampleRow[]) =>
    rows.map((row) => ({
      item: items.get(row.item)!,
      quantity: row.quantity as number,
    }));
  const met = (doneOn: number) => {
    const days = random.int(-5, 8) * DAY;
    return () => doneOn + days;
  };

  // ── what was ordered
  const orderLines = groupBy(purchaseLines!, "order");
  const checks = groupBy(receiptChecks!, "line");
  const buys = purchaseOrders!.flatMap((order): Need[] => {
    if (order.status === "cancelled") return [];
    const lines = orderLines.get(order.id)!;
    const isDone = order.status === "done";
    // (What is on its way was asked for because it ran low, or because no shelf keeps it.)
    if (!isDone && lines.some(({ item }) => kept.has(item) && !low.has(item)))
      return [];
    const doneOn = isDone
      ? Math.max(
          ...lines.flatMap((line) =>
            checks.get(line.id)!.map((check) => dayAt(check.date)),
          ),
        )
      : undefined;
    const isKept = kept.has(lines[0]!.item);
    return [
      {
        led: ["purchaseOrders.request", order.id],
        kind: "buy",
        status: isDone
          ? "done"
          : order.status === "ordered" || order.status === "partial"
            ? "active"
            : "approved",
        lines: linesOf(lines),
        place: order.place,
        ...before(dayOf(order.registeredAt)),
        neededOn: isDone ? met(doneOn!) : () => dayAt(order.end) + 3 * DAY,
        ...(isDone ? { doneOn } : {}),
        reason: isKept
          ? ["Stock is running low", "안전 재고 보충"]
          : random.pick(DIRECT_REASONS),
        families: isKept
          ? ["logistics", "maintenance", "production"]
          : ["maintenance", "production", "operations"],
        not: order.owner,
      },
    ];
  });

  // ── what went out to the organization's own people
  const docLines = groupBy(stockLines!, "doc");
  const benches = world.locations.filter(
    (spot) => spot.kind === "spot" && spot.role === "maintenance",
  );
  const benchAt = (site: number | undefined) => {
    const here = benches.filter((spot) => spot.site === site);
    return random.pick(here.length ? here : benches).code;
  };
  const issues = stockDocs!.flatMap((doc): Need[] => {
    if (doc.kind !== "out" || doc.partner || doc.status === "cancelled")
      return [];
    const isDone = doc.status === "done";
    const day = dayAt(doc.date);
    return [
      {
        led: ["stockDocs.request", doc.id],
        kind: "issue",
        status: isDone
          ? "done"
          : doc.status === "active"
            ? "active"
            : "approved",
        lines: linesOf(docLines.get(doc.id)!),
        place: benchAt(sites.get(doc.from as string)),
        ...before(dayOf(doc.registeredAt)),
        neededOn: isDone ? met(day) : () => now + random.int(-2, 6) * DAY,
        ...(isDone ? { doneOn: day } : {}),
        reason: issueReason(
          random.pick(ISSUE_REASONS),
          workIssues(world).has(doc.id),
        ),
        families: ["maintenance", "production"],
        not: doc.owner,
      },
    ];
  });

  // ── what was repaired
  /** Whether an asset was there and in use from one day to another. */
  const wasInUse = (asset: SampleRow, from: number, to: number) =>
    dayAt(asset.introducedOn) <= from &&
    !world.visits.some(
      (visit) =>
        visit.asset.code === asset.code &&
        visit.start <= to &&
        from <= (visit.end ?? Infinity),
    );
  const repairs = operationRows(world).workOrders!.flatMap((work): Need[] => {
    if (work.parent || !REPAIRS.includes(String(work.kind))) return [];
    const isDone = work.status === "done";
    const asset = assets.get(work.asset)!;
    const window = before(dayOf(work.registeredAt));
    if (!wasInUse(asset, window.asked[0], window.decidedBy)) return [];
    return [
      {
        led: ["workOrders.request", work.id],
        kind: "repair",
        status: isDone ? "done" : "active",
        lines: [],
        asset,
        place: work.place,
        ...window,
        neededOn: isDone ? met(dayOf(work.end)) : () => dayOf(work.end),
        ...(isDone ? { doneOn: dayOf(work.end) } : {}),
        reason: random.pick(REPAIR_REASONS[String(work.kind)]!),
        priority: work.priority as "mid" | "high",
        families: ["operations", "maintenance"],
        not: work.owner,
      },
    ];
  });

  // ── what nothing came of yet
  const onOrder = new Set(
    purchaseOrders!
      .filter(
        (order) => order.status !== "done" && order.status !== "cancelled",
      )
      .flatMap((order) => orderLines.get(order.id)!.map((line) => line.item)),
  );
  const offers = shared.items!.filter(
    (item) =>
      item.supplier &&
      item.active &&
      !item.serialized &&
      !kept.has(item.code) &&
      !onOrder.has(item.code) &&
      thousands(world, item) <= 100_000,
  );
  const direct = random.shuffle(offers);
  // (A unit near the end of its life: another one is asked for, by its item.)
  const worn = [
    ...new Set(
      world.components
        .filter(
          (unit) =>
            unit.status === "mounted" &&
            unit.node.lifeHours !== undefined &&
            unit.initialHours + unit.usedHours >= unit.node.lifeHours * 9,
        )
        .map((unit) => unit.item.code),
    ),
  ].map((code) => items.get(code)!);
  const promised = new Map<string, number>();
  for (const doc of stockDocs!)
    if (doc.from && doc.status !== "done" && doc.status !== "cancelled")
      for (const line of docLines.get(doc.id)!) {
        const key = `${doc.from} ${line.item}`;
        promised.set(key, (promised.get(key) ?? 0) + (line.quantity as number));
      }
  const spare = random.shuffle(
    stock!.flatMap((row) => {
      const item = items.get(row.item)!;
      const free =
        (row.quantity as number) -
        ((item.safetyStock as number | undefined) ?? 0) -
        (promised.get(`${row.location} ${row.item}`) ?? 0);
      return free >= 4 && item.kind !== "product" ? [{ row, item, free }] : [];
    }),
  );
  const idle = random.shuffle(
    shared.assets!.filter((asset) => asset.status === "available"),
  );
  /** The kinds that are repaired where they stand. */
  const fixed = new Set<unknown>(
    world.content.assetTypes.flatMap(({ kind, fixed }) =>
      fixed ? [kind] : [],
    ),
  );
  const waiting = Math.max(7, Math.round(counts.requests * 0.22));
  const STATES = [
    "review",
    "sent",
    "rejected",
    "draft",
    "approved",
    "rejected",
    "review",
  ] as const;
  const TURNS = ["buy", "repair", "issue", "buy"] as const;
  const unmet = Array.from({ length: waiting }, (_, index): Need => {
    const status = STATES[index % STATES.length]!;
    const ago = (from: number, to: number) =>
      [now - from * DAY, now - to * DAY] as const;
    const days = Math.round((now - start) / DAY);
    const back = random.int(14, days - 1);
    // (The first one has waited past the day it was needed by.)
    const asked =
      index === 0
        ? ago(16, 12)
        : {
            review: ago(9, 3),
            sent: ago(4, 0),
            draft: ago(5, 0),
            approved: ago(12, 6),
            rejected: ago(back, back),
          }[status];
    const span = random.int(7, 30) * DAY;
    const base = {
      status,
      asked,
      decidedBy: status === "rejected" ? asked[1] + 9 * DAY : now - DAY,
      neededOn: (day: number) => (index === 0 ? now - 2 * DAY : day + span),
    };
    const turn = TURNS[index % TURNS.length]!;
    const free = idle.findIndex((asset) =>
      wasInUse(asset, asked[0], base.decidedBy),
    );
    if (turn === "repair" && free >= 0) {
      const [asset] = idle.splice(free, 1) as [SampleRow];
      return {
        ...base,
        kind: "repair",
        lines: [],
        asset,
        place: fixed.has(asset.kind)
          ? asset.location
          : benchAt(sites.get(asset.location as string)),
        reason: random.pick(ANY_REPAIR),
        families: ["operations", "maintenance"],
      };
    }
    if (turn === "issue" && spare.length) {
      const [first] = spare;
      const chosen = spare
        .filter(({ row }) => row.location === first!.row.location)
        .slice(0, random.int(1, 3));
      for (const one of chosen) spare.splice(spare.indexOf(one), 1);
      return {
        ...base,
        kind: "issue",
        lines: chosen.map(({ item, free }) => ({
          item,
          quantity: random.int(1, Math.floor(free / 2)),
        })),
        place: benchAt(sites.get(first!.row.location as string)),
        reason: random.pick(ISSUE_REASONS),
        families: ["maintenance", "production"],
      };
    }
    if (worn.length && (index % 8 === 3 || index % 8 === 4)) {
      return {
        ...base,
        kind: "buy",
        lines: [{ item: worn.shift()!, quantity: 1 }],
        place: benchAt(undefined),
        reason: ["Its life is nearly used up", "수명 도래 전 교체"],
        priority: "high",
        families: ["maintenance"],
      };
    }
    // (Each is asked for once, as long as there are some.)
    if (direct.length < 3) direct.push(...random.shuffle(offers));
    const chosen = new Set(direct.splice(0, random.int(1, 3)));
    return {
      ...base,
      kind: "buy",
      lines: [...chosen].map((item) => ({
        item,
        quantity: Math.max(
          1,
          Math.min(
            random.int(20, 120),
            Math.round(random.float(1_000, 20_000) / thousands(world, item)),
          ),
        ),
      })),
      place: benchAt(undefined),
      reason: random.pick(DIRECT_REASONS),
      families: ["maintenance", "production", "operations"],
    };
  });

  // What is still open comes first of each: a year's end shows what is going on.
  const some = (list: readonly Need[], most: number) => {
    const open = list.filter((need) => need.status !== "done");
    const done = list.filter((need) => need.status === "done");
    const chosen = random.sample(
      open,
      Math.min(open.length, Math.ceil(most / 2)),
    );
    return [
      ...chosen,
      ...random.sample(done, Math.min(done.length, most - chosen.length)),
    ];
  };
  const mended = some(repairs, Math.round(counts.requests * 0.2));
  const issued = some(issues, Math.round(counts.requests * 0.25));
  const rest = counts.requests - waiting - mended.length - issued.length;
  return [...mended, ...issued, ...some(buys, rest), ...unmet];
}
