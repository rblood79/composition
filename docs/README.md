# composition 문서 (Documentation)

composition 프로젝트의 기술 문서를 [Diátaxis 프레임워크](https://diataxis.fr/)에 따라 구성했습니다.

> **이 파일은 인덱스입니다.** 디렉토리 규약·문서 라이프사이클·작성 원칙의 정본은
> [reference/DOCUMENT_STRUCTURE.md](reference/DOCUMENT_STRUCTURE.md) 입니다.

---

## 디렉토리 구조

| 위치                                                    | 찾을 수 있는 내용                                    |
| ------------------------------------------------------- | ---------------------------------------------------- |
| [adr/](adr/README.md)                                   | 아키텍처 결정과 상태, 단계별 설계, 검토 및 검증 기록 |
| [reference/](reference/DOCUMENT_STRUCTURE.md)           | 현재 설정과 사용법, 코드 구조, API 및 스키마         |
| [explanation/research/](explanation/research/README.md) | 성능 측정, 제품 비교, 설계 근거 및 재현 자료         |
| [design/](design/)                                      | 디자인 캔버스와 컴포넌트 일러스트                    |
| [migrations/](migrations/)                              | 이관 자료와 성능 조사 노트                           |
| [changelog/](changelog/README.md)                       | 사용자에게 보이는 변경 기록                          |

---

## 먼저 읽을 문서

| 주제          | 문서                                                                                                                                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSOT 3-Domain | [.claude/rules/ssot-hierarchy.md](../.claude/rules/ssot-hierarchy.md) · [ADR-063](adr/completed/063-ssot-chain-charter.md) · [ADR-142](adr/completed/142-starter-spec-component-system-cutover.md)                |
| 모노레포 구조 | [reference/architecture/MONOREPO.md](reference/architecture/MONOREPO.md)                                                                                                                                          |
| Skia 렌더링   | [ADR-900](adr/completed/900-unified-skia-rendering-engine.md)                                                                                                                                                     |
| 레이아웃 엔진 | [ADR-916](adr/completed/916-unified-rust-engine.md) · [CSS 지원 현황](reference/CSS_SUPPORT_MATRIX.md)                                                                                                            |
| AI 기능       | [로컬 엔드포인트](reference/AI_LOCAL_ENDPOINT.md) · [AI 인프라](adr/completed/134-ai-assistant-llm-infrastructure-unification.md) · [명령 실행](adr/completed/202-builder-ai-compiler-first-command-execution.md) |
| 연구와 측정   | [주제별 연구 목차](explanation/research/README.md)                                                                                                                                                                |

---

## ADR

전체 현황·우선순위는 **[ADR 관리 대시보드](adr/README.md)** 가 정본입니다. 개별 ADR 목록을
이 파일에 중복 기재하지 않습니다.

- [진행 중인 ADR](adr/) · [완료된 ADR](adr/completed/) · [상태 변경 기록](adr/log/README.md)
- [단계별 설계](adr/design/) · [리뷰 기록](adr/reviews/README.md) · [리뷰 스키마](reference/schemas/ADR_REVIEW_LAYER0.md)

---

## Reference

### 스타일·데이터·AI 설정

- [스타일 수정 위치와 CSS 생성](reference/STYLING.md)
- [데이터 테이블 프리셋](reference/DATATABLE_PRESETS.md)
- [AI 패널의 로컬 엔드포인트 설정](reference/AI_LOCAL_ENDPOINT.md)

### API · Schemas

- [API 엔드포인트](reference/api/ENDPOINTS.md)
- [ADR 리뷰 Layer 0 스키마](reference/schemas/ADR_REVIEW_LAYER0.md)

### Architecture

- [모노레포 구조](reference/architecture/MONOREPO.md)

### Components

- [컬러 피커 + Fill 시스템](reference/components/COLOR_PICKER.md)
- [패널 시스템](reference/components/PANEL_SYSTEM.md)
- [React Aria 라이브러리 통합](reference/components/REACT_ARIA_LIBRARIES.md)
- [Canvas Scrollbar](reference/components/CANVAS_SCROLLBAR.md)

### 기타 참조

- [CSS 속성 지원 체크리스트](reference/CSS_SUPPORT_MATRIX.md)
- [ADR-912 prop parity 감사](reference/audits/2026-06-25-adr-912-prop-parity-audit.md)
- [감사 기록](reference/audits/) — 날짜별 1회성 조사

---

## 디자인 캔버스

새 캔버스는 `docs/design/<주제>/`에 둡니다. [컴포넌트 일러스트](design/component-illustrations/README.md)에서 팔레트용 SVG와 미리보기를 확인할 수 있습니다.

---

## Migrations

작업 단위 마이그레이션 기록: [migrations/](migrations/). 프레임 성능 조사의 보존된 분석 노트는
[migrations/frame-performance/](migrations/frame-performance/) 에 있습니다 — 원시 산출물 631MB
(`migrations/evidence/`, gitignore 대상 로컬 파일) 은 2026-09-09 에 삭제했습니다.

---

## 변경 이력

새 항목은 [changelog/](changelog/README.md) 에 항목당 파일 하나로 씁니다 (읽기 `pnpm docs:changelog`). [CHANGELOG.md](CHANGELOG.md) 는 2026-12-15 까지의 보관본입니다. 이번 달 것만 두며 지난 기록은 git 이력에 있습니다.
