# SSOT 체인 — 역사 · 용어 · ADR 관계

> [ssot-hierarchy-context.md](../../../rules/ssot-hierarchy-context.md) 에서 옮긴 §0 · §2 · §5 (2026-12-03 — catalog · rendering · Canvas 파일을 읽을 때마다 함께 로드되던 배경 설명을 필요할 때 읽는 참조로). 절 번호는 인용 안정성을 위해 그대로 둔다.

## 0. 역사적 맥락 (왜 이 구조인가)

1. **Phase 1**: Builder와 Preview 모두 DOM/CSS — Spec 불필요, 정합성 문제 없음
2. **Phase 2**: 대규모 프로젝트 한계 → Builder를 WebGL/Skia로 전환. Preview는 DOM/CSS(React Aria Components) 유지 → **두 화면 정합성 문제 발생**
3. **Phase 3**: SSOT 원칙 + Spec 도입 (정합성 복구 목적)
4. **ADR-063 charter 작성 시점 (2026-04-13)**: 원칙 미준수로 정합성 재발 — 본 규칙은 그 재발 방지 명문화
5. **ADR-142 · ADR-248**: D3 SSOT 를 컴포넌트당 spec 에서 catalog + theme/tokens 로 재정의하고 spec 파일을 전부 삭제 (§5)

## 2. 용어 사전

| 용어                         | 정의                                           | 적용 대상                                        |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| **SSOT (Source of Truth)**   | 단일 source. 해당 domain 내에서 유일 정의 권한 | D3에서 catalog 에만 적용 (Frame/Group/Slot 포함) |
| **권위 (authority)**         | domain 전체를 지배하는 외부 기준               | D1에서 RAC에만 적용                              |
| **reference**                | 설계 시 참조하는 외부 원천 (결정권 없음)       | D2에서 RSP에 적용                                |
| **consumer**                 | SSOT에서 파생되어 결과를 소비                  | D3의 Builder(Skia) / Preview(DOM+CSS)            |
| **symmetric**                | 두 consumer가 대등 — 한쪽이 다른 쪽 기준 아님  | D3의 Skia ↔ CSS                                  |
| **직접 consumer (direct)**   | SSOT에서 직접 파생                             | Skia, catalog generated CSS (`generate-css.ts`)  |
| **간접 consumer (indirect)** | 중간 변환 경유                                 | Preview(binding→CSS→DOM), Publish                |

## 5. 주요 ADR과의 관계

- **ADR-036 (Spec-First, Superseded by ADR-142)**: 컴포넌트당 spec 파일을 D3 SSOT로 둔 메커니즘 — ADR-142로 폐기. 역사적 기록으로 보존
- **ADR-057/058 (Text Spec-First Phase 1~4)**: D3 내부 정리 (spec 시대). Phase 5 Deferred = D1(DOM 구조)을 RAC에 맡긴 결정 — 본 규칙에 완전 정합
- **ADR-059 (skipCSSGeneration 해체)**: D3 내부 정리 (spec 시대). "CSS가 SSOT에서 파생되어야" = D3 symmetric consumer 복원
- **ADR-062 (Field variant 제거)**: D2 정리. RSP 미규정 prop 제거 + RSP 규정 prop(isQuiet) 보강
- **ADR-063 (본 charter)**: 본 규칙의 ADR 형식 정식화
- **ADR-142 (Starter/Spec Component System Cutover, Implemented 2026-06-02)**: D3 SSOT를 컴포넌트당 spec 파일에서 catalog(`COMPONENT_RULES_TABLE`) + theme/tokens root collection으로 재정의. ADR-036/907/908의 spec 스키마 메커니즘을 폐기 (907/908 의 primitive · fill 계약은 `packages/rendering` 에 존속, spec 파일은 ADR-248 에서 전부 삭제)
