/**
 * ADR-355 — the operations model's rows, read from the world's year (breakdown §4.1). What the
 * shared tables already say — who ran which asset when, what was mounted where, which asset is in
 * maintenance now — is only written down here; each part that is this model's alone (readings, daily
 * checks, work steps, the weeks ahead) draws from its own random stream.
 */
import type { SeededRandom } from "@composition/sample-data";
import type { SampleRow, SampleRows, SampleText } from "./types";
import {
  DAY,
  type SampleWorld,
  type WorldAsset,
  type WorldComponent,
  type WorldMount,
  type WorldPerson,
  type WorldVisit,
} from "./world";

const HOUR = 3_600_000;
const isoDay = (time: number) => new Date(time).toISOString().slice(0, 10);
const isoTime = (time: number) => new Date(time).toISOString().slice(0, 16);
const dayStart = (time: number) => Math.floor(time / DAY) * DAY;
const numberer = (prefix: string) => {
  let number = 0;
  return () => `${prefix}-${String((number += 1)).padStart(4, "0")}`;
};
const pushTo = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
};

/** How many days after an inspection its kind comes again. */
const NEXT_DAYS = { daily: 1, periodic: 180, detailed: 365, diagnosis: 90 };
type InspectionKind = keyof typeof NEXT_DAYS;
const FINDINGS: Readonly<Record<string, readonly SampleText[]>> = {
  A: [["Nothing found", "이상 없음"]],
  B: [
    ["Slight wear, within limits", "경미한 마모, 허용 범위 안"],
    ["Surface dirt cleaned", "표면 오염 제거"],
  ],
  C: [
    ["Wear to watch at the next check", "다음 점검 때 다시 볼 마모"],
    ["Small leak, topped up", "소량 누유, 보충"],
  ],
  D: [
    ["Wear past the limit", "마모가 허용 범위를 넘음"],
    ["Abnormal vibration", "이상 진동"],
  ],
  E: [
    ["Crack found in the structure", "구조부 균열 발견"],
    ["Deformed fixing point", "고정부 변형"],
  ],
};
const NOTES: readonly SampleText[] = [
  ["Slight vibration at start", "시작 때 약한 진동"],
  ["Ended early for the weather", "기상으로 일찍 마침"],
  ["Warning light once, cleared", "경고등 1회, 해제됨"],
  ["Operator change on the way", "도중에 담당 교대"],
];

export function operationRows(world: SampleWorld): SampleRows {
  const { content, counts, now, start: yearStart } = world;
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  /** A choice as this industry calls it. */
  const called = (name: string, common: SampleText) =>
    say(content.names[name] ?? common);
  const crew = world.people.filter(
    (person) =>
      person.jobFamily === "maintenance" && person.status === "active",
  );
  const inspectorsOnly = crew.filter(
    (person) => person.qualification === "inspector",
  );
  const pickHired = (
    random: SeededRandom,
    people: readonly WorldPerson[],
    day: number,
    /** The last day of the work. */
    until = day,
    /** The day it was registered. */
    registered = day,
  ) => {
    const isFree = (person: WorldPerson) =>
      person.hiredOn <= Math.min(day, registered) &&
      !world.isAbsent(person, day, until) &&
      !world.isAbsent(person, registered);
    const free = people.filter(isFree);
    const others = free.length ? free : crew.filter(isFree);
    return random.pick(others.length ? others : people);
  };
  const isAway = (asset: WorldAsset, day: number) =>
    world.visits.some(
      (visit) =>
        visit.asset === asset &&
        visit.start <= day &&
        (visit.end ?? Infinity) >= day,
    );
  const openVisit = new Map(
    world.visits
      .filter((visit) => visit.end === undefined)
      .map((visit) => [visit.asset, visit]),
  );
  const staysOn = new Map<WorldComponent, WorldMount[]>();
  for (const stay of world.mounts) pushTo(staysOn, stay.host, stay);
  const mountedOn = (host: WorldComponent, day: number) =>
    (staysOn.get(host) ?? []).filter(
      (stay) => stay.start <= day && day < (stay.end ?? Infinity),
    );

  // ── where each asset stood
  const placementId = numberer("PL");
  const placements = world.assets.flatMap((asset, index): SampleRow[] => {
    const rows: SampleRow[] = [];
    const add = (spot: string, purpose: string, from: number, to?: number) => {
      if (to === undefined || to > from)
        rows.push({
          id: placementId(),
          asset: asset.code,
          spot,
          purpose,
          start: isoDay(from),
          ...(to !== undefined ? { end: isoDay(to) } : {}),
        });
    };
    /** Ready at its own spot; of a long stay, every other asset is put to work for the later part. */
    const ready = (from: number, to?: number) => {
      const half = from + Math.floor(((to ?? now) - from) / DAY / 2) * DAY;
      if (index % 2 === 0 && half - from >= 30 * DAY) {
        add(asset.home.code, "standby", from, half);
        add(asset.home.code, "operation", half, to);
      } else add(asset.home.code, "standby", from, to);
    };
    let at = asset.acceptedOn;
    for (const visit of world.visits.filter((item) => item.asset === asset)) {
      if (visit.start > at) ready(at, visit.start);
      add(visit.spot.code, visit.purpose, visit.start, visit.end);
      at = visit.end ?? Infinity;
    }
    if (at !== Infinity) ready(at);
    return rows;
  });

  // ── what was mounted
  const mountRandom = world.stream("mount-details");
  const mountId = numberer("MT");
  const mounts = world.mounts.map((stay): SampleRow => {
    const { component, position } = stay;
    const { quantity } = component.node;
    const place: SampleText =
      quantity === 1
        ? ["Main", "기본"]
        : quantity === 2
          ? position === 1
            ? ["Left", "왼쪽"]
            : ["Right", "오른쪽"]
          : [`No. ${position}`, `${position}번`];
    return {
      id: mountId(),
      component: component.serial,
      host: stay.host.serial,
      position: say(place),
      start: isoDay(stay.start),
      ...(stay.end !== undefined ? { end: isoDay(stay.end) } : {}),
      hoursAtMount: (component.initialHours + stay.usedAtStart) / 10,
      ...(stay.end !== undefined
        ? {
            hoursAtRemoval: (component.initialHours + stay.usedAtEnd!) / 10,
            reason: stay.reason,
          }
        : {}),
      worker: pickHired(mountRandom, crew, stay.start).id,
    };
  });

  // ── the work to come, before the runs to come: an asset at work is not planned to run
  const aheadRandom = world.stream("weeks-ahead");
  const available = aheadRandom.shuffle(
    world.assets.filter((asset) => !openVisit.has(asset)),
  );
  const plannedWork = available.slice(0, counts.plannedWork).map((asset) => {
    const from = now + aheadRandom.int(3, 24) * DAY;
    return { asset, from, to: from + aheadRandom.int(1, 3) * DAY };
  });

  // ── when each asset ran, was to run and is to run
  const runRandom = world.stream("run-details");
  const scheduleId = numberer("SC");
  const recordId = numberer("OR");
  const opSchedules: SampleRow[] = [];
  const opRecords: SampleRow[] = [];
  const recordOf = new Map<(typeof world.operations)[number], string>();
  const taken = new Set<string>();
  const runKinds = [
    { value: "training", weight: 7 },
    { value: "check", weight: 2 },
    { value: "transfer", weight: 1 },
  ] as const;
  const RUN_NAMES: Record<string, SampleText> = {
    training: ["Training", "훈련"],
    check: ["Check", "점검"],
    transfer: ["Transfer", "이동"],
  };
  const addSchedule = (
    asset: WorldAsset,
    operator: WorldPerson,
    from: number,
    tenths: number,
    status: string,
  ) => {
    const kind = runRandom.weighted([...runKinds]);
    const id = scheduleId();
    taken.add(`${asset.code} ${isoDay(from)}`);
    taken.add(`${operator.id} ${isoDay(from)}`);
    opSchedules.push({
      id,
      title: `${say(asset.name)} · ${called(`§opSchedules.kind=${kind}`, RUN_NAMES[kind]!)}`,
      operator: operator.id,
      asset: asset.code,
      kind,
      status,
      start: isoTime(from),
      end: isoTime(from + (tenths * HOUR) / 10),
      allDay: false,
    });
    return id;
  };
  const morning = () => 7 * HOUR + runRandom.int(0, 6) * (HOUR / 2);
  // (An asset may run twice in a day: one after the other, and both within the day.)
  const sameDay = new Map<string, (typeof world.operations)[number][]>();
  for (const run of world.operations)
    pushTo(sameDay, `${run.asset.code} ${run.day}`, run);
  for (const runs of sameDay.values()) {
    const total = runs.reduce((sum, run) => sum + run.hours, 0);
    let at =
      runs[0]!.day +
      (runs.length === 1 ? morning() : total > 170 ? 0 : 6 * HOUR);
    for (const run of runs) {
      const schedule = addSchedule(
        run.asset,
        run.operator,
        at,
        run.hours,
        "done",
      );
      at += (run.hours * HOUR) / 10;
      const id = recordId();
      recordOf.set(run, id);
      opRecords.push({
        id,
        schedule,
        asset: run.asset.code,
        operator: run.operator.id,
        date: isoDay(run.day),
        hours: run.hours / 10,
        cycles: run.cycles,
        uses: run.uses,
        ...(runRandom.bool(0.08) ? { note: say(runRandom.pick(NOTES)) } : {}),
      });
    }
  }
  const addFree = (
    asset: WorldAsset,
    day: number,
    status: "cancelled" | "planned",
  ): boolean => {
    if (taken.has(`${asset.code} ${isoDay(day)}`)) return false;
    const free = world.people.filter(
      (person) =>
        person.jobFamily === "operations" &&
        person.qualification === asset.type.kind &&
        person.status === "active" &&
        (status === "cancelled" ||
          (person.availability === "available" &&
            !world.isAbsent(person, day))) &&
        person.hiredOn <= day &&
        !taken.has(`${person.id} ${isoDay(day)}`),
    );
    if (!free.length) return false;
    const [least, most] = asset.type.hours;
    addSchedule(
      asset,
      aheadRandom.pick(free),
      day + morning(),
      Math.round(aheadRandom.float(least, most, 1) * 10),
      status,
    );
    return true;
  };
  for (
    let left = counts.cancelled, tries = 0;
    left > 0 && tries < counts.cancelled * 40;
    tries += 1
  ) {
    const asset = aheadRandom.pick(world.assets);
    const days = Math.floor((now - asset.acceptedOn) / DAY);
    const day = asset.acceptedOn + aheadRandom.int(1, days - 1) * DAY;
    if (!isAway(asset, day) && addFree(asset, day, "cancelled")) left -= 1;
  }
  for (
    let left = counts.planned, tries = 0;
    left > 0 && tries < counts.planned * 40;
    tries += 1
  ) {
    const asset = available[tries % available.length]!;
    const day = now + aheadRandom.int(1, 28) * DAY;
    if (
      !plannedWork.some(
        (work) => work.asset === asset && work.from <= day && day < work.to,
      ) &&
      addFree(asset, day, "planned")
    )
      left -= 1;
  }

  // ── readings of the major units on the asset that ran
  const readingRandom = world.stream("readings");
  const readingId = numberer("MS");
  const ran = new Map<WorldAsset, { day: number; hours: number }[]>();
  const readings = world.operations.flatMap((run) => {
    pushTo(ran, run.asset, run);
    return mountedOn(run.asset.root, run.day)
      .filter((stay) => stay.component.node.key === run.asset.type.majorKey)
      .map((stay) => ({
        run,
        component: stay.component,
        total:
          stay.component.initialHours +
          stay.usedAtStart +
          ran
            .get(run.asset)!
            .filter((item) => item.day >= stay.start)
            .reduce((sum, item) => sum + item.hours, 0),
      }));
  });
  const share = Math.min(1, counts.measurements / readings.length);
  const measurements = readings
    .filter(
      (_, index) => Math.floor((index + 1) * share) > Math.floor(index * share),
    )
    .map(({ run, component, total }): SampleRow => {
      const life = (component.node.lifeHours ?? 9000) * 10;
      const wear = Math.min(1, total / life);
      const read = (
        name: keyof WorldAsset["type"]["readings"],
        digits: number,
      ) => {
        const [fresh, worn] = run.asset.type.readings[name];
        const spread = Math.abs(worn - fresh) * 0.12;
        const value =
          fresh +
          (worn - fresh) * wear +
          readingRandom.float(-spread, spread, 3);
        return Math.round(value * 10 ** digits) / 10 ** digits;
      };
      return {
        id: readingId(),
        component: component.serial,
        record: recordOf.get(run)!,
        date: isoDay(run.day),
        temperature: read("temperature", 1),
        vibration: read("vibration", 2),
        pressure: read("pressure", 0),
        totalHours: total / 10,
      };
    });

  // ── inspections, and the work each visit was
  const workRandom = world.stream("work");
  const inspectionId = numberer("IN");
  const orderId = numberer("WO");
  const inspected = new Set<string>();
  const inspections: SampleRow[] = [];
  const workOrders: SampleRow[] = [];
  const INSPECTION_NAMES: Record<InspectionKind, SampleText> = {
    daily: ["Daily check", "일상 점검"],
    periodic: ["Periodic inspection", "정기 점검"],
    detailed: ["Detailed inspection", "정밀 점검"],
    diagnosis: ["Diagnosis", "진단"],
  };
  const inspect = (
    random: SeededRandom,
    asset: WorldAsset,
    day: number,
    kind: InspectionKind,
    condition: string,
  ) => {
    const id = inspectionId();
    inspected.add(`${asset.code} ${day}`);
    inspections.push({
      id,
      title: `${say(asset.name)} · ${say(INSPECTION_NAMES[kind])}`,
      asset: asset.code,
      kind,
      inspector: pickHired(
        random,
        kind !== "daily" && inspectorsOnly.length ? inspectorsOnly : crew,
        day,
      ).id,
      date: isoDay(day),
      condition,
      finding: say(random.pick(FINDINGS[condition]!)),
      measure:
        condition === "D"
          ? "repair"
          : condition === "E"
            ? random.bool(0.4)
              ? "restrict"
              : "reinforce"
            : "none",
      nextOn: isoDay(day + NEXT_DAYS[kind] * DAY),
    });
    return id;
  };
  const good = (random: SeededRandom) =>
    random.weighted([
      { value: "A", weight: 6 },
      { value: "B", weight: 4 },
      { value: "C", weight: 1 },
    ]);

  interface Order {
    readonly asset: WorldAsset;
    readonly name: SampleText;
    readonly kind: string;
    readonly status: "waiting" | "active" | "parts" | "done";
    readonly start: number;
    readonly end: number;
    readonly place: string;
    readonly planned: number;
    readonly parent?: string;
    readonly component?: WorldComponent;
    readonly inspection?: string;
    readonly predecessors?: readonly string[];
    readonly priority: string;
    readonly registeredAt: number;
    readonly progress?: number;
    readonly actual?: number;
    readonly allDay?: true;
    /** It has steps: planned from the first of them to the last (the last is never late). */
    readonly whole?: true;
  }
  const order = (value: Order, id = orderId()) => {
    const time = value.allDay ? isoDay : isoTime;
    // (Some took a day longer than was planned.)
    const late =
      !value.whole && value.end - value.start > 2 * DAY && workRandom.bool(0.3)
        ? DAY
        : 0;
    workOrders.push({
      id,
      name: say(value.name),
      ...(value.parent ? { parent: value.parent } : {}),
      asset: value.asset.code,
      ...(value.component ? { component: value.component.serial } : {}),
      ...(value.inspection ? { inspection: value.inspection } : {}),
      owner: pickHired(
        workRandom,
        crew,
        dayStart(value.start),
        dayStart(value.end),
        dayStart(value.registeredAt),
      ).id,
      place: value.place,
      kind: value.kind,
      status: value.status,
      priority: value.priority,
      start: time(value.start),
      end: time(value.end),
      allDay: !!value.allDay,
      progress:
        value.status === "done"
          ? 100
          : value.status === "waiting"
            ? 0
            : value.progress!,
      predecessors: [...(value.predecessors ?? [])],
      baselineStart: time(value.start),
      baselineEnd: time(value.end - late),
      plannedHours: value.planned,
      ...(value.status === "done" ? { actualHours: value.actual! } : {}),
      registeredAt: isoTime(value.registeredAt),
    });
    return id;
  };

  const visitWork = (visit: WorldVisit, index: number) => {
    const { asset, start } = visit;
    const place = visit.spot.code;
    const removed = visit.swap
      ? world.mounts.find(
          (stay) => stay.host === asset.root && stay.end === start + DAY,
        )
      : undefined;
    // (Of the repairs, two in three were called for by an inspection, the rest by a defect.)
    const found =
      !visit.swap && visit.purpose === "maintenance" && index % 3 !== 2;
    const condition = workRandom.bool(0.35) ? "E" : "D";
    const cause = found
      ? inspect(workRandom, asset, start, "diagnosis", condition)
      : undefined;
    const kind = removed
      ? "swap"
      : found
        ? condition === "E"
          ? "reinforce"
          : "repair"
        : visit.purpose === "inspection" || visit.swap
          ? "periodic"
          : "defect";
    const end = visit.end ?? now + workRandom.int(2, 10) * DAY;
    const major = asset.type.structure.children.find(
      (child) => child.key === asset.type.majorKey,
    )!.name;
    const NAMES: Record<string, SampleText> = {
      swap: [`${major[0]} change`, `${major[1]} 교체`],
      repair: ["Repair of a worn part", "마모 부위 보수"],
      reinforce: ["Structure reinforcement", "구조부 보강"],
      periodic: ["Periodic check", "정기 점검"],
      defect: ["Defect repair", "결함 수리"],
    };
    const [english, korean] = NAMES[kind]!;
    const registeredAt = found ? start + 8 * HOUR : start - 8 * HOUR;
    const priority =
      condition === "E" && found ? "high" : kind === "periodic" ? "low" : "mid";
    const parts = mountedOn(asset.root, start);
    const target = removed
      ? world.mounts.find(
          (stay) =>
            stay.host === asset.root &&
            stay.start === start + DAY &&
            stay.position === removed.position,
        )!.component
      : kind === "periodic"
        ? undefined
        : workRandom.pick(parts).component;
    // The steps: whole days one after another, work from 09:00 to 18:00.
    interface Step {
      readonly name: SampleText;
      readonly kind: string;
      readonly from: number;
      readonly to: number;
      readonly component?: WorldComponent;
      readonly inspection?: string;
    }
    const worn = removed
      ? world.mounts.find(
          (stay) =>
            stay.reason === "life" &&
            stay.end === start + 3 * DAY &&
            isWithin(stay.host, removed.component, start + 3 * DAY),
        )
      : undefined;
    const fresh =
      worn &&
      world.mounts.find(
        (stay) =>
          stay.host === worn.host &&
          stay.start === worn.end &&
          stay.position === worn.position &&
          stay.component.node === worn.component.node,
      )!.component;
    const steps: Step[] = removed
      ? [
          {
            name: ["Check before removal", "탈거 전 점검"],
            kind: "periodic",
            from: start,
            to: start + DAY,
          },
          {
            name: ["Removal and installation", "탈거 · 장착"],
            kind: "swap",
            from: start + DAY,
            to: start + 2 * DAY,
            component: target,
          },
          ...(worn
            ? [
                {
                  name: ["Life-limited part change", "수명품 교체"] as const,
                  kind: "periodic",
                  from: start + 3 * DAY,
                  to: start + 4 * DAY,
                  component: fresh,
                },
              ]
            : []),
          {
            name: ["Functional test", "기능 시험"],
            kind: "periodic",
            from: end - DAY,
            to: end,
          },
        ]
      : [
          {
            name: ["Teardown and check", "분해 · 확인"],
            kind: "periodic",
            from: start,
            to: start + DAY,
          },
          {
            name:
              kind === "periodic"
                ? ["Scheduled service", "정기 정비"]
                : NAMES[kind]!,
            kind,
            from: start + DAY,
            to: end - DAY,
            component: target,
            inspection: cause,
          },
          {
            name: ["Functional test", "기능 시험"],
            kind: "periodic",
            from: end - DAY,
            to: end,
          },
        ];
    const plan = steps.map((step) => {
      const from = step.from + 9 * HOUR;
      const to = step.to - 6 * HOUR;
      const planned = Math.round(
        ((step.to - step.from) / DAY) * workRandom.int(6, 14),
      );
      const status =
        to <= now
          ? ("done" as const)
          : from > now
            ? ("waiting" as const)
            : visit.waitingParts
              ? ("parts" as const)
              : ("active" as const);
      return {
        ...step,
        from,
        to,
        planned,
        status,
        actual: Math.max(1, planned + workRandom.int(-3, 6)),
        progress:
          status === "done"
            ? 100
            : status === "waiting"
              ? 0
              : workRandom.int(2, 16) * 5,
      };
    });
    const total = plan.reduce((sum, step) => sum + step.planned, 0);
    const parent = order({
      whole: true,
      asset,
      name: [
        `${say(asset.name)} · ${english}`,
        `${say(asset.name)} · ${korean}`,
      ],
      kind,
      status:
        visit.end !== undefined
          ? "done"
          : visit.waitingParts
            ? "parts"
            : "active",
      start: plan[0]!.from,
      end: plan.at(-1)!.to,
      place,
      planned: total,
      component: target,
      inspection: cause,
      priority,
      registeredAt,
      actual: plan.reduce((sum, step) => sum + step.actual, 0),
      progress: Math.min(
        99,
        Math.max(
          1,
          Math.round(
            plan.reduce((sum, step) => sum + step.planned * step.progress, 0) /
              total,
          ),
        ),
      ),
    });
    let before: string | undefined;
    for (const step of plan)
      before = order({
        asset,
        name: step.name,
        kind: step.kind,
        status: step.status,
        start: step.from,
        end: step.to,
        place,
        planned: step.planned,
        parent,
        component: step.component,
        inspection: step.inspection,
        predecessors: before ? [before] : [],
        priority,
        registeredAt,
        progress: step.progress,
        actual: step.actual,
      });
    // (Whatever the visit was for, the asset is inspected before it goes back.)
    if (visit.end !== undefined)
      inspect(
        workRandom,
        asset,
        visit.end - DAY,
        visit.purpose === "inspection" ? "detailed" : "periodic",
        workRandom.bool(0.7) ? "A" : "B",
      );
  };
  /** Whether a unit is `top` or mounted somewhere below it at a day. */
  function isWithin(
    unit: WorldComponent,
    top: WorldComponent,
    day: number,
  ): boolean {
    if (unit === top) return true;
    const stay = world.mounts.find(
      (item) =>
        item.component === unit &&
        item.start <= day &&
        day < (item.end ?? Infinity),
    );
    return !!stay && isWithin(stay.host, top, day);
  }
  let repairs = 0;
  for (const visit of world.visits)
    visitWork(
      visit,
      !visit.swap && visit.purpose === "maintenance" ? repairs++ : 0,
    );
  for (const work of plannedWork) {
    const daily = workRandom.bool(0.3);
    const [en, ko]: SampleText = daily
      ? ["Daily check", "일상 점검"]
      : ["Periodic check", "정기 점검"];
    order({
      asset: work.asset,
      name: [
        `${say(work.asset.name)} · ${en}`,
        `${say(work.asset.name)} · ${ko}`,
      ],
      kind: daily ? "daily" : "periodic",
      status: "waiting",
      start: work.from,
      end: work.to,
      place: workRandom.pick(
        world.locations.filter(
          (item) =>
            item.kind === "spot" &&
            item.role === "maintenance" &&
            item.site === work.asset.home.site,
        ),
      ).code,
      planned: workRandom.int(4, 20),
      priority: "low",
      registeredAt: now - workRandom.int(1, 6) * DAY + 10 * HOUR,
      allDay: true,
    });
  }
  const checkRandom = world.stream("checks");
  for (const { asset, day } of world.inspections)
    inspect(checkRandom, asset, day, "periodic", good(checkRandom));
  // (The daily checks: of the days an asset ran, as many as fill the table.)
  for (const run of checkRandom.shuffle(world.operations)) {
    if (inspections.length >= counts.inspections) break;
    if (!inspected.has(`${run.asset.code} ${run.day}`))
      inspect(checkRandom, run.asset, run.day, "daily", good(checkRandom));
  }

  // ── the twelve months
  const availabilityId = numberer("MA");
  const monthlyAvailability: SampleRow[] = [];
  const holders = world.orgs.filter((org) =>
    world.assets.some((asset) => asset.org === org),
  );
  const first = new Date(yearStart);
  for (let index = 0; index < 12; index += 1) {
    const from = Date.UTC(
      first.getUTCFullYear(),
      first.getUTCMonth() + index,
      1,
    );
    const next = Date.UTC(
      first.getUTCFullYear(),
      first.getUTCMonth() + index + 1,
      1,
    );
    // (The month the world stands in is counted as of its date.)
    const last = Math.min(next - DAY, now);
    for (const org of holders) {
      const held = world.assets.filter(
        (asset) => asset.org === org && asset.introducedOn <= last,
      );
      if (!held.length) continue;
      const down = held.filter((asset) =>
        world.visits.some(
          (visit) =>
            visit.asset === asset &&
            visit.start <= last &&
            last < (visit.end ?? Infinity),
        ),
      ).length;
      const hours = world.operations
        .filter(
          (run) => run.asset.org === org && run.day >= from && run.day < next,
        )
        .reduce((sum, run) => sum + run.hours, 0);
      monthlyAvailability.push({
        id: availabilityId(),
        month: isoDay(from).slice(0, 7),
        org: org.code,
        held: held.length,
        available: held.length - down,
        inMaintenance: down,
        rate: Math.round(((held.length - down) / held.length) * 1000) / 10,
        hours: hours / 10,
      });
    }
  }

  const byStart = (a: SampleRow, b: SampleRow) =>
    String(a.start ?? a.date).localeCompare(String(b.start ?? b.date));
  return {
    placements,
    mounts,
    opSchedules: opSchedules.sort(byStart),
    opRecords: opRecords.sort(byStart),
    measurements,
    inspections: inspections.sort(byStart),
    workOrders,
    monthlyAvailability,
  };
}
