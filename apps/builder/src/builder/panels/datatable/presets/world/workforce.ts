/**
 * ADR-355 — organization and people (breakdown §4.3): who holds which job where and since when, what
 * they can do, whom the organization is hiring, who works when, and each unit's headcount by month.
 */
import {
  choice,
  date,
  link,
  number,
  parent,
  PEOPLE,
  rollup,
  text,
} from "./fields";
import {
  allDay,
  count,
  month,
  period,
  progress,
  schedule,
  kinds,
  states,
  status,
  t,
  table,
  toOrg,
  toPerson,
} from "./modelFields";
import { SAMPLE_INDUSTRIES, type SampleModel, type SampleText } from "./types";
import { workforceRows } from "./workforceRows";

const plans = {
  planned: number(t("Target", "목표 인원"), { unit: PEOPLE }),
  hired: number(t("Hired", "채용 인원"), { unit: PEOPLE }),
};
const headcount = (label: SampleText) =>
  number(label, { unit: PEOPLE, aggregate: "none" });
const tables: SampleModel["tables"] = {
  jobs: table(
    "jobs",
    t("Jobs", "직무"),
    {
      name: text(t("Name", "이름")),
      parent: parent(t("Job group", "상위 직군"), "§jobs", "code", {
        name: t("Job classification", "직무 분류"),
        kind: "classification",
      }),
      description: text(t("Description", "설명")),
      people: rollup(t("People", "담당 인원"), "§assignments.job", {
        period: "§assignments#span",
      }),
    },
    { key: "code", title: "name" },
  ),
  assignments: table(
    "assignments",
    t("Assignments", "발령 이력"),
    {
      person: toPerson(
        t("Person", "사람"),
        { required: true, noOverlap: "§assignments#span" },
        t("Assignments", "발령"),
      ),
      org: toOrg(),
      job: link(t("Job", "직무"), "§jobs", "code"),
      kind: choice(
        t("Type", "종류"),
        states(
          ["join", "Joined", "입사"],
          ["move", "Moved", "이동"],
          ["promote", "Promoted", "승진"],
        ),
      ),
      ...schedule,
    },
    { periods: period("assignments", t("Assigned", "발령 기간"), true) },
  ),
  skills: table(
    "skills",
    t("Skills", "역량"),
    {
      name: text(t("Name", "이름")),
      field: choice(
        t("Field", "분야"),
        states(["tech", "Technical", "기술"], ["work", "Business", "업무"]),
      ),
      holders: count(t("Holders", "보유 인원"), "§personSkills.skill"),
    },
    { key: "code", title: "name" },
  ),
  personSkills: table("personSkills", t("Person skills", "사람 역량"), {
    person: toPerson(
      t("Person", "사람"),
      { required: true },
      t("Skills", "보유 역량"),
    ),
    skill: link(t("Skill", "역량"), "§skills", "code", { required: true }),
    level: number(t("Level", "수준"), { aggregate: "mean" }),
    checkedOn: date(t("Checked on", "확인일")),
    expiresOn: date(t("Expires on", "만료일")),
  }),
  hiringPlans: table(
    "hiringPlans",
    t("Hiring plans", "채용 계획"),
    {
      title: text(t("Title", "제목")),
      org: toOrg(),
      job: link(t("Job", "직무"), "§jobs", "code"),
      owner: toPerson(t("Owner", "담당")),
      // (Short = it closed with fewer than it was for.)
      status: status(
        ["planned", "Planned", "예정", "neutral"],
        ["active", "In progress", "진행", "informative"],
        ["short", "Closed short", "미달", "negative"],
        ["done", "Done", "완료", "positive"],
      ),
      ...schedule,
      ...plans,
      progress,
    },
    { title: "title" },
  ),
  shifts: table(
    "shifts",
    t("Work schedule", "근무 일정"),
    {
      title: text(t("Title", "제목")),
      person: toPerson(
        t("Person", "사람"),
        { required: true, noOverlap: "§shifts#span" },
        t("Work schedule", "근무 일정"),
      ),
      kind: choice(
        t("Type", "종류"),
        kinds(
          ["work", "Work", "근무", "blue"],
          ["leave", "Leave", "휴가", "gray"],
          ["training", "Training", "교육", "purple"],
          ["trip", "Trip", "출장", "orange"],
        ),
      ),
      ...schedule,
      allDay,
    },
    { title: "title", periods: period("shifts", t("Shift", "근무")) },
  ),
  monthlyHeadcount: table(
    "monthlyHeadcount",
    t("Monthly headcount", "월별 인원"),
    {
      month,
      org: toOrg(),
      opening: headcount(t("Opening", "월초 인원")),
      joined: headcount(t("Joined", "입사")),
      left: headcount(t("Left", "퇴사")),
      movedIn: headcount(t("Moved in", "전입")),
      movedOut: headcount(t("Moved out", "전출")),
      closing: headcount(t("Closing", "월말 인원")),
      capacity: headcount(t("Authorized", "정원")),
    },
  ),
};

const sharedFields: SampleModel["sharedFields"] = {
  people: {
    skillCount: count(t("Skills", "역량 수"), "§personSkills.person"),
  },
};

export const WORKFORCE: SampleModel = {
  id: "people",
  name: ["Organization and people", "조직 · 인력"],
  description: [
    "Jobs and assignments, skills, hiring plans, work schedules and each unit's headcount by month",
    "직무와 발령, 역량, 채용 계획, 근무 일정, 월별 인원",
  ],
  industries: SAMPLE_INDUSTRIES,
  tables,
  sharedFields,
  // (What the facts H1 ~ H5 read of the shared tables — the test counts the reads.)
  dependsOn: [
    "§orgs.code",
    "§orgs.capacity",
    "§people.id",
    "§people.org",
    "§people.jobFamily",
    "§people.grade",
    "§people.status",
    "§people.availability",
    "§people.hiredOn",
    "§people.leftOn",
  ],
  rows: workforceRows,
};
