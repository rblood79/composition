/**
 * ADR-355 — the common model's rows (breakdown §4.9): the board that opened when the world's twelve
 * months began, what was done in the system in the last two weeks, and what each person has to do.
 * A to-do is of something that waits or was done — an approval, a review, a repair — and what the log
 * says was registered was: those are read from the other models' rows, whether or not they are in the
 * document.
 */
import {
  APPROVED,
  ASKED,
  CATEGORIES,
  CHANGES,
  CODE_GROUPS,
  COUNT_TOPIC,
  INSTEAD,
  MISPLACED,
  OLD_FILE,
  REMARKS,
  TAGS,
  TOPICS,
  traitsOf,
  type Topic,
} from "./commonTexts";
import { conceptRows } from "./conceptRows";
import { inventoryRows } from "./inventoryRows";
import { operationRows } from "./operationRows";
import { PRODUCTION } from "./production";
import { purchasingRows } from "./purchasingRows";
import { requestRows } from "./requestRows";
import {
  dayAt,
  HOUR,
  isoDay,
  isoTime,
  numberer,
  oncePerWorld,
} from "./rowText";
import { salesRows, sampleHasCustomers } from "./salesRows";
import type { SampleRow, SampleRows, SampleText } from "./types";
import { workforceRows } from "./workforceRows";
import {
  DAY,
  type SampleWorld,
  type WorldOrg,
  type WorldPerson,
} from "./world";

const MINUTE = 60_000;
const WEEK = 7 * DAY;
/** The log is kept for two weeks. */
const LOG_DAYS = 14;
/** Wrong passwords in a row before an account is locked. */
const WRONG = 5;

type Status = "draft" | "review" | "reserved" | "live" | "archived";
interface Review {
  readonly reviewer: WorldPerson;
  readonly decision: "approved" | "changes";
  readonly at: number;
}
interface Content {
  readonly topic: Topic;
  readonly fill: Readonly<Record<string, SampleText>>;
  readonly status: Status;
  readonly author: WorldPerson;
  readonly start?: number;
  readonly end?: number;
  readonly updatedAt: number;
  readonly reviews: readonly Review[];
  /** Who has it before them (in review). */
  readonly waitsFor?: WorldPerson;
}

const dayOf = (time: number) => Math.floor(time / DAY) * DAY;
const timeAt = (value: unknown) => Date.parse(`${String(value)}:00Z`);
const daysFrom = (from: number, to: number) =>
  Array.from(
    { length: Math.max(0, Math.round((to - from) / DAY) + 1) },
    (_, index) => from + index * DAY,
  );
const filled = (
  text: SampleText,
  fill: Readonly<Record<string, SampleText>>,
): SampleText => {
  const put = (at: 0 | 1) =>
    text[at].replace(/\{(\w+)\}/g, (_, key: string) => fill[key]![at]);
  return [put(0), put(1)];
};
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const monthText = (day: number, ahead = 0): SampleText => {
  const date = new Date(monthAt(day, ahead));
  const year = date.getUTCFullYear();
  return [
    `${MONTHS[date.getUTCMonth()]} ${year}`,
    `${year}년 ${date.getUTCMonth() + 1}월`,
  ];
};
/** The first day of a day's month, or of one so many months ahead. */
const monthAt = (day: number, ahead = 0) => {
  const date = new Date(day);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + ahead, 1);
};
const dateText = (day: number): SampleText => {
  const date = new Date(day);
  const [month, at] = [date.getUTCMonth(), date.getUTCDate()];
  return [`${MONTHS[month]} ${at}`, `${month + 1}월 ${at}일`];
};

export const commonRows = oncePerWorld(makeCommonRows);

function makeCommonRows(world: SampleWorld): SampleRows {
  const say = (value: SampleText) => value[world.input.locale === "ko" ? 1 : 0];
  const desk = deskOf(world);
  const contents = contentsOf(world, desk);
  const id = numberer("CN");
  const ids = new Map(contents.map((content) => [content, id()]));
  const titleOf = ({ topic, fill }: Content) => say(filled(topic.title, fill));

  // ── the board
  const categories = CATEGORIES.slice(0, world.counts.contentCategories);
  const known = new Set(categories.map(([code]) => code));
  const placeOf = ({ topic: { category } }: Content) =>
    known.has(category) ? category : INSTEAD[category.split("-")[0]!]!;
  const orders = new Map<string | undefined, number>();
  const contentCategories = categories.map(
    ([code, name, slug, parent]): SampleRow => {
      const order = (orders.get(parent) ?? 0) + 1;
      orders.set(parent, order);
      return {
        code,
        name: say(name),
        ...(parent ? { parent } : {}),
        slug,
        order,
      };
    },
  );
  const { visits, comments } = readersOf(world, desk, contents);
  const views = new Map<Content, number>();
  for (const visit of visits)
    views.set(visit.content, (views.get(visit.content) ?? 0) + visit.views);
  const pinned = new Set(
    contents
      .filter(
        ({ status, topic }) => status === "live" && topic.kind === "notice",
      )
      .slice(-Math.max(1, Math.round(contents.length / 40))),
  );
  const contentRows = contents.map((content): SampleRow => ({
    id: ids.get(content),
    title: titleOf(content),
    category: placeOf(content),
    author: content.author.id,
    kind: content.topic.kind,
    status: content.status,
    summary: say(filled(content.topic.summary, content.fill)),
    body: say(filled(content.topic.body, content.fill)),
    ...(content.start !== undefined ? { start: isoDay(content.start) } : {}),
    ...(content.end !== undefined ? { end: isoDay(content.end) } : {}),
    pinned: pinned.has(content),
    views: views.get(content) ?? 0,
    updatedAt: isoTime(content.updatedAt),
  }));
  const visitId = numberer("WV");
  const weeklyVisits = visits.map(
    ({ content, week, visits, views }): SampleRow => ({
      id: visitId(),
      week: isoDay(week),
      content: ids.get(content),
      visits,
      views,
    }),
  );
  const commentId = numberer("CM");
  const commentIds = new Map(comments.map((comment) => [comment, commentId()]));
  const commentRows = comments.map((comment): SampleRow => ({
    id: commentIds.get(comment),
    content: ids.get(comment.content),
    ...(comment.parent ? { parent: commentIds.get(comment.parent) } : {}),
    writer: comment.writer.id,
    body: say(filled(comment.body, comment.content.fill)),
    status: comment.status,
    writtenAt: isoTime(comment.at),
  }));
  const media = mediaRows(world, say, contents, ids);
  const withFile = new Set(
    media.filter((row) => row.kind === "file").map((row) => row.content),
  );
  const reviewRandom = world.stream("content-reviews");
  const reviewId = numberer("RV");
  const reviews = contents
    .flatMap((content) =>
      content.reviews.map((review) => ({ content, ...review })),
    )
    .sort((a, b) => a.at - b.at)
    .map(({ content, reviewer, decision, at }): SampleRow => {
      const comment =
        decision === "changes"
          ? reviewRandom.pick(
              withFile.has(ids.get(content)) ? [...CHANGES, OLD_FILE] : CHANGES,
            )
          : content.reviews.length > 1
            ? APPROVED[1]!
            : reviewRandom.bool(0.3)
              ? APPROVED[0]!
              : undefined;
      return {
        id: reviewId(),
        content: ids.get(content),
        reviewer: reviewer.id,
        decision,
        ...(comment ? { comment: say(comment) } : {}),
        at: isoTime(at),
      };
    });

  return {
    contentCategories,
    contents: contentRows,
    ...tagRows(world, say, contents, ids),
    comments: commentRows,
    reviews,
    media,
    weeklyVisits,
    auditLogs: logRows(world, say, contents, titleOf),
    todos: todoRows(world, say, contents, titleOf),
    commonCodes: codeRows(world, say),
  };
}

// ── who writes and who decides ──────────────────────────────────────────────

/**
 * Who sat where they sit now on a day, was at work, and had an account they have signed in to since:
 * what is written on the board is written in the system.
 */
function deskOf(world: SampleWorld) {
  const { assignments } = workforceRows(world);
  const since = new Map(
    assignments!
      .filter((row) => row.end === undefined)
      .map((row) => [row.person, dayAt(row.start)]),
  );
  const accounts = new Map(
    conceptRows(world).users!.flatMap((row) =>
      row.lastSignInAt === undefined
        ? []
        : [
            [
              row.person,
              [dayOf(timeAt(row.createdAt)), dayOf(timeAt(row.lastSignInAt))],
            ] as const,
          ],
    ),
  );
  const isThere = (person: WorldPerson, day: number) => {
    const account = accounts.get(person.id);
    return (
      person.status === "active" &&
      since.get(person.id)! <= day &&
      !!account &&
      account[0]! < day &&
      day <= account[1]! &&
      !world.isAbsent(person, day)
    );
  };
  const holders = world.people.filter((person) => accounts.has(person.id));
  /** The heads above someone, from the nearest. */
  const above = (person: WorldPerson) => {
    const heads: WorldPerson[] = [];
    for (let org: WorldOrg | undefined = person.org; org; org = org.parent)
      if (org.head !== person) heads.push(org.head!);
    return heads;
  };
  return { isThere, holders, above };
}
type Desk = ReturnType<typeof deskOf>;

/** What the board speaks of as having happened: who came to a unit, what was repaired. */
function eventsOf(world: SampleWorld) {
  interface Event {
    readonly day: number;
    /** The asset type it is of. */
    readonly kind?: string;
    readonly fill: Readonly<Record<string, SampleText>>;
  }
  const orgs = new Map(world.orgs.map((org) => [org.code, org]));
  const assets = new Map(world.assets.map((asset) => [asset.code, asset]));
  const models = new Map(
    world.content.options.itemModels.map(({ value, label }) => [value, label]),
  );
  const departmentOf = (code: unknown) => {
    const org = orgs.get(String(code))!;
    return org.depth === 2 ? org.parent! : org;
  };
  const { assignments } = workforceRows(world);
  const left = new Map(
    assignments!.map((row) => [
      `${String(row.person)} ${String(row.end)}`,
      row,
    ]),
  );
  // (From another department: who only changed sections is no newcomer.)
  const joined = assignments!
    .filter((row) => {
      if (row.kind !== "move") return row.kind === "join";
      const before = left.get(`${String(row.person)} ${String(row.start)}`);
      return !!before && departmentOf(before.org) !== departmentOf(row.org);
    })
    .map((row): Event => {
      return {
        day: dayAt(row.start),
        fill: { org: departmentOf(row.org).name },
      };
    });
  const mended = operationRows(world)
    .workOrders!.filter(
      ({ kind, status }) =>
        (kind === "defect" || kind === "repair") && status === "done",
    )
    .map((row): Event => {
      const { type } = assets.get(String(row.asset))!;
      return {
        day: dayAt(String(row.end).slice(0, 10)),
        kind: type.kind,
        fill: { asset: models.get(type.model)! },
      };
    });
  return { joined, mended };
}

// ── contents ────────────────────────────────────────────────────────────────

function contentsOf(world: SampleWorld, desk: Desk): Content[] {
  const { content, counts, now, start } = world;
  const random = world.stream("contents");
  const models = new Map(
    content.options.itemModels.map(({ value, label }) => [value, label]),
  );
  const parents = new Set(content.categories.map(({ parent }) => parent));
  const goods = content.categories
    .slice(0, counts.itemCategories)
    .filter(({ code }) => !parents.has(code));
  const taken = new Set<string>();
  const last = new Map<Topic, number>();

  // As the industry calls them.
  const lower = ([en, ko]: SampleText): SampleText => [en.toLowerCase(), ko];
  const words = {
    unit: lower(content.names["§auditLogs.org"] ?? ["Unit", "부서"]),
    head: lower(content.names["§orgs.head"] ?? ["Head", "부서장"]),
    buy:
      content.names["§requests.kind=buy"] ??
      (["Purchase", "구매 요청"] as const),
  };
  const events = eventsOf(world);
  /** What a topic is about, by whose it is. */
  const fillOf = (author: WorldPerson, topic: Topic, day: number) => {
    const { org } = author;
    const unit = org.depth === 2 ? org.parent! : org;
    const types = content.assetTypes.filter(
      ({ kind }) => !org.assets.length || org.assets.includes(kind),
    );
    const item = random.pick(goods);
    return {
      org: unit.name,
      site: content.sites[org.site]!.name,
      asset: models.get(random.pick(types).model)!,
      category: item.name,
      month: monthText(day, topic.month),
      ...words,
    };
  };
  const write = (
    topic: Topic,
    status: Status,
    from: number | undefined,
    given?: Readonly<Record<string, SampleText>>,
    site?: number,
  ): Content | undefined => {
    const isSeen = from !== undefined;
    // (Agreed to one to four days before it is out; what is not out yet was written these days.)
    const agreedOn = !isSeen
      ? undefined
      : from > now
        ? now - random.int(1, 6) * DAY
        : from - random.int(1, 4) * DAY;
    const isReturned = random.bool(isSeen ? 0.45 : 0.4);
    const updatedOn = isSeen
      ? agreedOn! - (isReturned ? 0 : random.int(0, 1)) * DAY
      : now - random.int(1, 7) * DAY;
    const returnedOn = isReturned
      ? updatedOn - random.int(1, 4) * DAY
      : undefined;
    if ((agreedOn ?? updatedOn) > now) return undefined;
    const isFit = (person: WorldPerson) =>
      desk.isThere(person, updatedOn) &&
      (returnedOn === undefined || desk.isThere(person, returnedOn));
    const writers = desk.holders.filter(
      (person) =>
        person.org.head !== person &&
        topic.families.includes(person.jobFamily) &&
        isFit(person),
    );
    const others = writers.length
      ? writers
      : desk.holders.filter(
          (person) =>
            person.org.head !== person &&
            person.jobFamily === "admin" &&
            isFit(person),
        );
    if (!others.length) return undefined;
    // (A stock count is told of by someone of that site, when there is one.)
    const near = others.filter(({ org }) => org.site === site);
    const author = random.pick(near.length ? near : others);
    const firstOn = returnedOn ?? updatedOn;
    const outOn = from ?? updatedOn;
    // (A month is written about when it is over.)
    if (topic.month === -1 && firstOn < monthAt(outOn)) return undefined;
    const decides = (day: number) =>
      desk.above(author).find((head) => desk.isThere(head, day));
    const fill = { ...fillOf(author, topic, outOn), ...given };
    if (topic.of) {
      const month = monthAt(outOn, topic.month);
      const about = events[topic.of].filter(
        (event) =>
          monthAt(event.day) === month &&
          event.day <= firstOn &&
          (!event.kind ||
            !author.org.assets.length ||
            author.org.assets.includes(event.kind)),
      );
      if (!about.length) return undefined;
      Object.assign(fill, random.pick(about).fill);
    }
    const key = `${topic.id} ${filled(topic.title, fill)[0]}`;
    if (taken.has(key)) return undefined;
    const reviews: Review[] = [];
    if (returnedOn !== undefined) {
      const reviewer = decides(returnedOn);
      if (!reviewer) return undefined;
      reviews.push({
        reviewer,
        decision: "changes",
        at: returnedOn + random.int(14 * 6, 17 * 6) * 10 * MINUTE,
      });
    }
    if (agreedOn !== undefined) {
      const reviewer = decides(agreedOn);
      if (!reviewer) return undefined;
      reviews.push({
        reviewer,
        decision: "approved",
        at: agreedOn + random.int(14 * 6, 17 * 6) * 10 * MINUTE,
      });
    }
    const waitsFor = status === "review" ? desk.above(author)[0] : undefined;
    if (status === "review" && !desk.isThere(waitsFor!, updatedOn))
      return undefined;
    taken.add(key);
    // (A notice is over some day; a document only when a newer one takes its place.)
    const days = random.int(14, 45);
    // (What is to come stays until its month is over.)
    const over = isSeen && topic.month === 1 ? monthAt(from, 2) : -Infinity;
    if (status === "archived" && over > now) return undefined;
    const end = !isSeen
      ? undefined
      : status === "archived"
        ? Math.max(over, Math.min(now, from + days * DAY))
        : topic.kind === "notice"
          ? Math.max(over, now + random.int(3, 30) * DAY, from + days * DAY)
          : undefined;
    return {
      topic,
      fill,
      status,
      author,
      ...(isSeen ? { start: from } : {}),
      ...(end !== undefined ? { end } : {}),
      updatedAt: updatedOn + random.int(9 * 6 + 1, 12 * 6) * 10 * MINUTE,
      reviews,
      ...(waitsFor ? { waitsFor } : {}),
    };
  };
  /** One of the topics least written about, tried until someone was there to write it. */
  const place = (
    status: Status,
    kinds: readonly Topic["kind"][],
    dayFor: () => number | undefined,
  ) => {
    for (let trial = 0; trial < 400; trial += 1) {
      const list = random
        .shuffle(TOPICS.filter(({ kind }) => kinds.includes(kind)))
        .sort((a, b) => (last.get(a) ?? 0) - (last.get(b) ?? 0));
      // (The first tries; then any, when those have nothing left to be about.)
      const topic = trial < 8 ? list[trial % list.length]! : random.pick(list);
      const made = write(topic, status, dayFor());
      if (!made) continue;
      last.set(topic, (last.get(topic) ?? 0) + 1);
      return [made];
    }
    return [];
  };

  const total = counts.contents;
  const share = (part: number) => Math.max(1, Math.round(total * part));
  const between = (from: number, to: number) => () =>
    from + random.int(0, Math.max(0, Math.round((to - from) / DAY))) * DAY;
  const ANY = ["news", "notice", "doc"] as const;
  const made: Content[] = [];
  // Stock counts are told of a week or so before they begin.
  for (const round of inventoryRows(world).countRounds!) {
    const day = dayAt(round.start);
    const site = world.locations.find(({ code }) => code === round.site)!;
    for (let ahead = 5; ahead <= 12; ahead += 1) {
      const from = day - ahead * DAY;
      if (from < start) break;
      const status = from > now ? "reserved" : day <= now ? "archived" : "live";
      const one = write(
        COUNT_TOPIC,
        status,
        from,
        {
          site: site.name,
          date: dateText(day),
        },
        site.site,
      );
      if (!one) continue;
      made.push({ ...one, end: day });
      break;
    }
    if (made.length >= total / 5) break;
  }
  const drafts = share(0.06);
  for (let index = 0; index < drafts; index += 1)
    made.push(...place("draft", ANY, () => undefined));
  for (let index = 0; index < drafts; index += 1)
    made.push(...place("review", ANY, () => undefined));
  for (let index = 0; index < share(0.05); index += 1)
    made.push(...place("reserved", ANY, between(now + DAY, now + 14 * DAY)));
  // (What is out of date: notices of the months before.)
  const archived = share(0.22);
  for (let index = 0; index < archived; index += 1)
    made.push(
      ...place("archived", ["notice", "news"], between(start, now - 15 * DAY)),
    );
  // (The board opened with the documents in use; the rest came through the year.)
  const opening = share(0.1);
  for (let index = 0; index < opening; index += 1)
    made.push(...place("live", ["doc"], between(start, start + 10 * DAY)));
  for (let trial = 0; made.length < total && trial < total * 2; trial += 1) {
    const isNotice = random.bool(0.2);
    made.push(
      ...place(
        "live",
        isNotice ? ["notice"] : ["news", "doc"],
        isNotice ? between(now - 30 * DAY, now) : between(start, now),
      ),
    );
  }
  return made.sort(
    (a, b) =>
      (a.reviews.at(0)?.at ?? a.updatedAt) -
      (b.reviews.at(0)?.at ?? b.updatedAt),
  );
}

// ── who read it and what they said ──────────────────────────────────────────

interface Visit {
  readonly content: Content;
  readonly week: number;
  readonly visits: number;
  readonly views: number;
}
interface Comment {
  readonly content: Content;
  readonly parent?: Comment;
  readonly writer: WorldPerson;
  readonly body: SampleText;
  readonly status: "shown" | "waiting" | "hidden";
  readonly at: number;
}

function readersOf(
  world: SampleWorld,
  desk: Desk,
  contents: readonly Content[],
) {
  const { counts, now } = world;
  const random = world.stream("content-readers");
  const mondayOf = (day: number) =>
    day - ((new Date(day).getUTCDay() + 6) % 7) * DAY;
  const seen = contents.filter(
    ({ status }) => status === "live" || status === "archived",
  );
  const lastDay = ({ end }: Content) => Math.min(now, end ?? now);
  const weeksOf = (content: Content) => {
    const weeks: number[] = [];
    for (
      let week = mondayOf(content.start!);
      week <= lastDay(content);
      week += WEEK
    )
      weeks.push(week);
    return weeks;
  };
  // Every content's first week, then in turn the week after or — a document — any later one.
  const read = new Map(
    seen.map((content) => [content, new Set([mondayOf(content.start!)])]),
  );
  const thisWeek = mondayOf(now);
  const current = seen.filter(({ status }) => status === "live").slice(-6);
  for (const content of current) read.get(content)!.add(thisWeek);
  let left = counts.weeklyVisits - seen.length;
  for (const content of current)
    if (mondayOf(content.start!) !== thisWeek) left -= 1;
  let turn = seen;
  while (left > 0 && turn.length) {
    const next: Content[] = [];
    for (const content of random.shuffle(turn)) {
      if (left <= 0) break;
      const weeks = read.get(content)!;
      const rest = weeksOf(content).filter((week) => !weeks.has(week));
      if (!rest.length) continue;
      const isKept = content.topic.kind === "doc" && random.bool(0.6);
      weeks.add(isKept ? random.pick(rest) : rest[0]!);
      left -= 1;
      if (rest.length > 1) next.push(content);
    }
    turn = next;
  }

  // ── comments, in the weeks it was read
  const comments: Comment[] = [];
  const said = new Map<Content, Set<SampleText>>();
  /** Any day it was out and read that week, when the people of it were at work. */
  const daysOf = (content: Content) =>
    [...read.get(content)!]
      .sort((a, b) => a - b)
      .flatMap((week) =>
        daysFrom(
          Math.max(week, content.start! + DAY),
          Math.min(week + 6 * DAY, lastDay(content)),
        ),
      );
  const writerOn = (content: Content, day: number) => {
    const there = desk.holders.filter(
      (person) => person !== content.author && desk.isThere(person, day),
    );
    return there.length ? random.pick(there) : undefined;
  };
  const isNew = (content: Content, text: SampleText) =>
    !said.get(content)?.has(text);
  const keep = (comment: Comment) => {
    comments.push(comment);
    said.set(
      comment.content,
      (said.get(comment.content) ?? new Set()).add(comment.body),
    );
    return comment;
  };
  const hourOf = () => random.int(9 * 60, 15 * 60) * MINUTE;
  const add = (
    content: Content,
    status: Comment["status"],
    days: readonly number[],
  ) => {
    if (!days.length) return;
    const day = random.pick(days);
    const writer = writerOn(content, day);
    if (!writer) return;
    const traits = traitsOf(content.topic);
    const at = day + hourOf();
    const questions = ASKED.filter(
      ([under, text]) => traits.includes(under) && isNew(content, text),
    );
    if (status === "hidden") {
      const text = random.pick(MISPLACED);
      if (isNew(content, text))
        keep({ content, writer, body: text, status, at });
      return;
    }
    if (questions.length && random.bool(0.55)) {
      const [, question, answer] = random.pick(questions);
      const asked = keep({ content, writer, body: question, status, at });
      // (Answered the same day or the next, while it is still out.)
      const replyOn = [day, day + DAY].find(
        (one) =>
          days.includes(one) &&
          one <= lastDay(content) &&
          desk.isThere(content.author, one),
      );
      if (status === "shown" && replyOn !== undefined)
        keep({
          content,
          parent: asked,
          writer: content.author,
          body: answer,
          status,
          at:
            replyOn === day
              ? at + random.int(20, 90) * MINUTE
              : replyOn + hourOf(),
        });
      return;
    }
    const remarks = REMARKS.filter(
      ([under, text]) => traits.includes(under) && isNew(content, text),
    );
    if (remarks.length)
      keep({ content, writer, body: random.pick(remarks)[1], status, at });
  };
  // (Some of the last days wait to be let through.)
  const recent = (content: Content) =>
    daysOf(content).filter((day) => day >= now - 4 * DAY);
  const few = Math.max(1, Math.round(counts.comments * 0.02));
  const open = seen.filter(
    (content) => content.status === "live" && recent(content).length,
  );
  for (const content of random.sample(open, Math.min(open.length, few)))
    add(content, "waiting", recent(content));
  const old = (content: Content) =>
    daysOf(content).filter((day) => day < now - 4 * DAY);
  const talked = seen.filter((content) => old(content).length);
  const popular = talked.map((value) => ({ value, weight: random.int(1, 5) }));
  for (const content of random.sample(talked, Math.min(talked.length, few)))
    add(content, "hidden", old(content));
  for (
    let trial = 0;
    comments.length < counts.comments &&
    popular.length &&
    trial < counts.comments * 4;
    trial += 1
  ) {
    const content = random.weighted(popular);
    add(content, "shown", old(content));
  }
  comments.sort((a, b) => a.at - b.at);

  // ── how many read it: fewer each week, a document steadily
  const wrote = new Map<string, Set<WorldPerson>>();
  for (const { content, writer, at } of comments) {
    const key = `${seen.indexOf(content)} ${mondayOf(dayOf(at))}`;
    wrote.set(key, (wrote.get(key) ?? new Set()).add(writer));
  }
  const crowd = counts.users;
  const visits = seen
    .flatMap((content, index): Visit[] => {
      const reach =
        crowd *
        (content.topic.kind === "notice"
          ? random.float(0.35, 0.6)
          : random.float(0.15, 0.4));
      return [...read.get(content)!].map((week) => {
        const age = (week - mondayOf(content.start!)) / WEEK;
        const days =
          daysFrom(
            Math.max(week, content.start!),
            Math.min(week + 6 * DAY, lastDay(content)),
          ).length / 7;
        const fade =
          content.topic.kind === "doc"
            ? Math.max(0.25, 0.8 ** age)
            : Math.max(0.05, 0.5 ** age);
        const least = wrote.get(`${index} ${week}`)?.size ?? 0;
        const count = Math.max(
          1,
          least,
          Math.round(
            reach * fade * (0.4 + 0.6 * days) * random.float(0.8, 1.2),
          ),
        );
        return {
          content,
          week,
          visits: count,
          views: count + Math.round(count * random.float(0.1, 0.9)),
        };
      });
    })
    .sort((a, b) => a.week - b.week);
  return { visits, comments };
}

// ── tags and files ──────────────────────────────────────────────────────────

type Say = (value: SampleText) => string;
type Ids = ReadonlyMap<Content, string>;

function tagRows(
  world: SampleWorld,
  say: Say,
  contents: readonly Content[],
  ids: Ids,
): SampleRows {
  const { counts } = world;
  const random = world.stream("content-tags");
  const tags = TAGS.slice(0, counts.tags);
  const known = new Set(tags.map(([code]) => code));
  const own = contents.map((content) => ({
    content,
    tags: random.shuffle(content.topic.tags.filter((tag) => known.has(tag))),
  }));
  const pairs: { content: Content; tag: string }[] = [];
  const most = Math.min(counts.contentTags, 1000);
  for (let round = 0; round < 6; round += 1)
    for (const { content, tags: list } of own)
      if (list[round] && pairs.length < most && (round < 2 || random.bool(0.5)))
        pairs.push({ content, tag: list[round]! });
  const order = new Map(contents.map((content, index) => [content, index]));
  pairs.sort((a, b) => order.get(a.content)! - order.get(b.content)!);
  const id = numberer("CG");
  return {
    tags: tags.map(([code, name]) => ({ code, name: say(name) })),
    contentTags: pairs.map(({ content, tag }) => ({
      id: id(),
      content: ids.get(content),
      tag,
    })),
  };
}

/** A small drawing in the row itself: no address is called (Hard constraint 3). */
const drawing = (hue: number, isChart: boolean) => {
  const shapes = isChart
    ? "<path d='M8 40V26h8v14zm14 0V16h8v24zm14 0V22h8v18zm14 0V10h8v30z'/>"
    : "<path d='M6 40l16-20 10 12 8-9 18 17z'/><circle cx='48' cy='13' r='5'/>";
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='48' viewBox='0 0 64 48'><rect width='64' height='48' fill='hsl(${hue} 45% 88%)'/><g fill='hsl(${hue} 45% 42%)'>${shapes}</g></svg>`,
  )}`;
};

function mediaRows(
  world: SampleWorld,
  say: Say,
  contents: readonly Content[],
  ids: Ids,
): SampleRow[] {
  const random = world.stream("content-media");
  const id = numberer("MD");
  const rows: SampleRow[] = [];
  const add = (content: Content, isImage: boolean, minutes: number) => {
    const { topic, fill, updatedAt } = content;
    const number = ids.get(content)!.slice(3);
    rows.push({
      id: id(),
      name: `${topic.id}-${number}.${isImage ? "png" : topic.category.startsWith("DOC-FORM") ? "xlsx" : "pdf"}`,
      content: ids.get(content),
      kind: isImage ? "image" : "file",
      ...(isImage
        ? {
            image: drawing(
              random.int(0, 11) * 30,
              topic.id === "month-results",
            ),
          }
        : {}),
      size: random.int(isImage ? 4 : 2, isImage ? 60 : 90) / 10,
      ...(isImage ? { alt: say(filled(topic.picture!, fill)) } : {}),
      // (Put there while it was being written.)
      uploadedAt: isoTime(updatedAt - minutes * MINUTE),
    });
  };
  for (const content of contents) {
    // (What says 「the attached file」 has one.)
    const isNamed = content.topic.body[0].includes("attached file");
    if (isNamed || random.bool(0.65)) add(content, false, random.int(5, 15));
    if (content.topic.picture && random.bool(0.75))
      add(content, true, random.int(16, 40));
  }
  return rows.slice(0, 1000);
}

// ── the log ─────────────────────────────────────────────────────────────────

type Action = "login" | "read" | "create" | "update" | "delete" | "approve";
interface Entry {
  readonly user: SampleRow;
  readonly at: number;
  readonly action: Action;
  readonly area?: string;
  readonly target?: string;
  readonly failed?: true;
}
const NEEDS: Readonly<Record<Exclude<Action, "login">, string>> = {
  read: "read",
  create: "write",
  update: "write",
  delete: "manage",
  approve: "approve",
};

function logRows(
  world: SampleWorld,
  say: Say,
  contents: readonly Content[],
  titleOf: (content: Content) => string,
): SampleRow[] {
  const { counts, now } = world;
  const random = world.stream("audit-log");
  const shared = conceptRows(world);
  const from = now - (LOG_DAYS - 1) * DAY;
  const people = new Map(world.people.map((person) => [person.id, person]));
  const personOf = (user: SampleRow) => people.get(String(user.person))!;
  const isWorking = (user: SampleRow, day: number) => {
    const person = personOf(user);
    return person.status !== "retired" && !world.isAbsent(person, day);
  };

  // ── what each may do on a day
  const granted = new Map<unknown, Set<unknown>>();
  for (const { role, permission } of shared.rolePermissions!)
    granted.set(role, (granted.get(role) ?? new Set()).add(permission));
  const held = new Map<unknown, SampleRow[]>();
  for (const row of shared.userRoles!)
    held.set(row.user, [...(held.get(row.user) ?? []), row]);
  const may = (user: SampleRow, permission: string, day: number) =>
    held
      .get(user.id)!
      .some(
        (row) =>
          dayAt(row.grantedOn) <= day &&
          (row.expiresOn === undefined || day < dayAt(row.expiresOn)) &&
          granted.get(row.role)!.has(permission),
      );

  // ── what there is to look at
  /** By the name the log has of it, since when it is there. */
  const things = (rows: readonly SampleRow[], key: string, from?: string) =>
    rows.map((row) => ({
      name: String(row[key]),
      since: from
        ? Date.parse(`${String(row[from]).padEnd(16, "T00:00")}Z`)
        : -Infinity,
    }));
  const { requests, approvals } = requestRows(world);
  const { purchaseOrders } = purchasingRows(world);
  const { stockDocs } = inventoryRows(world);
  const { workOrders } = operationRows(world);
  const targets: Record<string, ReturnType<typeof things>> = {
    people: things(shared.people!, "name", "hiredOn"),
    purchasing: things(purchaseOrders!, "id", "registeredAt"),
    inventory: things(stockDocs!, "id", "registeredAt"),
    operations: things(shared.assets!, "name", "introducedOn"),
    requests: things(requests!, "title", "registeredAt"),
    finance: things(
      shared.orgs!.filter((row) => !row.parent || row.parent === "U-000"),
      "name",
    ),
    common: contents
      .filter(({ status }) => status === "live")
      .map((content) => ({ name: titleOf(content), since: content.start! })),
    ...(PRODUCTION.industries.includes(world.input.industry)
      ? {
          production: things(PRODUCTION.rows(world).jobOrders!, "id", "start"),
          quality: things(PRODUCTION.rows(world).qualityChecks!, "id", "date"),
        }
      : {}),
    ...(sampleHasCustomers(world)
      ? { sales: things(salesRows(world).salesOrders!, "id", "start") }
      : {}),
  };
  const areas = Object.keys(targets);

  // ── the last sign-in of each account, as the account itself says
  const entries: Entry[] = [];
  const lastIn = new Map<SampleRow, number>();
  for (const user of shared.users!) {
    if (user.lastSignInAt === undefined) continue;
    const at = timeAt(user.lastSignInAt);
    lastIn.set(user, at);
    if (at >= from && at > timeAt(user.createdAt))
      entries.push({ user, at, action: "login" });
  }
  // ── an account of someone who still works here is locked by wrong passwords
  for (const [user, last] of lastIn) {
    const person = personOf(user);
    if (user.status !== "locked" || person.status === "retired") continue;
    const days = daysFrom(Math.max(from, dayOf(last) + DAY), now).filter(
      (day) => isWorking(user, day),
    );
    const begin = days.length
      ? random.pick(days) + random.int(7 * 60 + 30, 8 * 60 + 30) * MINUTE
      : last + random.int(30, 90) * MINUTE;
    for (let index = 0; index < WRONG; index += 1)
      entries.push({
        user,
        at: begin + index * MINUTE,
        action: "login",
        failed: true,
      });
  }

  // ── what was registered and approved in these days, by those the roles allow to
  const users = new Map(shared.users!.map((row) => [row.person, row]));
  const events: Entry[] = [];
  const note = (
    person: unknown,
    time: unknown,
    action: Exclude<Action, "login">,
    area: string,
    target: string,
  ) => {
    const user = users.get(person);
    if (!user || time === undefined) return;
    const at = timeAt(time);
    const last = lastIn.get(user);
    if (at < from || last === undefined || at < timeAt(user.createdAt)) return;
    // (Nothing after the day of the last sign-in: there was no other.)
    if (at > last + 2 * HOUR) return;
    if (!may(user, `${area}.${NEEDS[action]}`, dayOf(at))) return;
    events.push({ user, at, action, area, target });
  };
  for (const row of requests!)
    note(
      row.requester,
      row.registeredAt,
      "create",
      "requests",
      String(row.title),
    );
  const titles = new Map(requests!.map((row) => [row.id, String(row.title)]));
  for (const row of approvals!)
    if (row.decision === "approved")
      note(
        row.approver,
        row.decidedAt,
        "approve",
        "requests",
        titles.get(row.request)!,
      );
  for (const row of purchaseOrders!)
    note(row.owner, row.registeredAt, "create", "purchasing", String(row.id));
  for (const row of stockDocs!)
    note(row.owner, row.registeredAt, "create", "inventory", String(row.id));
  for (const row of workOrders!)
    if (!row.parent)
      note(row.owner, row.registeredAt, "create", "operations", String(row.id));
  for (const content of contents) {
    note(
      content.author.id,
      isoTime(content.updatedAt),
      "update",
      "common",
      titleOf(content),
    );
    for (const { decision, reviewer, at } of content.reviews)
      if (decision === "approved")
        note(reviewer.id, isoTime(at), "approve", "common", titleOf(content));
  }

  // ── the rest of a visit: a sign-in with what was looked at after it
  const seen = new Map<SampleRow, number[]>();
  for (const { user, at, failed } of entries)
    if (!failed) seen.set(user, [...(seen.get(user) ?? []), at]);
  const signIn = (user: SampleRow, at: number) => {
    entries.push({ user, at, action: "login" });
    seen.set(user, [...(seen.get(user) ?? []), at]);
  };
  const room = () => counts.auditLogs - entries.length;
  for (const event of random.shuffle(events)) {
    if (room() < counts.auditLogs * 0.2 + 2) break;
    const { user, at } = event;
    if (
      !(seen.get(user) ?? []).some((time) => time < at && at <= time + 2 * HOUR)
    ) {
      const first = at - random.int(4, 40) * MINUTE;
      if (first <= timeAt(user.createdAt)) continue;
      signIn(user, first);
    }
    entries.push(event);
  }
  const perDay = new Map<number, number>();
  const tell = (at: number) =>
    perDay.set(dayOf(at), (perDay.get(dayOf(at)) ?? 0) + 1);
  for (const { at } of entries) tell(at);
  const look = (user: SampleRow, at: number) => {
    const day = dayOf(at);
    const isRefused = random.bool(0.06);
    const isRemoval =
      !isRefused && random.bool(0.15) && may(user, "common.manage", day);
    const action = isRemoval ? "delete" : random.bool(0.12) ? "update" : "read";
    const open = areas.filter((area) =>
      isRefused
        ? // (Refused where nothing at all is allowed.)
          !Object.values(NEEDS).some((one) => may(user, `${area}.${one}`, day))
        : may(user, `${area}.${NEEDS[action]}`, day),
    );
    if (!open.length) return false;
    const area = isRemoval
      ? open.includes("common")
        ? "common"
        : undefined
      : random.pick(open);
    if (!area) return false;
    const there = targets[area]!.filter(({ since }) => since <= at);
    if (!there.length) return false;
    entries.push({
      user,
      at,
      action,
      area,
      target: isRemoval
        ? say(["A draft no longer needed", "쓰지 않는 초안"])
        : action === "update"
          ? say(["Settings of the list view", "목록 화면 설정"])
          : random.pick(there).name,
      ...(isRefused ? { failed: true as const } : {}),
    });
    tell(at);
    return true;
  };
  const days = daysFrom(from, now - DAY);
  const goers = [...lastIn].filter(([user]) => user.status !== "invited");
  for (let trial = 0; room() > 0 && trial < counts.auditLogs * 6; trial += 1) {
    // (On the quietest day, someone who came again later; or after a sign-in there already is.)
    const day = [...days].sort(
      (a, b) => (perDay.get(a) ?? 0) - (perDay.get(b) ?? 0),
    )[0]!;
    const [user] = random.pick(goers);
    const last = lastIn.get(user)!;
    let at: number | undefined;
    if (
      room() > 1 &&
      day < dayOf(last) &&
      day > dayOf(timeAt(user.createdAt)) &&
      isWorking(user, day)
    ) {
      at = day + random.int(8 * 60, 17 * 60) * MINUTE;
      if (random.bool(0.08) && room() > 2) {
        entries.push({
          user,
          at: at - MINUTE,
          action: "login",
          failed: true,
        });
        tell(at);
      }
      signIn(user, at);
      tell(at);
    } else {
      const times = (seen.get(user) ?? []).filter((time) =>
        isWorking(user, dayOf(time)),
      );
      if (times.length) at = random.pick(times);
    }
    if (at === undefined) continue;
    let next = at;
    for (let step = random.int(2, 5); step > 0 && room() > 0; step -= 1) {
      next += random.int(2, 15) * MINUTE;
      look(user, next);
    }
  }

  const posts = new Map<unknown, SampleRow[]>();
  for (const row of workforceRows(world).assignments!)
    posts.set(row.person, [...(posts.get(row.person) ?? []), row]);
  const orgOn = (user: SampleRow, at: number) =>
    posts
      .get(user.person)!
      .find(
        (row) =>
          dayAt(row.start) <= at &&
          (row.end === undefined || at < dayAt(row.end)),
      )?.org ?? personOf(user).org.code;
  const id = numberer("LG");
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.at - b.entry.at || a.index - b.index)
    .map(
      ({ entry: { user, at, action, area, target, failed } }): SampleRow => ({
        id: id(),
        actor: user.id,
        org: orgOn(user, at),
        action,
        ...(area ? { area, target } : {}),
        result: failed ? "fail" : "ok",
        at: isoTime(at),
      }),
    );
}

// ── what each has to do ─────────────────────────────────────────────────────

interface Todo {
  readonly title: SampleText;
  readonly owner: unknown;
  readonly givenBy?: unknown;
  readonly status: "todo" | "doing" | "done";
  readonly priority: unknown;
  readonly dueOn: number;
  readonly doneAt?: number;
}

function todoRows(
  world: SampleWorld,
  say: Say,
  contents: readonly Content[],
  titleOf: (content: Content) => string,
): SampleRow[] {
  const { counts, now } = world;
  const random = world.stream("todos");
  const both = (en: string, ko: string, what: string): SampleText => [
    `${en}: ${what}`,
    `${ko}: ${what}`,
  ];
  const people = new Map(world.people.map((person) => [person.id, person]));
  const { requests, approvals } = requestRows(world);
  const asked = new Map(requests!.map((row) => [row.id, row]));
  const todos: Todo[] = [];
  for (const step of approvals!) {
    const request = asked.get(step.request)!;
    const isDone = step.decidedAt !== undefined;
    todos.push({
      title: both("Decide", "결재", String(request.title)),
      owner: step.approver,
      givenBy: request.requester,
      status: isDone ? "done" : "todo",
      priority: request.priority,
      // (Within ten days of being asked, or by when it is needed.)
      dueOn: Math.min(
        dayAt(request.neededOn),
        dayOf(timeAt(request.registeredAt)) + 10 * DAY,
      ),
      ...(isDone ? { doneAt: timeAt(step.decidedAt) } : {}),
    });
  }
  let isLate = false;
  for (const content of contents) {
    const { author, reviews, status, updatedAt, waitsFor } = content;
    const title = titleOf(content);
    const base = { priority: "mid" as const };
    for (const { reviewer, at, decision } of reviews)
      if (decision === "approved")
        todos.push({
          ...base,
          title: both("Review", "검토", title),
          owner: reviewer.id,
          givenBy: author.id,
          status: "done",
          dueOn: dayOf(at) + random.int(0, 2) * DAY,
          doneAt: at,
        });
    if (status === "review")
      todos.push({
        ...base,
        title: both("Review", "검토", title),
        owner: waitsFor!.id,
        givenBy: author.id,
        status: "todo",
        dueOn: Math.max(dayOf(updatedAt) + DAY, now + random.int(0, 4) * DAY),
      });
    if (status === "draft") {
      // (One was to be done by yesterday.)
      const late = !isLate;
      isLate = true;
      todos.push({
        ...base,
        title: both("Finish the draft", "초안 마무리", title),
        owner: author.id,
        givenBy: author.manager!.id,
        status: "doing",
        dueOn: late ? now - DAY : now + random.int(1, 9) * DAY,
      });
    }
  }
  for (const work of operationRows(world).workOrders!) {
    if (work.parent || work.owner === undefined) continue;
    const isDone = work.status === "done";
    if (!isDone && work.status !== "active" && work.status !== "parts")
      continue;
    const owner = people.get(String(work.owner))!;
    const end = dayAt(String(work.end).slice(0, 10));
    todos.push({
      title: both("Close the work", "작업 마무리", String(work.name)),
      owner: owner.id,
      ...(owner.manager ? { givenBy: owner.manager.id } : {}),
      status: isDone ? "done" : "doing",
      priority: work.priority,
      dueOn: end,
      ...(isDone ? { doneAt: timeAt(String(work.end).slice(0, 16)) } : {}),
    });
  }
  // (Two alike requests may be decided on at once: it is one thing to do.)
  const told = new Set<string>();
  const each = todos.filter(({ title, owner, doneAt }) => {
    const key = `${title[0]} ${String(owner)} ${doneAt}`;
    return !told.has(key) && !!told.add(key);
  });
  // All that is open, up to six in ten; the rest is what was done last.
  const open = each.filter(({ status }) => status !== "done");
  const isOver = ({ dueOn }: Todo) => dueOn < now;
  const chosen = [
    ...open.filter(isOver).slice(0, Math.ceil(counts.todos * 0.15)),
    ...random.shuffle(open.filter((todo) => !isOver(todo))),
  ].slice(0, Math.round(counts.todos * 0.6));
  const done = each
    .filter(({ status }) => status === "done")
    .sort((a, b) => b.doneAt! - a.doneAt!)
    .slice(0, counts.todos - chosen.length);
  const id = numberer("TD");
  return [...done, ...chosen]
    .map((todo, index) => ({ todo, index }))
    .sort((a, b) => a.todo.dueOn - b.todo.dueOn || a.index - b.index)
    .map(({ todo }): SampleRow => ({
      id: id(),
      title: say(todo.title),
      owner: todo.owner,
      ...(todo.givenBy !== undefined && todo.givenBy !== todo.owner
        ? { givenBy: todo.givenBy }
        : {}),
      status: todo.status,
      priority: todo.priority,
      dueOn: isoDay(todo.dueOn),
      ...(todo.doneAt !== undefined ? { doneAt: isoTime(todo.doneAt) } : {}),
    }));
}

// ── common codes ────────────────────────────────────────────────────────────

/** The lists the other tables choose from come first, as this industry calls them. */
function codeRows(world: SampleWorld, say: Say): SampleRow[] {
  const { content, counts } = world;
  const { options } = content;
  const lists = [
    {
      code: "GRADE",
      name: content.names["§people.grade"] ?? (["Grades", "직급"] as const),
      description: [
        "The steps people are in, from the lowest",
        "낮은 단계부터 적은 구분",
      ] as const,
      values: options.grades.map(({ label }) => label),
    },
    {
      code: "SYSTEM",
      name: ["Item systems", "품목 계통"] as const,
      description: [
        "The system an item belongs to",
        "품목이 속하는 계통",
      ] as const,
      values: options.itemSystems.map(({ label }) => label),
    },
    ...CODE_GROUPS.slice(0, 3),
    {
      code: "INDUSTRY",
      name: ["Partners' lines of business", "거래처 업종"] as const,
      description: ["What a partner deals in", "거래처가 하는 사업"] as const,
      values: options.partnerIndustries.map(({ label }) => label),
    },
    {
      code: "QUALIFY",
      name:
        content.names["§people.qualification"] ??
        (["Qualifications", "자격"] as const),
      description: ["What someone may work on", "맡을 수 있는 대상"] as const,
      values: options.qualifications.map(({ label }) => label),
    },
    ...CODE_GROUPS.slice(3),
  ];
  const rows: SampleRow[] = [];
  let order = 0;
  for (const list of lists) {
    if (rows.length + list.values.length + 1 > counts.commonCodes + 3) break;
    order += 1;
    const closed = "closed" in list ? (list.closed ?? 0) : 0;
    rows.push({
      code: list.code,
      name: say(list.name),
      order,
      active: true,
      description: say(list.description),
    });
    for (const [index, value] of list.values.entries()) {
      const isClosed = index >= list.values.length - closed;
      rows.push({
        code: `${list.code}-${String(index + 1).padStart(2, "0")}`,
        name: say(value),
        parent: list.code,
        order: index + 1,
        active: !isClosed,
        ...(isClosed
          ? {
              description: say([
                "No longer chosen; kept for the old records",
                "새로 고르지 않음 — 이전 기록에만 씀",
              ]),
            }
          : {}),
      });
    }
  }
  return rows;
}
