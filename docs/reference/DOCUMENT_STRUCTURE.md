# docs 디렉토리 구조 가이드

[문서 인덱스](../README.md)에서 목적에 맞는 자료를 찾습니다. 기능이 완성된 후에도 사용법은 해당 참조 문서에서 갱신하고, 설계 결정과 당시 측정 결과는 근거가 작성된 시점과 함께 남깁니다.

## 문서를 둘 위치

| 목적                     | 위치                                                       | 관리 기준                                                                                       |
| ------------------------ | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 설정·사용법·코드 구조    | [reference/](./)                                           | 현재 코드와 일치하도록 관리합니다.                                                              |
| 제품 비교·기술 조사·측정 | [explanation/research/](../explanation/research/README.md) | 조사일, 대상 버전, 한계와 관련 ADR을 기록합니다.                                                |
| 설계 결정·구현 근거      | [adr/](../adr/README.md)                                   | ADR 본문에서 결정과 상태를, 설계 상세에서 단계별 진행을 확인합니다.                             |
| 사용자에게 보이는 변경   | [changelog/](../changelog/README.md)                       | 항목당 파일 하나로 작성합니다.                                                                  |
| 디자인 자료              | [design/](../design/)                                      | 주제별 하위 폴더에 캔버스와 리소스를 함께 둡니다.                                               |
| 이관·보존 자료           | [migrations/](../migrations/)                              | 이관 입력과 [프레임 성능 조사 기록](../migrations/frame-performance/README.md) 등을 보관합니다. |

### 참조 문서

- [스타일 수정 위치와 CSS 생성](STYLING.md)에서 Builder·Canvas·Preview·Publish별 수정 위치와 생성 명령을 확인합니다.
- [데이터 테이블 프리셋](DATATABLE_PRESETS.md)에서 테이블 생성, 샘플 행과 계층 관계 설정을 확인합니다.
- [AI 패널의 로컬 엔드포인트 설정](AI_LOCAL_ENDPOINT.md)에서 Ollama 연결, 역할별 프로파일, 키 보관과 오류 대응을 확인합니다.
- 렌더링 관련 자료로 [CSS 지원 범위](CSS_SUPPORT_MATRIX.md)와 [텍스트 시각 축 격차표](TEXT_AXIS_GAP_MATRIX.md)가 있습니다.

분야별 자료는 [API](api/), [아키텍처](architecture/), [감사 보고서](audits/), [컴포넌트](components/), [스키마](schemas/), [업로드](upload/)에 있습니다.

### 연구와 측정

[연구 목차](../explanation/research/README.md)는 주제별로 원문, 부속 자료와 후속 결정을 연결합니다. 다른 문서나 테스트가 조사 절을 인용하면 경로와 절 번호를 유지합니다. 자료를 합칠 때는 고유한 측정 조건과 기각 사유를 보존하고 인용하는 쪽의 경로를 함께 수정합니다. 로컬에서만 볼 수 있는 산출물은 저장소 링크로 안내하지 않습니다.

### 디자인 캔버스

새 캔버스는 `docs/design/<주제>/`에만 만듭니다. 디렉터리 하나에 `canvas.json`과 아트보드별 `*.dc.html`을 함께 둡니다. 게시 번들은 커밋하지 않습니다. [컴포넌트 일러스트](../design/component-illustrations/README.md)는 팔레트용 그림과 미리보기를 설명합니다.

---

## 📜 CHANGELOG 구조 — 이번 달만

정본 규칙: [`.claude/rules/changelog.md`](../../.claude/rules/changelog.md) §0 · §4.

- 새 항목은 `docs/changelog/YYYY-MM-DD-<slug>.md` 에 항목당 파일 하나로 씁니다 (2026-12-15 부터 — 읽기 `pnpm docs:changelog`, 형식 검사 `--check`). `docs/CHANGELOG.md` 는 그날까지의 보관본이라 더 쓰지 않습니다. ADR 상태 메모도 같은 방식으로 `docs/adr/log/YYYY-MM-DD-<ADR번호>-<slug>.md` 에 씁니다
- 이번 달 엔트리만 둡니다. 달이 바뀌면 지난달 엔트리 (조각 파일 · 보관본) 를 지웁니다 (git 이력에 남음). 월 중간을 쪼개지 않습니다
- 보관 파일 (`CHANGELOG-*-archived.md`) 은 2026-12-03 에 지웠습니다

---

## 🔄 문서 라이프사이클

### 1. 계획 단계

```
adr/NNN-*.md (ADR 작성 — 계획의 정본)
adr/design/NNN-*-breakdown.md (다단계 계획)
```

### 2. 구현 중

```
adr/*.md (ADR 작성)
adr/design/*-breakdown.md (구현 상세)
adr/reviews/{NNN}.md (리뷰 기록 Layer 0)
adr/evidence/{NNN}-*.md (측정·live exercise 근거)
reference/components/*.md (참조 문서)
```

### 3. 완료 후

```
adr/*.md → adr/completed/ (이동)
adr/design/*-breakdown.md → adr/design/completed/ (이동)
reference/*.md 및 분야별 하위 문서 (원래 위치에서 사용법 갱신)
docs/changelog/YYYY-MM-DD-<slug>.md (Implemented 승격 엔트리 — 항목당 파일 하나)
adr/log/YYYY-MM-DD-<ADR번호>-<slug>.md (상태 메모 — 메모당 파일 하나)
```

---

## 📝 문서 작성 원칙

### DO

- ✅ 완료된 ADR 본문은 `adr/completed/`로 이동하고 연결된 상대 경로를 갱신
- ✅ ADR 과 breakdown 은 항상 쌍으로 관리
- ✅ 상태 변경 시 인덱스 문서 업데이트 (docs/README.md, adr/README.md) 와 조각 작성 (`docs/changelog/` · `adr/log/`)
- ✅ 문서 간 상호 참조는 상대 경로 사용
- ✅ 개수를 적을 때는 실제로 세고, 센 날짜를 함께 적기

### DON'T

- ❌ **`adr/completed/` 수정 금지** (읽기 전용)
- ❌ 중복 내용 작성 (기존 문서 참조 링크 사용)
- ❌ 관리 주체 없는 새 최상위 디렉토리 신설 — 현재 코드 기준이 아니게 된 문서는 옮기지 않고 지웁니다 (git 이력에 남음)
- ❌ 일반 컴포넌트용 신규 spec 파일 생성 (D3 SSOT 는 catalog — `.claude/rules/ssot-hierarchy.md`)

---

## 문서 찾기

- [ADR 대시보드](../adr/README.md)에서 결정 번호를 확인한 뒤 [완료된 ADR](../adr/completed/), [설계 상세](../adr/design/), [리뷰](../adr/reviews/README.md), [상태 메모](../adr/log/README.md)를 찾습니다. 과거 설계 상세 일부는 [설계 보관 폴더](../adr/design/completed/)에 있습니다.
- [사용자 변경 기록](../changelog/README.md)에서 기능의 출시 이력을 확인합니다. 2026-12-15까지의 기록은 [보관본](../CHANGELOG.md)에 있습니다.
- [연구 목차](../explanation/research/README.md)에서 조사 시점의 비교 대상과 후속 결정을 확인합니다. 현재 동작을 판단할 때는 관련 ADR과 코드에서 적용 범위를 확인합니다.
