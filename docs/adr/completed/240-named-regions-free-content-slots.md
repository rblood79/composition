# ADR-240: 이름 영역 · 자유 내용 slot — Card · Dialog · Popover · Tooltip instance 의 영역 채우기

> **현행 구현** 원본과 인스턴스는 [문서 항목](../../../packages/shared/src/catalog/document/types.ts)으로 표현한다. [인스턴스별 재정의](../../../packages/shared/src/catalog/commands/instanceOverrides.ts)와 [원본 해석](../../../packages/shared/src/catalog/resolution/resolver.ts), [Local 페이지의 원본 위치](279-component-origin-on-local-page.md)를 기준으로 읽는다. 아래 기록의 경로와 수치는 결정 당시 기준이다.

## Status

Implemented — 2026-09-24 (worktree `adr-240` Phase 0~~3 / G0~~G4 같은 날 종결 · main merge `a0ecd2004` — [실행 기록](../design/240-named-regions-free-content-slots-breakdown.md#5-실행-기록)) · Accepted — 2026-09-24 (사용자 지시 "240 Accepted 승격", Codex 리뷰 판독 1 + 수리 검증 1 종결 후 · worktree `adr-240`) · Proposed — 2026-09-24

G3 는 사용자 판정으로 닫았다 (2026-09-24): 1차 A/B (240 전 빌드 대조, Card 50 · Dialog 20 · 채움 3) 에서 Dialog origin 편집 `scene.build` +2.1 ms 로 미달 → "최적화 먼저" → 채운 영역을 새로 만들 때마다 결과 문서 전체를 훑던 빈 지우기 스캔을 생략 (scene 결과 byte 동일) → 네 조작 모두 base 보다 빠름 (−0.1 ~ −1.9 ms). G4 에서 사용자 저장 history 모양 (Components body 전체 스냅샷) 의 Undo 가 origin 을 240 전 구조로 되돌리는 결함 (F28) 을 찾아 재생 시점 영역 이관으로 수리했다. initial 번들 +3,170 / +1,305 B (main 이 이미 ADR-201 상한 초과 — 사용자 판정 merge 진행).

설계 요청: 사용자 (2026-09-24) — RAC 조사 후보 중 남은 항목 "설계부터 하자" → 사용자 판정 3 ADR 분리 (239 Tree · **240 이름 영역** · 241 Table). 전제 기록: [breakdown §1](../design/240-named-regions-free-content-slots-breakdown.md#1-전제-확정-기록-fork-4-질문--사용자-confirm).

## Context

### 문제

RAC 와 composition 조합에는 **고정 영역** 을 가진 컨테이너가 있다 — Dialog 의 제목 · 내용 · 닫기 (R1), Popover · Tooltip 의 자유 내용 (R2), composition Card 의 preview · header · content · footer (R5). [ADR-148](148-reusable-slot-system-unification.md) 이 영역 어휘 (`header` · `content` · `footer` · `preview` · `action`) 를 정했고 234 가 instance slot 채우기 (`descendants[path].children`, mode C — F2) 와 그 UI (F3) 를 만들었지만, 둘이 이어지지 않았다.

1. **Card** — 영역 자식은 `slotRole` 만 있고 `slot` 배열이 없어 (F5) Slot 채우기 절이 Card instance 에서 비어 있다. instance 는 `{title}` · `{description}` 글자만 바꿀 수 있다.
2. **Dialog** — 영역 표시도 내용 컨테이너도 없다 (F6). instance 에 내용 (입력 필드 · 버튼) 을 더할 자리가 없다.
3. **Popover · Tooltip** — 자유 내용 컨테이너인데 (R2) slot 이 없다 (F8).
4. **채우기가 reusable ref 만** — Slot 채우기 UI 는 origin ref 만 넣는다 (F3). 영역의 뜻 (자유 내용) 은 글자 · 이미지 같은 primitive 를 요구한다.

고정 부품과 영역을 섞으면 안 된다: Dialog `title` · `close`, Calendar `previous`/`next`, Disclosure `trigger` 는 RAC 가 동작을 소유하는 고정 부품이다 (R1 · R3 · F12).

### 3-Domain

- **D1 (RAC, 관찰만)**: 고정 부품 (`title` Heading · `close` Button · prev/next · trigger) 은 RAC 계약 그대로 영역 밖. 영역 안 자유 내용은 RAC 가 어떤 자식이든 받는 자리 (R1 · R2).
- **D2**: 새 prop 없음.
- **D3**: 영역 컨테이너 모양 = 기존 catalog rule (CardHeader 등 · Dialog 내용은 `frame`). 채운 노드는 자기 catalog rule.
- **SSOT 경계 변경 없음.** 새 노드 type · 새 저장 필드 없음 (`slot` · mode C · `slotRole` 은 기존 모양).

### 코드 사실

레퍼런스 R1~~R5 · 코드 사실 F1~~F13 (경로:라인) 은 [breakdown §2 · §3](../design/240-named-regions-free-content-slots-breakdown.md#2-레퍼런스--rac-react-aria-components1210--starter-read-only).

### Hard constraints

- **고정 부품 보존**: Dialog `title` · `close` 와 Calendar · Disclosure 고정 부품은 영역 후보 · drop 대상이 아니다 (RAC 접근성 이름 · 닫기 동작).
- **Canvas 시각 보존 이관**: Dialog origin 구조 변경 (Description → Content frame · DialogFooter 안 Actions frame) 뒤 기존 Dialog instance 의 Canvas 픽셀 · patch 적용 결과가 같다 (경로 전치 — F7 선례). Close 는 경로 불변.
- **history 정합**: 이관 뒤 저장 history 의 Undo/Redo 가 이관 전 경로를 되살리지 않는다 (history 스냅샷도 같은 전치, 불가하면 그 페이지 history 명시 무효화).
- **채운 노드 편집 도달**: 영역에 채운 노드를 Properties · Styles 로 고치면 두 leg 에 반영된다 (쓰기 대상 = 해석기가 읽는 mode C 배열 노드).
- **구조 보존**: instance 안 영역 밖 inherited 노드에는 drop · 삽입이 없다 (234 — instance 는 origin 구조를 바꾸지 않는다).
- **BC 수식**: 문서당 (i) origin `slot` 필드 — Card 4 · Dialog 2 · Popover 1 · Tooltip 1 (+ Dialog Content frame · Actions frame 노드 2) (ii) Dialog instance 1개당 Description patch 경로 전치 0~1 (iii) Card · Popover · Tooltip instance Δ0.
- **성능**: `scene.build` p95 증가 ≤ +1 ms.

### Soft constraints

- 영역 추천 목록은 seed 일 뿐 — 사용자가 origin 에서 편집 · 끌 수 있다 (`slot: false`).
- Preview iframe / Compare Mode 는 사용자 지시 전까지 live 검증에 쓰지 않는다.

## Alternatives Considered

### 대안 A: 영역 = origin 자식 컨테이너 + `slotRole` + `slot` 배열 · 채우기 = mode C (추천 origin + 팔레트 primitive)

- 설명: 영역 host 노드 (CardHeader · CardContent · Dialog Content frame · DialogFooter 안 Actions frame …) 에 추천 `slot` 을 seed 하고, instance 는 Slot 채우기 절 · Canvas drop 으로 그 영역에 추천 origin 또는 primitive 를 넣는다 (mode C). Popover · Tooltip 은 root 가 영역 — instance 자기 자식으로 덧붙인다.
- 근거: F1 · F2 (모양이 이미 있다) · F13 (페이지 frame slot 이 같은 mode C) · 설계도 P3.
- 위험: 기술 M (mode C 에 primitive · Canvas drop 경로) / 성능 L / 유지보수 L (Frame · 페이지 slot 과 같은 채우기 규칙) / 마이그레이션 **H** (Dialog origin 구조 변경 + 경로 전치)

### 대안 B: 영역마다 새 컨테이너 type (DialogContent · PopoverContent …)

- 설명: RSP 처럼 영역 전용 type 을 만든다.
- 위험: 기술 M / 성능 L / 유지보수 **H** (RAC 에 없는 type — D2 RSP 참조 없는 컴포넌트 신설, 두 leg 배선 · catalog entry 증가) / 마이그레이션 H

### 대안 C: instance 자기 자식 (237 `placedChildren`) 만 — 영역 구분 없음

- 설명: Card · Dialog instance 에 자식을 그냥 붙인다.
- 위험: 기술 L / 성능 L / 유지보수 M / 마이그레이션 L
- 한계: 넣은 내용이 inherited 자식 **뒤** (Dialog 는 footer 아래) 에 놓인다 — 영역 (header 안 · 내용 자리) 을 고를 수 없다.

### 대안 D: 채우기는 reusable ref 만 (지금 UI 그대로)

- 설명: 영역에 `slot` 만 seed 하고 primitive 는 막는다.
- 위험: 기술 L / 성능 L / 유지보수 L / 마이그레이션 H (Dialog 구조 이관은 같다)
- 한계: 글자 · 이미지 같은 자유 내용을 넣으려면 그것부터 reusable 로 만들어야 한다 — 영역의 뜻과 어긋난다.

### Risk Threshold Check

| 대안 | HIGH+                       | 판정                                     |
| ---- | --------------------------- | ---------------------------------------- |
| A    | 마이그레이션 H              | Dialog 구조 이관만 H — F7 선례로 G4 관리 |
| B    | 유지보수 H · 마이그레이션 H | RAC 밖 type 신설                         |
| C    | 없음                        | 영역 선택 불가 — 문제 1~3 불충족         |
| D    | 마이그레이션 H              | 자유 내용 불가 — 문제 4 불충족           |

HIGH 가 없는 C 는 문제를 풀지 못해 기각. A 의 H 는 Dialog 한 가족의 경로 전치로 한정되고 선례 (F7) 가 있다 — 수용.

## Decision

**대안 A** — 영역 = origin 자식 컨테이너 + `slotRole` + `slot` · 채우기 = mode C (Card · Dialog) / instance 자기 자식 (Popover · Tooltip root).

1. **영역 seed**: Card 4 영역 (preview · header · content · footer) · Dialog content (새 `frame` "Content" — Description 을 안으로) · Dialog footer action (DialogFooter 안 Close 앞의 새 `frame` "Actions" — Close 는 제자리 고정 부품, mode C 가 host 자식을 통째로 바꾸므로 DialogFooter 자신은 host 가 아니다) · Popover · Tooltip root 에 `slot` (없을 때만). Popover · Tooltip 을 slot host 로.
2. **자유 내용**: Slot 채우기 절과 Canvas drop 이 영역에 추천 origin 과 팔레트 primitive 를 넣는다 — Card · Dialog 영역 = mode C (교체) · Popover · Tooltip root = instance 자기 자식 (inherited Heading · Description 뒤에 덧붙음 · Clear = 자기 자식 삭제). 채운 노드는 instance 소유 — 편집 쓰기는 mode C 배열 안 그 노드를 고친다 (`descendants["영역/노드"]` patch 는 두 해석기가 읽지 않는다).
3. **고정 부품 판정**: Dialog `title` · `close` · Calendar `previous`/`next` · Disclosure `trigger` 는 영역 밖 고정 부품 (slot 후보 · drop 대상 아님).
4. **Dialog 이관**: Content frame 도입에 따른 instance patch 경로 전치 (1회 · 멱등, F7 선례) — 이동 노드는 Description 하나. 같은 전치를 저장 history 스냅샷에도 적용하고, 불가한 페이지는 history 명시 무효화.
5. **Toast 판정**: 저작 모델 밖 — RAC Toast 는 런타임 큐 (R4) 이고 composition Toast 는 생성 진입점 0 (F11). 재개 조건 = Toast 를 띄우는 이벤트 액션 · 팔레트 도입.

기각: B 는 RAC 에 없는 영역 type 을 만든다 · C 는 영역을 고를 수 없다 · D 는 자유 내용을 막는다.

> 구현 상세: [240-named-regions-free-content-slots-breakdown.md](../design/240-named-regions-free-content-slots-breakdown.md)

## Risks

| ID  | 위험                                                                                                                                                                                  | 심각도 | 관리                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Dialog 구조 이관 뒤 기존 instance 의 Description patch 가 새 경로에 안 붙어 글자 · 모양이 origin 값으로 돌아가거나, 저장 history 의 Undo/Redo 가 이관 전 경로를 되살린다 (리뷰 r1 h2) |  HIGH  | G4 — 경로 전치 unit (문서 + history 스냅샷) + 이관 전 빌드 arm Canvas 픽셀 · patch 적용 결과 동일 · 이관 → Undo → Redo                                                 |
| R2  | mode C 에 primitive 를 넣는 경로가 한 leg (해석기 · 렌더) 에만 닿아 Canvas · Preview 중 한쪽에서 사라진다                                                                             |  HIGH  | G2 — Phase 0 진단 (b) 로 해석기 범위 확정 · 두 leg unit (원복 RED)                                                                                                     |
| R3  | Canvas drop 이 영역 밖 inherited 노드 · 고정 부품 (`close` Button) 에 들어가 origin 구조를 바꾼다                                                                                     |  MED   | drop 대상 판정 unit (영역 host 만) · live                                                                                                                              |
| R5  | footer 를 채우면 Close 가 사라지거나 (mode C 통째 교체), Close 를 옮기면 기존 Close override 가 끊긴다 (리뷰 r1 h1)                                                                   |  HIGH  | Close 제자리 · Actions frame 이 host (Close 경로 불변) · G1 unit: Actions 채움 뒤 Close 존재 · Close override 적용 · 빈 Actions 의 Close 위치 불변 (Phase 0 배치 실측) |
| R6  | 채운 노드 편집이 두 해석기가 읽지 않는 `descendants["영역/노드"]` 에 쓰여 화면이 안 바뀐다 (리뷰 r1 h3)                                                                               |  HIGH  | Phase 0 진단 (e) RED → G2 편집 쓰기 대상 = mode C 배열 노드 · 편집 · 저장 · Undo/Redo unit (실제 Properties/Styles 쓰기 payload)                                       |
| R4  | 채운 노드가 많은 Card instance 가 `scene.build` 를 늘린다                                                                                                                             |  LOW   | G3 A/B                                                                                                                                                                 |

## Gates

| Gate | Phase   | 조건                                                                                                                                                                                                                                                                                                                                                               | 실패 시               |
| ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| G0   | Phase 0 | F1~~F13 재확인 · 진단 RED 6 (breakdown §4 (a)~~(f)) · 쓰기 경로 표 · Dialog 경로 전치 건수 · 저장 history 항목 수 · DialogFooter 배치 실측                                                                                                                                                                                                                         | 본문 개정             |
| G1   | Phase 1 | unit (원복 RED): 영역 `slot` seed (없을 때만 · 사용자 값 보존) · Card · Dialog · Popover instance 의 Slot 채우기 절에 영역 표시 · 추천 origin 채우기 두 leg · Dialog 경로 전치 (기존 patch 가 새 경로에서 같은 결과 · history 스냅샷 전치) · Actions 채움 뒤 Close 존재 · Close override 적용 · live (Skia · store)                                                | 해당 가족 보류        |
| G2   | Phase 2 | unit (원복 RED): primitive 채우기가 Canvas scene · Preview renderer 에 같은 노드 · Canvas drop 대상 = 영역 host 만 (inherited · 고정 부품 거부) · 채운 노드 Properties/Styles 편집이 실제 쓰기 payload 로 두 leg 에 반영 · 저장 · Undo/Redo (진단 (e) GREEN) · Popover root 자기 자식 순서 · Clear · live (Skia): Card content 영역에 Text drop → rect · 글자 편집 | 자유 내용 보류 (D 로) |
| G3   | Phase 3 | 같은 세션 headed A/B (대조 arm = 240 전 빌드) · `scene.build` p95 median Δ ≤ +1 ms · fixture = 사람이 만든 모양 (Q1) · 불리 조작 (origin 편집 · breakpoint, Q2) · 총비용 A/B (Q3)                                                                                                                                                                                  | 사용자 판정           |
| G4   | Phase 3 | BC: Card · Dialog · Popover instance 이관 전후 Canvas 픽셀 동일 (oracle = 240 전 빌드 arm) · Δbyte 수식 · 재hydration Δ0 (IndexedDB 저장 층 live) · 저장 history 가 있는 페이지의 이관 → Undo → Redo                                                                                                                                                               | Dialog 구조 이관 보류 |

### Live Exercise

실제 builder (worktree dev 서버 · headed Playwright · 새 프로젝트, Compare Mode · Preview iframe 미개방 — 사용자 지시) 에서 Skia layout · scene 경계 · store · IndexedDB 로 확인했다 (2026-09-24). Preview 채널은 unit (두 leg) 고정 — 사용자 확인 대상.

- `adr240-live-exercise.mjs` **6/6** (Phase 1): seed 모양 (Card 영역 4 · Popover/Tooltip root slot · Dialog 본문 [Heading, Content(Description), Footer(Actions, Close)]) · Card instance Slot 채우기 절 영역 4 → Content 에 Button (segment 키 · Skia rect · 상속 Description 교체) · Dialog Actions 에 Button → Close rect 전후 동일 (x 252 · 68×30) · 새 Button 이 Close 왼쪽 · Popover "+" → 자기 자식이 Description 아래 · reload 보존 · page error 0.
- `adr240-phase2-live.mjs` **9/9** (Phase 2): Card Content 선택 + 팔레트 Text → mode C · Skia rect · 새 노드 선택 · 채운 Text 편집 (Properties 쓰기 action) → 배열 노드 · 페이지 Text pointer drag → Card Footer 영역 · Undo → body / Redo → 영역 (수리 전 Redo 는 instance 자기 자식 — F23) · 상속 Title 위 drag 는 Title 경로 쓰기 0 · Dialog Content 팔레트 Text · Close 불변 · Popover 자유 내용 Insert / Clear · reload 보존 · page error 0.
- `adr240-g4-bc-live.mjs` (Phase 3 G4): 240 전 빌드 (`61d29f98a` worktree) 에서 실제 Properties 쓰기로 만든 문서 + 저장 history 를 240 빌드에 옮겨 reload — Card · Dialog 본문 · Popover 픽셀 **Δ0** (이관 뒤 · Undo · Redo 각각 240 전 캡처와) · Δbyte Dialog +8 · Card · Popover 0 · Undo "Edited 1" / Redo "Edited 2" 가 새 경로에 · Components 페이지 body 스냅샷 Undo 뒤 영역 구조 유지 (F28) · 이관 직후 재hydration Δ0 · page error 0.
- 사용자 문서 계수 (이관 빌드를 열기 전 · 사용자 Chrome `localhost:5173` IndexedDB 읽기 전용): 프로젝트 9 · Card · Dialog · Popover · Tooltip instance 0 · Dialog origin 을 담은 저장 history 46 (F28 발견 근거).
- `adr240-g3-perf-ab.mjs` (Phase 3 G3): 위 판정 수치 · 분해 (Dialog 채움 없는 대조) · 최적화 뒤 재측정 4/4.
- main merge 뒤 (ADR-238 합친 트리) Phase 1 · 2 live 재실행 6/6 · 9/9.
- live 에서 잡은 결함 (수리): F23 영역 이동 Redo 가 instance 자기 자식으로 넣음 · F28 origin 스냅샷 Undo 가 240 전 구조를 되살림.

## Consequences

### Positive

- Card · Dialog · Popover · Tooltip instance 에 영역을 골라 내용을 넣을 수 있다 — 페이지 frame slot 과 같은 채우기 규칙.
- 148 의 영역 어휘가 실제 편집 경로를 갖는다.
- 고정 부품과 영역의 경계가 문서로 정해진다 (RAC 계약).

### Negative

- Dialog origin 구조가 바뀐다 (Content frame) — 1회 경로 전치가 필요하다.
- 자유 내용 (primitive) 은 instance 에 흩어져 origin 에서 일괄 편집되지 않는다 (추천 origin 을 쓰면 일괄).
- Toast 는 계속 저작 모델 밖이다.
