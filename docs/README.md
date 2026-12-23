# Composition 문서

## 먼저 읽을 문서

| 주제              | 문서                                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 설치와 개발       | [시작하기](../README.md#quick-start) · [모노레포 구조](../README.md#project-structure)                                                                                               |
| 편집과 저장       | [Catalog 문서 모델](adr/completed/248-unified-catalog-document.md) · [Builder 편집 진입점](../apps/builder/src/builder/catalogRuntime/workspace.ts)                                  |
| 컴포넌트          | [DOM, 속성, 시각 규칙의 역할](../.claude/rules/ssot-hierarchy.md) · [스타일 수정 위치와 CSS 생성](reference/STYLING.md)                                                              |
| 레이아웃과 렌더링 | [Rust 레이아웃 엔진](adr/completed/916-unified-rust-engine.md) · [엔진에 전달하는 스타일](../.claude/rules/layout-engine.md) · [Canvas 렌더링](../.claude/rules/canvas-rendering.md) |
| 데이터            | [데이터 테이블 프리셋](reference/DATATABLE_PRESETS.md) · [컬렉션의 조회와 편집 상태](adr/completed/325-collection-runtime-store-three-layers.md)                                     |
| 파일 업로드       | [업로드 서버 계약](reference/upload/server-contract.md) · [Spring 참조 서버](../examples/upload-server-spring/README.md)                                                             |
| AI 패널           | [로컬 엔드포인트 설정](reference/AI_LOCAL_ENDPOINT.md) · [명령 실행](adr/completed/202-builder-ai-compiler-first-command-execution.md)                                               |

## 설계 결정과 검토

[ADR 대시보드](adr/README.md)에서 진행 중인 작업과 완료된 결정을 찾습니다.

- [완료된 결정](adr/completed/) · [상세 설계](adr/design/) · [상태 변경 기록](adr/log/README.md)
- [리뷰 기록과 스키마](adr/reviews/README.md) · [주제별 연구와 측정 자료](explanation/research/README.md)

## 문서 작성과 변경 이력

- [문서 구조와 관리 방법](reference/DOCUMENT_STRUCTURE.md)에서 자료의 위치와 갱신 절차를 확인합니다.
- [디자인 캔버스](design/)는 `docs/design/<주제>/`에 둡니다. [컴포넌트 일러스트](design/component-illustrations/README.md)에서 팔레트용 SVG와 미리보기를 확인합니다.
- [변경 이력](changelog/README.md)은 `pnpm docs:changelog`로 읽습니다. 2026년 12월 15일까지의 기록은 [보관본](CHANGELOG.md)에 있습니다.
