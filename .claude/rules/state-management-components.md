---
description: 컴포넌트 원본 (정의 소유 template · Library · Local page · template override 투영) 계약 — state-management.md §3 에서 분리
paths:
  - "apps/builder/src/builder/catalogRuntime/component*.ts*"
  - "apps/builder/src/builder/catalogRuntime/origin*.ts*"
  - "packages/shared/src/catalog/commands/component*.ts*"
  - "packages/shared/src/catalog/commands/instance*.ts*"
  - "packages/shared/src/catalog/commands/origin*.ts*"
  - "packages/shared/src/catalog/resolution/*.ts*"
  - "packages/shared/src/catalog/document/component*.ts*"
  - "packages/shared/src/catalog/document/graph*.ts*"
  - "packages/shared/src/catalog/transactions/*.ts*"
  - "packages/shared/src/catalog/runtime/origin*.ts*"
---

# 상태 관리 규칙 — 컴포넌트 원본 · Library page

> [state-management.md](state-management.md) §3 에서 분리 (2026-12-15) — 편집 파이프라인 · 히스토리 · 구독은 원래 파일. Why: [rule-why/state-management.md](../skills/composition-patterns/reference/rule-why/state-management.md) §3.

## 3. 핵심 규칙 — 컴포넌트 원본

- **컴포넌트 원본은 정의가 소유하는 template 이고 Local page 가 그것을 그린다 (ADR-279, 2026-10-21 — ADR-260 의 참조 모양 폐기)**: `createComponent` 는 정의 (`templateRootId` 소유 edge) 가 노드를 넘겨받고 부모 child list 의 그 자리에 새 instance 를 둔다 — 위치 키 (`POSITION_LAYOUT_KEYS`) 는 base · `responsive[bp]` 층마다 instance 의 같은 층으로 (`splitPositionLayers`), 중첩 추출 (Local 카드 안 노드) 은 바깥 instance 의 `descendantOverrides` · interaction · `showWhen` 주소를 같은 transaction 에서 새 instance 를 지나도록 재작성 (`rewriteAddressesThroughExtracted`, 바깥 정의의 property target 은 뺀다). 원본 판정은 `componentOriginOf` (= `definitionOfTemplateRoot` 가 component 정의) — 역색인은 소유 template 에도 같다. `dissolveComponent` = instance 전부 detach + 정의 · template 삭제, `duplicateDefinition` = ◆ ⌘D, 복사한 template 루트의 붙여넣기 = instance. Create component 의 이름은 `utils/componentNamePrompt.ts` (host 없으면 동기 기본 이름).
- **Components 탭의 Library · Local page 는 문서의 page 다 (ADR-282 Phase 3, 2026-10-25)**: `ProjectEntry.componentPageIds` (라우트 · Pages 목록 · Preview · publish 밖 — `withoutComponentPages`), 처음 열 때 runtime `load` step (History 없음) 으로 만든다. ◆ 칸은 원본을 `NodeEntry.originOf` 로 참조하고, Builder 가 그 원본 (표본 view entry 또는 정의 · override 소유 template 루트) 을 `graph.setViewChildren` 으로 그 칸의 `children` 앞에 그린다 — 저장 · export · 색인에는 없다. 명령 · transaction 은 `graph.commandReader` (그리는 자식 없는 graph) 로 읽고 stage 가 쓰기 · inverse 에서 그 id 를 지운다. 사용자에게 보이는 instance 수는 page 의 ◇ 를 빼고 센다 (`projectInstancesOf`). 저장 노드 id 는 `project:node:cp-<역할>-<hash>` (`componentPageNodeId` — 역할 `card` · `inst` · `theme` · `origin` · `local` 을 pick · hover helper 가 id 로 읽는다), body 는 3 열 grid 에 카드 직속, 카드는 제목 바로 뒤에 ◆ (와 slot 을 채운 ◇) 를 직접 담고 (Origin 줄 없음 — 그리는 위치는 `setViewChildren` 의 `at`), 그 뒤 줄은 grid 하나 — 컴포넌트 카드는 캡션 없이 샘플만 (◆ · ◇ 는 Layers 가 표시, 사용자 2026-10-25), theme 카드는 샘플 행 + 캡션 행 (값 이름 · 값). page 가 만든 값 (body grid · gap · padding …) 은 그 노드의 기본값 — Styles dirty · Reset 은 `catalogComponentPageBaseline` (`workspace.componentPageBaseline`) 과 비교하고 되돌린다 (사용자 보고 2026-10-25 「리셋 시 초기화」). `componentPageIds` 는 History 밖 load step 만 쓴다 — undo · redo 는 그 목록을 지금 값으로 둔다 (`withCurrentComponentPages`), 남아 있는 page 를 목록에서 빼는 step 은 `UNOWNED_ENTRY` 로 거부된다 (Why 2026-10-27: skill `domain-history-integration.md` 규칙 6). Library 가 잠긴 동안 (기본 — `workspace.setLibraryUnlocked`) 그 page 의 노드 · 표본 · 해제 사본은 어떤 편집도 받지 않는다 (`originView.ts` `catalogOriginEditCommand` → `LIBRARY_LOCKED` 안내).
- **template 노드 자신의 override 도 instance 에 투영된다 (ADR-260 Decision 11)**: 투영 자리의 override 는 「투영 경로의 owner 들 (바깥 instance → 안쪽 project template 노드), 바깥이 이김」 으로 읽는다 — `resolution/templateOwners.ts` (`overridesAt` · `layeredOverride` · `innerOwnerPlace`) 를 resolver · positions · fieldSource 가 같이 쓴다. template 노드의 `fillSlot` · `replace` 자식은 바깥 instance 의 template 자리 (`templatePath` 가 그 노드의 owned children 으로 들어간다 — `address.ts`) 이고 detach 는 사본으로 물질화한다. 한쪽 소비자만 바꾸면 Canvas · Layers · 패널 값이 갈린다.
- **원본 instance 인 template 자리는 자기 값을 안쪽 원본의 루트로 넘긴다** (`resolver.ts` `instanceRoot(...)` — Menu 의 Button 자리는 Button 원본의 instance 라 record 는 Button 원본의 루트다). 넘기는 visual 키 목록 · layout 에 그 자리 patch 의 breakpoint 층 (`patchLayers` · `templateLayers`) 과 patch layout 을 넣는다.
