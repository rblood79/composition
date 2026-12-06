---
name: react-spectrum
description: S2 의 시각 · prop 표면 (D2 — variant · size · isEmphasized · isQuiet · fillStyle) 을 확인할 때 사용하는 로컬 공식 문서 참조. DOM 구조 · 접근성 · 동작은 react-aria.
license: Apache-2.0
compatibility: Requires a React project with react-aria-components or @react-spectrum/s2.
metadata:
  author: Adobe
  website: https://react-spectrum.adobe.com/
  snapshotDate: 2026-10-15
  snapshotSource: https://react-spectrum.adobe.com/.well-known/skills/index.json
  refresh: pnpm skills:adobe-refresh react-spectrum
---

# react-spectrum API 참조

대상 컴포넌트나 동작에 해당하는 문서만 엽니다.
`references/components/`는 컴포넌트별 API, `references/guides/`는 공통 패턴입니다.
문서 이름은 `rg --files .claude/skills/react-spectrum/references`로 찾습니다.
전체 문서 분류가 필요할 때만 [문서 인덱스](references/index.md)를 사용합니다.

로컬 reference는 Adobe 공식 Agent Skill `react-spectrum-s2`의 2026-10-15 스냅샷입니다. `pnpm skills:adobe-refresh react-spectrum`으로 갱신합니다. [MANIFEST](references/MANIFEST.md)
Props/API(D2)는 프로젝트에 설치된 `@react-spectrum/s2`의 TypeScript 타입을 따릅니다.
문서 컴포넌트의 S2 대응 치수는 설치본의 해당 style macro·표에서 값과 배율을 확인합니다.
DOM·접근성은 RAC, 시각 구현은 프로젝트 catalog와 theme/tokens가 담당합니다. [프로젝트 정본](../../rules/ssot-hierarchy.md)
