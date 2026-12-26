# ADR-115 · DesignKit 제거와 현재 편집 경로

[ADR-115](../completed/115-remove-designkit-system.md)는 2026년 4월 27일에 구현을 마쳤다. 당시 별도 패널과 전용 저장소로 관리하던 DesignKit을 제거해 테마와 변수 편집 경로가 중복되는 문제를 정리했다. 기존 패널 개선안과 DesignKit을 가져오는 계획도 이 결정으로 종료됐다.

## 현재 구현 확인

| 확인할 내용                              | 구현과 결정                                                                                                                                                     |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 편집기에서 사용할 수 있는 패널           | [패널 등록 목록](../../../apps/builder/src/builder/panels/core/panelConfigs.ts)과 [Themes 패널](../../../apps/builder/src/builder/panels/themes/)               |
| 프로젝트에 저장하는 테마와 디자인 시스템 | [문서 항목 타입](../../../packages/shared/src/catalog/document/types.ts)과 [디자인 시스템 명령](../../../packages/shared/src/catalog/commands/designSystems.ts) |
| 활성 디자인 시스템이 바뀔 때 적용할 규칙 | [ADR-345](../completed/345-design-system-set-d3-values-and-shape.md)와 [스타일 생성 절차](../../reference/STYLING.md)                                           |

## 당시 변경 근거

[변경 전 파일 목록과 단계별 검증 기록](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/design/115-remove-designkit-system-breakdown.md)은 제거 당시의 코드 구성을 설명한다. 이후 [통합 catalog 문서](../completed/248-unified-catalog-document.md)로 전환하면서 저장·편집 경로도 바뀌었다.
