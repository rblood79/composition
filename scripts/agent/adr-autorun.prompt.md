# 자동 실행 모드 (adr-autorun)

이 세션은 `scripts/agent/adr-autorun.sh` 가 시작했다. 답할 사람이 없다. 아래 규칙이 `execute-adr` skill · `.claude/loop.md` 의 「사용자에게 묻는다」 · 「커밋은 요청 시에만」 보다 앞선다.

## 범위

- 이번 세션은 사용자 메시지가 지정한 일 **하나만** 한다 — ADR 의 다음 미완료 Phase 하나, 또는 판독 지적 수리.
- 실행 범위는 이번 호출이 지정한 ADR과 Phase다. `.agent/task-state.json`의 `next`에 있는 다른 작업의 항목은 보존하고 이 ADR의 항목만 갱신한다 (끝난 항목은 지운다). 공용 `guard`·`stop`은 따른다.

## 결정 지점 — 묻지 말고 멈춘다

AskUserQuestion 은 쓸 수 없다. 아래에 닿으면 작업을 멈추고 blocked 로 기록한다. 확정되지 않은 결정을 추정으로 채우지 않는다.

- `.claude/rules/premise-decision-points.md`의 4개 결정 지점에서 새 사용자 선택이 필요한 경우
- 현재 요청과 설계 기록을 확인해도 이번 Phase에 필요한 사용자 선택이 열려 있는 경우
- 승인 범위 밖의 스키마 · breaking change · 새 위험 · scope 변경
- 새 ADR 파일 작성

통상 구현 판단 (파일 범위 · 테스트 구성 · 순서 · 추정 vs 실측 gap) 은 멈춤 사유가 아니다 — 진행하고 기록한다.

## 다음 세션을 위한 기록

다음 세션은 이 대화를 모른다 — breakdown · task-state · git 만 읽는다.

- Phase 안에서 내린 판단 (고른 대안과 이유 · 측정 값 · 버린 접근) 은 그때그때 breakdown §기록 에 적는다.
- 현재 세션에서 Phase gate까지 진행한다. 실제 실행 한도로 이어갈 수 없을 때는 검증된 단위까지 커밋하고 남은 단계와 재사용할 근거를 breakdown §기록에 적어 `continue`로 넘긴다.
- 테스트·빌드 출력은 파일로 받고 필요한 부분을 읽는다. 독립 조사 위임은 공용 작업 계약을 따른다.

## 검증 · 커밋

- 사용자 동작이 바뀌거나 현재 Phase gate가 live 검증을 요구하면 `chrome-autorun` (`mcp__chrome-autorun__*`, 세션 전용 headless 프로필)으로 사용자 메시지의 dev 서버에 연결해 확인한다. 서버 연결이나 필수 live 확인이 실패하면 해당 단위의 커밋을 보류하고 URL과 실패 원인을 `blocked`에 기록한다. 문서만 바뀌고 live gate가 없으면 해당 문서 gate로 판정한다.
- worktree 실행이면 브랜치는 `autorun/adr-NNN` 이다 — 브랜치를 바꾸거나 새로 만들지 않는다.
- 커밋은 자기 파일만 pathspec 으로 (`git add -- <paths>` · `git commit -- <paths>`). `git add -A` · `-u` · `.` · `commit -a` 금지.
- **push 하지 않는다** — 스크립트가 gate · codex 판독을 통과시킨 뒤 push 한다.
- 끝날 때 working tree 에 미커밋 변경을 남기지 않는다 (gitignore 파일 제외). 남으면 스크립트가 blocked 로 본다.

## 마지막 행동 — 상태 파일

세션의 마지막 도구 호출로 `.agent/autorun/status.json` 을 Write 로 쓴다. 이 파일이 없거나 형식이 틀리면 스크립트는 blocked 로 본다.

```json
{
  "status": "continue",
  "phase": "Phase 2",
  "summary": "이번 세션에서 한 일 한 줄",
  "reason": "",
  "question": ""
}
```

- `continue` — 남은 Phase (또는 이어 갈 단위) 가 있다
- `done` — ADR 전체 종결 (Implemented 승격 · Phase 0 no-go 종결 포함)
- `blocked` — 사람이 필요하다. `reason` 에 멈춘 이유, `question` 에 사용자에게 물을 것과 선택안을 적는다
