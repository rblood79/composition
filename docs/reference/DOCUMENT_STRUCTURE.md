# 문서 구조와 관리 방법

[문서 목차](../README.md)에서 주제별로 자료를 찾을 수 있습니다. 새 문서를 쓸 때는 독자가 현재 사용법을 찾는지, 결정 당시의 근거를 찾는지 먼저 구분합니다.

## 문서를 둘 위치

| 목적                        | 위치                                                       | 작성 기준                                                                   |
| --------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| 설정과 사용법, 서버 계약    | [reference/](./)                                           | 구현이 바뀌면 같은 문서의 예시와 명령도 갱신합니다.                         |
| 설계 결정과 구현 근거       | [adr/](../adr/README.md)                                   | 본문에는 결정과 상태를, 상세 설계에는 단계별 작업과 검증 결과를 기록합니다. |
| 제품 비교, 기술 조사와 측정 | [explanation/research/](../explanation/research/README.md) | 조사 시점의 버전, 조건, 한계와 후속 결정을 구분합니다.                      |
| 사용자에게 보이는 변경      | [changelog/](../changelog/README.md)                       | 변경 항목마다 파일 하나를 작성합니다.                                       |
| 디자인 캔버스               | [design/](../design/)                                      | 주제별 폴더에 `canvas.json`과 아트보드별 `*.dc.html`을 함께 둡니다.         |

## 참조 문서

- [스타일 수정 위치와 CSS 생성](STYLING.md)에서 Builder, Canvas, Preview, Publish별 수정 위치와 생성 명령을 확인합니다.
- [데이터 테이블 프리셋](DATATABLE_PRESETS.md)에서 테이블 생성, 샘플 행과 계층 관계 설정을 확인합니다.
- [AI 패널의 로컬 엔드포인트 설정](AI_LOCAL_ENDPOINT.md)에서 Ollama 연결, 역할별 프로파일, 키 보관과 오류 대응을 확인합니다.
- [업로드 서버 계약](upload/server-contract.md)에서 TUS 요청과 응답, 오류 처리, 참조 서버와의 호환 조건을 확인합니다.

저장소와 패키지 구성은 [루트 README](../../README.md#project-structure)에, 컴포넌트의 동작·속성·스타일을 결정하는 기준은 [공용 규칙](../../.claude/rules/ssot-hierarchy.md)에 정리합니다.

## 설계부터 완료까지

1. **계획** — [ADR 작성 규칙](../../.claude/rules/adr-writing.md)에 따라 `docs/adr/NNN-주제.md`에 결정을 기록합니다. 여러 단계로 진행하면 `docs/adr/design/NNN-주제-breakdown.md`에 단계별 계획을 둡니다.
2. **구현과 검토** — 상세 설계에 진행 상황과 검증 근거를 남깁니다. 리뷰는 [리뷰 기록 스키마](../adr/reviews/README.md)에 따라 기록 도구로 작성합니다. 로컬 전용 측정 파일이 없어도 검증 범위와 결과를 읽을 수 있게 씁니다.
3. **상태 변경** — [ADR 대시보드](../adr/README.md)의 현황을 맞추고 [상태 메모](../adr/log/README.md)를 `docs/adr/log/YYYY-MM-DD-NNN-주제.md`에 추가합니다.
4. **구현 완료** — 구현을 검증하고 Implemented로 전환할 때 ADR 본문을 `docs/adr/completed/`로 옮깁니다. 상세 설계는 `docs/adr/design/`에 두고 양쪽의 상대 링크를 확인합니다. [ADR-351 본문](../adr/completed/351-hierarchy-relation-kind-declared-on-collection.md)과 [상세 설계](../adr/design/351-hierarchy-relation-kind-declared-on-collection-breakdown.md)가 한 예입니다.

## 변경 이력과 링크 관리

- [변경 이력 규칙](../../.claude/rules/changelog.md)에 해당하면 `docs/changelog/YYYY-MM-DD-주제.md`를 추가하고 `pnpm docs:changelog --check`로 검사합니다. [보관본](../CHANGELOG.md)은 수정하지 않습니다. 이번 달 기록만 두며 지난 기록은 Git 이력에서 찾습니다.
- 새 참조 문서나 연구 자료를 추가하면 [문서 목차](../README.md) 또는 [연구 목차](../explanation/research/README.md)에서 찾을 수 있도록 연결합니다. 같은 안내를 여러 곳에 복사하지 않습니다.
- 현행 문서는 저장소 기준 상대 링크를 사용합니다. 파일을 옮기거나 삭제할 때는 목차, ADR, 코드 주석과 검사 스크립트도 확인합니다. 이미 끝난 결정의 근거를 인용해야 한다면 당시 원문이 남아 있는 커밋으로 연결하고, 해당 결정과 측정값은 그대로 보존합니다.
- 더 이상 적용되지 않는 문서는 별도 보관 폴더를 만들지 않고 Git 이력에 남깁니다. 로컬 전용 산출물을 저장소 링크로 안내하지 않습니다.
