# ssot-hierarchy.md — 사건 · 실측 기록 (Why)

> [ssot-hierarchy.md](../../../../rules/ssot-hierarchy.md) 의 규칙 항목에서 옮긴 이유 · 경위 (2026-12-15, 상시 로드 rule 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙의 첫머리다. 규칙을 바꾸거나 예외를 판단할 때 읽는다. 2026-12-23 부터 D2 의 정본 순서 · 게이트 문장과 D3 의 값 정본 · 상태 우선순위 문장은 [ssot-hierarchy-d2-d3.md](../../../../rules/ssot-hierarchy-d2-d3.md) 에 있다 (경로별 로드).

## D1 (DOM/접근성)

- 「**빌더 chrome 예외 — 수동 ARIA 허용 (사용자 결정 2026-11-10)**: 빌더 패널 · 메뉴 등 chrome 은 RAC 컴포넌트가 렌더 비용을 키우는 곳에서 ARIA 속성을 직접 적을 수 있다 …」 — **Why**: RAC `DisclosurePanel` 은 닫혀도 내용을 DOM 에 숨겨 두는데, 패널 `Section` 은 닫힌 구획의 내용을 렌더하지 않는다 — 구획이 많은 Design · Navigator 패널이 무거워져 처음부터 RAC 를 쓰지 않았다. 빌더 chrome 은 ADR-305 로 사용자 컴포넌트와 분리돼 있어 이 예외가 사용자 문서에 닿지 않는다.

## D2 (Props/API)

- 「**S2 `@react-spectrum/s2` 1.8.2** (버전 고정 = `apps/builder/package.json` 의 설치 버전 — 올릴 때는 이 줄과 oracle fixture … 를 같이 고친다」 — 2026-11-05 1.8.1 → 1.8.2: 패키지 차이는 `style-macro.ts` 의 JSON import 형식과 빌드 클래스 접미사뿐이라 D2 타입 · D3 값 변화 없음
- 「**게이트 (2026-10-14)**: `apps/builder/src/builder/catalogRuntime/__tests__/d2S2Alignment.static.test.ts` 가 설치된 S2 의 TypeScript 타입 (상속한 RAC prop 포함) 과 모든 binding 의 보이는 `accepts` 키 · `options` 값을 대조한다 …」 — **Why**: 「S2 1.8.0 정본」 (당시 판) 결정 뒤 전수 대조가 없어 Tooltip 의 배치 prop 5 (S2 는 TooltipTrigger 소유) · TooltipTrigger `closeDelay` (S2 가 뺌) · TableView `allowsSorting` (S2 는 Column 단위 — DOM 이 버리던 죽은 칸) · field 12종 `labelAlign: center` (S2 `start · end`) 가 남아 있었다.
- 「**정본 순서 (2026-10-09 사용자 결정 — 「S2 1.8.0 고정 우선」 …)**: prop 이름 · 값은 위에서부터 처음 답하는 곳을 따른다.」 · 「S2 의 스타일은 쓰지 않는다 — 시각 값은 D3 (catalog) 가 정본이다.」 — **Why**: RAC 는 headless 라 테마를 바꿀 수 있어 채택했고 (D1), prop 개념은 Spectrum 이 앞서 따랐다. 기준이 "RSP" 로만 적혀 v3 · S2 이름이 섞였다 (Meter `warning` · `critical` = v3, Checkbox `variant` ≠ S2 · v3 `isEmphasized` — 2026-10-09 전수 조사).
