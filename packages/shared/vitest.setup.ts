// 아이콘 전체 — Builder · Preview 가 시작 때 설치하는 것을 테스트에서도 (`@composition/rendering`
// `icons/iconRegistry.ts`). Publish 의 일부 설치 경로를 재는 테스트는 `vi.resetModules()` 로 등록부를
// 새로 읽는다.
import "@composition/rendering/icons/lucideIcons";

// DOM family 전체 — Builder · Preview 진입이 시작 때 설치하는 것을 테스트에서도 (ADR-353 `domFullInstall.ts`).
// 정적 import 가 아니라 `beforeAll` 의 동적 import 다: setup 파일의 정적 import 는 테스트 파일의 `vi.mock` 보다
// 먼저 모듈을 만들어, 그 모듈이 가짜가 아닌 원본을 쥔 채 캐시에 남는다 (`tabsTreeFieldRoles.test.tsx` 가 그렇게
// 깨졌다). `vi.resetModules()` 뒤에 DOM 을 그리는 테스트는 등록부도 새것이므로 이 모듈을 직접 다시 import 한다.
import { beforeAll } from "vitest";

beforeAll(async () => {
  // (`window` · `document` 를 흉내 낸 측정 · 계산 테스트 — `vi.stubGlobal("window", …)` — 에서는 건너뛴다:
  //  react-aria 가 import 때 `window.HTMLElement.prototype` 을 읽어 실패한다. `window` 가 아예 없는 node
  //  환경에서는 설치한다 — 표의 내용을 읽는 정적 테스트가 거기서 돈다.)
  if (typeof window !== "undefined" && typeof window.HTMLElement !== "function")
    return;
  await import("./src/catalog/runtime/domFullInstall");
  // (The whole DOM runtime is transformed on first import: past the 10 s hook default on a
  //  loaded machine — the same work a static import does without a limit.)
}, 60_000);
