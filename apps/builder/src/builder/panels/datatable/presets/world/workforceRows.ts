/**
 * ADR-355 — the people model's rows (breakdown §4.3), read back from the people of the world: where
 * each is now, since when, and who is away today are the shared tables' to say. What came before —
 * an earlier unit, a lower job — and the headcount of every month follow from the assignments.
 */
import { conceptRows } from "./conceptRows";
import type { SampleJobFamily } from "./industries/content";
import { operationRows } from "./operationRows";
import type { SampleRow, SampleRows, SampleText } from "./types";
import {
  DAY,
  type SampleWorld,
  type WorldAbsence,
  type WorldOrg,
  type WorldPerson,
} from "./world";

const HOUR = 3_600_000;
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const isoTime = (time: number) => new Date(time).toISOString().slice(0, 16);
const numberer = (prefix: string) => {
  let number = 0;
  return () => `${prefix}-${String((number += 1)).padStart(4, "0")}`;
};

/** The job families, as `people.jobFamily` calls them. */
const FAMILY_NAMES: Readonly<Record<SampleJobFamily, SampleText>> = {
  admin: ["Administration", "경영 지원"],
  sales: ["Sales", "영업"],
  purchasing: ["Purchasing", "구매"],
  production: ["Production", "생산"],
  quality: ["Quality", "품질"],
  logistics: ["Logistics", "물류"],
  maintenance: ["Maintenance", "정비"],
  operations: ["Operations", "운용"],
};
const FAMILIES = Object.keys(FAMILY_NAMES) as SampleJobFamily[];

/** A family's steps: all four in a large world, the second and the last in the others. */
const LEVELS: readonly SampleText[] = [
  ["{n} assistant", "{n} 보조"],
  ["{n} officer", "{n} 담당"],
  ["Senior {n} officer", "{n} 선임"],
  ["{n} lead", "{n} 책임"],
];

type Field = "tech" | "work";
/** Skills by who has them (none = anyone), how long a check of one holds, in days. */
const SKILLS: readonly (readonly [
  SampleText,
  Field,
  readonly SampleJobFamily[],
  number?,
])[] = [
  [["Equipment safety", "설비 안전"], "tech", [], 365],
  [["First aid", "응급 처치"], "tech", [], 730],
  [["Spreadsheet analysis", "표 계산 분석"], "work", []],
  [["Report writing", "보고서 작성"], "work", []],
  [["Visual inspection", "육안 검사"], "tech", ["maintenance", "quality"], 730],
  [["Equipment operation", "장비 운용"], "tech", ["operations"], 365],
  [["Contract terms", "계약 조건"], "work", ["purchasing", "sales", "admin"]],
  [
    ["Forklift driving", "지게차 운전"],
    "tech",
    ["logistics", "production", "maintenance"],
    1095,
  ],
  [["Hydraulic systems", "유압 계통"], "tech", ["maintenance"], 730],
  [["Electrical work", "전기 작업"], "tech", ["maintenance"], 1095],
  [
    ["Hazardous goods", "위험물 취급"],
    "tech",
    ["logistics", "maintenance", "production"],
    1095,
  ],
  [["Project management", "과제 관리"], "work", []],
  [["Negotiation", "협상"], "work", ["purchasing", "sales"]],
  [["Stock control", "재고 관리"], "work", ["logistics", "purchasing"]],
  [["Measuring instruments", "계측기 사용"], "tech", ["quality", "production"]],
  [["Fault diagnosis", "고장 진단"], "tech", ["maintenance", "operations"]],
  [["Personnel administration", "인사 행정"], "work", ["admin"]],
  [["Budgeting", "예산 편성"], "work", ["admin"]],
  [["Emergency procedures", "비상 절차"], "tech", ["operations"], 365],
  [["Statistical control", "통계적 관리"], "tech", ["quality"]],
  [["Presentation", "발표"], "work", []],
  [["English for work", "업무 영어"], "work", []],
  [["Work planning", "작업 계획"], "work", ["production", "maintenance"]],
  [["Information security", "정보 보안"], "work", [], 365],
  [["Welding", "용접"], "tech", ["maintenance", "production"], 1095],
  [["Nondestructive testing", "비파괴 검사"], "tech", ["quality"], 1095],
  [["Crane signals", "크레인 신호"], "tech", ["logistics", "maintenance"], 730],
  [["Night operation", "야간 운용"], "tech", ["operations"], 365],
  [["Vibration analysis", "진동 분석"], "tech", ["maintenance", "quality"]],
  [["Technical drawings", "도면 해독"], "tech", ["maintenance", "production"]],
  [["Supplier audits", "공급사 심사"], "work", ["purchasing", "quality"], 1095],
  [["Customs clearance", "통관"], "work", ["logistics", "purchasing"]],
  [["Customer care", "고객 응대"], "work", ["sales"]],
  [["Demand forecasting", "수요 예측"], "work", ["sales", "production"]],
  [["Accounting", "회계"], "work", ["admin"]],
  [["Labor law", "노동 법규"], "work", ["admin"]],
  [["Coaching", "지도 · 육성"], "work", []],
  [["Problem solving", "문제 해결"], "work", []],
  [["Data visualization", "자료 시각화"], "work", []],
  [["Fire safety", "화재 안전"], "tech", [], 365],
];

interface Job {
  readonly code: string;
  readonly name: SampleText;
  readonly family: SampleJobFamily;
  readonly level: number;
}
interface Assignment {
  readonly person: WorldPerson;
  readonly org: WorldOrg;
  readonly job: Job;
  readonly kind: "join" | "move" | "promote";
  /** The unit a move was from. */
  readonly before?: WorldOrg;
  readonly start: number;
  readonly end?: number;
}

export function workforceRows(world: SampleWorld): SampleRows {
  const { content, counts, now, start, people, orgs } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];

  // ── jobs: the families there are, in steps
  const families = FAMILIES.filter((family) =>
    people.some((person) => person.jobFamily === family),
  );
  const familyName = (family: SampleJobFamily) =>
    content.names[`§people.jobFamily=${family}`] ?? FAMILY_NAMES[family];
  const levels = counts.jobLevels === 4 ? LEVELS : [LEVELS[1]!, LEVELS[3]!];
  const groupCode = (family: SampleJobFamily) =>
    `J-${family.slice(0, 3).toUpperCase()}`;
  const jobsOf = new Map(
    families.map((family) => [
      family,
      levels.map((name, level): Job => ({
        code: `${groupCode(family)}-${level + 1}`,
        name: [
          name[0].replace("{n}", familyName(family)[0]),
          name[1].replace("{n}", familyName(family)[1]),
        ],
        family,
        level,
      })),
    ]),
  );
  const jobs = families.flatMap((family): SampleRow[] => [
    {
      code: groupCode(family),
      name: say(familyName(family)),
      description: say([
        `Jobs in ${familyName(family)[0].toLowerCase()}`,
        `${familyName(family)[1]} 직군의 직무`,
      ]),
    },
    ...jobsOf.get(family)!.map((job) => ({
      code: job.code,
      name: say(job.name),
      parent: groupCode(family),
      description: say(
        job.level === levels.length - 1
          ? ["Runs a unit's work", "조직의 업무를 이끈다"]
          : ["Does the unit's daily work", "조직의 일상 업무를 맡는다"],
      ),
    })),
  ]);
  /** The job a person's grade is of (1 ~ 3 members, 4 and above heads). */
  const jobOf = (person: WorldPerson) =>
    jobsOf.get(person.jobFamily)![
      levels.length === 4
        ? Math.min(person.grade, 4) - 1
        : person.grade >= 4
          ? 1
          : 0
    ]!;

  // ── assignments: from where each is now, back to the day they came
  const random = world.stream("assignments");
  const changes = new Map<WorldPerson, number[]>();
  let extra = counts.assignments - people.length;
  for (const person of [...random.shuffle(people), ...random.shuffle(people)]) {
    if (extra <= 0) break;
    const own = changes.get(person) ?? [];
    const first = person.hiredOn + 180 * DAY;
    // (Not twice within half a year; before the last days of who has left.)
    const last =
      (own[0] ?? person.leftOn ?? leaveOf(world, person) ?? now) -
      (own.length ? 180 : 10) * DAY;
    if (last <= first) continue;
    // (More than half of them in this year: the months have something to say.)
    const from =
      last > start && random.bool(0.6) ? Math.max(first, start) : first;
    const day = from + random.int(0, Math.floor((last - from) / DAY)) * DAY;
    changes.set(person, [presentDay(world, person, day), ...own]);
    extra -= 1;
  }
  const assignments = people.flatMap((person): Assignment[] => {
    let org = person.org;
    let job = jobOf(person);
    let end = person.leftOn;
    const out: Assignment[] = [];
    for (const day of [...(changes.get(person) ?? [])].reverse()) {
      const steps = jobsOf.get(person.jobFamily)!;
      const others = orgs.filter(
        (item) =>
          item !== org &&
          item.depth > 0 &&
          item.families.includes(person.jobFamily),
      );
      const isPromoted = job.level > 0 && (!others.length || random.bool(0.45));
      if (!isPromoted && !others.length) continue;
      const before = isPromoted ? undefined : random.pick(others);
      out.unshift({
        person,
        org,
        job,
        kind: isPromoted ? "promote" : "move",
        ...(before ? { before } : {}),
        start: day,
        end,
      });
      if (before) org = before;
      else job = steps[job.level - 1]!;
      end = day;
    }
    out.unshift({ person, org, job, kind: "join", start: person.hiredOn, end });
    return out;
  });
  assignments.sort((a, b) => a.start - b.start);
  const assignmentId = numberer("AS");

  return {
    jobs,
    assignments: assignments.map((item) => ({
      id: assignmentId(),
      person: item.person.id,
      org: item.org.code,
      job: item.job.code,
      kind: item.kind,
      start: isoDay(item.start),
      ...(item.end !== undefined ? { end: isoDay(item.end) } : {}),
    })),
    ...skillRows(world, say),
    hiringPlans: hiringRows(world, say, assignments, jobsOf),
    shifts: shiftRows(world, say),
    monthlyHeadcount: headcountRows(world, assignments),
  };
}

/** A day someone was at work: that day, or the one before the absence it falls in. */
const presentDay = (world: SampleWorld, person: WorldPerson, day: number) => {
  const away = world.absences.find(
    (item) => item.person === person && item.from <= day && day < item.to,
  );
  return away ? away.from - DAY : day;
};
/** The day a leave of absence began. */
const leaveOf = (world: SampleWorld, person: WorldPerson) =>
  world.absences.find((item) => item.person === person && item.isLong)?.from;

function skillRows(
  world: SampleWorld,
  say: (value: SampleText) => string,
): SampleRows {
  const { counts, now, people } = world;
  const random = world.stream("skills");
  const present = new Set(people.map((person) => person.jobFamily));
  const known = SKILLS.filter(
    ([, , families]) =>
      !families.length || families.some((family) => present.has(family)),
  )
    .slice(0, counts.skills)
    .map(([name, field, families, holds], index) => ({
      code: `K-${String(index + 1).padStart(2, "0")}`,
      name,
      field,
      families,
      holds,
    }));
  const holders = random.shuffle(
    people.filter(
      (person) => person.status !== "retired" && person.hiredOn < now - 5 * DAY,
    ),
  );
  const personSkills: SampleRow[] = [];
  const id = numberer("PS");
  const taken = new Set<string>();
  const add = (
    person: WorldPerson,
    skill: (typeof known)[number],
    checkedOn: number,
  ) => {
    taken.add(`${person.id} ${skill.code}`);
    const day = presentDay(world, person, checkedOn);
    personSkills.push({
      id: id(),
      person: person.id,
      skill: skill.code,
      level: Math.min(5, Math.max(1, person.grade + random.int(-1, 2))),
      checkedOn: isoDay(day),
      ...(skill.holds ? { expiresOn: isoDay(day + skill.holds * DAY) } : {}),
    });
  };
  // (One who has been here for years let a yearly check lapse.)
  const old = holders.find((person) => person.hiredOn < now - 500 * DAY)!;
  add(old, known[0]!, now - 400 * DAY);
  // Round the people, a skill of their own work or anyone's at a time.
  for (
    let turn = 0;
    personSkills.length < counts.personSkills &&
    turn < holders.length * known.length;
    turn += 1
  ) {
    const person = holders[turn % holders.length]!;
    const open = known.filter(
      (skill) =>
        !taken.has(`${person.id} ${skill.code}`) &&
        (!skill.families.length || skill.families.includes(person.jobFamily)),
    );
    if (!open.length) continue;
    const skill = random.weighted(
      open.map((value) => ({ value, weight: value.families.length ? 3 : 1 })),
    );
    // (Most checks still hold.)
    const back = skill.holds
      ? Math.round(skill.holds * random.float(0.05, 1.08))
      : random.int(20, 900);
    add(
      person,
      skill,
      now - Math.min(back, Math.floor((now - person.hiredOn) / DAY)) * DAY,
    );
  }
  return {
    skills: known.map(({ code, name, field }) => ({
      code,
      name: say(name),
      field,
    })),
    personSkills,
  };
}

/** The plans the year's newcomers came by, then those still open and those to come. */
function hiringRows(
  world: SampleWorld,
  say: (value: SampleText) => string,
  assignments: readonly Assignment[],
  jobsOf: ReadonlyMap<SampleJobFamily, readonly Job[]>,
): SampleRow[] {
  const { counts, now, start, people, orgs } = world;
  const random = world.stream("hiring");
  const id = numberer("HP");
  const joins = assignments.filter(
    (item) => item.kind === "join" && item.start >= start,
  );
  const active = people.filter((person) => person.status === "active");
  const admins = active.filter((person) => person.jobFamily === "admin");
  const owners = admins.length ? admins : orgs.map((org) => org.head!);
  const rows: SampleRow[] = [];
  const used = new Set<string>();
  const add = (org: WorldOrg, job: Job, from: number, to: number) => {
    used.add(`${org.code} ${job.code}`);
    const hired = joins.filter(
      (item) =>
        item.org === org &&
        item.job === job &&
        item.start >= from &&
        item.start < to,
    ).length;
    const isOver = to <= now;
    const isShort = isOver && (!hired || random.bool(0.2));
    const planned = hired + (isShort || !isOver ? random.int(1, 2) : 0);
    const there = owners.filter(
      (person) =>
        person.hiredOn <= Math.min(from, now) &&
        (isOver || !world.isAbsent(person, now)),
    );
    rows.push({
      title: say([
        `${isoDay(from).slice(0, 7)} ${say(org.name)} · ${job.name[0]}`,
        `${isoDay(from).slice(0, 7)} ${say(org.name)} · ${job.name[1]}`,
      ]),
      org: org.code,
      job: job.code,
      owner: (there.length ? random.pick(there) : orgs[0]!.head!).id,
      status:
        from > now
          ? "planned"
          : !isOver
            ? "active"
            : isShort
              ? "short"
              : "done",
      start: isoDay(from),
      end: isoDay(to),
      planned,
      hired,
      progress: Math.round((hired / planned) * 1000) / 10,
    });
  };
  const open = Math.max(1, Math.round(counts.hiringPlans * 0.2));
  for (const join of random.shuffle(joins)) {
    if (rows.length >= counts.hiringPlans - 2 * open) break;
    if (used.has(`${join.org.code} ${join.job.code}`)) continue;
    const from = join.start - random.int(20, 50) * DAY;
    add(join.org, join.job, from, join.start + random.int(6, 30) * DAY);
  }
  const room = new Map(
    conceptRows(world).orgs!.map((row) => [
      row.code,
      (row.capacity as number) -
        people.filter(
          (person) =>
            person.org.code === row.code && person.status === "active",
        ).length,
    ]),
  );
  const free = random.shuffle(
    orgs.flatMap((org) =>
      [...new Set(org.families)].flatMap((family) => {
        const job = jobsOf.get(family)?.[0];
        return job && !used.has(`${org.code} ${job.code}`)
          ? [{ org, job }]
          : [];
      }),
    ),
  );
  // (A unit with room hires before one that is full.)
  free.sort(
    (a, b) => +(room.get(b.org.code)! > 0) - +(room.get(a.org.code)! > 0),
  );
  for (const [index, { org, job }] of free.entries()) {
    if (rows.length >= counts.hiringPlans) break;
    const isAhead = index % 2 === 1;
    const from = now + (isAhead ? 1 : -1) * random.int(8, 40) * DAY;
    add(
      org,
      job,
      from,
      isAhead ? from + random.int(30, 60) * DAY : now + random.int(8, 40) * DAY,
    );
  }
  return rows
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
    .map((row) => ({ id: id(), ...row }));
}

const TITLES = {
  work: ["Day duty", "주간 근무"],
  early: ["Morning shift", "오전 근무"],
  late: ["Afternoon shift", "오후 근무"],
  run: ["Operation duty", "운용 근무"],
  leave: ["Annual leave", "연차"],
  absence: ["Leave of absence", "휴직"],
  training: ["Training course", "교육 과정"],
  trip: ["Business trip", "출장"],
} as const satisfies Record<string, SampleText>;

/** Four weeks round the world's day: who is away, then the days at work of the others. */
function shiftRows(
  world: SampleWorld,
  say: (value: SampleText) => string,
): SampleRow[] {
  const { counts, now, people } = world;
  const random = world.stream("shifts");
  const shifts: { from: number; row: SampleRow }[] = [];
  const add = (
    person: WorldPerson,
    kind: "work" | WorldAbsence["kind"],
    title: SampleText,
    from: number,
    to: number,
  ) => {
    const time = kind === "work" ? isoTime : isoDay;
    shifts.push({
      from,
      row: {
        title: say(title),
        person: person.id,
        kind,
        start: time(from),
        end: time(to),
        allDay: kind !== "work",
      },
    });
  };
  for (const { person, kind, from, to, isLong } of world.absences)
    add(person, kind, isLong ? TITLES.absence : TITLES[kind], from, to);
  /** When each runs an asset, day by day — the operations model's own times. */
  const runs = new Map<string, { from: number; to: number }>();
  for (const run of operationRows(world).opSchedules!) {
    if (run.status === "cancelled") continue;
    const [from, to] = [run.start, run.end].map((value) =>
      Date.parse(`${String(value)}Z`),
    ) as [number, number];
    const key = `${String(run.operator)} ${Math.floor(from / DAY) * DAY}`;
    const known = runs.get(key);
    runs.set(key, {
      from: Math.min(from, known?.from ?? from),
      to: Math.max(to, known?.to ?? to),
    });
  }
  const taken = new Set<string>();
  const turn = random.shuffle(
    people.filter((person) => person.status === "active"),
  );
  for (
    let index = 0;
    shifts.length < counts.shifts && index < counts.shifts * 20;
    index += 1
  ) {
    const person = turn[index % turn.length]!;
    const day = now + random.int(-14, 13) * DAY;
    const isLate = random.bool(0.4);
    const key = `${person.id} ${day}`;
    const run = runs.get(key);
    const weekday = new Date(day).getUTCDay();
    if (
      day <= person.hiredOn ||
      taken.has(key) ||
      world.isAbsent(person, day) ||
      (!run && (weekday === 0 || weekday === 6))
    )
      continue;
    taken.add(key);
    if (run) {
      // (Who runs an asset is on duty from an hour before it to an hour after, eight hours or more.)
      const from = Math.max(day, Math.floor(run.from / HOUR - 1) * HOUR);
      add(
        person,
        "work",
        TITLES.run,
        from,
        Math.min(
          day + DAY,
          Math.max(from + 8 * HOUR, Math.ceil(run.to / HOUR + 1) * HOUR),
        ),
      );
      continue;
    }
    const isShift =
      person.jobFamily === "operations" || person.jobFamily === "production";
    add(
      person,
      "work",
      isShift ? (isLate ? TITLES.late : TITLES.early) : TITLES.work,
      day + (isShift ? (isLate ? 14 : 6) : 9) * HOUR,
      day + (isShift ? (isLate ? 22 : 14) : 18) * HOUR,
    );
  }
  const id = numberer("SF");
  return shifts
    .sort((a, b) => a.from - b.from)
    .map(({ row }) => ({ id: id(), ...row }));
}

/** Every unit's twelve months, counted from the assignments. */
function headcountRows(
  world: SampleWorld,
  assignments: readonly Assignment[],
): SampleRow[] {
  const { now, start, orgs } = world;
  const capacity = new Map(
    conceptRows(world).orgs!.map((row) => [row.code, row.capacity]),
  );
  const first = new Date(start);
  const monthAt = (index: number) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + index, 1);
  const id = numberer("MH");
  return Array.from({ length: 12 }, (_, index) => index).flatMap((index) => {
    const from = monthAt(index);
    // (The month the world stands in is counted as of its date.)
    const until = Math.min(monthAt(index + 1), now + DAY);
    const within = (day: number | undefined) =>
      day !== undefined && day >= from && day < until;
    const moves = assignments.filter(
      (item) => item.before && within(item.start),
    );
    return orgs.map((org): SampleRow => {
      const own = assignments.filter((item) => item.org === org);
      const there = (day: number) =>
        own.filter((item) => item.start < day && (item.end ?? Infinity) >= day)
          .length;
      return {
        id: id(),
        month: isoDay(from).slice(0, 7),
        org: org.code,
        opening: there(from),
        joined: own.filter((item) => item.kind === "join" && within(item.start))
          .length,
        left: own.filter(
          (item) => within(item.end) && item.end === item.person.leftOn,
        ).length,
        movedIn: moves.filter((item) => item.org === org).length,
        movedOut: moves.filter((item) => item.before === org).length,
        closing: there(until),
        capacity: capacity.get(org.code),
      };
    });
  });
}
