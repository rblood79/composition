/**
 * ADR-355 — what the common model's rows say (breakdown §4.9): the board's categories, topics, tags
 * and comments, and the groups of common codes. No name of an industry's own is in them: a topic is
 * filled with the unit, the site, the asset type or the item category it is about.
 */
import type { SampleJobFamily } from "./industries/content";
import type { SampleText } from "./types";

/** In this order: a smaller world takes the first ones, parents before children. */
export const CATEGORIES: readonly (readonly [
  code: string,
  name: SampleText,
  slug: string,
  parent?: string,
])[] = [
  ["NEWS", ["News", "소식"], "news"],
  ["NOTICE", ["Notices", "공지"], "notices"],
  ["DOC", ["Work documents", "업무 문서"], "documents"],
  ["NEWS-ORG", ["Unit news", "조직 소식"], "unit-news", "NEWS"],
  ["NOTICE-WORK", ["Work notices", "업무 안내"], "work-notices", "NOTICE"],
  ["DOC-GUIDE", ["Work guides", "업무 지침"], "work-guides", "DOC"],
  ["NOTICE-SAFE", ["Safety notices", "안전 안내"], "safety-notices", "NOTICE"],
  ["DOC-SAFE", ["Safety rules", "안전 수칙"], "safety-rules", "DOC"],
  ["DOC-FORM", ["Forms", "서식"], "forms", "DOC"],
  ["NEWS-PEOPLE", ["People news", "인사 소식"], "people-news", "NEWS"],
  ["EDU", ["Training materials", "교육 자료"], "training"],
  ["EDU-JOB", ["Job training", "직무 교육"], "job-training", "EDU"],
  ["EDU-SAFE", ["Safety training", "안전 교육"], "safety-training", "EDU"],
  ["NOTICE-SYS", ["System notices", "시스템 안내"], "system-notices", "NOTICE"],
  ["FAQ", ["Questions and answers", "자주 묻는 질문"], "faq"],
  ["FAQ-SYS", ["Using the system", "시스템 사용"], "faq-system", "FAQ"],
  ["FAQ-WORK", ["Doing the work", "업무 처리"], "faq-work", "FAQ"],
  ["DOC-EQUIP", ["Equipment guides", "장비 지침"], "equipment-guides", "DOC"],
  ["DOC-STOCK", ["Material handling", "자재 취급"], "material-handling", "DOC"],
  ["DOC-QUAL", ["Inspection criteria", "검사 기준"], "inspection", "DOC"],
  ["DOC-BUY", ["Purchasing procedures", "구매 절차"], "purchasing", "DOC"],
  ["NEWS-SITE", ["Site news", "현장 소식"], "site-news", "NEWS"],
  ["NEWS-BETTER", ["Improvements", "개선 사례"], "improvements", "NEWS"],
  ["NOTICE-HR", ["People notices", "인사 안내"], "people-notices", "NOTICE"],
  ["NOTICE-FAC", ["Facility notices", "시설 안내"], "facility", "NOTICE"],
  ["NOTICE-STOCK", ["Stock notices", "재고 안내"], "stock-notices", "NOTICE"],
  ["EDU-NEW", ["For newcomers", "새 구성원 교육"], "newcomers", "EDU"],
  ["EDU-SYS", ["System training", "시스템 교육"], "system-training", "EDU"],
  ["REPORT", ["Results", "실적 자료"], "results"],
  ["REPORT-MONTH", ["Monthly results", "월간 실적"], "monthly", "REPORT"],
];
/** Where a topic goes when the world does not have its category. */
export const INSTEAD: Readonly<Record<string, string>> = {
  NEWS: "NEWS-ORG",
  NOTICE: "NOTICE-WORK",
  DOC: "DOC-GUIDE",
  EDU: "DOC-GUIDE",
  FAQ: "DOC-GUIDE",
  REPORT: "NEWS-ORG",
};

/** In this order: a smaller world takes the first ones. */
export const TAGS: readonly (readonly [code: string, name: SampleText])[] = [
  ["safety", ["Safety", "안전"]],
  ["check", ["Checks", "점검"]],
  ["stock", ["Stock", "재고"]],
  ["training", ["Training", "교육"]],
  ["people", ["People", "인사"]],
  ["system", ["System", "시스템"]],
  ["quality", ["Quality", "품질"]],
  ["buying", ["Purchasing", "구매"]],
  ["maintenance", ["Maintenance", "정비"]],
  ["equipment", ["Equipment", "장비"]],
  ["report", ["Reports", "보고"]],
  ["procedure", ["Procedure", "절차"]],
  ["form", ["Forms", "서식"]],
  ["security", ["Security", "보안"]],
  ["roster", ["Rosters", "근무 편성"]],
  ["newcomer", ["Newcomers", "새 구성원"]],
  ["logistics", ["Logistics", "물류"]],
  ["budget", ["Budget", "예산"]],
  ["environment", ["Environment", "환경"]],
  ["facility", ["Facilities", "시설"]],
  ["better", ["Improvement", "개선"]],
  ["supplier", ["Suppliers", "공급사"]],
  ["leave", ["Leave", "휴가"]],
  ["meeting", ["Meetings", "회의"]],
  ["fire", ["Fire prevention", "화재 예방"]],
  ["protection", ["Protective gear", "보호구"]],
  ["first-aid", ["First aid", "응급 처치"]],
  ["lifting", ["Lifting", "중량물"]],
  ["transport", ["Transport", "운송"]],
  ["receipt", ["Receipts", "입고"]],
  ["issue", ["Issues", "출고"]],
  ["tidy", ["Tidy storage", "정리 정돈"]],
  ["expiry", ["Expiry dates", "유효 기한"]],
  ["count", ["Stock count", "실사"]],
  ["measuring", ["Measuring", "계측"]],
  ["lubrication", ["Lubrication", "윤활"]],
  ["replacement", ["Replacement", "부품 교체"]],
  ["prevention", ["Preventive work", "예방 정비"]],
  ["failure", ["Failure cases", "고장 사례"]],
  ["criteria", ["Criteria", "판정 기준"]],
  ["nonconformity", ["Nonconformity", "부적합"]],
  ["order", ["Orders", "발주"]],
  ["acceptance", ["Acceptance", "검수"]],
  ["due", ["Due dates", "납기"]],
  ["approval", ["Approvals", "결재"]],
  ["account", ["Accounts", "계정"]],
  ["password", ["Passwords", "비밀번호"]],
  ["outage", ["Outages", "장애"]],
  ["update", ["Updates", "업데이트"]],
  ["license", ["Qualifications", "자격"]],
  ["review", ["Appraisal", "평가"]],
  ["hiring", ["Recruiting", "충원"]],
  ["posting", ["Assignments", "발령"]],
  ["trip", ["Business trips", "출장"]],
  ["settlement", ["Settlement", "정산"]],
  ["energy", ["Energy", "에너지"]],
  ["waste", ["Waste", "폐기물"]],
  ["visitor", ["Visitors", "방문자"]],
  ["handover", ["Handover", "인계"]],
  ["record", ["Records", "기록"]],
];

export interface Topic {
  readonly id: string;
  readonly category: string;
  readonly kind: "news" | "doc" | "notice";
  /** Whose work it is about. */
  readonly families: readonly SampleJobFamily[];
  readonly title: SampleText;
  readonly summary: SampleText;
  readonly body: SampleText;
  readonly tags: readonly string[];
  /** The month it speaks of, from the one it is out in: what was done, or what is to come. */
  readonly month?: -1 | 1;
  /** What has to have happened in the month (and unit, or asset type) it speaks of. */
  readonly of?: "joined" | "mended";
  /** A picture's description; without one the topic has a file only. */
  readonly picture?: SampleText;
}
/** The one topic that is of an event: a stock count that is about to begin (`countRounds`). */
export const COUNT_TOPIC: Topic = {
  id: "stock-count",
  category: "NOTICE-STOCK",
  kind: "notice",
  families: ["logistics", "purchasing", "admin"],
  title: [
    "Stock count at {site} from {date}",
    "{site} 재고 실사 안내 ({date} 시작)",
  ],
  summary: [
    "The stock is counted at {site} from {date}.",
    "{date}부터 {site}의 재고를 실사합니다.",
  ],
  body: [
    "Post what was received and issued before the count begins. While a place is being counted, nothing is moved in or out of it. Differences are checked again before the stock is adjusted.",
    "실사를 시작하기 전에 입고와 출고를 모두 등록해 주세요. 세고 있는 자리에서는 물건을 옮기지 않습니다. 차이가 나면 다시 센 뒤에 재고를 조정합니다.",
  ],
  tags: ["stock", "count", "logistics", "record"],
};
const ADMIN = ["admin"] as const;
const REPAIR = ["maintenance"] as const;
const STORE = ["logistics", "purchasing"] as const;
const QUALITY = ["quality", "maintenance"] as const;
const FIELD = ["operations", "maintenance", "production"] as const;

export const TOPICS: readonly Topic[] = [
  // ── news
  {
    id: "unit-month",
    month: -1,
    category: "NEWS-ORG",
    kind: "news",
    families: [...FIELD, "logistics", "quality", "admin", "sales"],
    title: ["{org}: news of {month}", "{month} {org} 소식"],
    summary: [
      "What the unit did in the month and what comes next.",
      "{org}에서 한 달 동안 한 일과 앞으로의 계획을 전합니다.",
    ],
    body: [
      "Here is what the unit did in the month. What comes next is in the attached file. Tell the unit's office if something is missing.",
      "한 달 동안 한 일을 정리했습니다. 앞으로 할 일은 첨부 파일에 있습니다. 빠진 내용이 있으면 {unit} 담당에게 알려 주세요.",
    ],
    tags: ["report", "meeting", "people", "handover"],
    picture: ["{org}: people at work", "{org}의 근무 모습"],
  },
  {
    id: "site-tidy",
    month: -1,
    category: "NEWS-SITE",
    kind: "news",
    families: [...FIELD, "logistics"],
    title: ["{site}: tidied up in {month}", "{site} {month} 정리 정돈 활동"],
    summary: [
      "The walkways and the shelves were put in order.",
      "통로와 선반을 정리했습니다.",
    ],
    body: [
      "We cleared the walkways and put labels back on the shelves. Items with no owner are kept in one place for two weeks. After that they are thrown away.",
      "통로의 물건을 치우고 선반의 이름표를 다시 붙였습니다. 주인을 알 수 없는 물건은 2주 동안 한곳에 모아 둡니다. 그 뒤에는 폐기합니다.",
    ],
    tags: ["safety", "stock", "tidy", "waste", "environment"],
    picture: ["The shelves after tidying up", "정리를 마친 선반"],
  },
  {
    id: "better-work",
    month: -1,
    category: "NEWS-BETTER",
    kind: "news",
    families: [...FIELD, "quality", "logistics"],
    title: ["{org}: improvement of {month}", "{month} 개선 사례 — {org}"],
    summary: [
      "A small change that made the work easier.",
      "작은 변경으로 일하기 쉬워진 사례를 소개합니다.",
    ],
    body: [
      "The tools used together are now kept together, so there is less walking back and forth. Other units may do the same. Send your own cases to this board.",
      "함께 쓰는 공구를 한곳에 모아 오가는 일을 줄였습니다. 다른 {unit}에서도 해 볼 수 있습니다. 비슷한 사례가 있으면 이 게시판에 올려 주세요.",
    ],
    tags: ["quality", "better", "equipment", "tidy"],
    picture: ["The tool board after the change", "바꾼 뒤의 공구 걸이"],
  },
  {
    id: "newcomers",
    of: "joined",
    category: "NEWS-PEOPLE",
    kind: "news",
    families: ADMIN,
    title: ["{org}: new people in {month}", "{org}에 새로 온 구성원 ({month})"],
    summary: [
      "Say hello to those who are new in the unit.",
      "{org}에서 함께 일할 구성원을 소개합니다.",
    ],
    body: [
      "Please help them find their way around in the first weeks. Let them take the safety course first. Their contacts are in the staff list.",
      "처음 몇 주 동안 잘 적응하도록 도와주세요. 안전 교육부터 받을 수 있게 도와주세요. 연락처는 인원 목록에서 볼 수 있습니다.",
    ],
    tags: ["people", "newcomer", "posting"],
  },
  // ── notices
  {
    id: "roster",
    month: 1,
    category: "NOTICE-WORK",
    kind: "notice",
    families: [...FIELD, "logistics", "admin"],
    title: ["{org}: roster for {month}", "{org} {month} 근무 편성 안내"],
    summary: [
      "Check your shifts and tell us about changes.",
      "근무 시간을 확인하고 바꿀 것이 있으면 알려 주세요.",
    ],
    body: [
      "The roster is in the attached file. Ask for a change at least three days before the shift. The unit's {head} decides on changes.",
      "근무 편성표는 첨부 파일에 있습니다. 근무를 바꾸려면 사흘 전까지 신청해 주세요. 변경은 {head}이 정합니다.",
    ],
    tags: ["people", "roster", "leave", "handover"],
  },
  {
    id: "month-close",
    category: "NOTICE-WORK",
    kind: "notice",
    families: ["admin", "purchasing"],
    title: ["Closing the records of {month}", "{month} 업무 기록 마감 안내"],
    summary: [
      "Register what is missing before the month is closed.",
      "마감 전에 빠진 기록을 등록해 주세요.",
    ],
    body: [
      "Receipts, issues and expenses of the month are closed on the third working day of the next month. After that a correction needs an approval.",
      "이달의 입고 · 출고 · 집행 기록은 다음 달 3일째 근무일에 마감합니다. 마감한 뒤에 고치려면 승인이 필요합니다.",
    ],
    tags: ["buying", "stock", "settlement", "budget", "record", "due"],
  },
  {
    id: "weather",
    category: "NOTICE-SAFE",
    kind: "notice",
    families: [...FIELD, "quality", "admin"],
    title: [
      "Bad weather at {site} ({month})",
      "{site} 기상 악화 대비 안내 ({month})",
    ],
    summary: [
      "Tie down what is outside and check the drains.",
      "바깥에 둔 물건을 고정하고 배수로를 확인해 주세요.",
    ],
    body: [
      "Bring in or tie down what is kept outside. Check the drains and the doors before leaving. Work in high places stops when the wind is strong.",
      "바깥에 둔 물건은 안으로 옮기거나 묶어 주세요. 퇴근 전에 배수로와 출입문을 확인합니다. 바람이 강하면 높은 곳의 작업을 멈춥니다.",
    ],
    tags: ["safety", "check", "facility", "environment"],
  },
  {
    id: "safety-round",
    category: "NOTICE-SAFE",
    kind: "notice",
    families: [...QUALITY, "admin"],
    title: ["Safety round at {site}, {month}", "{site} {month} 안전 점검 안내"],
    summary: [
      "Walkways, extinguishers and protective gear are looked at.",
      "통로 · 소화기 · 보호구를 점검합니다.",
    ],
    body: [
      "The round looks at the walkways, the fire extinguishers and the protective gear. Each unit puts right what is found within a week and reports it.",
      "통로와 소화기, 보호구를 차례로 봅니다. 지적한 내용은 {unit}마다 일주일 안에 고치고 결과를 알려 주세요.",
    ],
    tags: ["safety", "check", "fire", "protection"],
  },
  {
    id: "system-work",
    category: "NOTICE-SYS",
    kind: "notice",
    families: ADMIN,
    title: [
      "The system is down for maintenance ({month})",
      "{month} 업무 시스템 점검 안내",
    ],
    summary: [
      "The system cannot be used while it is being maintained.",
      "점검하는 동안 업무 시스템을 쓸 수 없습니다.",
    ],
    body: [
      "Save your work and sign out before the maintenance begins. What was being written is not kept. Tell the system office if something looks wrong afterwards.",
      "점검을 시작하기 전에 작업을 저장하고 로그아웃해 주세요. 작성 중이던 내용은 남지 않습니다. 점검 뒤에 이상이 있으면 시스템 담당에게 알려 주세요.",
    ],
    tags: ["system", "check", "outage", "update"],
  },
  {
    id: "passwords",
    category: "NOTICE-SYS",
    kind: "notice",
    families: ADMIN,
    title: ["Change your password ({month})", "{month} 비밀번호 변경 안내"],
    summary: [
      "Passwords older than three months have to be changed.",
      "석 달이 지난 비밀번호는 바꿔야 합니다.",
    ],
    body: [
      "Do not use the same password as elsewhere. An account is locked after five wrong passwords in a row. The system office unlocks it.",
      "다른 곳에서 쓰는 비밀번호를 쓰지 마세요. 비밀번호를 다섯 번 연속으로 틀리면 계정이 잠깁니다. 잠긴 계정은 시스템 담당이 풀어 줍니다.",
    ],
    tags: ["system", "people", "security", "password", "account"],
  },
  {
    id: "leave-plan",
    month: 1,
    category: "NOTICE-HR",
    kind: "notice",
    families: ADMIN,
    title: ["Leave plans for {month}", "{month} 휴가 계획 제출 안내"],
    summary: [
      "Send your plans so that shifts can be covered.",
      "근무 공백이 없도록 휴가 계획을 미리 내 주세요.",
    ],
    body: [
      "Write down the days and who covers for you. The unit's {head} sees to it that not too many are away on the same day.",
      "휴가 날짜와 업무를 대신할 사람을 적어 주세요. 같은 날 자리를 비우는 사람이 많지 않도록 {head}이 조정합니다.",
    ],
    tags: ["people", "leave", "roster", "form"],
  },
  {
    id: "power-off",
    category: "NOTICE-FAC",
    kind: "notice",
    families: [...REPAIR, "admin"],
    title: [
      "Electrical work at {site} ({month})",
      "{site} 전기 설비 공사 안내 ({month})",
    ],
    summary: [
      "The power is off in part of the site during the work.",
      "공사하는 동안 일부 구역의 전기가 끊깁니다.",
    ],
    body: [
      "Turn off the equipment in the area before the work begins. The lights in the walkways stay on. The times of each area are in the attached file.",
      "공사 전에 해당 구역의 장비를 꺼 주세요. 통로의 조명은 켜 둡니다. 구역별 시간은 첨부 파일에 있습니다.",
    ],
    tags: ["safety", "equipment", "facility", "energy"],
  },
  // ── work documents
  {
    id: "daily-check",
    category: "DOC-EQUIP",
    kind: "doc",
    families: ["maintenance", "operations"],
    title: ["{asset}: daily check", "{asset} 일상 점검 절차"],
    summary: [
      "What to look at before it is used each day.",
      "매일 쓰기 전에 확인할 항목입니다.",
    ],
    body: [
      "Look for leaks, loose parts and warning lights before use. Write down what you see even when nothing is wrong. If in doubt, do not use it and call maintenance.",
      "사용 전에 새는 곳, 풀린 부품, 경고등을 확인합니다. 이상이 없어도 결과를 기록합니다. 판단이 어려우면 쓰지 말고 정비 담당에게 연락합니다.",
    ],
    tags: ["check", "maintenance", "equipment", "record", "prevention"],
    picture: ["Where to look on the {asset}", "{asset}의 점검 위치"],
  },
  {
    id: "failure-case",
    of: "mended",
    month: -1,
    category: "DOC-EQUIP",
    kind: "doc",
    families: REPAIR,
    title: ["{asset}: failures seen in {month}", "{asset} 고장 사례 ({month})"],
    summary: [
      "What failed, what was done, and what to watch.",
      "증상과 조치, 앞으로 살필 점을 정리했습니다.",
    ],
    body: [
      "Each case says what was noticed first, what the cause was and which part was changed. Look for the same signs at the next check.",
      "사례마다 처음 나타난 증상과 원인, 바꾼 부품을 적었습니다. 다음 점검 때 같은 증상이 있는지 확인해 주세요.",
    ],
    tags: ["maintenance", "check", "failure", "replacement", "equipment"],
    picture: ["The worn part", "마모된 부품"],
  },
  {
    id: "lubrication",
    category: "DOC-EQUIP",
    kind: "doc",
    families: REPAIR,
    title: ["{asset}: lubrication", "{asset} 윤활 관리 기준"],
    summary: [
      "Which oil goes where, and how often.",
      "부위별 윤활유와 주기를 정리했습니다.",
    ],
    body: [
      "Use only the oil named for the part. Wipe the fitting before filling and write down the amount. Used oil goes to the marked container.",
      "부위마다 정해진 윤활유만 씁니다. 주입하기 전에 주입구를 닦고 넣은 양을 기록합니다. 다 쓴 기름은 표시된 통에 버립니다.",
    ],
    tags: ["check", "maintenance", "lubrication", "waste", "prevention"],
  },
  {
    id: "handling",
    category: "DOC-STOCK",
    kind: "doc",
    families: STORE,
    title: ["{category}: storage and handling", "{category} 보관 · 취급 지침"],
    summary: [
      "How they are stored, moved and issued.",
      "보관하고 옮기고 내주는 방법입니다.",
    ],
    body: [
      "Keep them in their own places and issue the oldest first. Check the packing when they arrive. Damaged ones are set apart and reported the same day.",
      "정해진 자리에 두고 먼저 들어온 것부터 내줍니다. 들어올 때 포장 상태를 확인합니다. 손상된 것은 따로 두고 그날 알립니다.",
    ],
    tags: ["stock", "safety", "logistics", "receipt", "issue", "expiry"],
    picture: ["How they are put on the shelf", "선반에 두는 방법"],
  },
  {
    id: "criteria",
    category: "DOC-QUAL",
    kind: "doc",
    families: QUALITY,
    title: ["{category}: checks on receipt", "{category} 수입 검사 기준"],
    summary: [
      "What is measured, and what is not accepted.",
      "재는 항목과 받지 않는 기준입니다.",
    ],
    body: [
      "Count first, then look at the surface, then measure. What does not pass is marked and kept apart until it is decided what to do with it.",
      "수량, 겉모양, 치수 순서로 봅니다. 기준에 맞지 않는 것은 표시해 따로 두고 처리 방법을 정할 때까지 쓰지 않습니다.",
    ],
    tags: ["quality", "check", "criteria", "acceptance", "nonconformity"],
  },
  {
    id: "order-steps",
    category: "DOC-BUY",
    kind: "doc",
    families: ["purchasing", "logistics"],
    title: ["{category}: how to ask for them", "{category} {buy} 절차"],
    summary: [
      "From the request to the receipt, step by step.",
      "요청부터 입고까지의 순서입니다.",
    ],
    body: [
      "Look at the stock before you ask. Write what it is for and when it is needed. The order goes out after the request is approved.",
      "요청하기 전에 재고를 확인합니다. 쓰임새와 필요한 날짜를 적습니다. 요청이 승인되면 발주합니다.",
    ],
    tags: ["buying", "stock", "procedure", "order", "approval", "supplier"],
  },
  {
    id: "safe-site",
    category: "DOC-SAFE",
    kind: "doc",
    families: [...QUALITY, "admin"],
    title: ["Safety rules at {site}", "{site} 출입 · 작업 안전 수칙"],
    summary: [
      "What everyone at the site keeps to.",
      "현장에 들어오는 모든 사람이 지킬 내용입니다.",
    ],
    body: [
      "Wear the protective gear from the entrance on. Keep to the marked walkways. In an emergency leave by the nearest exit and meet at the gathering point.",
      "출입구부터 보호구를 착용합니다. 표시된 통로로만 다닙니다. 비상시에는 가까운 출구로 나가 집결지에 모입니다.",
    ],
    tags: ["safety", "protection", "visitor", "facility"],
    picture: ["The map of exits at {site}", "{site} 비상구 안내도"],
  },
  {
    id: "safe-lifting",
    category: "DOC-SAFE",
    kind: "doc",
    families: [...REPAIR, "logistics", "quality"],
    title: [
      "{asset}: lifting heavy parts safely",
      "{asset} 중량물 작업 안전 수칙",
    ],
    summary: [
      "Before lifting, while lifting and when setting down.",
      "들기 전, 옮기는 중, 내려놓을 때의 순서입니다.",
    ],
    body: [
      "Check the weight and the hook before lifting. No one stands under the load. One person gives the signals.",
      "들기 전에 무게와 고리를 확인합니다. 짐 아래에는 아무도 서지 않습니다. 신호는 한 사람이 보냅니다.",
    ],
    tags: ["safety", "lifting", "transport", "protection"],
    picture: ["Where to put the slings", "줄을 거는 위치"],
  },
  {
    id: "handover",
    category: "DOC-GUIDE",
    kind: "doc",
    families: [...FIELD, "logistics", "admin"],
    title: ["{org}: handing over work", "{org} 업무 인계 방법"],
    summary: [
      "What to pass on when a shift or a post changes.",
      "근무나 담당이 바뀔 때 전할 내용입니다.",
    ],
    body: [
      "Pass on what is not finished, what to watch and where the records are. Both sign the handover. What is urgent is said in person, not only written.",
      "끝나지 않은 일과 살필 점, 기록의 위치를 전합니다. 두 사람이 함께 확인합니다. 급한 일은 글로만 남기지 않고 직접 말합니다.",
    ],
    tags: ["people", "procedure", "handover", "record"],
  },
  {
    id: "record-keeping",
    category: "DOC-GUIDE",
    kind: "doc",
    families: ["quality", "admin", "operations"],
    title: ["{org}: keeping records", "{org} 기록 작성 · 보관 지침"],
    summary: [
      "What is written down, by whom and for how long.",
      "무엇을 누가 적고 얼마나 보관하는지 정했습니다.",
    ],
    body: [
      "Write the record on the day of the work. Do not erase a mistake: write the correction beside it. Records are kept in the system, not on paper.",
      "작업한 날에 기록합니다. 잘못 적었으면 지우지 말고 고친 내용을 덧붙입니다. 기록은 종이가 아니라 시스템에 보관합니다.",
    ],
    tags: ["quality", "system", "record", "procedure", "report"],
  },
  {
    id: "trip-form",
    category: "DOC-FORM",
    kind: "doc",
    families: ADMIN,
    title: [
      "{org}: forms for trips and settlement",
      "{org} 출장 신청 · 정산 서식",
    ],
    summary: [
      "The forms to fill in before and after a trip.",
      "출장 전과 후에 쓰는 서식입니다.",
    ],
    body: [
      "Send the request before you leave and the settlement within five days of coming back. Attach every receipt. Without one the amount cannot be paid.",
      "출발 전에 신청서를 내고 돌아온 뒤 닷새 안에 정산서를 냅니다. 영수증을 모두 붙입니다. 영수증이 없는 금액은 지급하지 않습니다.",
    ],
    tags: ["people", "form", "trip", "settlement", "budget"],
  },
  {
    id: "check-form",
    category: "DOC-FORM",
    kind: "doc",
    families: ["quality", "maintenance", "operations"],
    title: ["{asset}: check sheet", "{asset} 점검표 서식"],
    summary: ["One sheet for each check.", "점검할 때마다 한 장씩 씁니다."],
    body: [
      "Fill in every line, also those with nothing to report. Write the readings as numbers. The finished sheet is attached to the check record.",
      "이상이 없는 항목도 모두 적습니다. 계측값은 숫자로 씁니다. 다 쓴 점검표는 점검 기록에 첨부합니다.",
    ],
    tags: ["check", "form", "measuring", "record"],
  },
  // ── training
  {
    id: "job-course",
    category: "EDU-JOB",
    kind: "doc",
    families: ["maintenance", "operations", "quality"],
    title: ["{asset}: basic course", "{asset} 기초 교육 자료"],
    summary: [
      "How it is built and how it is handled.",
      "구조와 다루는 법을 설명합니다.",
    ],
    body: [
      "The course has three parts: how it is built, how it is handled and what to do when something is wrong. Those who pass the test may work on it with a guide.",
      "구조, 다루는 법, 이상이 생겼을 때의 조치로 나뉩니다. 시험을 통과하면 지도하는 사람과 함께 작업할 수 있습니다.",
    ],
    tags: ["training", "equipment", "license", "maintenance"],
    picture: ["The main parts of the {asset}", "{asset}의 주요 구성"],
  },
  {
    id: "safety-course",
    category: "EDU-SAFE",
    kind: "doc",
    families: ["quality", "maintenance", "admin"],
    title: ["Safety training of {month}", "{month} 안전 교육 자료"],
    summary: [
      "This month's topic and a short quiz.",
      "이달의 주제와 확인 문제입니다.",
    ],
    body: [
      "Every unit goes through the material together and signs the list. The quiz has five questions. Send the results to the safety office.",
      "{unit}마다 함께 읽고 참석자 명단에 서명합니다. 확인 문제는 다섯 개입니다. 결과는 안전 담당에게 보내 주세요.",
    ],
    tags: ["safety", "training", "first-aid", "fire", "protection"],
  },
  {
    id: "first-weeks",
    category: "EDU-NEW",
    kind: "doc",
    families: ADMIN,
    title: ["{org}: the first weeks", "{org} 새 구성원 안내서"],
    summary: [
      "Where things are and whom to ask.",
      "시설의 위치와 물어볼 사람을 정리했습니다.",
    ],
    body: [
      "Begin with the safety course. Your account is made on the first day. Whoever guides you answers questions about the work.",
      "안전 교육부터 받습니다. 계정은 첫날 만들어 드립니다. 업무에 대한 질문은 지도하는 사람에게 하면 됩니다.",
    ],
    tags: ["people", "training", "newcomer", "account"],
  },
  {
    id: "system-course",
    category: "EDU-SYS",
    kind: "doc",
    families: ["admin", "logistics", "purchasing"],
    title: ["{org}: using the system", "{org} 업무 시스템 사용 교육 자료"],
    summary: [
      "From signing in to finding a record.",
      "로그인부터 기록 찾기까지 설명합니다.",
    ],
    body: [
      "The pictures follow the order of the work. Try it with the practice data first. What you see depends on your role.",
      "일하는 순서대로 화면을 설명합니다. 먼저 연습용 자료로 해 보세요. 역할에 따라 보이는 화면이 다릅니다.",
    ],
    tags: ["system", "training", "account", "approval"],
    picture: ["The first screen after signing in", "로그인한 뒤의 첫 화면"],
  },
  // ── questions
  {
    id: "faq-system",
    month: -1,
    category: "FAQ-SYS",
    kind: "doc",
    families: ADMIN,
    title: [
      "Questions about the system ({month})",
      "시스템 사용 질문 모음 ({month})",
    ],
    summary: [
      "What was asked most in the month.",
      "한 달 동안 많이 받은 질문을 모았습니다.",
    ],
    body: [
      "If you cannot sign in, first look whether the account is locked. If a menu is missing, ask your unit's {head} for the role. A change of role is seen after signing in again.",
      "로그인할 수 없으면 계정이 잠겼는지 먼저 확인합니다. 메뉴가 보이지 않으면 {head}에게 역할을 요청합니다. 바뀐 역할은 다시 로그인하면 적용됩니다.",
    ],
    tags: ["system", "account", "password", "security"],
  },
  {
    id: "faq-work",
    month: -1,
    category: "FAQ-WORK",
    kind: "doc",
    families: ["purchasing", "logistics", "admin"],
    title: [
      "Questions about requests ({month})",
      "요청 · 결재 질문 모음 ({month})",
    ],
    summary: [
      "How to ask, and what happens next.",
      "요청하는 방법과 처리 순서를 모았습니다.",
    ],
    body: [
      "A request that was turned down can be corrected and sent again. If the head is away, the next one above decides. Where a request stands is seen in the list of requests.",
      "반려된 요청은 고쳐서 다시 올릴 수 있습니다. {head}이 자리를 비우면 그 위의 상급자가 결정합니다. 진행 상태는 요청 목록에서 볼 수 있습니다.",
    ],
    tags: ["buying", "system", "approval", "procedure"],
  },
  // ── results
  {
    id: "month-results",
    month: -1,
    category: "REPORT-MONTH",
    kind: "doc",
    families: [...FIELD, "logistics", "quality", "sales", "admin"],
    title: ["{org}: results of {month}", "{org} {month} 업무 실적"],
    summary: [
      "The month in figures, by unit.",
      "한 달의 실적을 표로 정리했습니다.",
    ],
    body: [
      "The figures are taken from the records of the system. What differs from the plan is explained in the last section of the attached file.",
      "수치는 시스템의 기록에서 뽑았습니다. 계획과 다른 부분은 첨부 파일의 마지막 절에 설명했습니다.",
    ],
    tags: ["quality", "report", "budget", "meeting"],
    picture: ["The month in a chart", "월간 실적 차트"],
  },
];

/**
 * What is said under which: `wide` = a notice for everyone (no unit or site in its title), `kept` = a
 * document in use (no month in it), `month` = a document of one month, `idea` = something others may
 * do too, `new` = about people who came.
 */
export type Trait =
  Topic["kind"] | "wide" | "own" | "kept" | "month" | "idea" | "new" | "deed";
export const traitsOf = ({ id, kind, title }: Topic): readonly Trait[] => {
  const has = (key: string) => title[0].includes(`{${key}}`);
  if (kind === "notice")
    return [kind, has("org") || has("site") ? "own" : "wide"];
  if (kind === "doc") return [kind, has("month") ? "month" : "kept"];
  if (id === "newcomers") return [kind, "new"];
  return [kind, "deed", ...(id === "unit-month" ? [] : (["idea"] as const))];
};
/** What is asked, and what the author answers. */
export const ASKED: readonly (readonly [
  under: Trait,
  question: SampleText,
  answer: SampleText,
])[] = [
  [
    "deed",
    ["May I share this in our unit?", "저희 {unit}에도 공유해도 될까요?"],
    ["Of course, please do.", "네, 공유하셔도 됩니다."],
  ],
  [
    "deed",
    [
      "Who should I ask about the details?",
      "자세한 내용은 누구에게 물어보면 되나요?",
    ],
    ["Ask me, I will help.", "저에게 연락 주시면 안내하겠습니다."],
  ],
  [
    "deed",
    ["Will there be more news on this?", "다음 소식도 올라오나요?"],
    ["Yes, on this board.", "네, 이 게시판에 이어서 올리겠습니다."],
  ],
  [
    "new",
    ["Where do they sit?", "자리는 어디인가요?"],
    ["Next to their unit's {head}.", "{head} 가까운 자리입니다."],
  ],
  [
    "wide",
    ["Does this apply to every unit?", "모든 {unit}에 해당하나요?"],
    ["Yes, to every unit.", "네, 모두 해당합니다."],
  ],
  [
    "notice",
    ["What if I am on a trip then?", "그때 출장 중이면 어떻게 하나요?"],
    [
      "Tell your unit's {head} before you leave.",
      "출발 전에 {head}에게 알려 주시면 됩니다.",
    ],
  ],
  [
    "notice",
    [
      "Whom do I tell if I cannot keep to it?",
      "지키기 어려우면 누구에게 알리나요?",
    ],
    ["Tell me before the day.", "그 전에 저에게 알려 주세요."],
  ],
  [
    "notice",
    ["Will it be the same next time?", "다음에도 같은 방식인가요?"],
    ["We will tell you if it changes.", "바뀌면 다시 안내하겠습니다."],
  ],
  [
    "kept",
    ["Is this the newest version?", "이 문서가 최신판인가요?"],
    ["Yes, this one is in use.", "네, 지금 쓰는 판입니다."],
  ],
  [
    "kept",
    ["May I print it and hang it up?", "출력해서 현장에 붙여도 되나요?"],
    [
      "Yes. Replace it when the document changes.",
      "네. 문서가 바뀌면 새것으로 바꿔 주세요.",
    ],
  ],
  [
    "kept",
    ["How often is it revised?", "개정은 얼마나 자주 하나요?"],
    ["Once a year, or when needed.", "해마다 한 번, 필요하면 그때 고칩니다."],
  ],
  [
    "month",
    ["Will next month's be here too?", "다음 달 자료도 여기에 올라오나요?"],
    ["Yes, on this board.", "네, 이 게시판에 올리겠습니다."],
  ],
  [
    "month",
    ["May I show it at our meeting?", "저희 회의에서 써도 될까요?"],
    ["Yes, please do.", "네, 쓰셔도 됩니다."],
  ],
  [
    "doc",
    ["Whom do I tell about a mistake?", "틀린 내용은 누구에게 알리나요?"],
    [
      "Leave it here and I will correct it.",
      "여기에 남겨 주시면 고치겠습니다.",
    ],
  ],
];
/** What needs no answer. */
export const REMARKS: readonly (readonly [under: Trait, text: SampleText])[] = [
  ["deed", ["Good to hear.", "좋은 소식이네요."]],
  ["news", ["Thank you for the news.", "소식 감사합니다."]],
  ["deed", ["Well done, everyone.", "모두 수고하셨습니다."]],
  ["idea", ["We will do the same.", "저희도 해 보겠습니다."]],
  ["new", ["Welcome!", "반갑습니다."]],
  ["new", ["Glad to have you with us.", "함께 일하게 되어 기쁩니다."]],
  ["notice", ["Understood.", "확인했습니다."]],
  ["wide", ["I have told our unit.", "{unit}에 전달했습니다."]],
  [
    "notice",
    ["Thank you for telling us early.", "미리 알려 주셔서 감사합니다."],
  ],
  ["notice", ["We will be ready.", "준비하겠습니다."]],
  ["doc", ["This helped, thank you.", "도움이 됐습니다. 감사합니다."]],
  ["month", ["Read it well.", "잘 읽었습니다."]],
  [
    "month",
    ["I will pass it on in our unit.", "저희 {unit}에 공유하겠습니다."],
  ],
  [
    "kept",
    ["The order is easy to follow.", "순서대로 되어 있어 보기 쉽습니다."],
  ],
  ["kept", ["I will use it from today.", "오늘부터 이대로 하겠습니다."]],
  [
    "kept",
    ["A picture or two more would help.", "그림이 더 있으면 좋겠습니다."],
  ],
];
/** Taken off the board: it was not about this content. */
export const MISPLACED: readonly SampleText[] = [
  [
    "Sorry, this belongs under another post.",
    "다른 글에 남길 댓글을 잘못 올렸습니다.",
  ],
  [
    "Posted twice, please remove this one.",
    "두 번 올라갔습니다. 이 댓글은 지워 주세요.",
  ],
];
export const CHANGES: readonly SampleText[] = [
  ["Say from which day it applies", "적용하는 날짜를 넣어 주세요"],
  ["The title should say what it is about", "제목에 대상을 밝혀 주세요"],
  ["Add whom to contact", "문의할 담당을 적어 주세요"],
  [
    "Explain the terms for newcomers",
    "처음 보는 사람도 알 수 있게 용어를 풀어 주세요",
  ],
];
/** Of a content that has a file. */
export const OLD_FILE: SampleText = [
  "The attached file is an old one",
  "첨부 파일이 이전 판입니다",
];
export const APPROVED: readonly SampleText[] = [
  ["No objection", "이상 없음"],
  ["Corrected as asked", "수정한 내용 확인함"],
];

// ── common codes ────────────────────────────────────────────────────────────
interface CodeGroup {
  readonly code: string;
  readonly name: SampleText;
  readonly description: SampleText;
  /** No longer in use: the last ones. */
  readonly closed?: number;
  readonly values: readonly SampleText[];
}
/** In this order, until the size's rows are used up. */
export const CODE_GROUPS: readonly CodeGroup[] = [
  {
    code: "UNIT",
    name: ["Units of measure", "수량 단위"],
    description: ["How a quantity is counted", "수량을 세는 단위"],
    values: [
      ["Each", "개"],
      ["Kilogram", "킬로그램"],
      ["Liter", "리터"],
      ["Meter", "미터"],
      ["Set", "세트"],
      ["Box", "상자"],
    ],
  },
  {
    code: "LEAVE",
    name: ["Types of leave", "휴가 종류"],
    description: ["Why someone is away", "자리를 비우는 사유"],
    closed: 1,
    values: [
      ["Annual leave", "연차"],
      ["Half day", "반차"],
      ["Sick leave", "병가"],
      ["Family event", "경조사"],
      ["Public duty", "공가"],
      ["Summer leave", "하계 휴가"],
    ],
  },
  {
    code: "SECRECY",
    name: ["Document classes", "문서 보안 등급"],
    description: ["Who may read a document", "문서를 볼 수 있는 범위"],
    values: [
      ["Open to all", "전체 공개"],
      ["Inside only", "내부용"],
      ["Restricted", "제한"],
      ["Confidential", "대외비"],
    ],
  },
  {
    code: "KEEP",
    name: ["Retention periods", "문서 보존 기간"],
    description: ["How long a record is kept", "기록을 보관하는 기간"],
    values: [
      ["1 year", "1년"],
      ["3 years", "3년"],
      ["5 years", "5년"],
      ["10 years", "10년"],
      ["Permanent", "영구"],
    ],
  },
  {
    code: "URGENCY",
    name: ["Urgency", "긴급도"],
    description: ["How soon it has to be dealt with", "처리를 서두르는 정도"],
    values: [
      ["Within the day", "당일"],
      ["Within three days", "3일 이내"],
      ["Within a week", "1주 이내"],
      ["At the next check", "다음 점검 때"],
    ],
  },
  {
    code: "PAY",
    name: ["Payment methods", "지급 방법"],
    description: ["How an amount is paid", "대금을 치르는 방법"],
    closed: 1,
    values: [
      ["Bank transfer", "계좌 이체"],
      ["Card", "카드"],
      ["Direct debit", "자동 이체"],
      ["Cash", "현금"],
      ["Check", "수표"],
    ],
  },
  {
    code: "CURRENCY",
    name: ["Currencies", "통화"],
    description: ["The currency of a price", "금액의 통화"],
    values: [
      ["Korean won", "대한민국 원"],
      ["US dollar", "미국 달러"],
      ["Euro", "유로"],
      ["Japanese yen", "일본 엔"],
    ],
  },
  {
    code: "TRIP",
    name: ["Types of trip", "출장 구분"],
    description: ["How far a trip goes", "출장의 범위"],
    values: [
      ["Same day", "당일"],
      ["With a stay", "숙박"],
      ["Long stay", "장기"],
      ["Abroad", "해외"],
    ],
  },
  {
    code: "SHIFT",
    name: ["Shift times", "근무 시간대"],
    description: ["When someone works", "근무하는 시간대"],
    values: [
      ["Day", "주간"],
      ["Evening", "저녁"],
      ["Night", "야간"],
      ["Standby", "대기"],
    ],
  },
  {
    code: "PACK",
    name: ["Packing", "포장 형태"],
    description: ["How goods are packed", "물품을 포장한 형태"],
    values: [
      ["Carton", "종이 상자"],
      ["Pallet", "팔레트"],
      ["Crate", "나무 상자"],
      ["Drum", "드럼"],
      ["Bag", "자루"],
    ],
  },
  {
    code: "STORE",
    name: ["Storage conditions", "보관 조건"],
    description: ["What a place has to keep to", "보관하는 자리의 조건"],
    values: [
      ["Room temperature", "상온"],
      ["Cool", "저온"],
      ["Dry", "건조"],
      ["Away from fire", "화기 엄금"],
      ["Locked", "잠금 보관"],
    ],
  },
  {
    code: "CARRY",
    name: ["Means of transport", "운송 수단"],
    description: ["What goods are carried by", "물품을 나르는 수단"],
    values: [
      ["Truck", "화물차"],
      ["Rail", "철도"],
      ["Sea", "해상"],
      ["Air", "항공"],
      ["Courier", "택배"],
    ],
  },
  {
    code: "REPORT",
    name: ["Reporting intervals", "보고 주기"],
    description: ["How often a report is made", "보고하는 간격"],
    values: [
      ["Daily", "매일"],
      ["Weekly", "매주"],
      ["Monthly", "매월"],
      ["Quarterly", "분기"],
      ["Yearly", "매년"],
    ],
  },
  {
    code: "HAZARD",
    name: ["Types of hazard", "위험 요인"],
    description: ["What a safety check looks for", "안전 점검에서 살피는 요인"],
    values: [
      ["Fall", "추락"],
      ["Caught in a machine", "끼임"],
      ["Struck by an object", "낙하물"],
      ["Slip", "미끄러짐"],
      ["Electric shock", "감전"],
      ["Fire", "화재"],
    ],
  },
  {
    code: "GEAR",
    name: ["Protective gear", "보호구"],
    description: ["What is worn at work", "작업할 때 착용하는 장비"],
    values: [
      ["Helmet", "안전모"],
      ["Safety shoes", "안전화"],
      ["Goggles", "보안경"],
      ["Gloves", "장갑"],
      ["Ear protection", "귀마개"],
      ["Harness", "안전대"],
    ],
  },
  {
    code: "WASTE",
    name: ["Types of waste", "폐기물 구분"],
    description: ["How waste is separated", "폐기물을 나누는 기준"],
    values: [
      ["General", "일반"],
      ["Metal", "금속"],
      ["Used oil", "폐유"],
      ["Chemicals", "화학 물질"],
      ["Electronics", "전자 제품"],
    ],
  },
  {
    code: "COURSE",
    name: ["Ways of training", "교육 방식"],
    description: ["How a course is held", "교육을 진행하는 방식"],
    values: [
      ["Classroom", "집합 교육"],
      ["Online", "온라인"],
      ["On the job", "현장 실습"],
      ["Outside", "외부 위탁"],
    ],
  },
  {
    code: "MEETING",
    name: ["Types of meeting", "회의 구분"],
    description: ["What a meeting is for", "회의의 성격"],
    values: [
      ["Weekly meeting", "주간 회의"],
      ["Monthly meeting", "월간 회의"],
      ["Review", "검토 회의"],
      ["Emergency", "긴급 회의"],
    ],
  },
  {
    code: "OUTAGE",
    name: ["Types of outage", "장애 구분"],
    description: ["What does not work", "동작하지 않는 대상"],
    values: [
      ["Network", "네트워크"],
      ["Sign-in", "로그인"],
      ["Printing", "출력"],
      ["Data", "데이터"],
      ["Speed", "속도"],
    ],
  },
  {
    code: "VISIT",
    name: ["Purposes of visit", "방문 목적"],
    description: ["Why an outsider comes", "외부인이 방문하는 목적"],
    closed: 1,
    values: [
      ["Delivery", "납품"],
      ["Meeting", "회의"],
      ["Work", "작업"],
      ["Inspection", "점검"],
      ["Study visit", "견학"],
    ],
  },
  {
    code: "CONTACT",
    name: ["Ways of contact", "연락 수단"],
    description: ["How someone is reached", "연락하는 방법"],
    closed: 1,
    values: [
      ["Phone", "전화"],
      ["Email", "이메일"],
      ["Messenger", "메신저"],
      ["In person", "대면"],
      ["Fax", "팩스"],
    ],
  },
  {
    code: "DAMAGE",
    name: ["Types of damage", "손상 유형"],
    description: ["What is seen on a damaged item", "손상된 물품의 상태"],
    values: [
      ["Scratch", "긁힘"],
      ["Dent", "찌그러짐"],
      ["Crack", "균열"],
      ["Rust", "부식"],
      ["Wet", "젖음"],
      ["Missing part", "부속 누락"],
    ],
  },
];
