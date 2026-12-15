# data-interaction.md — 사건 · 실측 기록 (Why)

> [data-interaction.md](../../../../rules/data-interaction.md) 의 규칙 항목에서 옮긴 사건 기록 (2026-12-03, 경로별 rule 자동 로드 크기 축소). 규칙 문장은 rule 에 그대로 있고, 각 항목 앞의 인용이 그 규칙 문장 바로 앞까지다. 같은 증상을 디버깅할 때 · 규칙을 바꾸거나 예외를 판단할 때 읽는다. 2026-12-15 부터 §5 의 규칙 문장은 [data-interaction-variables.md](../../../../rules/data-interaction-variables.md), §6 은 [data-interaction-rules.md](../../../../rules/data-interaction-rules.md) (open · 조상 상속 · capability 대상 · 규칙 값 · drag & drop) 와 [data-interaction-session.md](../../../../rules/data-interaction-session.md) (입력 변수의 occurrence 값) 에 있다 — §4 만 data-interaction.md.

## 4. 데이터 — Collections (ADR-132 · ADR-152 v2)

- 「행 진입 · 값 표현 · key 필드 (ADR-313): 행이 들어오는 모든 길 (생성 붙여넣기 · 파일 · …」 — **Why (2026-11-17)**: 같은 JSON 의 `"Y"` 가 기존 표로 가져올 때만 `true` 가 되고, Java `Long` PK 가 다섯 진입에서 근삿값이 됐으며, 서버로 나가는 조건 값은 저장 값의 글자였다
- 「데이터 보기 (ADR-284): 바인딩은 내장 보기 (`binding.view` — 조건 트리 · 정렬) 또 …」 — **Why (2026-10-27 live)**: 결과 수 Text 를 지워도 보기가 남아 「read by N」 이 부풀고 원본 보기 삭제가 `VIEW_IN_USE` 로 막혔다
- 「계산 필드 (ADR-291): schema 필드의 `formula` (json-formula 식 — 필드 i …」 — (2026-10-29 `ConnectionRun`)
- 「계산 필드 (ADR-291): schema 필드의 `formula` (json-formula 식 — 필드 i …」 — **Why (2026-10-29)**: 보기 실행마다 셀을 새로 만들어 4x · 1만 행 × 식 5 의 변수 변경이 268 ms → 캐시 5 ms; 보기 memo 키에 엔진 로드 여부가 없어 프로젝트를 열면 계산 필드 조건의 표가 0 행이었다

## 5. 상태 변수 (ADR-214)

- 「날짜 편집은 ISO 원본을 보존한다 (2026-11-02): 선택기용 날짜·시각은 저장 값이 아니라 투영이다 …」 — **Why**: `nativeDateInputOf`의 분 단위 `slice`와 host `Date` 변환 때문에 `10:30:15.500Z`를 편집하면 초·시간대가 사라졌다 (원복 RED 2건, 명령·Undo·IndexedDB 회귀)

## 6. Interaction (ADR-131 의 events / actions 를 대체)

- 「open 은 trigger 의 것: overlay 본체 (`CATALOG_OPEN_BODY_TYPES`) 의 …」 — **Why (2026-10-23)**: `!owner` 로 읽어 ComboBox 의 Popover 가 `isOpen=false` 로 고정, Preview · publish 에서 목록이 열리지 않았다
- 「조상 상속 (ADR-281): page 루트 · frame 의 `isDisabled` · `isReadOnl …」 — **Why (2026-10-22)**: RAC 규칙 (자식 자기 값 우선) 만 따르면 상속이 어떤 palette 컴포넌트에도 닿지 않았다
- 「capability 대상 = 장소 참조, 실행한 record 기준 해소 (ADR-283): `action.t …」 — **Why (2026-10-26)**: 대상이 `recordsOfSource(targetId)[0]` 이라 원본 규칙 · 행 규칙이 눌린 instance · 행이 아니라 첫 것을 바꿨다 (G0 RED)
- 「규칙 값 = 리터럴 또는 값 전체 참조 (Value 칸 「값 고르기」, 2026-10-26): `!event …」 — **Why**: Set state 만 값을 해석하지 않아 사용자가 적은 `selectedKeys.name` 이 글자 그대로 Text 에 나왔다
- 「컬렉션 drag & drop (ADR-284 Phase 5): ListBox · GridList · Tree …」 — 개수 머리 Text 의 `value` 가 항목 key 를 바꾸던 결함 (2026-10-27)
- 「입력 변수의 occurrence 값과 서버 응답 (ADR-294 수리, 2026-10-31): 입력 prop …」 — 전에는 전체 행을 상한까지 로드했다)
