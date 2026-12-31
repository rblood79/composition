import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { sampleModelsOf } from "../models";
import { COMMON } from "../common";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { commonFacts } from "./support/commonFacts";

/** ADR-355 G4 — the common model, counted again from the rows (breakdown §4.9). */
const REF = "2026-12-31";
/** With every other model beside them: S6 and S7 are of them together. */
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = createSampleWorld({
    industry: "defense",
    size: "small",
    seed: 1,
    refDate: REF,
    locale: "ko",
    ...overrides,
  });
  return structuredClone({
    ...SAMPLE_CONCEPTS.rows(world),
    ...Object.assign(
      {},
      ...sampleModelsOf(world.input.industry).map((model) => model.rows(world)),
    ),
  });
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_READY_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "S1 ~ S8 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(commonFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(COMMON.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, commonFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          commonFacts(make({ industry, size, refDate }), refDate).slice(0, 8),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and prices only, and leaves no Korean in English", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(COMMON.tables).map((name) => rows[name]!);
    };
    const bare = (locale: "ko" | "en") =>
      own(locale).map((rows) =>
        rows.map((row) => ({
          ...row,
          ...Object.fromEntries(
            [
              "name",
              "title",
              "summary",
              "body",
              "comment",
              "alt",
              "target",
              "description",
            ].map((key) => [key, undefined]),
          ),
        })),
      );
    expect(bare("en")).toEqual(bare("ko"));
    expect(JSON.stringify(own("en"))).not.toMatch(/[가-힣]/);
  });

  it("every type and decision in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("contents", "status"),
        seen("contents", "kind"),
        seen("comments", "status"),
        seen("reviews", "decision"),
        seen("commonCodes", "active"),
        seen("todos", "status"),
      ]).toEqual([5, 3, 3, 2, 2, 3]);
      // (Not everyone who may remove something did in two weeks.)
      expect(seen("auditLogs", "action")).toBeGreaterThanOrEqual(5);
      // (Some account is locked, and what is logged of it is not nothing.)
      expect(
        rows.auditLogs!.filter(
          (row) => row.action === "login" && row.result === "fail",
        ).length,
      ).toBeGreaterThanOrEqual(5);
      for (const [table, about] of [
        ["contents", 90],
        ["contentTags", 220],
        ["comments", 240],
        ["reviews", 130],
        ["media", 90],
        ["weeklyVisits", 720],
        ["auditLogs", 400],
        ["todos", 80],
        ["commonCodes", 80],
      ] as const) {
        const count = rows[table]!.length;
        expect([
          table,
          count,
          count >= about * 0.7 && count <= about * 1.3,
        ]).toEqual([table, count, true]);
      }
    }
  });
});

it("the facts read no shared field the model does not name (`dependsOn`)", () => {
  const read = new Set<string>();
  const rows = make({ size: "medium" });
  for (const table of Object.keys(SAMPLE_CONCEPTS.tables))
    rows[table] = rows[table]!.map(
      (row) =>
        new Proxy(row, {
          get(target, key) {
            if (typeof key === "string" && key !== "toJSON")
              read.add(`§${table}.${key}`);
            return Reflect.get(target, key);
          },
        }),
    );
  expect(commonFacts(rows, REF)).toEqual([]);
  // (What it reads as a whole is compared as a whole.)
  expect(COMMON.dependsOnAll).toEqual(["§userRoles", "§rolePermissions"]);
  // (The log and the titles hold a name as a text — the row it is of is looked up, not rested on.)
  const rested = [...read].filter(
    (name) => !/\.name$|^§(?:assets|locations)\./.test(name),
  );
  expect(rested.sort()).toEqual([...COMMON.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const content = (rows: SampleRows, status: string) =>
    first(rows, "contents", (row) => row.status === status);
  const later = "2026-12-31T23:00";
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["S0 category", (r) => (r.contentCategories![3]!.parent = "X")],
    ["S0 order", (r) => (r.contentCategories![1]!.order = 1)],
    ["S0 titles", (r) => (r.contents![0]!.title = r.contents![1]!.title)],
    ["S0 content category", (r) => (r.contents![0]!.category = "X")],
    ["S0 filled", (r) => (r.contents![0]!.body = "{org}")],
    [
      "S0 attached",
      (r) => {
        r.media = [];
        r.contents![0]!.body = "첨부 파일을 보세요";
      },
    ],
    ["S0 file", (r) => (r.media![0]!.uploadedAt = later)],
    [
      "S0 no address",
      (r) =>
        (first(r, "media", (row) => row.kind === "image").image =
          "https://example.com/a.png"),
    ],
    ["S1 state", (r) => (content(r, "reserved").start = "2026-12-01")],
    ["S1 state", (r) => (content(r, "draft").start = "2026-12-01")],
    ["S1 end", (r) => (content(r, "archived").end = "2027-12-31")],
    ["S1 pinned", (r) => (content(r, "draft").pinned = true)],
    [
      "S1 author",
      (r) => {
        const { author } = r.contents![0]!;
        first(r, "users", (row) => row.person === author).lastSignInAt =
          "2020-01-01T09:00";
      },
    ],
    [
      "S1 written by now",
      (r) => (r.contents![0]!.updatedAt = "2027-01-02T09:00"),
    ],
    [
      "S1 month",
      (r) => (content(r, "live").title = "2020년 1월 비밀번호 변경 안내"),
    ],
    [
      "S1 every state",
      (r) => {
        r.contents = r.contents!.filter((row) => row.status !== "reserved");
      },
    ],
    [
      "S1 over by then",
      (r) => {
        const row = first(r, "contents", (one) =>
          / 소식$|실적$|정리 정돈|개선 사례|질문 모음|고장 사례/.test(
            String(one.title),
          ),
        );
        row.updatedAt = "2025-06-01T09:00";
      },
    ],
    [
      "S1 there to the end",
      (r) => {
        const row = content(r, "archived");
        const [year, month] = String(row.start).split("-").map(Number);
        row.title = `${year}년 ${month}월 휴가 계획 제출 안내`;
        row.end = row.start;
      },
    ],
    [
      "S9 someone came",
      (r) => {
        r.assignments = [];
        content(r, "live").title = "본부에 새로 온 구성원 (2026년 1월)";
      },
    ],
    [
      "S9 something failed",
      (r) => (content(r, "live").title = "XX-1 고장 사례 (2026년 1월)"),
    ],
    [
      "S9 a count begins",
      (r) => {
        r.countRounds = [];
        content(r, "live").title = "기지 재고 실사 안내 (1월 1일 시작)";
      },
    ],
    ["S2 views", (r) => ((content(r, "live").views as number) += 1)],
    [
      "S2 read when out",
      (r) => (r.weeklyVisits![0]!.content = content(r, "draft").id),
    ],
    [
      "S2 one a week",
      (r) => r.weeklyVisits!.push({ ...r.weeklyVisits![0]!, id: "X" }),
    ],
    ["S2 week", (r) => (r.weeklyVisits![0]!.week = "2025-01-06")],
    ["S3 when out", (r) => (r.comments![0]!.writtenAt = "2020-01-01T09:00")],
    [
      "S3 writer",
      (r) =>
        (r.comments![0]!.writer = first(
          r,
          "people",
          (row) => row.status === "retired",
        ).id),
    ],
    ["S3 read that week", (r) => (r.weeklyVisits = [])],
    [
      "S3 reply",
      (r) => {
        const reply = first(r, "comments", (row) => row.parent);
        first(r, "comments", (row) => row.id === reply.parent).writtenAt =
          later;
      },
    ],
    [
      "S4 agreed",
      (r) =>
        (r.reviews = r.reviews!.filter(
          (row) => row.content !== content(r, "live").id,
        )),
    ],
    [
      "S4 someone else",
      (r) => {
        const review = r.reviews![0]!;
        first(r, "contents", (row) => row.id === review.content).author =
          review.reviewer;
      },
    ],
    [
      "S4 above",
      (r) => {
        for (const review of r.reviews!) review.reviewer = r.people!.at(-9)!.id;
      },
    ],
    ["S4 there", (r) => (r.reviews![0]!.at = "2015-01-01T14:00")],
    [
      "S4 comment",
      (r) =>
        delete first(r, "reviews", (row) => row.decision === "changes").comment,
    ],
    ["S4 by now", (r) => (r.reviews!.at(-1)!.at = "2027-02-01T14:00")],
    ["S4 in turn", (r) => r.reviews!.push({ ...r.reviews![0]!, id: "X" })],
    ["S5 once", (r) => r.contentTags!.push({ ...r.contentTags![0]!, id: "X" })],
    ["S6 in turn", (r) => r.auditLogs!.reverse()],
    ["S6 was there", (r) => (r.auditLogs![0]!.at = "2026-01-01T09:00")],
    ["S6 unit", (r) => (r.auditLogs![0]!.org = "X")],
    [
      "S6 of something",
      (r) =>
        delete first(r, "auditLogs", (row) => row.action === "read").target,
    ],
    [
      "S6 there by then",
      (r) => {
        for (const row of r.auditLogs!)
          if (row.action === "read") row.target = "nothing";
      },
    ],
    ["S6 allowed", (r) => (r.rolePermissions = [])],
    [
      "S6 refused",
      (r) => {
        for (const row of r.auditLogs!)
          if (row.action !== "login")
            Object.assign(row, { action: "read", result: "fail" });
      },
    ],
    [
      "S6 signed in",
      (r) =>
        (r.auditLogs = r.auditLogs!.filter((row) => row.action !== "login")),
    ],
    [
      "S6 last sign-in",
      (r) =>
        (r.auditLogs = r.auditLogs!.filter((row) => row.action !== "login")),
    ],
    [
      "S6 no other",
      (r) => {
        for (const row of r.users!) delete row.lastSignInAt;
      },
    ],
    [
      "S6 locked by wrong passwords",
      (r) => {
        for (const row of r.users!) row.status = "locked";
      },
    ],
    [
      "S6 registered",
      (r) => {
        for (const table of ["requests", "purchaseOrders", "stockDocs"])
          for (const row of r[table]!) row.registeredAt = later;
        for (const row of r.workOrders!) row.registeredAt = later;
      },
    ],
    [
      "S7 done",
      (r) => delete first(r, "todos", (row) => row.status === "done").doneAt,
    ],
    ["S7 someone else", (r) => (r.todos![0]!.givenBy = r.todos![0]!.owner)],
    ["S7 owner", (r) => (r.todos![0]!.owner = "nobody")],
    [
      "S7 some late",
      (r) => {
        for (const row of r.todos!) row.dueOn = "2027-06-01";
      },
    ],
    ["S7 once", (r) => r.todos!.push({ ...r.todos![0]!, id: "X" })],
    [
      "S7 every state",
      (r) => {
        r.todos = r.todos!.filter((row) => row.status !== "doing");
      },
    ],
    [
      "S7 to be decided",
      (r) => {
        for (const row of r.approvals!) row.approver = "nobody";
      },
    ],
    [
      "S8 group",
      (r) => r.commonCodes!.push({ code: "X", name: "X", order: 99 }),
    ],
    [
      "S8 under a group",
      (r) => (first(r, "commonCodes", (row) => row.parent).parent = "X"),
    ],
    ["S8 order", (r) => (r.commonCodes![1]!.order = 2)],
    ["S8 names", (r) => (r.commonCodes![1]!.name = r.commonCodes![2]!.name)],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(commonFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      commonFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
