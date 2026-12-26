# ADR-002 · Builder의 CSS 계층과 사용자 문서의 스타일

**Status** Accepted · 2024-01-01

## 현재 적용

편집 화면과 사용자가 만드는 페이지는 클래스 이름이 같아도 사용하는 테마와 불러오는 시트가 다르다. [ADR-305](305-builder-chrome-component-css-separation.md)에서 두 경로를 분리했다.

- Builder 패널과 도구는 [Builder 스타일 진입점](../../../apps/builder/src/builder/styles/index.css)과 [CSS 계층·토큰 규칙](../../../.claude/rules/css-tokens.md)을 따른다. 구조와 위젯, 개별 패널의 스타일을 계층별로 관리한다.
- 사용자 컴포넌트는 [시각 규칙 표](../../../packages/shared/src/catalog/generated/componentRulesTable.ts)와 활성 디자인 시스템에서 값을 읽는다. Skia가 그리는 모양과 DOM에 적용할 CSS가 같은 값을 사용해야 한다.
- 테마 변경과 디자인 시스템 교체는 [ADR-345](345-design-system-set-d3-values-and-shape.md)에서 다룬다. 기본값이나 상태별 모양을 바꾼 뒤에는 [생성 명령과 대상별 확인 방법](../../reference/STYLING.md)을 따른다.

초기 결정에 있던 `tailwind-variants`의 `tv()` 예제는 의존성에서 빠졌다. 현재 Builder는 ITCSS 구조와 Tailwind 4를 사용한다.

[정리 전 원문](https://github.com/rblood79/composition/blob/c73ed623014a2977753e6b84e460f28c21a881bb/docs/adr/completed/002-styling-approach.md)
