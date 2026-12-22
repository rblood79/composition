---
name: evaluate
description: 실행 중인 Builder의 사용자 흐름과 시각·상태 동기화를 브라우저로 검증할 때 사용. Canvas↔Preview 시각 비교는 cross-check, 커밋 직전 확인은 verify.
argument-hint: [검증 대상 기능 + 완료 기준 (한 줄씩)]
---

# Builder 실동작 검증

요청한 완료 기준을 실제 브라우저에서 확인하고 PASS/FAIL/BLOCKED 와 재현 근거를 보고합니다.
기준이 없으면 변경에서 영향을 받는 사용자 흐름을 도출합니다.

현재 dev 서버와 대상 탭을 확인합니다. dev 서버는 5173 (병렬 worktree 는 `vite --port 5174` — [verify](../verify/SKILL.md) 의 서버 항목. `DEV_PORTS` 는 `pnpm dev:kill` 이 끌 포트만 정합니다),
브라우저 도구는 아래 §브라우저 도구 를 따릅니다. 로컬 실행이 요청 범위에
포함되면 기존 설정으로 서버를 실행해 확인합니다. 실행할 수 없으면 이유와 미검증 범위를 남깁니다.

## 브라우저 도구

verify · cross-check도 현재 실행 환경에 해당하는 절을 따릅니다.

### Codex

- **기본은 앱 내 브라우저(`iab`)**입니다. 현재 Builder 서버 주소를 확인하고 `cua_repl`에서
  `cua.createBrowserTab("iab", url, { visible: true })`로 검증 탭을 엽니다.
- **사용자 Chrome**을 지정했거나 로그인·프로젝트·열린 탭 상태가 필요하면 실행 중인 Chrome에 연결합니다.
  `--autoConnect`로 등록한 `chrome-devtools` MCP의 `list_pages`로 대상 URL을 찾고 `select_page`로 선택합니다.
  Chrome에 디버깅 연결 허용 요청이 뜨면 사용자가 허용한 뒤 진행합니다.
- MCP를 쓸 수 없으면 `cua_repl`의 `cua.listTabs({ browser: "chrome" })`와 `cua.getTab`으로 기존 탭을 선택합니다.
  macOS에서 브라우저 호스트가 응답하지 않으면 `cua.getApp("com.google.Chrome")`으로 기존 창의 화면을 확인합니다.
  새 탭이 필요한 작업은 연결된 사용자 프로필에서 엽니다. 기존 상태를 관찰할 수 없으면 해당 항목을 BLOCKED로 기록합니다.
- 독립된 인증 상태나 테스트 데이터를 준비하는 반복 검증에는 Playwright 하니스를 사용합니다.
  `chromium.launch({ channel: "chrome" })`는 별도 프로필을 실행하므로 사용자 Chrome 연결 경로에서 제외합니다.
- 보고에는 실제 수단(`iab`, Chrome DevTools MCP, `cua_repl`, Playwright, 사용자 확인)과 관찰한 결과를 적습니다.
  시각 비교에는 양쪽 스크린샷 파일을 남깁니다. 성능 측정에는 확인한 CPU 제한 값을 쓰고, 확인할 수 없으면 미확인으로 기록합니다.

### Claude Code

- **기본 = chrome-devtools-mcp** (`mcp__plugin_chrome-devtools-mcp_chrome-devtools__*`). 전용 프로필
  (`~/.cache/chrome-devtools-mcp/chrome-profile`) 로 Chrome 창을 따로 띄우므로 사용자 탭을 건드리지 않고,
  CPU throttle 없이 시작합니다. 성능 trace · heap snapshot · Lighthouse · source map 이 적용된 콘솔 stack 도 여기 있습니다.
- **Claude in Chrome** (`mcp__claude-in-chrome__*`) 은 사용자 Chrome 의 프로젝트 · 상태를 그대로 봐야 할 때,
  사용자가 자기 화면에서 지켜볼 때, 사용자가 이 도구를 지정할 때만 씁니다. `navigate` 에 tabId 를 빼면 사용자 탭이 이동합니다.
- **인증**: 전용 프로필은 처음에 `/signin` 으로 돌아갑니다. 코드는 입력하지 않습니다.
  `apps/builder/scripts/.auth-session.json` (하니스 storageState, gitignore) 의 `localStorage` 항목을 `evaluate_script` 로 넣은 뒤
  `/dashboard` 로 이동합니다. 프로필이 다음 실행에도 남으므로 한 번이면 됩니다.
- **스크린샷 · snapshot 파일**: devtools 의 `take_screenshot` · `take_snapshot` 은 `filePath` 를 줘야 파일로 남습니다.
  경로는 저장소 안이어야 합니다 (예: `.agent/runs/<run>/artifacts/`) — scratchpad 는 workspace root 밖이라 거부됩니다.
  Claude in Chrome 의 `screenshot` · `zoom` 은 따로 옵션을 주지 않아도 파일로 남습니다.
  결과에 나온 `source:` 경로의 파일을 `artifacts/` 로 복사합니다. 증거용은 `scale` 없이 찍습니다.
- **throttle**: 사용자 체감과 맞춰야 하면 devtools `emulate` 의 `cpuThrottlingRate: 4` (사용자 Chrome 설정과 같음).
- **병렬 세션**: 전용 프로필은 한 번에 브라우저 하나만 씁니다. 다른 세션이 쓰고 있어 열리지 않으면
  Claude in Chrome 또는 Playwright 하니스로 바꾸고 수단에 적습니다.

## 진입과 입력

- 저장된 인증 세션으로 `/dashboard` 에 바로 들어갑니다. `/signin` 코드 입력은 하지 않습니다.
- 요소는 사용자 경로 (팔레트 클릭 · Properties 편집) 로 심습니다. store 를 직접 건드려 넣은
  요소는 문서에 실리지 않아 검증이 비어 버립니다.
- 스크립트로 반복할 흐름은 headed Playwright 하니스 `apps/builder/scripts/<주제>-live.mjs`
  (`BUILDER_URL` 로 대상 서버 지정) 에 둡니다.
- 심은 요소는 고정 id 로 넣고 그 id 를 `removeTargets` 로 지웁니다. 정리에 `workspace.undo()` 를
  쓰지 않습니다 — history 는 프로젝트당 스택 하나라 사용자가 같은 탭에서 한 편집을 되돌리고,
  새로고침·HMR 은 스택을 비웁니다. 정리 전후 `workspace.history.getSnapshot()` 의 entry 에 남의
  항목이 섞였는지 보고, 사용자가 탭을 쓰는 중일 수 있으면 별도 live 전용 프로젝트를 씁니다
  (로컬 scratch 프로젝트의 데이터 손실은 보고 대상이 아닙니다).
- Compare Mode 는 CSS (왼쪽, Preview iframe) 와 Canvas (오른쪽) 두 전체 크기 화면을 겹쳐 두고
  가운데 손잡이로 노출 경계만 바꿉니다 (`Home` = Canvas 전체 · `End` = CSS 전체). 좌표 클릭은 경계
  왼쪽에서만 iframe 에 닿으므로 Preview 요소에는 직접 click 이벤트를 보냅니다. Preview 에서 누른 노드는 Builder 선택이 되어 다음 팔레트 추가가
  그 안으로 들어가고, Compare Mode 를 토글하면 iframe 이 교체되어 붙잡아 둔 참조가 죽습니다.

## 관찰

- Canvas·시각 결과는 foreground 또는 활성 RAF가 확인된 환경에서 측정합니다.
  hidden 탭의 stale overlay를 시각 근거로 사용하지 않습니다. Skia 캔버스 픽셀은 페이지 안에서
  읽을 수 없으므로 스크린샷을 찍어 분석합니다. 스크린샷은 파일로 남깁니다 (§브라우저 도구 — 증거로 씁니다). Compare Mode 에서 한쪽 전체 픽셀이 필요하면 손잡이를
  끝으로 옮깁니다 (경계 위치가 보이는 영역을 정합니다).
- 상태 변경은 Inspector·Canvas·Preview 반영과 Undo/Redo를 관련 범위에서 확인합니다.
- 컴포넌트 자식·slot·조건부 표시가 바뀌면 [RAC 조립 계약](../composition-patterns/rules/domain-rac-composition.md)의
  변경 범위 검증을 적용합니다. DOM 구조·상태 연결과 Canvas↔Preview 시각 판정을 구분합니다.
- 저장 관련 변경은 새로고침 후 hydration도 확인합니다.
- 시각 정합성은 `cross-check`를 사용하고, 동작 중 콘솔 오류와 키보드·focus도 살핍니다.

## 최악 데이터 점검

데모 데이터로 맞아 보이는 화면을 현실의 최악 값으로 깨 봅니다 — 사용자가 「깨지는지」 · 「최악 데이터」 를 요청할 때,
그리고 데이터를 그리는 컴포넌트 (Table · ListBox · GridList · Tree · Chart · Gantt · 반복 카드) 를 바꾼 뒤 권장합니다.

1. **필드 표부터**: 대상이 그리는 값 (열 · 라벨 · 배지 · 개수 · 날짜 · 이미지 · 빈 상태) 마다 출처 (바인딩 `fieldMap` · 열) 와
   상한을 적습니다 — 행 상한 `CATALOG_COLLECTION_ROW_LIMIT` (1,000), schema `required`, intake 값 표현 선언. 상한을 찾지 못하면
   그 자체가 발견입니다.
2. **데이터는 데모 데이터와 같은 길로**: 컴포넌트 · CSS 를 손으로 고쳐 깨짐을 만들지 않습니다.
   - preset 스키마로 되는 대상: Data 패널 → Add table → preset → 「Worst-case data (dev)」 (dev 서버에서만 보임) → 행 25 이상
     (카탈로그를 한 바퀴 돈다). 행 수 0 · 1 · 1,000 은 따로 만듭니다.
   - preset 에 없는 스키마 (Gantt 의 task · start · end 등): Add table → 붙여넣기 (JSON). 값은
     `packages/sample-data/src/worstCase.ts` 카탈로그에서 고르고, 그 컴포넌트만의 최악 (end < start · 같은 날 시작 · 끝 · 먼 날짜 ·
     깊은 부모 사슬) 을 더합니다.
3. **관찰은 Canvas 와 Preview 둘 다**: 「둘 다 깨짐」 (컴포넌트 결함) 과 「Canvas ≠ Preview」 (대칭 결함 → `/cross-check`) 를
   나눠 적습니다. 그 영역의 메모리 함정 (가상 스크롤 측정 · Intl.Collator 한글 · Chart 보기 상태) 을 먼저 읽습니다. 같은 checkout 에
   다른 세션의 미커밋 변경이 그 컴포넌트에 있으면 HEAD 와 대조한 뒤 원인을 판정합니다.
4. **고치기 전에 보고**: 값 · 자리 · 깨진 모양 · Canvas/Preview · 수정 제안을 표로 냅니다. 말줄임 vs 줄바꿈, 빈 값 표시 (`—` vs
   숨김) 처럼 사용자가 고를 항목은 따로 표시하고 고치지 않습니다. 수정 요청이 오면 `/fix` 로 넘깁니다.
5. 만든 표 · 노드는 삭제 명령으로 정리합니다 (§진입과 입력 — undo 금지).

## 보고

관찰한 행동 → 결과 → 증거 경로를 남깁니다. 임의 가중 점수로 기능 실패를 상쇄하지 않습니다.
기준마다 판정은 셋 중 하나입니다 — PASS (관찰했고 기대와 같다) · FAIL (관찰했고 다르다) ·
BLOCKED (관찰 자체가 성립하지 않았다: hidden 탭의 RAF 정지 · Skia 픽셀을 읽지 못함 · 서버 · 인증 · 도구 불가).
BLOCKED 는 결함도 통과도 아닙니다 — 막힌 이유와 풀 방법을 적고, FAIL · PASS 어느 쪽으로도 세지 않습니다.
재시도는 실행별 증거 폴더를 사용해 첫 실패의 로그·결과·스크린샷을 덮어쓰지 않습니다.

결과는 ADR 의 `### Live Exercise` 절에 그대로 옮길 수 있는 형태로 적습니다 — 날짜 · 시나리오 ·
결과 (PASS/FAIL/BLOCKED 수) · 실제 사용한 브라우저 도구 또는 사용자 확인 · 콘솔 오류 수 · CPU throttle 상태.
콘솔이나 throttle 값을 읽을 수 없으면 미확인으로 적습니다.
검증만 요청되면 보고하고, 수정까지 요청되면 발견한 범위의 문제도 해결합니다.
