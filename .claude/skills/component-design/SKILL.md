---
name: component-design
description: Composition의 새 컴포넌트, 기존 컴포넌트의 시각 설계·시안, S2 기능 적용에 사용. 승인된 시안의 구현과 검증 범위를 정할 때도 참조.
---

# 컴포넌트 설계·구현

## 시각 설계

- 기존 컴포넌트는 사용자가 바꾸려는 상태의 실제 구조와 모습을 확인합니다. 현재 화면이나 기존 캡처에서 확인할 수 없는 치수·배치는 해당 상태를 열어 잽니다. 새 컴포넌트는 지정 레퍼런스와 대응하는 실제 부품을 출발점으로 삼습니다.
- 문서에 배치하는 컴포넌트의 S2 대응 치수는 설치된 `@react-spectrum/s2`의 해당 부품과 배율에서 확인하고, 프로젝트 토큰과 catalog rule에 대응시킵니다. 이 대응은 기본 디자인 시스템 한 벌 (S2) 의 것입니다 (ADR-345) — 실행 코드는 rule 표를 `activeComponentRulesTable()` 로 읽습니다. 사용자 지정 레퍼런스·승인된 예외는 적용할 부분을 구체적으로 남깁니다. Builder 패널은 해당 패널의 실제 DOM·chrome 토큰을 기준으로 합니다. [시각 계약](../../rules/ssot-hierarchy.md#d3-시각-스타일)
- 요청된 시안이나 설계서에는 바뀌는 부품·상태와 결과를 확인할 기준을 담습니다. 예를 들어 선택 표시 위치를 바꾸면 여러 줄 라벨에서 어느 줄에 정렬되는지 보여줍니다. 설계만 요청된 경우 여기서 마칩니다.

## 승인 후 구현

구현 요청을 받으면 채택된 시안·확정한 상태·의도한 예외를 기존 대화나 설계서에서 이어받습니다.
기존 부품의 간격처럼 결과가 정해진 수정은 해당 rule·토큰 또는 패널 스타일에서 시작합니다.
새로운 부품·prop·동작이 필요한 경우 아래에서 해당하는 계약을 확인합니다.

- API 확인은 `react-aria` 또는 `react-spectrum`의 대상 reference만 읽습니다.
  S2 전용 동작·DOM 측정·상태 흐름이 문서로 불명확하면 Adobe 공식 소스에서 확인합니다.
- 신규 등록은 [등록 경로](references/registration.md)의 타입·기본 props·catalog·origin template·
  Preview·Skia 소비 경로를 적용합니다. 필요한 경로만 변경합니다.
- 자식·slot·상태 조립은 [RAC 조립 계약](../composition-patterns/rules/domain-rac-composition.md)을
  적용합니다. 전환된 family와 미전환 제한을 현재 코드에서 구분합니다.
- 기능의 동작 정책 (검증 시점 · 선택 · 필터 · 로딩 · 빈 상태 · 삭제와 되돌리기 · 끌기 대안) 을 정할 때는
  [UX 동작 체크리스트](references/ux-behavior-checklist.md)로 빠진 결정을 찾습니다. 정본이 아니며
  RAC·S2·catalog와 다르면 그쪽을 따릅니다.
- RAC는 unstyled이며 시각 정본은 catalog입니다. Frame/Group/Slot도 같은 경로이며
  새 spec 파일이나 TAG_SPEC_MAP 경로를 추가하지 않습니다.
- 새 의존성은 현재 ADR의 bundle 계약과 승인된 예외를 확인합니다. 오래된 500KB 예시를
  최신 승인 상한이나 만료 기록 대신 사용하지 않습니다.

등록이 바뀌면 등록 테스트를, 키보드·focus 동작이 바뀌면 실제 조작을 확인합니다.
시각 구현은 승인 기준과 맞는지 확인합니다. 문서 컴포넌트는 [cross-check](../cross-check/SKILL.md)로 Canvas·Preview를 같은 상태에서 대조하고, Builder 패널은 변경한 화면에서 확인합니다.
