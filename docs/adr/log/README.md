# ADR 상태 메모

ADR 의 상태 변화 메모 (Proposed 추가 · Accepted · Phase 닫힘 · Implemented · Deprecated …) 는 이 폴더에 **메모당 파일 하나**로 쓴다 (2026-12-15 부터).
그 전의 메모는 [docs/adr/README.md](../README.md) 맨 위와 「현황」 절에 보관본으로 남아 있다 — 거기에는 더 끼워 넣지 않는다.

## 형식

- 파일 이름: `YYYY-MM-DD-<ADR번호>-<slug>.md` — 날짜는 메모 날짜, slug 는 영문 소문자 · 숫자 · 하이픈 (예: `2026-12-16-346-phase-1-closed.md`).
- 내용: README 맨 위에 쓰던 메모와 같다 — 굵은 머리 (`**YYYY-MM-DD ADR-NNN 무엇**`) 로 시작하는 문단 하나. 근거 (사용자 요청 · 커밋 · gate 결과) 와 다음 차례를 적는다.
- 링크는 이 폴더 기준 상대 경로다 — 열린 ADR `../NNN-….md` · 완료 ADR `../completed/NNN-….md` · 리뷰 `../reviews/NNN.md`.
- 이미 올린 메모는 고치지 않는다 — 상태가 다시 바뀌면 새 메모를 쓴다.

```markdown
**2026-12-16 ADR-346 Phase 1 닫힘** (`/execute-adr 346` — 커밋 `abcdef0123`): 무엇이 닫혔고 무엇을 확인했는지. 다음은 Phase 2.
```

## 읽기

파일 이름이 날짜로 시작하므로 이름순이 시간순이다.

```bash
ls docs/adr/log | tail -20          # 최근 메모
ls docs/adr/log | grep -- '-346-'   # ADR 하나의 이력
```

README 의 「지금 열려 있는 것」 (ADR 별 상태 · 규모) · 권장 착수 순서 표 · 완료 표는 지금처럼 README 에서 고친다.

**Why**: 메모를 README 제목 바로 아래에 끼워 넣는 구조라, 병렬 세션이 같은 줄에 쓰고 rebase 가 충돌했다 (2026-11-15 이후 README 맨 위 100줄에 변경 180건).
