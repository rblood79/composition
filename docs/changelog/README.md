# 변경 기록 조각

사용자-가시 변경의 새 항목은 이 폴더에 **항목당 파일 하나**로 쓴다 (2026-12-15 부터).
그 전의 항목은 [docs/CHANGELOG.md](../CHANGELOG.md) 에 보관본으로 남아 있다 — 거기에는 더 쓰지 않는다.

## 형식

- 파일 이름: `YYYY-MM-DD-<slug>.md` — 날짜는 항목 날짜, slug 는 영문 소문자 · 숫자 · 하이픈 (예: `2026-12-16-adr-346-phase-1.md`).
- 첫 줄: `## [한글 제목 — 기술 요약] - YYYY-MM-DD` — 날짜는 파일 이름과 같다.
- 본문: `### Added` · `### Changed` · `### Fixed` … 소절. 언제 쓰는지와 소절 이름 · 항목 작성 규칙은 [.claude/rules/changelog.md](../../.claude/rules/changelog.md) 가 정본이다.
- `## ` 제목은 첫 줄 하나뿐이다. 같은 날 항목이 여럿이면 slug 가 다른 파일로 나눈다.
- 이미 올린 조각은 고치지 않는다 — 이어지는 변경은 새 조각으로 쓴다.

```markdown
## [한글 제목 — 기술 요약] - YYYY-MM-DD

### Fixed

- **무엇이 어떻게 달라졌는지**
  - **Why**: 원인 한 줄
  - 위치: `경로/파일.ts`
```

## 읽기 · 검사

```bash
pnpm docs:changelog                      # 조각을 날짜 내림차순으로 이어 출력
pnpm docs:changelog --since 2026-12-20   # 그 날짜부터
pnpm docs:changelog -n 5                 # 최신 5 항목
pnpm docs:changelog --check              # 파일 이름 · 첫 줄 형식 검사 (이 README 는 건너뛴다)
```

**Why**: `docs/CHANGELOG.md` 는 새 항목을 파일 맨 위에 끼워 넣는 구조라, 병렬 세션이 같은 줄에 쓰고 rebase 가 충돌했다. 파일이 나뉘면 두 세션이 같은 줄에 쓰지 않는다.
