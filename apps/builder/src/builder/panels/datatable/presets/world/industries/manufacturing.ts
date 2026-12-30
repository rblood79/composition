/**
 * ADR-355 — the manufacturing world: a made-up maker of drives and pumps. Every company, product,
 * machine and number is invented.
 */
import { option } from "../fields";
import type { SampleContent } from "./content";

export const MANUFACTURING: SampleContent = {
  names: {
    "§orgs": ["Departments", "조직"],
    "§people": ["Employees", "직원"],
    "§people.qualification": ["Machine license", "설비 자격"],
    "§people.operatingHours": ["Machine hours", "누적 가동 시간"],
    "§people.jobFamily=operations": ["Machine operation", "설비 운전"],
    "§people.jobFamily=maintenance": ["Plant maintenance", "설비 보전"],
    "§assets": ["Equipment", "설비"],
    "§assets.code": ["Equipment no.", "설비 번호"],
    "§assets.kind": ["Equipment type", "설비 종류"],
    "§assets.root": ["Machine body", "본체 개체"],
    "§assets.hours": ["Total running hours", "누적 가동 시간"],
    "§assets.uses": ["Total starts", "누적 기동 횟수"],
    "§assets.initialUses": ["Starts at acceptance", "인수 때 기동 횟수"],
    "§assets.status=available": ["Ready to run", "가동 가능"],
    "§components": ["Equipment components", "설비 구성 개체"],
    "§components.kind=asset": ["Machine body", "설비 본체"],
    "§locations.kind=site": ["Plant", "공장"],
    "§locations.kind=zone": ["Line or zone", "라인 · 구역"],
    "§locations.kind=spot": ["Station", "공정 자리"],
  },
  options: {
    orgKinds: [
      option("headquarters", ["Head office", "본사"]),
      option("plant", ["Plant organization", "공장 조직"]),
      option("maintenance", ["Maintenance", "보전 조직"]),
      option("support", ["Support", "지원 조직"]),
    ],
    grades: [
      option("g1", ["Operator", "사원"]),
      option("g2", ["Senior operator", "주임"]),
      option("g3", ["Assistant manager", "대리"]),
      option("g4", ["Manager", "과장"]),
      option("g5", ["General manager", "부장"]),
      option("g6", ["Executive", "임원"]),
    ],
    qualifications: [
      option("machining", ["Machining center", "머시닝 센터"]),
      option("press", ["Press", "프레스"]),
      option("robot", ["Assembly robot", "조립 로봇"]),
      option("inspector", ["Equipment inspector", "설비 점검"]),
    ],
    itemModels: [
      option("machining", ["MC-500 machining center", "MC-500 머시닝 센터"]),
      option("press", ["PR-200 press", "PR-200 프레스"]),
      option("robot", ["AR-60 assembly robot", "AR-60 조립 로봇"]),
      option("reducer", ["RD series reducer", "RD 감속기"]),
      option("pump", ["GP series pump", "GP 펌프"]),
      option("actuator", ["LA series actuator", "LA 구동기"]),
      option("common", ["All models", "공용"]),
    ],
    itemSystems: [
      option("body", ["Body and frame", "본체 · 프레임"], { color: "gray" }),
      option("spindle", ["Spindle", "주축"], { color: "red" }),
      option("drive", ["Drive", "구동"], { color: "blue" }),
      option("hydraulics", ["Hydraulics", "유압"], { color: "cyan" }),
      option("control", ["Control", "제어"], { color: "purple" }),
      option("product", ["Product structure", "제품 구성"], { color: "green" }),
      option("general", ["General materials", "일반 자재"], {
        color: "silver",
      }),
    ],
    assetKinds: [
      option("machining", ["Machining center", "머시닝 센터"]),
      option("press", ["Press", "프레스"]),
      option("robot", ["Assembly robot", "조립 로봇"]),
    ],
    partnerIndustries: [
      option("metal", ["Metal processing", "금속 가공"]),
      option("electronics", ["Electric and electronic", "전기 · 전자"]),
      option("chemicals", ["Oils and chemicals", "유지 · 화학"]),
      option("machinery", ["Machinery", "산업 기계"]),
      option("automation", ["Automation", "자동화"]),
      option("transport", ["Transport", "운송"]),
    ],
  },
};
