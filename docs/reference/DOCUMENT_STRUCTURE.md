# 문서 구조와 관리 방법

[문서 목차](../README.md)에서 주제별로 자료를 찾을 수 있습니다. 새 문서를 쓸 때는 독자가 현재 사용법을 찾는지, 결정 당시의 근거를 찾는지 먼저 구분합니다.

## 문서를 둘 위치

| 목적                        | 위치                                                       | 작성 기준                                                                   |
| --------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| 설정과 사용법, 서버 계약    | [reference/](./)                                           | 구현이 바뀌면 같은 문서의 예시와 명령도 갱신합니다.                         |
| 설계 결정과 구현 근거       | [adr/](../adr/README.md)                                   | 본문에는 결정과 상태를, 상세 설계에는 단계별 작업과 검증 결과를 기록합니다. |
| 제품 비교, 기술 조사와 측정 | [explanation/research/](../explanation/research/README.md) | 조사 시점의 버전, 조건, 한계와 후속 결정을 구분합니다.                      |
| 사용자에게 보이는 변경      | [changelog/](../changelog/README.md)                       | 변경 항목마다 파일 하나를 작성합니다.                                       |

디자인 캔버스는 필요할 때만 `docs/design/<주제>/`에 로컬로 만듭니다. `canvas.json`과 아트보드별 `*.dc.html`은 Git에서 제외하므로, 채택한 내용과 검증 결과는 관련 ADR이나 상세 설계에 기록하고 그 문서로 연결합니다.

## 참조 문서

- [스타일 수정 위치와 CSS 생성](STYLING.md)에서 Builder, Canvas, Preview, Publish별 수정 위치와 생성 명령을 확인합니다.
- [샘플 데이터](DATATABLE_PRESETS.md)에서 업무 세계와 차트 전용 표를 만들고 컴포넌트에 연결하는 방법을 확인합니다.
- [AI 패널의 로컬 엔드포인트 설정](AI_LOCAL_ENDPOINT.md)에서 Ollama 연결, 역할별 프로파일, 키 보관과 오류 대응을 확인합니다.
- [업로드 서버 계약](upload/server-contract.md)에서 TUS 요청과 응답, 오류 처리, 참조 서버와의 호환 조건을 확인합니다.

저장소와 패키지 구성은 [루트 README](../../README.md#project-structure)에, 컴포넌트의 동작·속성·스타일을 결정하는 기준은 [공용 규칙](../../.claude/rules/ssot-hierarchy.md)에 정리합니다.

## 설계부터 완료까지

1. **계획** — [ADR 작성 규칙](../../.claude/rules/adr-writing.md)에 따라 `docs/adr/NNN-주제.md`에 결정을 기록합니다. 여러 단계로 진행하면 `docs/adr/design/NNN-주제-breakdown.md`에 단계별 계획을 둡니다.
2. **구현과 검토** — 상세 설계에 진행 상황과 검증 근거를 남깁니다. 리뷰는 [리뷰 기록 스키마](../adr/reviews/README.md)에 따라 기록 도구로 작성합니다. 로컬 전용 측정 파일이 없어도 검증 범위와 결과를 읽을 수 있게 씁니다.
3. **상태 변경** — [ADR 대시보드](../adr/README.md)의 현황을 맞추고 [상태 메모](../adr/log/README.md)를 `docs/adr/log/YYYY-MM-DD-NNN-주제.md`에 추가합니다.
4. **구현 완료** — 구현을 검증하고 Implemented로 전환할 때 ADR 본문을 `docs/adr/completed/`로 옮깁니다. 상세 설계는 `docs/adr/design/`에 두고 양쪽의 상대 링크를 확인합니다. [ADR-351 본문](../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md)과 [상세 설계](../adr/design/351-hierarchy-relation-kind-declared-on-collection-breakdown.md)가 한 예입니다.

## 과거 자료를 읽는 방법

- [현재 편집 흐름](../README.md#편집과-저장)과 [공용 구현](../../packages/shared/src/catalog/runtime/)을 먼저 확인합니다. 완료된 설계의 ‘현재’와 ‘다음 단계’는 작성 당시를 뜻합니다. 특히 ADR-248 이전의 문서 저장 형식과 컴포넌트별 spec 경로는 현행 구현에서 바뀌었습니다.
- 변경 이력은 2026년 12월 15일을 전후해 [보관본](../CHANGELOG.md)과 [항목별 파일](../changelog/README.md)로 나뉩니다. 날짜별 ADR 진행 내역은 [상태 메모](../adr/log/README.md)와 [정리 전 대시보드](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/README.md)에서 찾습니다.
- [리뷰 기록](../adr/reviews/README.md)의 판정, 측정 조건과 결과는 당시의 근거입니다. 코드가 바뀌어도 당시 결과를 새로 측정한 값처럼 바꾸지 않습니다. 과거 파일을 가리킬 때는 해당 파일이 남아 있는 커밋을 연결합니다.
- `docs/adr/evidence/`의 로컬 근거는 새 checkout에 없을 수 있습니다. 문서에 결과와 조건을 적고 로컬 경로는 코드 서식으로 남깁니다. [ADR-248 테스트](../../apps/builder/tests/parity/adr248CatalogRealDom.browser.test.ts)가 읽는 기준선·기대값과 [ADR-349 접근성 검사](../../packages/shared/src/catalog/runtime/__tests__/adr349D1Exception.static.test.ts)가 읽는 결정문은 검증 입력입니다.

## 수정 후 확인

| 변경 대상           | 저장소 루트에서 실행             | 확인 범위                                                                                                           |
| ------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 개발 목차·참조 문서 | `pnpm docs:stale-symbols --docs` | 현재 문서에서 사라진 코드 이름을 인용하는지 살핍니다. 종료 코드는 규칙과 스킬 검사 결과이므로 문서 진단도 읽습니다. |
| ADR 리뷰            | `pnpm run codex:adr-reviews`     | 작성 도구 테스트와 저장된 리뷰의 형식을 확인합니다.                                                                 |
| 변경 이력           | `pnpm docs:changelog --check`    | 날짜와 제목 등 [항목 형식](../../.claude/rules/changelog.md)을 확인합니다.                                          |
| 전체 변경           | `pnpm run codex:preflight`       | 기본 검사를 실행합니다. 다른 변경이 섞인 경우 [경로별 검사](../../.agents/README.md)를 사용합니다.                  |

링크는 파일 위치를 기준으로 작성합니다. ADR을 완료 폴더로 옮기면 본문과 상세 설계, 목차, 관련 상태 메모에서 양방향 링크를 확인합니다. 파일을 정리할 때는 문서 외에도 테스트·스크립트·규칙에서 경로와 절 제목을 읽는지 확인합니다. 원본 삭제와 이동은 [저장소 작업 지침](../../AGENTS.md)을 따릅니다.
