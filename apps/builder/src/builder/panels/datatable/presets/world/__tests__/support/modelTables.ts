/**
 * ADR-355 Phase 0 — the nine business models' 65 tables as declarations only (breakdown §4): the
 * tables, keys and derived fields that Phase 2 ~ 4 will make with rows. Test support: a model moves
 * to `presets/world/<model>.ts` when its rows and facts are written. The references between models
 * (breakdown §5 — 사용자 결정 11, open) are left out.
 */
import {
  audit,
  choice,
  code,
  date,
  flag,
  formula,
  HOURS,
  level,
  link,
  money,
  number,
  option,
  parent,
  PEOPLE,
  percent,
  ratio,
  remaining,
  rollup,
  text,
} from "../../fields";
import type {
  SampleField,
  SampleIndustryId,
  SampleModel,
  SampleName,
  SampleTable,
  SampleText,
} from "../../types";

import {
  allDay,
  amount,
  baseline,
  count,
  countWhere,
  CURRENCY,
  DOC_STATUS,
  month,
  itemLine,
  parentLine,
  period,
  predecessors,
  price,
  priority,
  progress,
  quantity,
  registeredAt,
  same,
  schedule,
  states,
  status,
  sum,
  t,
  table,
  toItem,
  toOrg,
  toPartner,
  toPerson,
  toPlace,
  unit,
  WORK_STATUS,
} from "../../modelFields";
import { FINANCE } from "../../finance";
import { INVENTORY } from "../../inventory";
import { OPERATIONS } from "../../operations";
import { PRODUCTION } from "../../production";
import { PURCHASING } from "../../purchasing";
import { REQUESTS } from "../../requests";
import { SALES } from "../../sales";
import { WORKFORCE } from "../../workforce";

export {
  FINANCE,
  INVENTORY,
  OPERATIONS,
  PRODUCTION,
  PURCHASING,
  REQUESTS,
  SALES,
  WORKFORCE,
};

const ALL: readonly SampleIndustryId[] = [
  "enterprise",
  "manufacturing",
  "logistics",
  "infrastructure",
  "defense",
];
const model = (
  id: string,
  tables: Record<string, SampleTable>,
  sharedFields: SampleModel["sharedFields"] = {},
  industries: readonly SampleIndustryId[] = ALL,
): SampleModel => ({
  id,
  name: same(id),
  description: same(id),
  tables,
  sharedFields,
  industries,
  rows: () => ({}),
});

// ── 4.9 common ──────────────────────────────────────────────────────────────
export const COMMON = model(
  "common",
  {
    contentCategories: table(
      "contentCategories",
      t("Content categories", "카테고리"),
      {
        name: text(t("Name", "이름")),
        parent: parent(
          t("Parent category", "상위 카테고리"),
          "§contentCategories",
          "code",
          {
            name: t("Content classification", "콘텐츠 분류"),
            kind: "classification",
          },
        ),
        slug: text(t("Address name", "주소 이름")),
        order: number(t("Order", "순서"), { aggregate: "none" }),
        contentCount: count(t("Contents", "콘텐츠 수"), "§contents.category"),
      },
      { key: "code", title: "name" },
    ),
    contents: table(
      "contents",
      t("Contents", "콘텐츠"),
      {
        title: text(t("Title", "제목")),
        category: link(t("Category", "카테고리"), "§contentCategories", "code"),
        author: toPerson(t("Author", "작성자")),
        kind: choice(
          t("Type", "종류"),
          states(
            ["news", "News", "소식"],
            ["doc", "Document", "문서"],
            ["notice", "Notice", "공지"],
          ),
        ),
        status: status(
          ["draft", "Draft", "작성", "neutral"],
          ["review", "In review", "검토", "notice"],
          ["reserved", "Scheduled", "예약", "informative"],
          ["live", "Published", "게시", "positive"],
          ["archived", "Archived", "보관", "neutral"],
        ),
        summary: text(t("Summary", "요약")),
        body: text(t("Body", "본문"), { visibility: "detail" }),
        start: date(t("Published on", "게시일")),
        end: date(t("Published until", "게시 종료")),
        pinned: flag(t("Pinned", "상단 고정")),
        views: number(t("Views", "조회 수")),
        updatedAt: audit(t("Updated at", "수정 일시")),
        commentCount: count(t("Comments", "댓글 수"), "§comments.content"),
      },
      {
        title: "title",
        periods: period("contents", t("Published", "게시 기간"), true),
      },
    ),
    tags: table(
      "tags",
      t("Tags", "태그"),
      {
        name: text(t("Name", "이름")),
        used: count(t("Contents", "쓰인 콘텐츠 수"), "§contentTags.tag"),
      },
      { key: "code", title: "name" },
    ),
    contentTags: table("contentTags", t("Content tags", "콘텐츠 태그"), {
      content: link(
        t("Content", "콘텐츠"),
        "§contents",
        "id",
        { required: true },
        {
          inverse: t("Tags", "태그"),
        },
      ),
      tag: link(
        t("Tag", "태그"),
        "§tags",
        "code",
        { required: true },
        {
          inverse: t("Contents", "콘텐츠"),
        },
      ),
    }),
    comments: table("comments", t("Comments", "댓글"), {
      content: link(t("Content", "콘텐츠"), "§contents", "id", {
        required: true,
      }),
      parent: parent(t("Reply to", "상위 댓글"), "§comments", "id", {
        name: t("Replies", "답글"),
        kind: "other",
      }),
      writer: toPerson(t("Written by", "쓴 사람")),
      body: text(t("Comment", "내용")),
      status: status(
        ["shown", "Shown", "공개"],
        ["waiting", "Waiting", "대기"],
        ["hidden", "Hidden", "숨김"],
      ),
      writtenAt: date(t("Written at", "쓴 일시")),
    }),
    reviews: table("reviews", t("Review history", "검토 이력"), {
      content: link(
        t("Content", "콘텐츠"),
        "§contents",
        "id",
        {},
        {
          inverse: t("Reviews", "검토"),
        },
      ),
      reviewer: toPerson(t("Reviewer", "검토자")),
      decision: choice(
        t("Decision", "결정"),
        states(
          ["approved", "Approved", "승인"],
          ["changes", "Changes asked", "수정 요청"],
        ),
      ),
      comment: text(t("Comment", "의견")),
      at: date(t("Reviewed at", "일시")),
    }),
    media: table(
      "media",
      t("Media", "미디어"),
      {
        name: text(t("File name", "파일 이름")),
        content: link(t("Content", "콘텐츠"), "§contents", "id"),
        kind: choice(
          t("Type", "종류"),
          states(["image", "Image", "이미지"], ["file", "File", "파일"]),
        ),
        size: number(t("Size", "크기"), { unit: { text: same("MB") } }),
        alt: text(t("Alternative text", "대체 글자")),
        uploadedAt: audit(t("Uploaded at", "올린 일시")),
      },
      { title: "name" },
    ),
    weeklyVisits: table("weeklyVisits", t("Weekly visits", "주별 방문"), {
      week: date(t("Week of", "주 시작일")),
      content: link(t("Content", "콘텐츠"), "§contents", "id"),
      visits: number(t("Visits", "방문")),
      views: number(t("Views", "조회")),
    }),
    auditLogs: table("auditLogs", t("Audit log", "감사 로그"), {
      actor: link(t("Actor", "행위자"), "§users", "id"),
      org: toOrg(),
      action: choice(
        t("Action", "동작"),
        states(
          ["login", "Sign in", "로그인"],
          ["read", "View", "조회"],
          ["create", "Create", "등록"],
          ["update", "Update", "수정"],
          ["delete", "Delete", "삭제"],
          ["approve", "Approve", "승인"],
        ),
      ),
      area: choice(
        t("Business area", "대상 업무"),
        states(["people", "People", "인력"], ["stock", "Inventory", "재고"]),
      ),
      target: text(t("Target", "대상 이름")),
      result: choice(
        t("Result", "결과"),
        states(
          ["ok", "Success", "성공", "positive"],
          ["fail", "Failure", "실패", "negative"],
        ),
      ),
      at: audit(t("At", "일시")),
    }),
    todos: table(
      "todos",
      t("To-dos", "할 일"),
      {
        title: text(t("Title", "제목")),
        owner: toPerson(t("Owner", "담당"), {}, t("To-dos", "할 일")),
        givenBy: toPerson(t("Given by", "맡긴 사람")),
        status: status(
          ["todo", "To do", "할 일"],
          ["doing", "Doing", "진행", "informative"],
          ["done", "Done", "완료", "positive"],
        ),
        priority,
        dueOn: date(t("Due on", "기한")),
        doneAt: date(t("Done at", "완료 일시")),
      },
      { title: "title" },
    ),
    commonCodes: table(
      "commonCodes",
      t("Common codes", "공통 코드"),
      {
        name: text(t("Name", "이름")),
        parent: parent(t("Code group", "상위 코드"), "§commonCodes", "code", {
          name: t("Code groups", "코드 묶음"),
          kind: "classification",
        }),
        order: number(t("Order", "순서"), { aggregate: "none" }),
        active: flag(t("In use", "사용 여부")),
        description: text(t("Description", "설명")),
      },
      { key: "code", title: "name" },
    ),
  },
  {
    people: {
      publishedCount: countWhere(
        t("Contents published", "게시한 콘텐츠 수"),
        "§contents.author",
        "§contents.status",
        ["live"],
      ),
      openTodos: countWhere(
        t("Open to-dos", "열린 할 일 수"),
        "§todos.owner",
        "§todos.status",
        ["todo", "doing"],
      ),
    },
  },
);

export const ALL_MODELS: readonly SampleModel[] = [
  OPERATIONS,
  INVENTORY,
  WORKFORCE,
  PURCHASING,
  PRODUCTION,
  SALES,
  REQUESTS,
  FINANCE,
  COMMON,
];

/** Breakdown §6 — the target row counts at 「크게」 (shared 14, then each model's tables in order). */
export const LARGE_ROWS: Readonly<Record<string, number>> = {
  orgs: 60,
  people: 800,
  users: 600,
  roles: 12,
  permissions: 40,
  userRoles: 800,
  rolePermissions: 200,
  locations: 240,
  itemCategories: 40,
  items: 600,
  assets: 60,
  components: 900,
  partners: 400,
  partnerContacts: 700,
  placements: 240,
  mounts: 980,
  opSchedules: 980,
  opRecords: 880,
  measurements: 960,
  inspections: 400,
  workOrders: 220,
  monthlyAvailability: 240,
  stockDocs: 330,
  stockLines: 990,
  stock: 600,
  lots: 400,
  shipments: 120,
  monthlyLogistics: 72,
  countRounds: 10,
  countLines: 990,
  stockAdjustments: 90,
  jobs: 40,
  assignments: 980,
  skills: 40,
  personSkills: 990,
  hiringPlans: 30,
  shifts: 980,
  monthlyHeadcount: 480,
  demandPlans: 720,
  purchaseOrders: 300,
  purchaseLines: 500,
  receiptChecks: 480,
  supplierScores: 144,
  productionPlans: 80,
  jobOrders: 280,
  materialUses: 620,
  outputs: 420,
  qualityChecks: 480,
  defectActions: 75,
  monthlyProduction: 96,
  salesStages: 6,
  opportunities: 700,
  activities: 990,
  salesOrders: 190,
  salesLines: 310,
  inquiries: 500,
  monthlySales: 530,
  requests: 400,
  requestLines: 530,
  approvals: 630,
  budgets: 52,
  expenses: 990,
  invoices: 450,
  payments: 456,
  contracts: 170,
  projects: 60,
  projectMembers: 400,
  monthlyFinance: 132,
  contentCategories: 30,
  contents: 400,
  tags: 60,
  contentTags: 960,
  comments: 900,
  reviews: 600,
  media: 500,
  weeklyVisits: 990,
  auditLogs: 990,
  todos: 300,
  commonCodes: 160,
};
