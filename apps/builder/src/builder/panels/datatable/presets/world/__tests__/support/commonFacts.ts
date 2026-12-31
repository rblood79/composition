/**
 * ADR-355 G4 — the facts of the common model (breakdown §4.9, S1 ~ S8), counted again from the rows of
 * a document. With the other models' tables there, what the log says was registered and what is to be
 * decided are in them.
 */
import type { SampleRow, SampleRows } from "../../types";

const DAY = 86_400_000;
const at = (value: unknown) =>
  Date.parse(`${String(value).slice(0, 10)}T00:00:00Z`);
const time = (value: unknown) => Date.parse(`${String(value)}:00Z`);
const day = (value: unknown) => String(value).slice(0, 10);
const has = (value: unknown) => value !== undefined && value !== null;
const num = (value: unknown) => value as number;
const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
/** The month a title speaks of (`2026-12`). */
const monthIn = (title: string) => {
  const ko = /(\d{4})년 (\d+)월/.exec(title);
  if (ko) return Number(ko[1]) * 12 + Number(ko[2]) - 1;
  const en = new RegExp(`(${MONTHS.join("|")}) (\\d{4})`).exec(title);
  return en ? Number(en[2]) * 12 + MONTHS.indexOf(en[1]!) : undefined;
};
const DONE =
  /실적|소식|고장 사례|질문 모음|개선 사례|정리 정돈|results of|news of|failures seen|^Questions|improvement of|tidied up/;
const TO_COME = /근무 편성|휴가 계획|roster|^Leave plans/;
const SAID_ATTACHED = /첨부 파일|attached file/;

/** The messages of what does not hold (an empty list = every fact holds). */
export function commonFacts(rows: SampleRows, refDate: string): string[] {
  const out: string[] = [];
  const say = (fact: string, ok: boolean, detail: unknown = "") => {
    if (!ok) out.push(`${fact} ${JSON.stringify(detail)}`);
  };
  const by = (table: string, key: string) =>
    new Map(rows[table]!.map((row) => [row[key], row]));
  const group = (list: readonly SampleRow[], key: string) => {
    const groups = new Map<unknown, SampleRow[]>();
    for (const row of list) {
      const own = groups.get(row[key]);
      if (own) own.push(row);
      else groups.set(row[key], [row]);
    }
    return groups;
  };
  const people = by("people", "id");
  const orgs = by("orgs", "code");
  const users = by("users", "id");
  const accounts = by("users", "person");
  const contents = by("contents", "id");
  const categories = by("contentCategories", "code");
  const comments = by("comments", "id");
  const reviewsOf = group(rows.reviews!, "content");
  const visitsOf = group(rows.weeklyVisits!, "content");
  const filesOf = group(rows.media!, "content");
  const posts = rows.assignments && group(rows.assignments, "person");
  const orgOn = (person: unknown, on: unknown) =>
    posts
      ?.get(person)
      ?.find(
        (row) =>
          day(row.start) <= day(on) &&
          (!has(row.end) || day(on) < day(row.end)),
      )?.org;
  const before = (row: SampleRow) =>
    posts
      ?.get(row.person)
      ?.find((one) => has(one.end) && day(one.end) === day(row.start));
  const departmentOf = (code: unknown) => {
    const org = orgs.get(code);
    return has(org?.parent) && has(orgs.get(org?.parent)?.parent)
      ? org?.parent
      : code;
  };
  const isAbove = (org: unknown, of: unknown) => {
    for (let one = orgs.get(of); one; one = orgs.get(one.parent))
      if (one.code === org) return true;
    return false;
  };
  /** Someone who worked here, in the unit they are in now, with an account used since. */
  const wasThere = (id: unknown, on: unknown) => {
    const person = people.get(id);
    const account = accounts.get(id);
    return (
      person?.status === "active" &&
      day(person.hiredOn) <= day(on) &&
      !!account &&
      day(account.createdAt) < day(on) &&
      has(account.lastSignInAt) &&
      day(on) <= day(account.lastSignInAt) &&
      (!posts || orgOn(id, on) === person.org)
    );
  };

  // ── the board
  for (const category of rows.contentCategories!)
    say(
      "S0 category",
      !has(category.parent) || categories.has(category.parent),
      category,
    );
  for (const list of group(rows.contentCategories!, "parent").values())
    say(
      "S0 order",
      new Set(list.map((row) => row.order)).size === list.length,
      list,
    );
  say(
    "S0 titles",
    new Set(rows.contents!.map((row) => row.title)).size ===
      rows.contents!.length,
  );
  for (const content of rows.contents!) {
    const { status, start, end } = content;
    const isOut = status === "live" || status === "archived";
    // S1
    say("S0 content category", categories.has(content.category), content);
    say(
      "S1 state",
      status === "draft" || status === "review"
        ? !has(start) && !has(end)
        : status === "reserved"
          ? day(start) > refDate
          : day(start) <= refDate,
      content,
    );
    say(
      "S1 end",
      (!has(end) || day(start) < day(end)) &&
        (status === "archived"
          ? has(end) && day(end) <= refDate
          : status !== "live" || !has(end) || day(end) > refDate),
      content,
    );
    say("S1 pinned", !content.pinned || status === "live", content);
    say("S1 author", wasThere(content.author, content.updatedAt), [
      content,
      accounts.get(content.author),
    ]);
    say("S1 written by now", day(content.updatedAt) <= refDate, content);
    const title = String(content.title);
    const month = monthIn(title);
    if (month !== undefined) {
      const on = new Date(at(start ?? content.updatedAt));
      const gap = month - (on.getUTCFullYear() * 12 + on.getUTCMonth());
      say(
        "S1 month",
        gap === (DONE.test(title) ? -1 : TO_COME.test(title) ? 1 : 0),
        content,
      );
      const written = [content.updatedAt, reviewsOf.get(content.id)?.[0]?.at]
        .filter(has)
        .map(String)
        .sort()[0]!;
      const firstOf = new Date(Date.UTC(0, month + 1, 1));
      firstOf.setUTCFullYear(Math.floor((month + 1) / 12));
      say(
        "S1 over by then",
        !DONE.test(title) || day(written) >= day(firstOf.toISOString()),
        [content, written],
      );
      // (A roster is there until its month is over.)
      say(
        "S1 there to the end",
        !TO_COME.test(title) ||
          !has(end) ||
          day(end) >= day(firstOf.toISOString()),
        content,
      );
      // S9 what it speaks of happened
      const inMonth = (value: unknown) => {
        const on = new Date(at(value));
        return on.getUTCFullYear() * 12 + on.getUTCMonth() === month;
      };
      if (/새로 온 구성원|new people in/.test(title) && rows.assignments)
        say(
          "S9 someone came",
          rows.assignments.some(
            (row) =>
              (row.kind === "join" ||
                (row.kind === "move" &&
                  // (From another department: a section of the same one is no newcomer.)
                  departmentOf(before(row)?.org) !== departmentOf(row.org))) &&
              inMonth(row.start) &&
              day(row.start) <= day(written) &&
              [orgs.get(row.org), orgs.get(orgs.get(row.org)?.parent)].some(
                (org) => org && title.startsWith(String(org.name)),
              ),
          ),
          content,
        );
      if (/고장 사례|failures seen/.test(title) && rows.workOrders)
        say(
          "S9 something failed",
          rows.workOrders.some(
            (row) =>
              ["defect", "repair"].includes(String(row.kind)) &&
              row.status === "done" &&
              inMonth(row.end) &&
              String(
                rows.assets!.find((one) => one.code === row.asset)?.name,
              ).split(" ")[0] === title.split(" ")[0],
          ),
          content,
        );
    }
    if (rows.countRounds && /재고 실사 안내|^Stock count/.test(title))
      say(
        "S9 a count begins",
        rows.countRounds.some((row) => {
          const [, m, d] = day(row.start).split("-").map(Number) as number[];
          const site = String(
            rows.locations!.find((one) => one.code === row.site)?.name,
          );
          return (
            title.includes(site) &&
            (title.includes(`${m}월 ${d}일`) ||
              title.includes(`${MONTHS[m! - 1]} ${d}`)) &&
            day(content.updatedAt) < day(row.start)
          );
        }),
        content,
      );
    say(
      "S0 filled",
      !/[{}]|undefined/.test(`${title}${content.summary}${content.body}`),
      content,
    );
    say(
      "S0 attached",
      ![
        content.body,
        ...(reviewsOf.get(content.id) ?? []).map((row) => row.comment),
      ].some((text) => SAID_ATTACHED.test(String(text))) ||
        !!filesOf.get(content.id)?.some((row) => row.kind === "file"),
      content,
    );
    // S2
    const visits = visitsOf.get(content.id) ?? [];
    say(
      "S2 views",
      content.views === visits.reduce((sum, row) => sum + num(row.views), 0),
      content,
    );
    say("S2 read when out", isOut === visits.length > 0, content);
    say(
      "S2 one a week",
      new Set(visits.map((row) => row.week)).size === visits.length,
      visits,
    );
    for (const visit of visits)
      say(
        "S2 week",
        at(visit.week) + 6 * DAY >= at(start) &&
          day(visit.week) <= refDate &&
          (!has(end) || day(visit.week) <= day(end)) &&
          new Date(at(visit.week)).getUTCDay() === 1 &&
          num(visit.visits) > 0 &&
          num(visit.visits) <= num(visit.views),
        [visit, content],
      );
    // S4
    const reviews = reviewsOf.get(content.id) ?? [];
    const last = reviews.at(-1);
    say(
      "S4 agreed",
      isOut || status === "reserved"
        ? last?.decision === "approved" &&
            day(last.at) < day(start) &&
            String(content.updatedAt) < String(last.at)
        : (!last || last.decision === "changes") &&
            (!last || String(last.at) < String(content.updatedAt)),
      [content, reviews],
    );
    for (const review of reviews) {
      say("S4 someone else", review.reviewer !== content.author, review);
      say(
        "S4 above",
        isAbove(
          people.get(review.reviewer)?.org,
          people.get(content.author)?.org,
        ),
        [content, review],
      );
      say("S4 there", wasThere(review.reviewer, review.at), review);
      say(
        "S4 comment",
        review.decision === "approved" || has(review.comment),
        review,
      );
      say("S4 by now", day(review.at) <= refDate, review);
    }
    say(
      "S4 in turn",
      reviews.every(
        (row, index) =>
          !index ||
          (String(reviews[index - 1]!.at) < String(row.at) &&
            reviews[index - 1]!.decision === "changes"),
      ),
      reviews,
    );
  }
  for (const status of ["draft", "review", "reserved", "live", "archived"])
    say(
      "S1 every state",
      rows.contents!.some((row) => row.status === status),
      status,
    );
  for (const file of rows.media!) {
    const content = contents.get(file.content);
    const isImage = file.kind === "image";
    say(
      "S0 file",
      !!content &&
        String(file.uploadedAt) < String(content.updatedAt) &&
        isImage === has(file.image) &&
        isImage === has(file.alt) &&
        num(file.size) > 0,
      [file, content],
    );
    say(
      "S0 no address",
      !isImage || String(file.image).startsWith("data:image/svg+xml,"),
      file,
    );
  }
  // S3
  for (const comment of rows.comments!) {
    const content = contents.get(comment.content)!;
    say(
      "S3 when out",
      has(content.start) &&
        day(content.start) <= day(comment.writtenAt) &&
        day(comment.writtenAt) <= refDate &&
        (!has(content.end) || day(comment.writtenAt) <= day(content.end)),
      [comment, content],
    );
    say("S3 writer", wasThere(comment.writer, comment.writtenAt), comment);
    say(
      "S3 read that week",
      (visitsOf.get(content.id) ?? []).some(
        (row) =>
          at(row.week) <= at(comment.writtenAt) &&
          at(comment.writtenAt) < at(row.week) + 7 * DAY,
      ),
      comment,
    );
    if (!has(comment.parent)) continue;
    const above = comments.get(comment.parent);
    say(
      "S3 reply",
      above?.content === comment.content &&
        above?.status === "shown" &&
        String(above?.writtenAt) < String(comment.writtenAt) &&
        above?.writer !== comment.writer,
      [comment, above],
    );
  }
  // S5
  say(
    "S5 once",
    new Set(rows.contentTags!.map((row) => `${row.content} ${row.tag}`))
      .size === rows.contentTags!.length,
  );

  // ── S6 the log
  const granted = group(rows.rolePermissions!, "role");
  const held = group(rows.userRoles!, "user");
  const may = (user: unknown, permission: string, on: unknown) =>
    (held.get(user) ?? []).some(
      (row) =>
        day(row.grantedOn) <= day(on) &&
        (!has(row.expiresOn) || day(on) < day(row.expiresOn)) &&
        (granted.get(row.role) ?? []).some(
          (one) => one.permission === permission,
        ),
    );
  const NEEDS: Record<string, string> = {
    read: "read",
    create: "write",
    update: "write",
    delete: "manage",
    approve: "approve",
  };
  const logs = rows.auditLogs!;
  const logOf = group(logs, "actor");
  const since = at(refDate) - 13 * DAY;
  say(
    "S6 in turn",
    logs.every((row, i) => !i || String(logs[i - 1]!.at) <= String(row.at)),
  );
  for (const log of logs) {
    const user = users.get(log.actor)!;
    const person = people.get(user?.person);
    const isLogin = log.action === "login";
    say(
      "S6 was there",
      String(user?.createdAt) < String(log.at) &&
        day(person?.hiredOn) <= day(log.at) &&
        (!has(person?.leftOn) || day(log.at) <= day(person?.leftOn)) &&
        at(log.at) >= since &&
        day(log.at) <= refDate,
      [log, user],
    );
    const org = orgOn(user?.person, log.at);
    say("S6 unit", !has(org) || org === log.org, [log, org]);
    say(
      "S6 of something",
      isLogin === !has(log.area) && isLogin === !has(log.target),
      log,
    );
    if (isLogin) continue;
    say(
      "S6 allowed",
      may(log.actor, `${log.area}.${NEEDS[String(log.action)]}`, log.at) ===
        (log.result === "ok"),
      log,
    );
    // (Who may write or manage in an area is not refused to look at it.)
    say(
      "S6 refused",
      log.result === "ok" ||
        log.action !== "read" ||
        !["write", "approve", "manage"].some((one) =>
          may(log.actor, `${log.area}.${one}`, log.at),
        ),
      log,
    );
    say(
      "S6 signed in",
      logOf
        .get(log.actor)!
        .some(
          (row) =>
            row.action === "login" &&
            row.result === "ok" &&
            String(row.at) < String(log.at) &&
            time(log.at) - time(row.at) <= 3 * 3_600_000,
        ),
      log,
    );
  }
  /** What was looked at was there by then: since when each is, by the name the log has of it. */
  const THERE: readonly (readonly [string, string, string, string])[] = [
    ["people", "people", "name", "hiredOn"],
    ["operations", "assets", "name", "introducedOn"],
    ["requests", "requests", "title", "registeredAt"],
    ["purchasing", "purchaseOrders", "id", "registeredAt"],
    ["inventory", "stockDocs", "id", "registeredAt"],
    ["production", "jobOrders", "id", "start"],
    ["quality", "qualityChecks", "id", "date"],
    ["sales", "salesOrders", "id", "start"],
    ["common", "contents", "title", "start"],
  ];
  for (const [area, table, name, from] of THERE) {
    if (!rows[table]) continue;
    const since = new Map<unknown, string>();
    for (const row of rows[table]) {
      const now = String(row[from] ?? "9999");
      const held = since.get(row[name]);
      if (held === undefined || now < held) since.set(row[name], now);
    }
    for (const log of logs)
      if (log.action === "read" && log.area === area)
        say(
          "S6 there by then",
          since.has(log.target) && since.get(log.target)! <= String(log.at),
          [log, since.get(log.target)],
        );
  }
  for (const user of rows.users!) {
    const own = logOf.get(user.id) ?? [];
    const last = own
      .filter((row) => row.action === "login" && row.result === "ok")
      .at(-1);
    if (
      has(user.lastSignInAt) &&
      at(user.lastSignInAt) >= since &&
      String(user.lastSignInAt) > String(user.createdAt)
    )
      say("S6 last sign-in", last?.at === user.lastSignInAt, [user, last]);
    else say("S6 no other", !last, [user, last]);
    // (Of someone who left, the account was locked for that.)
    if (people.get(user.person)?.status === "retired") continue;
    const tail = own.slice(-5);
    const isWrong =
      tail.length === 5 &&
      tail.every((row) => row.action === "login" && row.result === "fail");
    say(
      "S6 locked by wrong passwords",
      isWrong === (user.status === "locked"),
      [user, tail],
    );
  }
  /** What was registered is there, by that person at that time. */
  const FROM: readonly (readonly [string, string, string, string, string])[] = [
    ["requests", "requests", "title", "requester", "registeredAt"],
    ["purchasing", "purchaseOrders", "id", "owner", "registeredAt"],
    ["inventory", "stockDocs", "id", "owner", "registeredAt"],
    ["operations", "workOrders", "id", "owner", "registeredAt"],
  ];
  for (const [area, table, name, who, when] of FROM) {
    if (!rows[table]) continue;
    const made = new Set(
      rows[table].map((row) => `${row[name]} ${row[who]} ${row[when]}`),
    );
    for (const log of logs)
      if (log.action === "create" && log.area === area)
        say(
          "S6 registered",
          made.has(`${log.target} ${users.get(log.actor)?.person} ${log.at}`),
          log,
        );
  }

  // ── S7 to-dos
  let late = 0;
  for (const todo of rows.todos!) {
    const isDone = todo.status === "done";
    say(
      "S7 done",
      isDone === has(todo.doneAt) && (!isDone || day(todo.doneAt) <= refDate),
      todo,
    );
    say("S7 someone else", todo.givenBy !== todo.owner, todo);
    say(
      "S7 owner",
      people.get(todo.owner)?.status === "active" ||
        (isDone && has(people.get(todo.owner)?.leftOn)),
      todo,
    );
    if (!isDone && day(todo.dueOn) < refDate) late += 1;
  }
  say("S7 some late", late > 0);
  say(
    "S7 once",
    new Set(rows.todos!.map((row) => `${row.title} ${row.owner} ${row.doneAt}`))
      .size === rows.todos!.length,
  );
  for (const status of ["todo", "doing", "done"])
    say(
      "S7 every state",
      rows.todos!.some((row) => row.status === status),
      status,
    );
  if (rows.approvals) {
    const titles = new Map(rows.requests!.map((row) => [row.id, row.title]));
    const steps = new Set(
      rows.approvals.map(
        (row) =>
          `${titles.get(row.request)} ${row.approver} ${row.decidedAt ?? ""}`,
      ),
    );
    for (const todo of rows.todos!) {
      const [, what] = /^(?:결재|Decide): (.*)$/.exec(String(todo.title)) ?? [];
      if (what !== undefined)
        say(
          "S7 to be decided",
          steps.has(`${what} ${todo.owner} ${todo.doneAt ?? ""}`),
          todo,
        );
    }
  }

  // ── S8 codes
  const codes = by("commonCodes", "code");
  for (const code of rows.commonCodes!) {
    if (!has(code.parent)) {
      say(
        "S8 group",
        rows.commonCodes!.some((row) => row.parent === code.code),
        code,
      );
      continue;
    }
    const parent = codes.get(code.parent);
    say("S8 under a group", !!parent && !has(parent.parent), code);
  }
  for (const list of group(rows.commonCodes!, "parent").values()) {
    say(
      "S8 order",
      new Set(list.map((row) => row.order)).size === list.length,
      list,
    );
    say(
      "S8 names",
      new Set(list.map((row) => row.name)).size === list.length,
      list,
    );
  }
  return out;
}
