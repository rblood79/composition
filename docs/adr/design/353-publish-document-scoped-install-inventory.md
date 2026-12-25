# ADR-353 Phase 0 인벤토리 — 색인

> [breakdown §10](353-publish-document-scoped-install-breakdown.md#10-phase-0-기록-2026-12-25) 의 원자료다. 기준 커밋 `8a147fa803` (제품 코드는 `576e90ae1a` 와 같다) · 2026-12-25. 읽기 전용 조사 — 제품 코드 변경 0.

| 부                                                                       | 내용                                                             | breakdown §6 항목 | 쓰는 Phase |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------- | ----------------- | ---------- |
| [1부](353-publish-document-scoped-install-inventory-validation.md)       | 검증이 library 에서 읽는 것 · 정의를 만드는 중의 암묵 의존       | 5 · 11            | 1 · 3      |
| [2부](353-publish-document-scoped-install-inventory-dom.md)              | DOM 대응표 · 실행 중에 만드는 UI · lazy 묶음의 CSS               | 7 · 8 · 15        | 2 · 4 (G3) |
| [3부](353-publish-document-scoped-install-inventory-extension-points.md) | 확장 지점 (전용 호출 자리 · 순서 의존) · 조회가 실패할 때의 상태 | 6 · 16            | 4          |

## 읽는 법

- 세 부는 서로 다른 조사자가 따로 쓴 기록을 그대로 실은 것이다. 조사 방법과 「전수에 자신 없는 영역」 은 각 부 안에 있다. 요약 · 수치 대조 · 설계에 반영한 것은 breakdown §10.5 · §10.6 · §10.10 ~ §10.14 에 있다.
- 각 부가 「breakdown 에 없다 · 다르다」 고 적은 것은 조사 시점의 breakdown 기준이다. 그 차이는 breakdown §2.5 · §2.6 · §2.8 · §2.10 · §3.3 · §3.5 · §3.7 · §3.8 에 반영했다.
- 2부 C-2 의 `apps/builder/dist` 는 Phase 0 실행자가 이 커밋에서 만든 배포 설정 빌드다 (2부는 출처를 추정으로 적었다).
- 각 부가 「다른 작업자가 고치던 breakdown」 이라 적은 것은 Phase 0 실행자의 §10 기록이다.
- 표의 줄 번호는 기준 커밋의 것이다. 이후 Phase 에서 파일이 바뀌면 심볼 이름으로 찾는다. 줄 번호 · 심볼 · 함수 이름은 TypeScript AST 추출 결과이고, 호출 형태 · 분류 · 「없을 때의 동작」 은 코드 판독이다 (실행 대조는 각 Phase 의 Gate).

## 실행자가 다시 센 값

조사 기록의 수치 가운데 설계에 쓰는 것은 실행자가 따로 확인했다.

| 값                                                                                                                                     | 확인 방법                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 대응표 key 수 — `CATALOG_RAC_COMPONENTS` 41 · `bindings` 58 · `INTERNAL_RENDERERS` 37 · `DELEGATED` 96 · `RAC_NATIVE_SLOT_CONTEXTS` 47 | TypeScript AST 로 object literal 의 property 수를 다시 셈         |
| `import * as RAC` 네 파일                                                                                                              | `grep`                                                            |
| preload 목록에 진입 CSS 가 든 Publish 청크 둘                                                                                          | dist 청크의 `__vite__mapDeps` 목록                                |
| `fill` 의 원복이 task 단위이고 원복 안 `buildLayout()` 실패가 `fill` 밖으로 나간다                                                     | `compositionRoot.ts` 의 `restore` · `fill` 본문                   |
| snapshot 수신 중 `createRoot` 가 실패하면 runtime 은 새것 · root 는 옛것                                                               | `catalogPreviewSession.ts` 의 구독 콜백 · `receiver.ts` `publish` |
| `toastShapeId` · `GANTT_TASK_TEMPLATE` 의 읽는 자리                                                                                    | `grep`                                                            |
