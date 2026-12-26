# 사용자에게 보이는 변경 이력

2026년 12월 15일부터 변경 항목마다 파일을 하나씩 씁니다. 그전 기록은 [보관본](../CHANGELOG.md)에 있습니다. [조회 명령](../../scripts/docs-changelog.mjs)은 이 디렉터리의 항목만 날짜 내림차순으로 읽습니다.

## 조회와 검사

```bash
pnpm docs:changelog
pnpm docs:changelog -n 5
pnpm docs:changelog --since 2026-12-20
pnpm docs:changelog --check
```

`--since`는 지정한 날짜를 포함합니다. `--check`는 파일 이름과 날짜, 첫 제목과 제목 수를 검사합니다. 실제 변경과 설명이 일치하는지는 해당 커밋과 검증 결과를 대조합니다.

## 작성 방법

[변경 이력 규칙](../../.claude/rules/changelog.md)에 따라 `YYYY-MM-DD-주제.md`를 만듭니다. 주제는 영문 소문자·숫자·하이픈을 사용합니다. 같은 날에도 새 항목마다 다른 파일 이름을 정합니다. 파일 맨 위의 날짜는 파일 이름과 일치해야 합니다.

```markdown
## [한글 제목 — 기술 요약] - YYYY-MM-DD

### Fixed

- **무엇이 어떻게 달라졌는지**
  - **Why**: 원인 한 줄
  - 위치: `경로/파일.ts`
```

후속 수정은 별도 항목으로 기록합니다. 설계 채택이나 단계별 검토만 기록하려면 [ADR 상태 메모](../adr/log/README.md)를 사용합니다.
