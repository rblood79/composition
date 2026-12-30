/**
 * ADR-355 — the defense world: a made-up air wing with two made-up aircraft types. Every name,
 * part number, life limit and base is invented; operations are training, checks and ferry only.
 */
import { option } from "../fields";
import type { SampleContent } from "./content";

export const DEFENSE: SampleContent = {
  names: {
    "§orgs": ["Units", "부대"],
    "§orgs.code": ["Unit code", "부대 코드"],
    "§orgs.parent": ["Parent unit", "상위 부대"],
    "§orgs.head": ["Commander", "지휘관"],
    "§people": ["Personnel", "인원"],
    "§people.id": ["Service no.", "군번"],
    "§people.org": ["Unit", "소속 부대"],
    "§people.manager": ["Superior", "직속 상관"],
    "§people.grade": ["Rank", "계급"],
    "§people.qualification": ["Qualified type", "자격 기종"],
    "§people.hiredOn": ["Joined on", "임관 · 임용일"],
    "§people.leftOn": ["Discharged on", "전역일"],
    "§people.operatingHours": ["Flight hours", "누적 비행 시간"],
    "§people.jobFamily=operations": ["Aircrew", "조종"],
    "§people.status=active": ["Active duty", "현역"],
    "§people.status=retired": ["Discharged", "전역"],
    "§items": ["Parts catalog", "품목"],
    "§items.model": ["Aircraft type", "적용 기종"],
    "§items.kind=product": ["Aircraft", "기체"],
    "§assets": ["Aircraft", "항공기"],
    "§assets.code": ["Tail no.", "기체 번호"],
    "§assets.kind": ["Aircraft type", "기종 구분"],
    "§assets.root": ["Airframe", "기체 개체"],
    "§assets.location": ["Parked at", "지금 위치"],
    "§assets.hours": ["Total flight hours", "누적 비행 시간"],
    "§assets.uses": ["Total sorties", "누적 출격 횟수"],
    "§assets.initialUses": ["Sorties at acceptance", "인수 때 출격 횟수"],
    "§components": ["Installed components", "구성 개체"],
    "§components.kind=asset": ["Airframe", "기체"],
    "§components.hours": ["Flight hours used", "사용 시간"],
    "§locations.kind=site": ["Base", "기지"],
  },
  options: {
    orgKinds: [
      option("headquarters", ["Wing headquarters", "비행단 본부"]),
      option("flying", ["Flying unit", "비행 부대"]),
      option("maintenance", ["Maintenance unit", "정비 부대"]),
      option("support", ["Support unit", "지원 부대"]),
    ],
    grades: [
      option("g1", ["Airman", "병장"]),
      option("g2", ["Sergeant", "중사"]),
      option("g3", ["Lieutenant", "중위"]),
      option("g4", ["Captain", "대위"]),
      option("g5", ["Major", "소령"]),
      option("g6", ["Colonel", "대령"]),
    ],
    qualifications: [
      option("fighter", ["Fighter SF-7", "전투기 SF-7"]),
      option("helicopter", ["Helicopter RH-3", "헬기 RH-3"]),
      option("inspector", ["Inspector", "검사관"]),
    ],
    itemModels: [
      option("fighter", ["SF-7 fighter", "SF-7 전투기"]),
      option("helicopter", ["RH-3 helicopter", "RH-3 헬기"]),
      option("common", ["All types", "공용"]),
    ],
    itemSystems: [
      option("airframe", ["Airframe", "기체 구조"], { color: "gray" }),
      option("landingGear", ["Landing gear", "착륙 장치"], { color: "brown" }),
      option("hydraulics", ["Hydraulics", "유압"], { color: "blue" }),
      option("avionics", ["Avionics", "전자 장비"], { color: "purple" }),
      option("engine", ["Engine", "엔진"], { color: "red" }),
      option("rotor", ["Rotor and drive", "로터 · 동력 전달"], {
        color: "green",
      }),
      option("general", ["General supplies", "일반 보급품"], {
        color: "silver",
      }),
    ],
    assetKinds: [
      option("fighter", ["Fighter (fixed wing)", "전투기 (고정익)"]),
      option("helicopter", ["Helicopter (rotary wing)", "헬기 (회전익)"]),
    ],
    partnerIndustries: [
      option("aero", ["Aerospace parts", "항공 부품"]),
      option("electronics", ["Electronics", "전자 장비"]),
      option("materials", ["Metals and materials", "금속 · 소재"]),
      option("supplies", ["General supplies", "일반 보급"]),
      option("transport", ["Transport", "운송"]),
    ],
  },
};
