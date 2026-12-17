#!/usr/bin/env node
// perf-baseline.mjs — Builder 성능 기준선 하니스 (Phase 0, 2026-09-02).
//
// lane `frame` (churn): 상호작용 부류별로 D ms 동안 드라이버를 돌리며 페이지 안 기록기가
//   rAF gap 분포·드롭·JS 할당률·GC 횟수·longtask·__composition_PERF__ 라벨·commandStream
//   miss 를 모은다. headless 는 rAF 60Hz + SwiftShader 라 flush 축은 부풀고 절대값이 아닌
//   같은 조건끼리의 비교치다 — 절대값은 --headed (실제 GPU·display cadence) 로.
//
// lane `leak` (retention): 상호작용 사이클 ×N 을 돌리고 매 사이클 끝에 강제 GC 후
//   JS 힙·DOM 노드·리스너·ArrayBuffer(WASM 포함)·Skia 캐시 크기를 기록해 사이클당
//   기울기로 누수를 판정한다. 할당률(churn) 은 보지 않는다 — 그건 lane `frame`.
//
// 부팅 절차는 adr187-presentation-baseline.mjs 와 같다 (dev 서버 + 저장된 세션 +
// dashboard 에서 격리 프로젝트 생성, 또는 --project-url 로 기존 프로젝트).
//
//   pnpm perf:baseline -- --lane leak [--cycles 20] [--warmup 3]
//     [--actions panels,pages,select,edit,zoom] [--project-url <url>] [--headed]
//   pnpm perf:baseline -- --lane frame [--duration-ms 3000] [--seed-count 60]
//     [--selection-driver external-props|id-only] (기본 external-props: 기존 baseline 보존)
//     [--save-storage-state <path>] (격리 프로젝트 IndexedDB 포함, 후속 persistent run용)
//     [--pointer-exercise] (Skia canvas hit-test 실포인터 클릭 1회 + 선택 결과 기록)
//     [--classes idle,pan,zoom,select,multi-select-edit,edit,panel-resize,page-switch,panel-toggle,layers-scroll,hover,drag,marquee]
//        (hover · drag · marquee = 실포인터 — catalog Builder 전용, zoom 1 고정 카메라)
//     [--pages N] (시드 페이지 수, 기본 2 — ADR-221 G2 는 22)
//     [--zoom Z] (시드 뒤 초기 줌 0.1~5 — DEV 훅 __composition_APPLY_VIEWPORT__, 22 페이지 전부 뷰포트 안 = 0.1)
//     [--serve-dist <dir>] [--dist-port 4190] (production 레인 — `pnpm perf:build-dist` 산출물을
//        정적 서버로 띄워 BUILDER_URL 대신 잰다. React DEV 부담 없는 값 · 프로필 이름은 sourcemap
//        으로 복원 (profile.topResolved) · head 는 빌드한 commit. perfDist.mjs)
//     [--call-counts] (CDP precise coverage 로 부류당 V8 함수 호출 수 — 결정적 카운트. 커버리지가
//        최적화를 막아 wall-clock 이 부풀므로 이 run 의 gap/taskMs 는 비교 인용 금지)
//
// 결정적 카운트 (`results.<부류>.counts`, 2026-09-27): wall-clock 은 실행마다 흔들려 ratchet
//   게이트가 못 된다 (claude.dev "how we made claude.ai faster" — Valgrind Ir · React commit ·
//   layout/style-recalc · DOM mutation 카운트로 hill-climb). 같은 시드 + --fixed-inputs 면 실행
//   간 동일해야 하는 값만 모은다: perf 라벨 count · Skia 캐시 hit/miss · CDP LayoutCount /
//   RecalcStyleCount · DOM mutation · React dev "Components ⚛" measure 수 · layout version delta ·
//   (--call-counts) V8 함수 호출 수 + 앱 코드 상위 함수.
//
// 진단 전용 환경 변수 (ratchet 키 아님, 2026-12-02): `PERF_TOP_FN=N` (앱 상위 함수 수, 기본 20) ·
//   `PERF_INIT_SCRIPT=<path>` (페이지 init script — `window.__fiberProbe` 를 두면 그 snapshot 이
//   `results.<부류>.counts.fiberProbe`) · `PERF_TRACE=<dir>` (부류 창마다 devtools timeline trace
//   `<부류>.json`, `--profile` 이면 JS self-profile 원본 `<부류>.jsprofile.json`). React dev 렌더의
//   컴포넌트 이름별 상위 40 은 `counts.reactRenderTop`.
//
// 결과: <out>/leak-<ts>.json + stdout 마크다운 표. 판정 기준 (warm-up 제외):
//   기울기 > 지표별 문턱 AND 증가 스텝 비율 ≥ 0.6 → LEAK? (조사 대상)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CATALOG_STORE_FACADE_SCRIPT } from "./perfCatalogFacade.mjs";
import { seedAppPages } from "./perfAppFixture.mjs";
import {
  PERF_IMAGE_COUNT,
  assignPerfImageFills,
  installPerfImageRoutes,
  perfImageUrl,
  storePerfImageAssets,
} from "./perfImageFixture.mjs";
import {
  createFrameResolver,
  readDistBuild,
  resolveProfiles,
  serveHarnessDist,
} from "./perfDist.mjs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const DEFAULTS = {
  baseUrl: process.env.BUILDER_URL ?? "http://localhost:5173",
  storageState: resolve("apps/builder/scripts/.auth-session.json"),
  saveStorageState: null,
  pointerExercise: false,
  lane: "leak",
  cycles: 20,
  warmup: 5,
  seedCount: 60,
  actions: ["panels", "pages", "select", "edit", "zoom"],
  out: "/private/tmp/perf-baseline",
  headed: false,
  projectUrl: null,
  mode: "series", // series | attribute | retainers
  attributeCycles: 10,
  retainerClass: "Object",
  retainerProps: ["parent_id", "page_id"],
  retainerSamples: 40,
  durationMs: 3000,
  // 레일 버튼 aria-label 로 연다 — Properties · Styles 는 ADR-252 로 Design 하나 (id properties).
  openPanels: ["navigator", "design"],
  profile: false,
  instrumentation: "on",
  frameCapture: false,
  gpuTimer: false,
  cpuThrottle: 1,
  cpuTimeDomain: "timeTicks",
  buildId: null,
  serveDist: null,
  distPort: 4190,
  fixtureKind: "mixed",
  editTarget: "seed",
  pages: 2,
  gridGap: null,
  pageColumns: null,
  zoom: null,
  fixedInputs: false,
  callCounts: false,
  coldEntries: 0,
  selectionDriver: "external-props",
  // ADR-330 Phase 0 (진단 — ratchet 기준이 될 수 없다, `harnessArgsFrom` 이 거부): select 부류의 선택열.
  //   default = seed 를 차례로 · same-type = 가장 많은 type 만 · cross-type = 많은 두 type 을 번갈아 ·
  //   deselect = 같은 type 의 선택 · 해제를 번갈아. designTab = Design 패널 탭 (properties · layout · style · text).
  selectOrder: "default",
  designTab: "properties",
  // ADR-273 Phase 0: DPR · viewport · 팬 속도 (normal = 휠 24 CSS px, fast = 96)
  dpr: 1,
  viewport: { width: 1440, height: 900 },
  // ADR-274: 모니터 크기 (`window.screen`) — auto 열 수의 입력. null = Playwright 기본 (= viewport)
  screen: null,
  panSpeed: "normal",
  // ADR-273 Phase 0: content 여백 상한 후보 (device px, dev 빌드 전용 — null = 지금 식)
  contentPadMax: null,
  classes: [
    "idle",
    "pan",
    "zoom",
    "select",
    "edit",
    "panel-resize",
    "page-switch",
    "panel-toggle",
    "layers-scroll",
  ],
};

export function parseArgs(argv) {
  const options = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    const next = argv[i + 1];
    if (value === "--base-url") options.baseUrl = next;
    else if (value === "--storage-state") options.storageState = resolve(next);
    else if (value === "--save-storage-state")
      options.saveStorageState = resolve(next);
    else if (value === "--lane") options.lane = next;
    else if (value === "--cycles") options.cycles = Number(next);
    else if (value === "--warmup") options.warmup = Number(next);
    else if (value === "--seed-count") options.seedCount = Number(next);
    else if (value === "--actions") options.actions = next.split(",");
    else if (value === "--out") options.out = next;
    else if (value === "--project-url") options.projectUrl = next;
    else if (value === "--mode") options.mode = next;
    else if (value === "--attribute-cycles")
      options.attributeCycles = Number(next);
    else if (value === "--retainer-class") options.retainerClass = next;
    else if (value === "--retainer-props")
      options.retainerProps = next ? next.split(",").filter(Boolean) : [];
    else if (value === "--retainer-samples")
      options.retainerSamples = Number(next);
    else if (value === "--duration-ms") options.durationMs = Number(next);
    else if (value === "--selection-driver") options.selectionDriver = next;
    else if (value === "--select-order") options.selectOrder = next;
    else if (value === "--design-tab") options.designTab = next;
    else if (value === "--instrumentation") options.instrumentation = next;
    else if (value === "--cpu-throttle") options.cpuThrottle = Number(next);
    else if (value === "--cpu-time-domain") options.cpuTimeDomain = next;
    else if (value === "--build-id") options.buildId = next;
    else if (value === "--serve-dist") options.serveDist = resolve(next);
    else if (value === "--dist-port") options.distPort = Number(next);
    else if (value === "--fixture-kind") options.fixtureKind = next;
    // ADR-265 불리 케이스: edit 부류의 대상 — seed (기본, seedIds[1] 폭) | body (page body 배경 —
    //   서브트리 확장이 문서 전체인 편집) | spread (seedIds 를 차례로 폭 편집 — 서로 다른 자리
    //   splice 로 piece-table segment 가 쌓이는 경우, 뒤 부류는 그 상태에서 잰다)
    else if (value === "--edit-target") options.editTarget = next;
    else if (value === "--pages") options.pages = Number(next);
    else if (value === "--grid-gap") options.gridGap = Number(next);
    // 페이지 grid 열 수 고정 (기본 = 문서 기본 `auto` — 보이는 폭 · 배율로 정해진다). auto ↔ 고정 대조용.
    else if (value === "--page-columns") options.pageColumns = Number(next);
    else if (value === "--zoom") options.zoom = Number(next);
    else if (value === "--cold-entries") options.coldEntries = Number(next);
    else if (value === "--classes") options.classes = next.split(",");
    else if (value === "--dpr") options.dpr = Number(next);
    else if (value === "--viewport") {
      const [width, height] = next.split("x").map(Number);
      options.viewport = { width, height };
    } else if (value === "--screen") {
      const [width, height] = next.split("x").map(Number);
      options.screen = { width, height };
    } else if (value === "--pan-speed") options.panSpeed = next;
    else if (value === "--content-pad-max")
      options.contentPadMax = Number(next);
    else if (value === "--profile") {
      options.profile = true;
      continue;
    } else if (value === "--frame-capture") {
      options.frameCapture = true;
      continue;
    } else if (value === "--gpu-timer") {
      // capture 와 별도 — GPU 지표가 필요한 run 에서만. CPU A/B 는 off 로 잰다.
      options.gpuTimer = true;
      continue;
    } else if (value === "--fixed-inputs") {
      options.fixedInputs = true;
      continue;
    } else if (value === "--call-counts") {
      options.callCounts = true;
      continue;
    } else if (value === "--open-panels")
      options.openPanels = next ? next.split(",").filter(Boolean) : [];
    else if (value === "--headed") {
      options.headed = true;
      continue;
    } else if (value === "--pointer-exercise") {
      options.pointerExercise = true;
      continue;
    } else continue;
    i += 1;
  }
  if (!["external-props", "id-only"].includes(options.selectionDriver))
    throw new Error(`selection driver ${options.selectionDriver}`);
  if (
    !["default", "same-type", "cross-type", "deselect"].includes(
      options.selectOrder,
    )
  )
    throw new Error(`select order ${options.selectOrder}`);
  if (!["properties", "layout", "style", "text"].includes(options.designTab))
    throw new Error(`design tab ${options.designTab}`);
  if (!["on", "off"].includes(options.instrumentation))
    throw new Error(`instrumentation ${options.instrumentation}`);
  if (!Number.isFinite(options.cpuThrottle) || options.cpuThrottle < 1)
    throw new Error("cpu throttle must be >= 1");
  if (!["timeTicks", "threadTicks"].includes(options.cpuTimeDomain))
    throw new Error("cpu time domain");
  // ADR-228 G0/G4 — `buttons` (plain Button 격자) 와 `button-refs` (같은 격자를
  //   `component-button` origin 의 ref instance 로) 는 같은 시드의 ref 0% / 100% 두 arm.
  // ADR-229 G3 — `forms` (Form origin subtree 를 plain 으로 펼친 격자) 와 `form-refs` (같은 격자를
  //   `component-form` instance — 자식이 origin instance 라 3단 실체화) · `taggroups` / `taggroup-refs`
  //   (8 item chip projection) 도 같은 시드의 ref 0% / 100% 두 arm.
  // ADR-253 G6 — `fields` (palette field instance 격자: 부품이 원본 instance 인 조합 컴포넌트) 는
  //   catalog runtime 에서 도는 조합 fixture 다 (위 ref 계열은 옛 앱 전용).
  // ADR-230 G3 — `button-refs-stateful` (같은 ref 격자, 홀수 instance 가 `isDisabled:true` = 상태 50%)
  //   vs `button-refs` (상태 0%) — 상태 overlay 의 scene.build 비용.
  if (
    ![
      "mixed",
      "text",
      "refs",
      "buttons",
      "button-refs",
      "button-refs-stateful",
      "forms",
      "form-refs",
      "taggroups",
      "taggroup-refs",
      "fields",
      "nested-flex",
      "app-pages",
      // ADR-270 Phase 0: the same 22 pages with an image fill on every Image box — static URLs the
      //   harness holds (`page.route`) · `asset:` refs uploaded through the Fill panel's writer.
      "app-pages-images",
      "app-pages-images-asset",
      "sticky-lists",
      "scroll-boxes",
      // ADR-272 Phase 0: `app-pages` 생성기로 `--pages N` 장 · `--grid-gap G` (기본 80) — 규모 전용.
      "many-pages",
    ].includes(options.fixtureKind)
  )
    throw new Error("fixture kind");
  if (!Number.isInteger(options.pages) || options.pages < 2)
    throw new Error("pages 는 2 이상 정수");
  if (
    options.gridGap !== null &&
    !(Number.isFinite(options.gridGap) && options.gridGap >= 0)
  )
    throw new Error("grid-gap 은 0 이상");
  if (options.gridGap !== null && options.fixtureKind !== "many-pages")
    throw new Error("grid-gap 은 many-pages 전용");
  if (
    options.pageColumns !== null &&
    !(
      Number.isInteger(options.pageColumns) &&
      options.pageColumns >= 1 &&
      options.pageColumns <= 24
    )
  )
    // 문서는 24 열에서 자른다 (`MAX_PAGE_LAYOUT_COLUMNS`) — 넘는 값은 기록과 배치가 갈린다.
    throw new Error("page-columns 는 1 ~ 24 정수");
  if (
    options.pageColumns !== null &&
    !(
      options.fixtureKind === "many-pages" ||
      options.fixtureKind.startsWith("app-pages")
    )
  )
    throw new Error("page-columns 는 app-pages · many-pages 전용");
  if (
    options.screen !== null &&
    !(
      Number.isInteger(options.screen.width) &&
      Number.isInteger(options.screen.height) &&
      options.screen.width > 0 &&
      options.screen.height > 0
    )
  )
    throw new Error("screen 은 WxH 양의 정수");
  if (
    options.zoom !== null &&
    !(Number.isFinite(options.zoom) && options.zoom >= 0.1 && options.zoom <= 5)
  )
    throw new Error("zoom 은 0.1 ~ 5");
  if (
    !Number.isInteger(options.coldEntries) ||
    options.coldEntries < 0 ||
    (options.coldEntries > 0 && !options.projectUrl)
  )
    throw new Error(
      "cold entries require a project URL and a nonnegative integer",
    );
  if (!["leak", "frame"].includes(options.lane))
    throw new Error(`lane ${options.lane}`);
  if (!["series", "attribute", "retainers"].includes(options.mode))
    throw new Error(`mode ${options.mode}`);
  if (options.lane === "leak" && !(options.cycles > options.warmup + 2))
    throw new Error("cycles 는 warmup + 3 이상");
  return options;
}

// ── page-side probe (init script) ────────────────────────────────────────────
// 리스너·observer·interval 의 등록/해제 net 을 target 종류별로 센다. once /
// AbortSignal 해제는 못 보므로 근사치 — 정확한 값은 CDP Performance.getMetrics 의
// JSEventListeners / Nodes 가 담당하고, 이 probe 는 귀속(어디에 쌓이나)용이다.
const PROBE_SCRIPT = `(() => {
  const kinds = {};
  const bump = (kind, delta) => { kinds[kind] = (kinds[kind] || 0) + delta; };
  const targetKind = (target) => {
    if (target === window) return "window";
    if (target === document) return "document";
    const name = target && target.constructor ? target.constructor.name : "?";
    return name;
  };
  const registry = new WeakMap();
  const key = (type, listener, options) => {
    const capture = typeof options === "boolean" ? options : !!(options && options.capture);
    return type + ":" + capture;
  };
  const origAdd = EventTarget.prototype.addEventListener;
  const origRemove = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (listener && !(options && typeof options === "object" && (options.once || options.signal))) {
      let byType = registry.get(this);
      if (!byType) { byType = new Map(); registry.set(this, byType); }
      const k = key(type, listener, options);
      let set = byType.get(k);
      if (!set) { set = new Set(); byType.set(k, set); }
      // net 은 영속 target (window/document) 만 센다 — 요소 target 은 unmount 로 노드와 함께
      // 사라져 removeEventListener 없이 죽으므로 net 이 계속 자라 오판한다 (CDP
      // JSEventListeners/Nodes 가 평평한데 probe 만 LEAK? 로 나온 2026-09-02 사례).
      // 요소 target 은 누적 등록 수로만 기록한다 (판정 제외 — thresholds 의 Infinity).
      if (!set.has(listener)) { set.add(listener); const kind = targetKind(this); bump((kind === "window" || kind === "document" ? "listener:" : "listener-cumulative:") + kind, 1); }
    }
    return origAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    const byType = registry.get(this);
    if (byType && listener) {
      const set = byType.get(key(type, listener, options));
      if (set && set.delete(listener)) { const kind = targetKind(this); if (kind === "window" || kind === "document") bump("listener:" + kind, -1); }
    }
    return origRemove.call(this, type, listener, options);
  };
  for (const name of ["ResizeObserver", "MutationObserver", "IntersectionObserver"]) {
    const Ctor = window[name];
    if (!Ctor) continue;
    const proto = Ctor.prototype;
    const observed = new WeakMap();
    const oObserve = proto.observe, oUnobserve = proto.unobserve, oDisconnect = proto.disconnect;
    proto.observe = function (target, opts) {
      let set = observed.get(this); if (!set) { set = new Set(); observed.set(this, set); }
      if (!set.has(target)) { set.add(target); bump("observe:" + name, 1); }
      return oObserve.call(this, target, opts);
    };
    if (oUnobserve) proto.unobserve = function (target) {
      const set = observed.get(this); if (set && set.delete(target)) bump("observe:" + name, -1);
      return oUnobserve.call(this, target);
    };
    proto.disconnect = function () {
      const set = observed.get(this); if (set) { bump("observe:" + name, -set.size); set.clear(); }
      return oDisconnect.call(this);
    };
  }
  const live = new Set();
  const oSetInterval = window.setInterval, oClearInterval = window.clearInterval;
  window.setInterval = function (...args) { const id = oSetInterval.apply(window, args); live.add(id); bump("interval", 1); return id; };
  window.clearInterval = function (id) { if (live.delete(id)) bump("interval", -1); return oClearInterval.call(window, id); };
  window.__perfProbe = { snapshot: () => ({ ...kinds }) };
})();`;

// ── boot ─────────────────────────────────────────────────────────────────────
export function loadStorageState(path, targetOrigin) {
  const storageState = JSON.parse(readFileSync(path, "utf8"));
  // 인증은 localStorage `composition-license-auth` 하나 (dev/prod 동일 키). 없으면 /signin 으로 튕겨
  // 측정이 무의미하므로 여기서 끊는다 — `node apps/builder/scripts/capture-auth-session.mjs <code>` 로 만든다.
  const hasLicenseAuth = (storageState.origins ?? []).some((origin) =>
    origin.localStorage?.some((e) => e.name === "composition-license-auth"),
  );
  if (!hasLicenseAuth) {
    throw new Error(
      `${path} 에 composition-license-auth 가 없다 — capture-auth-session.mjs 로 다시 만들 것`,
    );
  }
  // 저장된 세션은 발급한 주소와 프로토콜 · 호스트가 같은 주소 (포트만 다른 병렬 서버) 에만 옮긴다 — 다른 배포본에
  //   라이선스 토큰을 넣지 않는다 (Codex 판독 2026-12-01). 맞는 세션이 없으면 /signin 으로 가 하니스가 실패한다.
  if (
    targetOrigin &&
    !(storageState.origins ?? []).some(
      (origin) => origin.origin === targetOrigin,
    )
  ) {
    const target = new URL(targetOrigin);
    const source = storageState.origins.find((origin) => {
      const url = new URL(origin.origin);
      return (
        url.protocol === target.protocol &&
        url.hostname === target.hostname &&
        origin.localStorage?.some(
          (entry) => entry.name === "composition-license-auth",
        )
      );
    });
    if (source) storageState.origins.push({ ...source, origin: target.origin });
  }
  return storageState;
}

/** 보고의 revision은 셸 cwd가 아니라 실제로 서빙한 코드다 (다른 worktree를 재는 A/B). */
export async function measurementSource(
  baseUrl,
  distBuild,
  {
    fetchRoot = async (url) => {
      const response = await fetch(`${url}/__composition_dev_root`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!response.ok) throw new Error(`dev identity HTTP ${response.status}`);
      return (await response.json()).root;
    },
    readGit = (root, args) =>
      execFileSync("git", ["--no-optional-locks", "-C", root, ...args], {
        encoding: "utf8",
      }).trimEnd(),
  } = {},
) {
  if (distBuild?.head)
    return {
      head: distBuild.head,
      dirtyFiles: distBuild.dirtyFiles ?? [],
      source: { kind: "production-harness-build" },
    };
  try {
    const root = await fetchRoot(baseUrl);
    if (typeof root !== "string" || !root)
      throw new Error("dev identity root 없음");
    return {
      head: readGit(root, ["rev-parse", "HEAD"]).trim(),
      dirtyFiles: readGit(root, ["status", "--porcelain"])
        .split("\n")
        .filter(Boolean),
      source: { kind: "dev-server-worktree", root },
    };
  } catch (error) {
    return {
      head: null,
      dirtyFiles: null,
      source: { kind: "unverified", reason: String(error) },
    };
  }
}

// 열린 page 는 catalog workspace session 이 소유한다 — 옛 `window.__composition_STORE__` 는
// ADR-248 (0b0eaea28, 2026-10-03) 에서 삭제돼 그 판정식만 보면 매번 90 초 timeout 이었다.
// A/B 측정 (ADR-239 등) 은 그 이전 빌드도 띄우므로 두 전역 중 하나로 열린 page 를 읽는다. catalog 쪽을
// 먼저 읽어, 대역 없이 연 하니스도 ready 까지는 온다 (store 를 읽는 순간 `guardMissingStore` 가 알린다).
const READY_PREDICATE = (requireFrameCapture = false) =>
  Boolean(
    (window.__COMPOSITION_CATALOG__?.workspace?.session?.getSnapshot?.()
      ?.pageId ||
      // (`guardMissingStore` 가 설치한 진단 getter 는 읽지 않는다 — 같은 문서에서 다시 부른 waitReady 가
      //  catalog page 가 잠시 빈 틈에 그 오류로 끝나면 안 된다.)
      (!window.__composition_STORE_MISSING__ &&
        window.__composition_STORE__?.getState?.().currentPageId)) &&
    document.querySelector(".app:not(.builder-booting)") &&
    document.querySelector('[data-testid="skia-canvas-unified"]') &&
    (!requireFrameCapture || window.__composition_FRAME_CAPTURE__),
  );

/**
 * 옛 store 도 하니스 대역 (`perfCatalogFacade.mjs`) 도 없는 page 에서 `__composition_STORE__` 를 읽으면
 * 원인을 말하는 오류로 멈춘다 — 그대로 두면 `undefined.getState` TypeError 라 무엇이 빠졌는지 안 보인다.
 * store 를 안 쓰는 하니스 (`__COMPOSITION_CATALOG__` 만 쓰는 것) 는 영향이 없다.
 */
const guardMissingStore = () => {
  if (Object.getOwnPropertyDescriptor(window, "__composition_STORE__")) return;
  window.__composition_STORE_MISSING__ = true;
  Object.defineProperty(window, "__composition_STORE__", {
    configurable: true,
    get() {
      throw new Error(
        "__composition_STORE__ 없음 — ADR-248 에서 삭제된 store 다. context 를 createInstrumentedContext 로 열거나 " +
          "addInitScript({ content: CATALOG_STORE_FACADE_SCRIPT }) 를 넣는다 (성능 lane 용 대역). " +
          "그 밖의 검증은 window.__COMPOSITION_CATALOG__ 로 옮긴다.",
      );
    },
  });
};

/** ready 대기 상한 — 하니스별로 조정하지 않는다 (ready 정의가 하나이므로). */
export const READY_TIMEOUT_MS = 90_000;

/**
 * builder ready 정의는 여기 하나뿐이다. 다른 하니스도 이 함수를 거친다.
 *
 * ADR-307 (단계별 열기): ready = 「보이는 page 가 채워지고 Canvas 가 마운트됨」 — 열린 page 는 root 를
 * 세울 때 일괄로 빌드하므로 판정식은 그대로다 (열기 시간은 `settleMs: 0` 으로 잰다). 나머지 page 는
 * 백그라운드로 채워진다: settle 을 요청한 호출 (상호작용 부류 측정) 은 그 채움이 끝난 뒤 (`workspace.
 * fillPending` — 일괄 빌드 · 옛 빌드에는 없어 바로 지나간다) settle 한다. 채우는 동안을 재는 부류는
 * `waitFill: false`. 「전부 채워진 시각」 은 performance mark `composition:staged.all-filled`.
 */
export async function waitReady(
  page,
  {
    settleMs = 1_500,
    requireFrameCapture = false,
    waitFill = settleMs > 0,
    ...rest
  } = {},
) {
  // 무시되는 옵션(특히 timeout)은 조용히 버리지 않고 실패시킨다.
  const unknown = Object.keys(rest);
  if (unknown.length)
    throw new Error(
      `waitReady: 지원하지 않는 옵션 ${unknown.join(", ")} — ready timeout 은 READY_TIMEOUT_MS 고정`,
    );
  await page.waitForFunction(READY_PREDICATE, requireFrameCapture, {
    timeout: READY_TIMEOUT_MS,
  });
  await page.evaluate(guardMissingStore);
  if (waitFill)
    await page.waitForFunction(
      () => !window.__COMPOSITION_CATALOG__?.workspace?.fillPending,
      undefined,
      { timeout: READY_TIMEOUT_MS },
    );
  if (settleMs) await page.waitForTimeout(settleMs);
}

/**
 * 계측 context 1개 — storageState·viewport·frame capture init script·
 * 에러 수집·CDP CPU throttle 을 한 곳에서 묶는다. cold entry / A-B 본 실행 /
 * frame-performance-exercise 가 같은 정의를 쓴다.
 */
export async function createInstrumentedContext(
  browser,
  {
    storageState,
    cpuThrottle,
    frameCapture = true,
    // GpuTimer 는 출하 production 에 없고 poll 이 GL 동기 조회를 측정 구간에서
    // 돌린다 — CPU A/B 에 섞이지 않도록 기본 off, GPU 지표가 필요할 때만 켠다.
    gpuTimer = false,
    initScript = null,
    onPageError = null,
    // ADR-219 G4 — HC4 는 DPR 2 를 고정한다 (기본 1: 기존 기준선 보존)
    deviceScaleFactor = 1,
    viewport = { width: 1440, height: 900 },
    screen = null,
  } = {},
) {
  const context = await browser.newContext({
    storageState,
    viewport,
    deviceScaleFactor,
    ...(screen ? { screen } : {}),
  });
  // diagnosis only: `PERF_INIT_SCRIPT=<path>` adds a page script (e.g. a React commit probe that
  // sets `window.__fiberProbe`, whose snapshot lands in `results.<class>.fiberProbe`).
  if (process.env.PERF_INIT_SCRIPT)
    await context.addInitScript({ path: process.env.PERF_INIT_SCRIPT });
  // ADR-307: `PERF_STAGED_LOAD=off` opens every page at once (the Builder's storage switch) — the
  // control arm of a staged-load comparison, and a way to tell its effect from baseline drift.
  if (process.env.PERF_STAGED_LOAD === "off")
    await context.addInitScript(() => {
      try {
        localStorage.setItem("composition:staged-load", "off");
      } catch {
        // (An opaque origin has no storage.)
      }
    });
  // ADR-248: the catalog Builder has no element store — the facade maps the harness's store calls
  // onto catalog commands (inert when the old app assigns its real store).
  await context.addInitScript({ content: CATALOG_STORE_FACADE_SCRIPT });
  if (initScript) await context.addInitScript(initScript);
  if (frameCapture)
    await context.addInitScript(() => {
      window.__composition_FRAME_CAPTURE_REQUESTED__ = true;
    });
  if (gpuTimer)
    await context.addInitScript(() => {
      window.__composition_GPU_TIMER_REQUESTED__ = true;
    });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  /** push 시점 순서를 보존한 단일 로그 — 두 배열은 부류별 보고용 사영. */
  const errorLog = [];
  const record = (source, text) => {
    errorLog.push({ atMs: Math.round(performance.now()), source, text });
  };
  page.on("pageerror", (e) => {
    const text = String(e);
    pageErrors.push(text);
    record("pageerror", text);
    onPageError?.(e);
  });
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    consoleErrors.push(m.text());
    record("console", m.text());
  });
  // spread 는 getter 를 그 자리에서 값으로 굳히므로 defineProperties 로 단다 —
  // `errors` 는 teardown 뒤에 읽어도 그때까지의 수집분을 준다.
  const withCollected = (target) =>
    Object.defineProperties(target, {
      pageErrors: { value: pageErrors, enumerable: true },
      consoleErrors: { value: consoleErrors, enumerable: true },
      errorLog: { value: errorLog, enumerable: true },
      errors: {
        enumerable: true,
        get: () => errorLog.map((entry) => entry.text),
      },
    });
  try {
    const cdp = await context.newCDPSession(page);
    if (cpuThrottle !== undefined)
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
    return withCollected({ context, page, cdp });
  } catch (error) {
    // 부분 생성 실패 — 리스너가 이미 담은 boot 에러가 호출자에게 닿지 않으면
    // 실패 원인이 통째로 사라진다. 던지는 error 에 실어 보낸다.
    error.collected = withCollected({});
    throw error;
  }
}

export async function createIsolatedProject(page, baseUrl) {
  await page.goto(`${baseUrl}/dashboard`, { waitUntil: "networkidle" });
  const projectName = `perf-baseline-${Date.now()}`;
  // 프로젝트는 브라우저 컨텍스트의 IndexedDB 에만 생긴다 (dashboard/index.tsx
  // createProject: db.projects.insert) — 격리 컨텍스트라 사용자 대시보드는 오염 안 됨.
  const createButton = page.locator("button.dashboard-create-button").first();
  await createButton.waitFor({ state: "visible", timeout: 15_000 });
  await createButton.click();
  const input = page.locator(".project-create-input");
  await input.waitFor({ state: "visible", timeout: 10_000 });
  await input.fill(projectName);
  await input.press("Enter");
  await page.waitForURL(/\/builder\/[^/?]+$/, { timeout: 60_000 });
  await waitReady(page);
  return { projectName, projectUrl: page.url() };
}

async function openExistingProject(page, projectUrl) {
  await page.goto(projectUrl, { waitUntil: "networkidle" });
  await waitReady(page);
  return { projectName: null, projectUrl: page.url() };
}

// 새 컨텍스트는 패널이 전부 닫힌 채 부팅된다 (toggle 전부 aria-pressed=false, splitter 0).
// 실사용 형태 (Navigator·Design 열림 — ADR-252) 로 맞춘다 — 리사이즈 드라이버도 splitter 가 필요.
export async function openPanels(page, names) {
  for (const name of names) {
    const button = page
      .locator(
        `.panel-toggle-rail button[aria-pressed="false"][aria-label="${name}" i]`,
      )
      .first();
    if ((await button.count()) === 0) continue;
    await button.click();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(500);
}

// ADR-330 진단: Design 패널의 탭을 고른다 (기본 Property). 탭 이름은 영어 UI 라벨.
export async function openDesignTab(page, tab) {
  const label = { layout: "Layout", style: "Style", text: "Text" }[tab];
  const target = page
    .locator('[data-panel="properties"] [role="tab"]')
    .filter({ hasText: label })
    .or(
      page.locator(
        `[data-panel="properties"] [role="tab"][aria-label="${label}"]`,
      ),
    )
    .first();
  await target.click();
  await page.waitForTimeout(300);
  const selected = await target.getAttribute("aria-selected");
  if (selected !== "true") throw new Error(`design tab ${tab} 를 열지 못했다`);
}

// 결정적 시드: 현재 페이지에 Text/frame 을 격자로 추가 + 페이지 셸 pageCount 장 (기본 2).
/** Browser-serialized input snapshot: include off-page expanded library content. */
export function readFixtureWorkload() {
  const state = window.__composition_STORE__.getState();
  const records = [
    ...window.__COMPOSITION_CATALOG__.workspace.root.domInputs.values(),
  ];
  const index = new Map(records.map((record, i) => [record.id, i]));
  return {
    elements: state.elements
      .filter((element) => element.page_id === state.currentPageId)
      .map(({ id, type, parent_id, props }) => ({
        id,
        type,
        parent_id,
        props,
      })),
    resolved: records.map((record) => ({
      definitionId: record.definitionId,
      ruleId: record.ruleId,
      parent: index.get(record.parentId) ?? null,
      children: record.children.map((id) => index.get(id)),
      props: record.props,
      visual: record.visual,
      layout: record.layout,
      sizing: record.sizing,
      slot: record.slot,
      hidden: record.hidden,
      displayState: record.displayState,
      derivedProps: record.derivedProps,
      textRuns: record.textRuns,
      fills: record.fills,
      fillSizing: record.fillSizing,
    })),
  };
}

// 5k fixture는 단일 addElement 반복의 전체 문서 persist O(n²) 비용을 피하려고
// production addComplexElement action으로 한 번에 merge/store/reindex/persist한다.
export async function seedDocument(
  page,
  seedCount,
  fixtureKind,
  pageCount = 2,
  gridGap = undefined,
  pageColumns = undefined,
) {
  // 실사용 형태 22 페이지 문서 — seedCount · pageCount 를 쓰지 않는다 (perfAppFixture.mjs).
  if (fixtureKind.startsWith("app-pages"))
    return page.evaluate(seedAppPages, { columns: pageColumns });
  // ADR-272 Phase 0: 같은 생성기로 페이지 수 · grid 간격만 키운다 (규모 전용).
  if (fixtureKind === "many-pages")
    return page.evaluate(seedAppPages, {
      pages: pageCount,
      gap: gridGap,
      columns: pageColumns,
    });
  return page.evaluate(
    async ({ seedCount, fixtureKind, pageCount }) => {
      const store = window.__composition_STORE__;
      const state = store.getState();
      const pageId = state.currentPageId;
      const body = state.elements.find(
        (e) => e.page_id === pageId && e.type === "body",
      );
      if (!body) throw new Error("body 없음");
      const existing = state.elements.filter(
        (e) =>
          (fixtureKind === "refs" || e.page_id === pageId) &&
          String(e.id).startsWith("perf-seed-"),
      );
      const existingIds = new Set(existing.map((e) => e.id));
      const ids = [];
      const missingElements = [];
      const now = new Date().toISOString();
      const yieldTask = () => new Promise((r) => setTimeout(r, 0));
      performance.clearMeasures();
      performance.clearMarks();
      if (fixtureKind === "sticky-lists") {
        // ADR-267 (2026-10-17): 단독 ListBox (높이 200 — 넘쳐 스크롤) > 섹션 3 > Header (sticky
        // 섹션 헤더 — ListBox rule 의 nested 블록) + 항목 2. 목록 6 개를 한 줄에. sticky 노드가
        // unsafe 분류라 편집 · 옮기기가 full · 거부로 가는 비용 (R4) 을 센다. seedIds = 목록.
        const lists = Math.max(2, Math.round(seedCount / 10));
        const listIds = Array.from(
          { length: lists },
          (_, i) => `perf-seed-l${i}`,
        );
        if (!store.getState().elementsMap.has("perf-seed-root")) {
          const specs = [
            {
              id: "perf-seed-root",
              type: "frame",
              root: true,
              children: listIds,
              layout: { display: "flex", flexDirection: "row" },
              visual: { gap: 24, padding: 24 },
            },
          ];
          for (let i = 0; i < lists; i += 1)
            specs.push(
              {
                id: listIds[i],
                type: "ListBox",
                definitionId: "lib:definition:type-ListBox",
                track: true,
                children: [0, 1, 2].map((k) => `${listIds[i]}-s${k}`),
                sizing: { width: 220, height: 200 },
                // ListBox 의 기본 overflow 는 2026-11-13 (`268503f1a`) 에 빠졌다 — 넘쳐 스크롤하는
                // 목록 (sticky 섹션 머리의 스크롤 상자) 은 fixture 가 직접 준다 (scroll-boxes 와 같다).
                visual: { overflow: "auto" },
              },
              ...[0, 1, 2].map((k) => ({
                id: `${listIds[i]}-s${k}`,
                type: "ListBoxSection",
                definitionId: "lib:definition:origin-component-listbox-section",
              })),
            );
          store.getState().insertTree(body.id, specs);
          await yieldTask();
        }
        return {
          seedIds: listIds,
          nodeCount: 1 + lists * 4,
          pageIds: store.getState().pages.map((p) => p.id),
          homePageId: pageId,
        };
      }
      if (fixtureKind === "scroll-boxes") {
        // ADR-269 (사용자 결정 2, 2026-10-17): 요소 스크롤 부류 `scroll` 의 대상. 한 줄에
        // (a) overflow:auto frame (720×360) > 카드 (flex column · 제목 Text · 칩 4 > Text) — 넘쳐 스크롤,
        // (b) 단독 ListBox (240×300) > 항목. 규모는 seedCount — 카드 seedCount/20 · 항목 seedCount/2.
        // seedIds = [스크롤 상자, ListBox] — `scroll` 드라이버가 차례로 선택해 휠을 굴린다.
        const cards = Math.max(4, Math.round(seedCount / 20));
        const items = Math.max(20, Math.round(seedCount / 2));
        const boxId = "perf-seed-sa";
        const listId = "perf-seed-sl";
        if (!store.getState().elementsMap.has("perf-seed-root")) {
          const cardIds = Array.from(
            { length: cards },
            (_, i) => `${boxId}-c${i}`,
          );
          const itemIds = Array.from(
            { length: items },
            (_, i) => `${listId}-i${i}`,
          );
          const specs = [
            {
              id: "perf-seed-root",
              type: "frame",
              root: true,
              children: [boxId, listId],
              layout: {
                display: "flex",
                flexDirection: "row",
                alignItems: "flex-start",
              },
              visual: { gap: 24, padding: 24 },
            },
            {
              id: boxId,
              type: "frame",
              track: true,
              children: cardIds,
              layout: { display: "flex", flexDirection: "column" },
              visual: { gap: 12, padding: 12, overflow: "auto" },
              sizing: { width: 720, height: 360 },
            },
          ];
          for (const c of cardIds) {
            const chips = [0, 1, 2, 3].map((j) => `${c}-b${j}`);
            specs.push(
              {
                id: c,
                type: "frame",
                children: [`${c}-t`, `${c}-b`],
                layout: { display: "flex", flexDirection: "column" },
                visual: { gap: 6, padding: 10, backgroundColor: "#eef3ff" },
              },
              { id: `${c}-t`, type: "Text", text: `Scroll card ${c}` },
              {
                id: `${c}-b`,
                type: "frame",
                children: chips,
                layout: { display: "flex", flexDirection: "row" },
                visual: { gap: 6 },
              },
              ...chips.flatMap((chip, j) => [
                {
                  id: chip,
                  type: "frame",
                  children: [`${chip}-t`],
                  layout: { display: "flex", flexDirection: "row" },
                  visual: { padding: 4, backgroundColor: "#dbe7ff" },
                },
                { id: `${chip}-t`, type: "Text", text: `tag ${j}` },
              ]),
            );
          }
          specs.push(
            {
              id: listId,
              type: "ListBox",
              definitionId: "lib:definition:type-ListBox",
              track: true,
              children: itemIds,
              sizing: { width: 240, height: 300 },
              // ListBox 의 기본 overflow 는 2026-11-13 (`268503f1a`) 에 빠졌다 — 스크롤은 저작한
              // overflow 로만. 이 부류의 대상이 스크롤 상자이므로 fixture 가 직접 준다.
              visual: { overflow: "auto" },
            },
            ...itemIds.map((id) => ({
              id,
              type: "ListBoxItem",
              definitionId:
                "lib:definition:origin-component-listbox-item-default",
            })),
          );
          store.getState().insertTree(body.id, specs);
          await yieldTask();
        }
        return {
          seedIds: [boxId, listId],
          nodeCount: 3 + cards * 11 + items,
          pageIds: store.getState().pages.map((p) => p.id),
          homePageId: pageId,
        };
      }
      if (fixtureKind === "nested-flex") {
        // 중첩 flow 문서 (2026-10-15): root(flex column) > section(flex row wrap, 카드 10) >
        // card(flex column, w 320) > 머리 행(Text 제목 · 배지) · 칩 행(wrap, 칩 6 > Text) ·
        // 바닥 행(space-between) — 카드당 20 노드, 깊이 6, 제목은 줄바꿈되는 길이. absolute 0 —
        // 레이아웃 엔진 · 텍스트 측정 · rewrap 이 매 편집에 걸리는 형태. seedIds = 카드.
        const cards = Math.max(1, Math.round(seedCount / 20));
        const cardIds = Array.from(
          { length: cards },
          (_, i) => `perf-seed-c${i}`,
        );
        if (!store.getState().elementsMap.has("perf-seed-root")) {
          const specs = [];
          const sections = Math.ceil(cards / 10);
          specs.push({
            id: "perf-seed-root",
            type: "frame",
            root: true,
            children: Array.from(
              { length: sections },
              (_, k) => `perf-seed-s${k}`,
            ),
            layout: { display: "flex", flexDirection: "column" },
            visual: { gap: 24, padding: 24 },
            sizing: { width: 1400 },
          });
          for (let k = 0; k < sections; k += 1)
            specs.push({
              id: `perf-seed-s${k}`,
              type: "frame",
              children: cardIds.slice(k * 10, k * 10 + 10),
              layout: {
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
              },
              visual: { gap: 16 },
            });
          for (let i = 0; i < cards; i += 1) {
            const c = `perf-seed-c${i}`;
            const chips = Array.from({ length: 6 }, (_, j) => `${c}-b${j}`);
            specs.push(
              {
                id: c,
                type: "frame",
                track: true,
                children: [`${c}-h`, `${c}-b`, `${c}-f`],
                layout: { display: "flex", flexDirection: "column" },
                visual: { gap: 8, padding: 12, backgroundColor: "#eef3ff" },
                sizing: { width: 320 },
              },
              {
                id: `${c}-h`,
                type: "frame",
                children: [`${c}-ht`, `${c}-hb`],
                layout: {
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                },
                visual: { gap: 6 },
              },
              {
                id: `${c}-ht`,
                type: "Text",
                text: `Card ${i} title with several words that wrap inside the header row`,
              },
              { id: `${c}-hb`, type: "Text", text: `#${i}` },
              {
                id: `${c}-b`,
                type: "frame",
                children: chips,
                layout: {
                  display: "flex",
                  flexDirection: "row",
                  flexWrap: "wrap",
                },
                visual: { gap: 6 },
              },
              ...chips.flatMap((chip, j) => [
                {
                  id: chip,
                  type: "frame",
                  children: [`${chip}-t`],
                  layout: { display: "flex", flexDirection: "row" },
                  visual: { padding: 4, backgroundColor: "#dbe7ff" },
                },
                { id: `${chip}-t`, type: "Text", text: `tag ${i}-${j}` },
              ]),
              {
                id: `${c}-f`,
                type: "frame",
                children: [`${c}-fl`, `${c}-fr`],
                layout: {
                  display: "flex",
                  flexDirection: "row",
                  justifyContent: "space-between",
                },
              },
              { id: `${c}-fl`, type: "Text", text: "Updated" },
              { id: `${c}-fr`, type: "Text", text: `${i % 60} min ago` },
            );
          }
          store.getState().insertTree(body.id, specs);
          await yieldTask();
        }
        return {
          seedIds: cardIds,
          nodeCount: 1 + Math.ceil(cards / 10) + cards * 20,
          pageIds: store.getState().pages.map((p) => p.id),
          homePageId: pageId,
        };
      }
      for (let i = 0; i < seedCount; i += 1) {
        const id = `perf-seed-${i}`;
        ids.push(id);
        if (existingIds.has(id)) continue;
        const isText = fixtureKind === "text" || i % 2 === 0;
        const col = i % 6,
          row = Math.floor(i / 6);
        if (
          fixtureKind === "forms" ||
          fixtureKind === "form-refs" ||
          fixtureKind === "taggroups" ||
          fixtureKind === "taggroup-refs"
        ) {
          // ADR-229 G3: 조합 origin (Form · TagGroup) 격자 — ref arm 은 palette-add 와 같은 instance
          //   (위치 · TagGroup items 만 소유), plain arm 은 origin subtree 를 ref 까지 펼친 plain 트리
          //   (origin props ⊕ 자식 patch, 새 id). 같은 시각 결과의 ref 0% / 100%.
          const isRef = fixtureKind.endsWith("-refs");
          const isTag = fixtureKind.startsWith("taggroup");
          const originId = isTag ? "component-taggroup" : "component-form";
          const colW = isTag ? 520 : 460;
          const rowH = isTag ? 120 : 340;
          const cols = isTag ? 3 : 4;
          const c = i % cols,
            r = Math.floor(i / cols);
          const ownProps = {
            ...(isTag
              ? {
                  items: Array.from({ length: 8 }, (_, k) => ({
                    id: `t${k}`,
                    label: `Tag ${i}-${k}`,
                    ...(k % 3 === 0 ? { icon: "star" } : {}),
                  })),
                  selectionMode: "multiple",
                  maxRows: 0,
                }
              : {}),
            style: {
              position: "absolute",
              left: `${20 + c * colW}px`,
              top: `${20 + r * rowH}px`,
              ...(isTag ? { width: "480px" } : {}),
            },
          };
          if (isRef) {
            missingElements.push({
              id,
              customId: id,
              type: "ref",
              ref: originId,
              componentName: isTag ? "TagGroup" : "Form",
              parent_id: body.id,
              page_id: pageId,
              order_num: i,
              created_at: now,
              updated_at: now,
              props: ownProps,
            });
            continue;
          }
          const all = store.getState().elements;
          const byId = new Map(all.map((e) => [e.id, e]));
          const byParent = new Map();
          for (const e of all) {
            if (!e.parent_id) continue;
            const list = byParent.get(e.parent_id) ?? [];
            list.push(e);
            byParent.set(e.parent_id, list);
          }
          const origin = byId.get(originId);
          if (!origin) throw new Error(`${originId} origin 없음`);
          let seq = 0;
          const mergeProps = (base, patch) => ({
            ...base,
            ...patch,
            ...(base?.style || patch?.style
              ? { style: { ...(base?.style ?? {}), ...(patch?.style ?? {}) } }
              : {}),
          });
          // plain 복제: ref 노드는 가리키는 origin subtree 로 펼친다 (props = origin ⊕ patch).
          const clone = (src, dstId, dstParentId, propsPatch) => {
            const target = src.type === "ref" ? byId.get(src.ref) : src;
            if (!target) return;
            const props = JSON.parse(
              JSON.stringify(
                mergeProps(
                  src.type === "ref" ? (target.props ?? {}) : (src.props ?? {}),
                  src.type === "ref" ? (src.props ?? {}) : {},
                ),
              ),
            );
            missingElements.push({
              id: dstId,
              customId: dstId,
              type: target.type,
              ...(target.slot !== undefined ? { slot: target.slot } : {}),
              parent_id: dstParentId,
              page_id: pageId,
              order_num: dstParentId === body.id ? i : seq,
              created_at: now,
              updated_at: now,
              props: propsPatch ? mergeProps(props, propsPatch) : props,
            });
            for (const child of byParent.get(target.id) ?? []) {
              seq += 1;
              clone(child, `${dstId}__${seq}`, dstId, null);
            }
          };
          clone(origin, id, body.id, ownProps);
          continue;
        }
        if (
          fixtureKind === "buttons" ||
          fixtureKind === "button-refs" ||
          fixtureKind === "button-refs-stateful"
        ) {
          // ADR-228: 같은 격자를 plain Button (ref 0%) 또는 origin ref (ref 100%) 로.
          //   ref 는 palette-add 와 같은 instance 모양 — 명시 patch (위치·라벨) 만 소유.
          // ADR-230: `-stateful` 은 홀수 instance 에 `isDisabled:true` (상태 50%).
          const isRef = fixtureKind !== "buttons";
          const stateful =
            fixtureKind === "button-refs-stateful" && i % 2 === 1;
          missingElements.push({
            id,
            customId: id,
            ...(isRef
              ? {
                  type: "ref",
                  ref: "component-button",
                  componentName: "Button",
                }
              : { type: "Button" }),
            parent_id: body.id,
            page_id: pageId,
            order_num: i,
            created_at: now,
            updated_at: now,
            props: {
              children: `Seed ${i}`,
              ...(stateful ? { isDisabled: true } : {}),
              ...(isRef
                ? {}
                : {
                    variant: "primary",
                    size: "md",
                    fillStyle: "fill",
                    type: "button",
                    name: "",
                    isDisabled: false,
                    isPending: false,
                  }),
              style: {
                position: "absolute",
                left: `${20 + col * 200}px`,
                top: `${20 + row * 90}px`,
              },
            },
          });
          continue;
        }
        if (fixtureKind === "fields") {
          // ADR-253 G6: field 격자 — 종류를 돌려 가며 놓는다 (부품 instance 가 많은 문서).
          const FIELD_TYPES = [
            "TextField",
            "NumberField",
            "Select",
            "ComboBox",
            "SearchField",
            "DatePicker",
          ];
          missingElements.push({
            id,
            customId: id,
            type: FIELD_TYPES[i % FIELD_TYPES.length],
            parent_id: body.id,
            page_id: pageId,
            order_num: i,
            created_at: now,
            updated_at: now,
            props: {
              style: {
                position: "absolute",
                left: `${20 + col * 200}px`,
                top: `${20 + row * 90}px`,
                width: "160px",
              },
            },
          });
          continue;
        }
        missingElements.push({
          id,
          customId: id,
          type: isText ? "Text" : "frame",
          parent_id: fixtureKind === "refs" ? "perf-ref-origin" : body.id,
          page_id: pageId,
          order_num: i,
          created_at: now,
          updated_at: now,
          props: {
            ...(isText ? { children: `Seed ${i}` } : {}),
            style: {
              position: "absolute",
              left: `${20 + col * 200}px`,
              top: `${20 + row * 90}px`,
              width: "160px",
              height: "60px",
              fontSize: "14px",
              ...(fixtureKind === "text"
                ? { fontWeight: [400, 500, 600, 700][i % 4] }
                : {}),
              ...(isText ? {} : { backgroundColor: "#dbe7ff" }),
            },
          },
        });
      }
      if (missingElements.length > 0) {
        if (
          fixtureKind === "refs" &&
          !store.getState().elementsMap.has("perf-ref-origin")
        ) {
          missingElements.unshift({
            id: "perf-ref-origin",
            type: "frame",
            parent_id: body.id,
            page_id: pageId,
            props: {
              style: {
                position: "absolute",
                left: "0px",
                top: "0px",
                width: "1200px",
                height: "1000px",
              },
            },
          });
        }
        await store
          .getState()
          .addComplexElement(missingElements[0], missingElements.slice(1));
        await yieldTask();
      }
      if (
        fixtureKind === "refs" &&
        !store.getState().elements.some((e) => e.props?.["data-perf-ref"] === 0)
      ) {
        await store.getState().toggleComponentOrigin("perf-ref-origin");
        for (let i = 0; i < 12; i++) {
          const instance = store
            .getState()
            .createInstance("perf-ref-origin", body.id, pageId);
          if (!instance) throw new Error("ref fixture 생성 실패");
          store.getState().updateElementProps(instance.id, {
            style: {
              position: "absolute",
              left: `${(i % 3) * 1250}px`,
              top: `${(Math.floor(i / 3) + 1) * 1050}px`,
            },
          });
          // 후속 run에서는 기존 origin/ref를 재사용한다.
          store
            .getState()
            .updateElementProps(instance.id, { "data-perf-ref": i });
          await yieldTask();
        }
      }
      let pages = store.getState().pages;
      // 페이지 셸 시드: 6열 격자 (x 1200 · y 1100 간격), id `perf-seed-page-<k>`.
      // k=2 는 종전과 같은 (1200, 0) 이라 `pages`/`page-switch` 가 고르는 두 번째
      // 페이지가 바뀌지 않는다 (ADR-221 R6 — G2 22 페이지 문서). 기존 프로젝트
      // (--project-url) 는 부족분만 채운다.
      while (pages.length < pageCount) {
        const k = pages.length + 1;
        const first = pages[0];
        const col = (k - 1) % 6;
        const row = Math.floor((k - 1) / 6);
        let id = `perf-seed-page-${k}`;
        for (let m = 1; pages.some((p) => p.id === id); m += 1)
          id = `perf-seed-page-${k}-${m}`;
        const pageK = {
          id,
          project_id: first.project_id,
          title: `Perf Page ${k}`,
          slug: `/perf-page-${k}`,
          parent_id: null,
          created_at: now,
          updated_at: now,
        };
        const bodyK = {
          id: `${id}-body`,
          type: "body",
          props: { style: {} },
          parent_id: null,
          page_id: id,
          created_at: now,
          updated_at: now,
        };
        store
          .getState()
          .appendPageShell(
            pageK,
            bodyK,
            { x: col * 1200, y: row * 1100 },
            { activate: false },
          );
        await yieldTask();
        pages = store.getState().pages;
      }
      return {
        seedIds:
          fixtureKind === "refs"
            ? store
                .getState()
                .elements.filter(
                  (e) =>
                    e.page_id === pageId &&
                    e.props?.["data-perf-ref"] !== undefined,
                )
                .map((e) => e.id)
            : ids,
        pageIds: pages.map((p) => p.id),
        homePageId: pageId,
      };
    },
    { seedCount, fixtureKind, pageCount },
  );
}

export async function expandLayerTreeRoot(page) {
  const treeSelector = ".layer-tree--rac-virtualized";
  const rowSelector = `${treeSelector} [role="row"]`;
  const initialRows = await page.locator(rowSelector).count();
  const expandButton = page
    .locator(`${treeSelector} [role="row"]`)
    .first()
    .locator('button[aria-label^="Expand "]');
  const clicked = (await expandButton.count()) > 0;
  if (clicked) {
    await expandButton.click();
    await page.waitForFunction(
      (selector) => document.querySelectorAll(selector).length > 1,
      rowSelector,
    );
  }
  const finalRows = await page.locator(rowSelector).count();
  if (finalRows <= 1) {
    throw new Error(
      `LayerTree root expand 실패: initial=${initialRows}, final=${finalRows}`,
    );
  }
  return { initialRows, finalRows, clicked };
}

export async function runPointerSelectionExercise(page, targetId) {
  // Production global shortcut으로 실제 viewport를 화면에 맞춘 뒤 같은 frame camera를
  // 읽는다. 직접 store/module을 import하면 Vite HMR query가 다른 singleton을 만들 수 있다.
  await page.keyboard.press("Meta+0");
  await page.waitForTimeout(350);

  const readProbe = () =>
    page.evaluate((elementId) => {
      const state = window.__composition_STORE__.getState();
      const element = state.elementsMap.get(elementId);
      const renderDebug = window.__composition_RENDER_COMMAND_DEBUG__;
      const debug = renderDebug?.readNode(elementId);
      const camera = renderDebug?.readCamera();
      const canvas = document.querySelector('[data-canvas-container="true"]');
      if (
        !element ||
        !debug?.available ||
        !debug.hitBounds ||
        !camera ||
        !canvas
      ) {
        throw new Error("pointer exercise target bounds 없음");
      }

      const sceneX = debug.hitBounds.x + debug.hitBounds.width / 2;
      const sceneY = debug.hitBounds.y + debug.hitBounds.height / 2;
      const hitCandidates = debug.centerHitIds ?? [];
      if (!hitCandidates.includes(elementId)) {
        throw new Error(
          `pointer exercise spatial miss: ${elementId} @ ${sceneX},${sceneY}`,
        );
      }

      const rect = canvas.getBoundingClientRect();
      if (!Number.isFinite(camera.zoom) || camera.zoom <= 0) {
        throw new Error(`pointer exercise zoom invalid: ${camera.zoom}`);
      }
      const clientX = rect.left + sceneX * camera.zoom + camera.panX;
      const clientY = rect.top + sceneY * camera.zoom + camera.panY;
      const pointerSurface = document.elementFromPoint(clientX, clientY);
      return {
        targetId: elementId,
        cameraSetup: "Meta+0",
        hitCandidates,
        sceneX,
        sceneY,
        zoom: camera.zoom,
        canvasBounds: {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
        },
        panX: camera.panX,
        panY: camera.panY,
        clientX,
        clientY,
        surfaceTag: pointerSurface?.tagName ?? null,
        surfaceClass:
          pointerSurface instanceof HTMLElement
            ? pointerSurface.className
            : null,
        surfaceCanvasContainer: Boolean(
          pointerSurface?.closest('[data-canvas-container="true"]'),
        ),
      };
    }, targetId);

  let probe = await readProbe();
  const panAdjustments = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const safeBounds = {
      left: probe.canvasBounds.left + 400,
      right: probe.canvasBounds.right - 400,
      top: probe.canvasBounds.top + 100,
      bottom: probe.canvasBounds.bottom - 100,
    };
    if (
      probe.clientX >= safeBounds.left &&
      probe.clientX <= safeBounds.right &&
      probe.clientY >= safeBounds.top &&
      probe.clientY <= safeBounds.bottom &&
      probe.surfaceCanvasContainer
    ) {
      break;
    }

    const start = {
      x: (probe.canvasBounds.left + probe.canvasBounds.right) / 2,
      y: (probe.canvasBounds.top + probe.canvasBounds.bottom) / 2,
    };
    const end = {
      x: Math.max(
        probe.canvasBounds.left + 100,
        Math.min(
          probe.canvasBounds.right - 100,
          start.x + (start.x - probe.clientX),
        ),
      ),
      y: Math.max(
        probe.canvasBounds.top + 100,
        Math.min(
          probe.canvasBounds.bottom - 100,
          start.y + (start.y - probe.clientY),
        ),
      ),
    };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await page.mouse.up({ button: "middle" });
    panAdjustments.push({ start, end });
    await page.waitForTimeout(250);
    probe = await readProbe();
  }

  if (
    probe.clientX < probe.canvasBounds.left ||
    probe.clientX > probe.canvasBounds.right ||
    probe.clientY < probe.canvasBounds.top ||
    probe.clientY > probe.canvasBounds.bottom
  ) {
    throw new Error(
      `pointer exercise point outside canvas: ${JSON.stringify(probe)}`,
    );
  }

  await page.evaluate(() =>
    window.__composition_STORE__.getState().setSelectedElement(null),
  );
  await page.waitForTimeout(100);
  const beforeClickElementId = await page.evaluate(
    () => window.__composition_STORE__.getState().selectedElementId,
  );
  if (beforeClickElementId !== null) {
    throw new Error(`pointer exercise clear failed: ${beforeClickElementId}`);
  }
  const pointerTarget = await page.evaluate(({ clientX, clientY }) => {
    const target = document.elementFromPoint(clientX, clientY);
    return target
      ? {
          tagName: target.tagName,
          className:
            target instanceof HTMLElement ? target.className : undefined,
          canvasContainer: Boolean(
            target.closest('[data-canvas-container="true"]'),
          ),
        }
      : null;
  }, probe);
  await page.mouse.click(probe.clientX, probe.clientY);
  await page.waitForTimeout(250);
  const actualElementId = await page.evaluate(
    () => window.__composition_STORE__.getState().selectedElementId,
  );
  const result = {
    ...probe,
    panAdjustments,
    pointerTarget,
    actualElementId,
    passed: actualElementId === targetId,
  };
  if (!result.passed) {
    throw new Error(
      `pointer exercise selection mismatch: ${JSON.stringify(result)}`,
    );
  }
  await page.evaluate(() =>
    window.__composition_STORE__.getState().setSelectedElement(null),
  );
  return result;
}

// ── actions (한 사이클 = 한 action 부류의 왕복) ───────────────────────────────
const ACTIONS = {
  // 패널 토글 4개 off→on. Monitor/AI 는 자체 루프가 있어 제외.
  panels: async (page) => {
    const buttons = page.locator(".panel-toggle-rail button[aria-pressed]");
    const count = await buttons.count();
    let toggled = 0;
    for (let i = 0; i < count && toggled < 4; i += 1) {
      const label = (
        (await buttons.nth(i).getAttribute("aria-label")) ?? ""
      ).toLowerCase();
      if (/monitor|모니터|\bai\b/.test(label)) continue;
      await buttons.nth(i).click();
      await page.waitForTimeout(150);
      await buttons.nth(i).click();
      await page.waitForTimeout(150);
      toggled += 1;
    }
    if (toggled === 0) throw new Error("토글할 패널 버튼 없음");
  },
  pages: async (page, ctx) => {
    const other = ctx.pageIds.find((id) => id !== ctx.homePageId);
    if (!other) throw new Error("두 번째 페이지 없음");
    await page.evaluate(
      ({ other, home }) => {
        const s = window.__composition_STORE__.getState();
        s.activatePage(other);
        return new Promise((r) =>
          setTimeout(() => {
            window.__composition_STORE__.getState().activatePage(home);
            r();
          }, 250),
        );
      },
      { other, home: ctx.homePageId },
    );
    await page.evaluate(() =>
      window.__composition_STORE__.getState().setSelectedElement(null),
    );
  },
  select: async (page, ctx) => {
    await page.evaluate(
      async ({ ids }) => {
        const store = window.__composition_STORE__;
        for (const id of ids.slice(0, 10)) {
          const s = store.getState();
          const el = s.elements.find((e) => e.id === id);
          if (!el) continue;
          s.setSelectedElement(id, el.props, el.props?.style ?? {}, {});
          await new Promise((r) => setTimeout(r, 40));
        }
        store.getState().setSelectedElement(null);
      },
      { ids: ctx.seedIds },
    );
  },
  // 스타일 편집 5회 → undo 5 → redo 5 → undo 5 (문서는 원상 복귀).
  edit: async (page, ctx) => {
    await page.evaluate(
      async ({ id }) => {
        const store = window.__composition_STORE__;
        const el = store.getState().elements.find((e) => e.id === id);
        if (!el) throw new Error("edit 대상 없음");
        const base = el.props?.style ?? {};
        for (let i = 0; i < 5; i += 1) {
          await store.getState().updateElementProps(id, {
            ...el.props,
            style: { ...base, width: `${170 + i * 4}px` },
          });
          await new Promise((r) => setTimeout(r, 30));
        }
        for (let i = 0; i < 5; i += 1) {
          await store.getState().undo();
          await new Promise((r) => setTimeout(r, 30));
        }
        for (let i = 0; i < 5; i += 1) {
          await store.getState().redo();
          await new Promise((r) => setTimeout(r, 30));
        }
        for (let i = 0; i < 5; i += 1) {
          await store.getState().undo();
          await new Promise((r) => setTimeout(r, 30));
        }
        store.getState().setSelectedElement(null);
      },
      { id: ctx.seedIds[1] },
    );
  },
  // 줌 ±10 프레임 + 팬 ±10 프레임 (실핸들러 경로 = canvas 에 WheelEvent dispatch).
  // 선택이 있으면 Phase E 가 휠을 scrollBy 로 삼키므로 먼저 clearSelection.
  zoom: async (page) => {
    await page.evaluate(async () => {
      window.__composition_STORE__.getState().setSelectedElement(null);
      const canvas = document.querySelector(
        '[data-testid="skia-canvas-unified"]',
      );
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      const burst = (n, init) =>
        new Promise((res) => {
          let i = 0;
          const step = () => {
            canvas.dispatchEvent(
              new WheelEvent("wheel", {
                clientX: cx,
                clientY: cy,
                bubbles: true,
                cancelable: true,
                ...init,
              }),
            );
            if (++i < n) requestAnimationFrame(step);
            else res();
          };
          requestAnimationFrame(step);
        });
      await burst(10, { deltaY: -40, ctrlKey: true });
      await burst(10, { deltaY: 40, ctrlKey: true });
      await burst(10, { deltaX: 30, deltaY: 0 });
      await burst(10, { deltaX: -30, deltaY: 0 });
    });
  },
};

// ── measurement ──────────────────────────────────────────────────────────────
async function measure(page, cdp) {
  await page.waitForTimeout(600); // persist setTimeout(0)/microtask 소진
  // React 19.2 DEV 는 컴포넌트 렌더마다 performance.measure ("Components ⚛" 트랙) 를
  // 남기고 지우지 않는다 → Performance 타임라인 버퍼 (blink::UserTiming) 가 무한 성장.
  // prod React 에는 없는 dev 현상이라 측정 전에 비워 앱 누수와 분리한다 (2026-09-02 실측:
  // 패널 토글 10 사이클에 +19,420 entries / 2.3MB, retainer = blink::UserTiming).
  await page.evaluate(() => {
    performance.clearMeasures();
    performance.clearMarks();
  });
  await cdp.send("HeapProfiler.collectGarbage");
  await page.waitForTimeout(150);
  await cdp.send("HeapProfiler.collectGarbage");
  await page.waitForTimeout(250);
  const heap = await cdp.send("Runtime.getHeapUsage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  const perf = Object.fromEntries(metrics.map((m) => [m.name, m.value]));
  const inPage = await page.evaluate(() => {
    const caches = {};
    for (const c of window.__composition_CACHE_METRICS__?.snapshotAll?.() ?? [])
      caches[`cache:${c.name}`] = c.size;
    return {
      domElements: document.getElementsByTagName("*").length,
      usedJSHeapSize: performance.memory?.usedJSHeapSize ?? null,
      probe: window.__perfProbe?.snapshot() ?? {},
      caches,
    };
  });
  return {
    JSHeapUsedSize: perf.JSHeapUsedSize,
    JSHeapTotalSize: perf.JSHeapTotalSize,
    ArrayBufferContents: perf.ArrayBufferContents,
    Nodes: perf.Nodes,
    JSEventListeners: perf.JSEventListeners,
    Documents: perf.Documents,
    DetachedScriptStates: perf.DetachedScriptStates,
    LayoutObjects: perf.LayoutObjects,
    heapUsedSize: heap.usedSize,
    heapTotalSize: heap.totalSize,
    embedderHeapUsedSize: heap.embedderHeapUsedSize ?? null,
    backingStorageSize: heap.backingStorageSize ?? null,
    domElements: inPage.domElements,
    ...Object.fromEntries(
      Object.entries(inPage.probe).map(([k, v]) => [`probe:${k}`, v]),
    ),
    ...inPage.caches,
  };
}

// 지표별 문턱 (사이클당). 이보다 큰 기울기 + 증가 스텝 비율 ≥ 0.6 → LEAK?
const THRESHOLDS = [
  [/^(JSHeapUsedSize|heapUsedSize)$/, 100 * 1024],
  [
    /^(ArrayBufferContents|backingStorageSize|embedderHeapUsedSize)$/,
    100 * 1024,
  ],
  [/^JSHeapTotalSize|heapTotalSize$/, Infinity],
  [/^Nodes$/, 5],
  [/^domElements$/, 5],
  [/^JSEventListeners$/, 2],
  [/^DetachedScriptStates$/, 0.3],
  [/^Documents$/, 0.3],
  [/^LayoutObjects$/, 5],
  [/^probe:listener-cumulative:/, Infinity],
  [/^probe:/, 1],
  [/^cache:/, 1],
];
const thresholdFor = (name) =>
  (THRESHOLDS.find(([re]) => re.test(name)) ?? [null, 1])[1];

function analyzeSeries(samples, warmup) {
  const names = new Set();
  for (const s of samples) for (const k of Object.keys(s)) names.add(k);
  const rows = [];
  for (const name of names) {
    const ys = samples
      .slice(warmup)
      .map((s) => s[name])
      .filter((v) => typeof v === "number");
    if (ys.length < 3) continue;
    const n = ys.length;
    const xs = ys.map((_, i) => i);
    const mx = (n - 1) / 2,
      my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0,
      den = 0;
    for (let i = 0; i < n; i += 1) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) ** 2;
    }
    const slope = den === 0 ? 0 : num / den;
    let ups = 0;
    for (let i = 1; i < n; i += 1) if (ys[i] > ys[i - 1]) ups += 1;
    const monotonicRatio = ups / (n - 1);
    const threshold = thresholdFor(name);
    const verdict =
      n < 8
        ? "n<8"
        : slope > threshold && monotonicRatio >= 0.6
          ? "LEAK?"
          : "ok";
    rows.push({
      name,
      first: ys[0],
      last: ys[n - 1],
      delta: ys[n - 1] - ys[0],
      slope,
      monotonicRatio,
      threshold,
      verdict,
    });
  }
  return rows.sort((a, b) =>
    a.verdict === b.verdict
      ? a.name.localeCompare(b.name)
      : a.verdict === "LEAK?"
        ? -1
        : 1,
  );
}

const ALWAYS_SHOW = new Set([
  "JSHeapUsedSize",
  "embedderHeapUsedSize",
  "ArrayBufferContents",
  "Nodes",
  "domElements",
  "JSEventListeners",
  "DetachedScriptStates",
]);
const fmt = (name, v) => {
  if (typeof v !== "number") return String(v);
  if (/heap|arraybuffer|backingstorage|embedder/i.test(name))
    return `${(v / 1024 / 1024).toFixed(2)}MB`;
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
};

function renderTable(action, rows) {
  const lines = [
    `\n### action: ${action}`,
    "| 지표 | 첫 | 끝 | Δ | 기울기/사이클 | 증가 비율 | 판정 |",
    "| --- | ---: | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const r of rows) {
    if (r.verdict === "ok" && r.delta === 0 && !ALWAYS_SHOW.has(r.name))
      continue;
    lines.push(
      `| ${r.name} | ${fmt(r.name, r.first)} | ${fmt(r.name, r.last)} | ${fmt(r.name, r.delta)} | ${fmt(r.name, r.slope)} | ${r.monotonicRatio.toFixed(2)} | ${r.verdict} |`,
    );
  }
  return lines.join("\n");
}

// ── attribution (mode attribute) ─────────────────────────────────────────────
// 두 층: ① HeapProfiler sampling (JS 할당 중 GC 후에도 살아남은 것만 — 스택 귀속)
//        ② 힙 스냅샷 A/B 를 class 이름별 count/self_size 로 집계해 diff (Blink
//           embedder 객체 = InternalNode / Detached … 도 여기 잡힌다)
async function takeRawSnapshot(cdp) {
  const chunks = [];
  const onChunk = (e) => chunks.push(e.chunk);
  cdp.on("HeapProfiler.addHeapSnapshotChunk", onChunk);
  await cdp.send("HeapProfiler.takeHeapSnapshot", {
    reportProgress: false,
    treatGlobalObjectsAsRoots: true,
  });
  cdp.off("HeapProfiler.addHeapSnapshotChunk", onChunk);
  return JSON.parse(chunks.join(""));
}

function classNameOf(snapshot, nodeIndex) {
  const { node_fields: fields, node_types } = snapshot.snapshot.meta;
  const types = node_types[0];
  const stride = fields.length;
  const iType = fields.indexOf("type"),
    iName = fields.indexOf("name"),
    iDet = fields.indexOf("detachedness");
  const { nodes, strings } = snapshot;
  const i = nodeIndex * stride;
  const type = types[nodes[i + iType]];
  let name = strings[nodes[i + iName]];
  if (
    [
      "string",
      "concatenated string",
      "sliced string",
      "number",
      "code",
      "hidden",
      "bigint",
      "symbol",
    ].includes(type)
  )
    name = `(${type})`;
  else if (type === "array")
    name = name && name !== "" ? `${type} ${name}` : "(array)";
  else if (type === "closure") name = `closure ${name || "(anonymous)"}`;
  else if (type === "object" || type === "native") name = `${name}`;
  else name = `${type} ${name}`;
  if (iDet >= 0 && nodes[i + iDet] === 2) name = `[detached] ${name}`;
  return name;
}

function aggregateSnapshot(snapshot) {
  const fields = snapshot.snapshot.meta.node_fields;
  const stride = fields.length;
  const iSize = fields.indexOf("self_size");
  const count = snapshot.nodes.length / stride;
  const agg = new Map();
  for (let n = 0; n < count; n += 1) {
    const name = classNameOf(snapshot, n);
    const entry = agg.get(name) ?? { count: 0, size: 0 };
    entry.count += 1;
    entry.size += snapshot.nodes[n * stride + iSize];
    agg.set(name, entry);
  }
  return agg;
}

async function takeSnapshot(cdp) {
  return aggregateSnapshot(await takeRawSnapshot(cdp));
}

// 역방향 edge 인덱스 (CSR) — retainer 탐색용
function buildReverseIndex(snapshot) {
  const meta = snapshot.snapshot.meta;
  const nodeStride = meta.node_fields.length,
    edgeStride = meta.edge_fields.length;
  const iEdgeCount = meta.node_fields.indexOf("edge_count");
  const eType = meta.edge_fields.indexOf("type"),
    eName = meta.edge_fields.indexOf("name_or_index"),
    eTo = meta.edge_fields.indexOf("to_node");
  const { nodes, edges } = snapshot;
  const nodeCount = nodes.length / nodeStride;
  const edgeCount = edges.length / edgeStride;
  const from = new Int32Array(edgeCount);
  const to = new Int32Array(edgeCount);
  let e = 0;
  for (let n = 0; n < nodeCount; n += 1) {
    const c = nodes[n * nodeStride + iEdgeCount];
    for (let k = 0; k < c; k += 1, e += 1) {
      from[e] = n;
      to[e] = edges[e * edgeStride + eTo] / nodeStride;
    }
  }
  const counts = new Int32Array(nodeCount + 1);
  for (let i = 0; i < edgeCount; i += 1) counts[to[i] + 1] += 1;
  for (let i = 0; i < nodeCount; i += 1) counts[i + 1] += counts[i];
  const fill = counts.slice(0, nodeCount);
  const inEdges = new Int32Array(edgeCount);
  for (let i = 0; i < edgeCount; i += 1) inEdges[fill[to[i]]++] = i;
  const edgeTypes = meta.edge_types[0];
  const edgeLabel = (i) => {
    const t = edgeTypes[edges[i * edgeStride + eType]];
    const raw = edges[i * edgeStride + eName];
    const name = ["element", "hidden"].includes(t)
      ? `[${raw}]`
      : snapshot.strings[raw];
    return { type: t, name };
  };
  return { from, to, counts, inEdges, edgeLabel, nodeCount };
}

function nodeTypeOf(snapshot, n) {
  const meta = snapshot.snapshot.meta;
  return meta.node_types[0][
    snapshot.nodes[
      n * meta.node_fields.length + meta.node_fields.indexOf("type")
    ]
  ];
}

// 대상 노드에서 synthetic root 까지 weak 아닌 edge 로 BFS 최단 retainer 경로
function shortestRetainerPath(snapshot, rev, target, maxDepth = 64) {
  const prev = new Map([[target, null]]);
  let frontier = [target];
  for (let depth = 0; depth < maxDepth && frontier.length; depth += 1) {
    const next = [];
    for (const n of frontier) {
      for (let k = rev.counts[n]; k < rev.counts[n + 1]; k += 1) {
        const e = rev.inEdges[k];
        const { type } = rev.edgeLabel(e);
        if (type === "weak") continue;
        const f = rev.from[e];
        if (prev.has(f)) continue;
        prev.set(f, { via: e, node: n });
        if (nodeTypeOf(snapshot, f) === "synthetic") {
          const path = [];
          let cur = f;
          while (cur !== null && cur !== target) {
            const step = prev.get(cur);
            path.push(
              `${classNameOf(snapshot, cur)} .${rev.edgeLabel(step.via).name}`,
            );
            cur = step.node;
          }
          return path;
        }
        next.push(f);
      }
    }
    frontier = next;
  }
  return null;
}

function findRetainers(snapshot, { className, props, samples }) {
  const meta = snapshot.snapshot.meta;
  const nodeStride = meta.node_fields.length,
    edgeStride = meta.edge_fields.length;
  const iEdgeCount = meta.node_fields.indexOf("edge_count");
  const eType = meta.edge_fields.indexOf("type"),
    eName = meta.edge_fields.indexOf("name_or_index");
  const edgeTypes = meta.edge_types[0];
  const { nodes, edges, strings } = snapshot;
  const nodeCount = nodes.length / nodeStride;
  const targets = [];
  let e = 0;
  for (let n = 0; n < nodeCount; n += 1) {
    const c = nodes[n * nodeStride + iEdgeCount];
    if (classNameOf(snapshot, n) === className) {
      if (props.length === 0) targets.push(n);
      else {
        const have = new Set();
        for (let k = 0; k < c; k += 1) {
          const ei = e + k;
          if (edgeTypes[edges[ei * edgeStride + eType]] === "property")
            have.add(strings[edges[ei * edgeStride + eName]]);
        }
        if (props.every((p) => have.has(p))) targets.push(n);
      }
    }
    e += c;
  }
  const rev = buildReverseIndex(snapshot);
  const picked = [];
  const step = Math.max(1, Math.floor(targets.length / samples));
  for (let i = targets.length - 1; i >= 0 && picked.length < samples; i -= step)
    picked.push(targets[i]);
  const chains = new Map();
  for (const t of picked) {
    const path = shortestRetainerPath(snapshot, rev, t);
    const key = path
      ? path.join("  ←  ")
      : "(no path — weak-only or unreachable)";
    chains.set(key, (chains.get(key) ?? 0) + 1);
  }
  return {
    targetCount: targets.length,
    sampled: picked.length,
    chains: [...chains.entries()].sort((a, b) => b[1] - a[1]),
  };
}

function diffSnapshots(a, b, top = 25) {
  const rows = [];
  for (const [name, bv] of b) {
    const av = a.get(name) ?? { count: 0, size: 0 };
    const dCount = bv.count - av.count,
      dSize = bv.size - av.size;
    if (dCount === 0 && dSize === 0) continue;
    rows.push({ name, dCount, dSize, count: bv.count, size: bv.size });
  }
  return {
    bySize: [...rows].sort((x, y) => y.dSize - x.dSize).slice(0, top),
    byCount: [...rows].sort((x, y) => y.dCount - x.dCount).slice(0, top),
  };
}

function flattenSampling(profile, top = 25) {
  const leaves = new Map();
  const walk = (node, path) => {
    const f = node.callFrame;
    const frame = `${f.functionName || "(anonymous)"} ${f.url.replace(/^.*\/src\//, "src/").replace(/\?.*$/, "")}:${f.lineNumber + 1}`;
    const nextPath = [...path, frame];
    if (node.selfSize > 0) {
      const e = leaves.get(frame) ?? { size: 0, paths: new Map() };
      e.size += node.selfSize;
      const key = nextPath.slice(-6).join(" ← ");
      e.paths.set(key, (e.paths.get(key) ?? 0) + node.selfSize);
      leaves.set(frame, e);
    }
    for (const child of node.children ?? []) walk(child, nextPath);
  };
  walk(profile.head, []);
  return [...leaves.entries()]
    .sort((x, y) => y[1].size - x[1].size)
    .slice(0, top)
    .map(([frame, e]) => ({
      frame,
      size: e.size,
      topPath: [...e.paths.entries()].sort((x, y) => y[1] - x[1])[0]?.[0],
    }));
}

async function attributeAction(page, cdp, action, seed, options) {
  const run = ACTIONS[action];
  for (let c = 0; c < options.warmup; c += 1) await run(page, seed);
  await measure(page, cdp);
  await cdp.send("HeapProfiler.startSampling", {
    samplingInterval: 8192,
    includeObjectsCollectedByMajorGC: false,
    includeObjectsCollectedByMinorGC: false,
  });
  const before = await measure(page, cdp);
  const snapA = await takeSnapshot(cdp);
  for (let c = 0; c < options.attributeCycles; c += 1) await run(page, seed);
  const after = await measure(page, cdp);
  const { profile } = await cdp.send("HeapProfiler.stopSampling");
  const snapB = await takeSnapshot(cdp);
  return {
    action,
    cycles: options.attributeCycles,
    delta: {
      JSHeapUsedSize: after.JSHeapUsedSize - before.JSHeapUsedSize,
      embedderHeapUsedSize:
        (after.embedderHeapUsedSize ?? 0) - (before.embedderHeapUsedSize ?? 0),
      Nodes: after.Nodes - before.Nodes,
    },
    retainedAllocations: flattenSampling(profile),
    snapshotDiff: diffSnapshots(snapA, snapB),
  };
}

async function retainersForAction(page, cdp, action, seed, options) {
  const run = ACTIONS[action];
  for (let c = 0; c < options.warmup; c += 1) await run(page, seed);
  const before = await measure(page, cdp);
  for (let c = 0; c < options.attributeCycles; c += 1) await run(page, seed);
  const after = await measure(page, cdp);
  const measureNames = await page.evaluate(() => {
    const counts = {};
    for (const e of performance.getEntriesByType("measure")) {
      const k = e.name.replace(/[0-9]+/g, "#").slice(0, 60);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  });
  const snapshot = await takeRawSnapshot(cdp);
  const result = findRetainers(snapshot, {
    className: options.retainerClass,
    props: options.retainerProps,
    samples: options.retainerSamples,
  });
  return {
    action,
    cycles: options.attributeCycles,
    delta: {
      JSHeapUsedSize: after.JSHeapUsedSize - before.JSHeapUsedSize,
      embedderHeapUsedSize:
        (after.embedderHeapUsedSize ?? 0) - (before.embedderHeapUsedSize ?? 0),
    },
    measureNames,
    retainers: result,
  };
}

function renderRetainers(r) {
  const lines = [
    `\n### retainers: ${r.action} (${r.cycles} cycles) — ΔJS ${mb(r.delta.JSHeapUsedSize)} · Δembedder ${mb(r.delta.embedderHeapUsedSize)}`,
  ];
  lines.push(
    `performance measure 이름 상위: ${r.measureNames.map(([n, c]) => `${n} ×${c}`).join(" · ")}`,
  );
  lines.push(
    `대상 ${r.retainers.targetCount}개 중 ${r.retainers.sampled}개 샘플 — retainer 경로 (root ← … ← 대상):`,
  );
  for (const [chain, count] of r.retainers.chains.slice(0, 10))
    lines.push(`- ×${count}: ${chain}`);
  return lines.join("\n");
}

const mb = (v) => `${(v / 1024 / 1024).toFixed(2)}MB`;
const kb = (v) => `${(v / 1024).toFixed(1)}KB`;
function renderAttribution(r) {
  const lines = [
    `\n### attribute: ${r.action} (${r.cycles} cycles) — ΔJS ${mb(r.delta.JSHeapUsedSize)} · Δembedder ${mb(r.delta.embedderHeapUsedSize)} · ΔNodes ${r.delta.Nodes}`,
  ];
  lines.push(
    "\n**살아남은 JS 할당 (sampling, self size 상위)**",
    "| frame | size | path (leaf ← caller) |",
    "| --- | ---: | --- |",
  );
  for (const a of r.retainedAllocations.slice(0, 15))
    lines.push(`| ${a.frame} | ${kb(a.size)} | ${a.topPath ?? ""} |`);
  lines.push(
    "\n**스냅샷 diff — Δsize 상위**",
    "| class | Δcount | Δsize | count | size |",
    "| --- | ---: | ---: | ---: | ---: |",
  );
  for (const d of r.snapshotDiff.bySize.slice(0, 15))
    lines.push(
      `| ${d.name} | ${d.dCount} | ${kb(d.dSize)} | ${d.count} | ${kb(d.size)} |`,
    );
  lines.push(
    "\n**스냅샷 diff — Δcount 상위**",
    "| class | Δcount | Δsize |",
    "| --- | ---: | ---: |",
  );
  for (const d of r.snapshotDiff.byCount.slice(0, 12))
    lines.push(`| ${d.name} | ${d.dCount} | ${kb(d.dSize)} |`);
  return lines.join("\n");
}

// ── lane frame ───────────────────────────────────────────────────────────────
// 페이지 안 기록기: rAF gap · usedJSHeapSize 프레임별 양(+) 증가 합 (MB/s) · GC 횟수
// (음(−) delta) · longtask. heartbeat 대신 rAF 만 쓴다 (MessageChannel heartbeat 는
// 자체 할당 ~18MB/s — 메모리 feedback-panel-resize-frame-cost-canvas-subscription-gc ⑤).
export const RECORDER_SCRIPT = `(() => {
  window.__perfRecorder = {
    start(opts = {}) {
      const perfApi = window.__composition_PERF__;
      const previousRecording = perfApi?.isRecordingEnabled?.();
      if (opts.instrumentation === "off" && !perfApi?.setRecordingEnabled)
        throw new Error("계측 off API 없음: 하니스와 앱 버전을 확인하세요");
      perfApi?.setRecordingEnabled?.(opts.instrumentation !== "off");
      // JS Self-Profiling (vite dev 가 Document-Policy: js-profiling 을 보낸다) — 부류별
      // self-time 상위 프레임. 샘플 1ms, 최대 10만 샘플.
      const profiler = opts.profile && typeof Profiler !== "undefined" ? new Profiler({ sampleInterval: 1, maxBufferSize: 100000 }) : null;
      const gaps = []; const rafGaps = []; const callbackDelays = []; const gapEvents = [];
      const inputPhases = [];
      // ADR-226 G2: 프레임별 콜백 시각 + 마커 (gateOff · settleEnd) 로 gesture/settle 창을 나눈다.
      const frameTimes = []; const markers = {}; const longTaskEntries = [];
      this.mark = (name) => { markers[name] = performance.now(); };
      let lastTimestamp = null; let allocBytes = 0, gcCount = 0; let lastHeap = performance.memory?.usedJSHeapSize ?? 0;
      const inputPhase = () => { inputPhases.push({ at: performance.now(), lastRafTimestamp: lastTimestamp }); };
      document.addEventListener?.("wheel", inputPhase, { capture: true, passive: true });
      const longTasks = [];
      const lt = typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes.includes("longtask")
        ? new PerformanceObserver((list) => { for (const e of list.getEntries()) { longTasks.push(e.duration); longTaskEntries.push({ start: e.startTime, duration: e.duration }); } }) : null;
      lt?.observe({ type: "longtask" });
      // 결정적 카운트 — DOM mutation (패널 재렌더 대리) · React 19.2 dev 의 "Components ⚛" measure
      // (컴포넌트 렌더마다 1개, 하니스가 시작 전 clearMeasures 로 분리) · layout version delta.
      const domMutations = { childList: 0, attributes: 0, characterData: 0 };
      const mo = typeof MutationObserver !== "undefined"
        ? new MutationObserver((list) => { for (const m of list) domMutations[m.type] = (domMutations[m.type] ?? 0) + 1; }) : null;
      mo?.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      const measures = { total: 0, reactComponents: 0, byName: {} };
      const measureTrack = (e) => e.detail?.devtools?.track ?? "";
      const measureObserver = typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes.includes("measure")
        ? new PerformanceObserver((list) => { for (const e of list.getEntries()) { measures.total += 1; if (measureTrack(e).startsWith("Components")) { measures.reactComponents += 1; measures.byName[e.name] = (measures.byName[e.name] ?? 0) + 1; } } }) : null;
      performance.clearMeasures?.();
      measureObserver?.observe({ type: "measure" });
      const layoutVersionAt = () => window.__composition_LAYOUT_DEBUG__?.getSharedLayoutVersion?.() ?? null;
      const layoutVersion0 = layoutVersionAt();
      let last = performance.now(); let running = true;
      const tick = (timestamp) => { if (!running) return; const now = performance.now();
        const callbackGap = now - last; const rafGap = lastTimestamp === null ? null : timestamp - lastTimestamp;
        gaps.push(callbackGap); if (rafGap !== null) rafGaps.push(rafGap); callbackDelays.push(now - timestamp); frameTimes.push(now);
        if (callbackGap > 25 || (rafGap !== null && rafGap > 25)) gapEvents.push({ timestamp, callbackTime: now, callbackGap, rafGap, callbackDelay: now - timestamp });
        last = now; lastTimestamp = timestamp;
        const heap = performance.memory?.usedJSHeapSize ?? 0; const d = heap - lastHeap; if (d > 0) allocBytes += d; else if (d < 0) gcCount += 1; lastHeap = heap;
        requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      const t0 = performance.now();
      const visibility = [document.visibilityState ?? "unavailable"];
      const visibilityChanged = () => visibility.push(document.visibilityState);
      document.addEventListener?.("visibilitychange", visibilityChanged);
      window.__composition_FRAME_CAPTURE__?.reset(); window.__fiberProbe?.reset?.();
      window.__composition_PERF__?.reset?.(); window.__composition_PERF__?.resetLongTasks?.(); window.__composition_CACHE_METRICS__?.reset?.(); window.__composition_RENDER_COUNTERS__?.reset?.(); window.__composition_DOC_COUNTERS__?.reset?.(); window.__composition_ENGINE_COUNTERS__?.reset?.();
      this._stop = async () => { running = false; const ms = performance.now() - t0; if (lt) { for (const e of lt.takeRecords()) { longTasks.push(e.duration); longTaskEntries.push({ start: e.startTime, duration: e.duration }); } lt.disconnect(); }
        document.removeEventListener?.("visibilitychange", visibilityChanged);
        document.removeEventListener?.("wheel", inputPhase, true);
        if (mo) { for (const m of mo.takeRecords()) domMutations[m.type] = (domMutations[m.type] ?? 0) + 1; mo.disconnect(); }
        if (measureObserver) { for (const e of measureObserver.takeRecords()) { measures.total += 1; if (measureTrack(e).startsWith("Components")) { measures.reactComponents += 1; measures.byName[e.name] = (measures.byName[e.name] ?? 0) + 1; } } measureObserver.disconnect(); }
        const layoutVersion1 = layoutVersionAt();
        const layoutVersionDelta = layoutVersion0 == null || layoutVersion1 == null ? null : layoutVersion1 - layoutVersion0;
        // profiler.stop()을 기다리는 동안 발생한 프레임은 측정 구간에 포함하지 않는다.
        const perf = window.__composition_PERF__?.snapshotAll?.() ?? [];
        const frameCapture = window.__composition_FRAME_CAPTURE__?.snapshot() ?? null;
        const caches = (window.__composition_CACHE_METRICS__?.snapshotAll?.() ?? []).map((c) => ({ name: c.name, hits: c.hits, misses: c.misses, missReasons: c.missReasons ? { ...c.missReasons } : null }));
        const renderCounters = window.__composition_RENDER_COUNTERS__?.snapshot?.() ?? null;
        const docCounters = window.__composition_DOC_COUNTERS__?.snapshot?.() ?? null;
        const engineCounters = window.__composition_ENGINE_COUNTERS__?.snapshot?.() ?? null;
        if (previousRecording !== undefined) perfApi.setRecordingEnabled(previousRecording);
        let profile = null;
        if (profiler) {
          const trace = await profiler.stop(); window.__rawProfile = trace;
          const self = new Map(); let total = 0, idle = 0;
          const frameLabel = (fi) => { const f = trace.frames[fi]; const res = f.resourceId != null ? trace.resources[f.resourceId] : ""; const short = String(res).replace(/^.*[/]src[/]/, "src/").replace(/^.*[/]node_modules[/]/, "nm/").replace(/[?].*$/, ""); return (f.name || "(anonymous)") + " " + short + ":" + (f.line ?? 0); };
          for (const sm of trace.samples) { total += 1; if (sm.stackId == null) { idle += 1; continue; } const st = trace.stacks[sm.stackId]; const label = frameLabel(st.frameId); self.set(label, (self.get(label) ?? 0) + 1); }
          const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([frame, n]) => ({ frame, pct: +((n / total) * 100).toFixed(1) }));
          // 앱 코드 (src/) 만 self-time 상위
          const app = [...self.entries()].filter(([f]) => f.includes(" src/")).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([frame, n]) => ({ frame, pct: +((n / total) * 100).toFixed(1) }));
          profile = { samples: total, idlePct: +((idle / total) * 100).toFixed(1), top, app };
        }
        const layerTreeRows = document.querySelectorAll('.layer-tree--rac-virtualized [role="row"]').length;
        return { ms, gaps, rafGaps, callbackDelays, gapEvents, allocBytes, gcCount, longTasks, profile, layerTreeRows,
          perf, caches, frameCapture, visibility, inputPhases, frameTimes, markers, longTaskEntries, t0,
          domMutations, measures, layoutVersionDelta, renderCounters, docCounters, engineCounters,
          fiberProbe: window.__fiberProbe?.snapshot?.() ?? null,
          dpr: window.devicePixelRatio ?? null }; };
    },
    stop() { return this._stop(); },
  };
})();`;

function pct(sorted, q) {
  if (!sorted.length) return 0;
  return sorted[
    Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))
  ];
}
function summarizeIntervals(values, thresholdMs) {
  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const overThreshold = values.filter((v) => v > thresholdMs).length;
  return {
    count,
    p50: +pct(sorted, 0.5).toFixed(1),
    p95: +pct(sorted, 0.95).toFixed(1),
    p99: +pct(sorted, 0.99).toFixed(1),
    max: +(sorted.at(-1) ?? 0).toFixed(1),
    thresholdMs,
    overThreshold,
    overThresholdPct: count ? +((overThreshold / count) * 100).toFixed(1) : 0,
  };
}

export function summarizeRecording(rec, nominalMs = 1000 / 60) {
  const gaps = [...rec.gaps].sort((a, b) => a - b);
  const frames = gaps.length;
  const dropped = rec.gaps.filter((g) => g > nominalMs * 1.5).length;
  const perf = Object.fromEntries(rec.perf.map((p) => [p.label, p]));
  const stream = rec.caches.find((c) => c.name === "commandStream");
  return {
    // 기존 gap/drop 필드는 callback 실행 간격이며 G1 비교를 위해 보존한다.
    rafTimestampGap: summarizeIntervals(rec.rafGaps, nominalMs * 1.5),
    callbackDelay: summarizeIntervals(rec.callbackDelays, nominalMs * 1.5),
    gapEvents: rec.gapEvents,
    windows: summarizeSettleWindows(rec),
    environment: {
      // native refresh 추정 = rAF timestamp 간격 중앙값 (G2 기록 항목)
      refreshHz: rec.rafGaps?.length
        ? Math.round(
            1000 /
              pct(
                [...rec.rafGaps].sort((a, b) => a - b),
                0.5,
              ),
          )
        : null,
      dpr: rec.dpr ?? null,
      visibility: rec.visibility ?? null,
    },
    layerTreeRows: rec.layerTreeRows,
    frameCapture: rec.frameCapture ?? null,
    visibility: rec.visibility ?? null,
    measuredDurations: Object.fromEntries(
      rec.perf.map((sample) => [
        sample.label,
        {
          ...sample,
          // 중첩 label은 inclusive 시간이다. label 간 합산은 금지한다.
          inclusiveMsPerSecond:
            sample.totalDurationMs == null || rec.ms <= 0
              ? null
              : sample.totalDurationMs / (rec.ms / 1000),
        },
      ]),
    ),
    ms: Math.round(rec.ms),
    frames,
    fps: +(frames / (rec.ms / 1000)).toFixed(1),
    gapP50: +pct(gaps, 0.5).toFixed(1),
    gapP95: +pct(gaps, 0.95).toFixed(1),
    gapP99: +pct(gaps, 0.99).toFixed(1),
    gapMax: +(gaps[gaps.length - 1] ?? 0).toFixed(1),
    dropPct: frames ? +((dropped / frames) * 100).toFixed(1) : 0,
    allocMBps: +(rec.allocBytes / 1024 / 1024 / (rec.ms / 1000)).toFixed(1),
    gcCount: rec.gcCount,
    longTasks: rec.longTasks.length,
    longTaskMs: Math.round(rec.longTasks.reduce((a, b) => a + b, 0)),
    sceneBuild: perf["scene.build"]
      ? {
          count: perf["scene.build"].count,
          p50: +perf["scene.build"].p50.toFixed(2),
          p95: +perf["scene.build"].p95.toFixed(2),
          max: +perf["scene.build"].max.toFixed(2),
        }
      : null,
    renderFrame: perf["render.frame"]
      ? {
          count: perf["render.frame"].count,
          p50: +perf["render.frame"].p50.toFixed(2),
          p95: +perf["render.frame"].p95.toFixed(2),
        }
      : null,
    recordContent: perf["render.skia.record.content"]
      ? {
          count: perf["render.skia.record.content"].count,
          p50: +perf["render.skia.record.content"].p50.toFixed(2),
          p95: +perf["render.skia.record.content"].p95.toFixed(2),
        }
      : null,
    flushContent: perf["render.skia.flush.content"]
      ? {
          p95: +perf["render.skia.flush.content"].p95.toFixed(2),
          max: +perf["render.skia.flush.content"].max.toFixed(2),
        }
      : null,
    streamMiss: stream
      ? {
          hits: stream.hits,
          misses: stream.misses,
          reasons: stream.missReasons,
        }
      : null,
  };
}

// 드라이버 — 각각 durationMs 동안 동작. 휠은 canvas 에 dispatch (실핸들러 경로, 메모리
// project-frame-drop-map-5k-baseline: 선택이 있으면 Phase E 가 휠을 scrollBy 로 삼킨다 →
// 팬/줌 전 clearSelection). 포인터 경로 (패널 리사이즈) 는 Playwright mouse.
export const wheelBurst = (
  page,
  durationMs,
  initFactory,
  fixedInputs = false,
) =>
  page.evaluate(
    async ({ durationMs, initFactorySrc, fixedInputs }) => {
      const initFactory = new Function("i", initFactorySrc);
      window.__composition_STORE__.getState().setSelectedElement(null);
      const canvas = document.querySelector(
        '[data-testid="skia-canvas-unified"]',
      );
      const r = canvas.getBoundingClientRect();
      const cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      await new Promise((res) => {
        const t0 = performance.now();
        let i = 0;
        const step = () => {
          canvas.dispatchEvent(
            new WheelEvent("wheel", {
              clientX: cx,
              clientY: cy,
              bubbles: true,
              cancelable: true,
              ...initFactory(i++),
            }),
          );
          // fixedInputs: 고정 tick 수 + 2-vsync 위상 정렬. 그 외: 벽시계 기준.
          const shouldContinue = fixedInputs
            ? i < Math.round((durationMs * 60) / 1000)
            : performance.now() - t0 < durationMs;
          if (!shouldContinue) return res();
          requestAnimationFrame(
            fixedInputs ? () => requestAnimationFrame(step) : step,
          );
        };
        requestAnimationFrame(step);
      });
    },
    { durationMs, initFactorySrc: initFactory, fixedInputs },
  );

// ADR-226 G2: 휠 드라이버가 돌아온 뒤 gate-off (`cameraGestureActive=false`, 마지막 입력
// +150 ms) 를 기다리고 2 rAF 더 기록한 뒤 정지한다 — settle 커밋 (헤더 mount/unmount 델타 +
// placeAll) 이 recorder 안에 들어온다. 앱이 `__composition_VIEWPORT_SYNC__` 를 안 내면 (구 빌드)
// 실제 gate-off 창은 알 수 없지만 마지막 입력 적용을 위해 2 rAF는 기다린다.
export const waitForCameraSettle = (page, timeoutMs = 3000) =>
  page.evaluate(
    (timeoutMs) =>
      new Promise((resolve, reject) => {
        const sync = window.__composition_VIEWPORT_SYNC__;
        const rec = window.__perfRecorder;
        const sessionActive =
          window.__COMPOSITION_CATALOG__?.canvas?.viewportInteractionActive;
        let done = false;
        let observedActive = false;
        let timer;
        let unsubscribe = () => {};
        const finish = (reason, supported = true) => {
          if (done) return;
          done = true;
          if (timer !== undefined) clearTimeout(timer);
          unsubscribe();
          if (supported) rec?.mark?.("gateOff");
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              rec?.mark?.("settleEnd");
              resolve({ supported, reason, observedActive });
            }),
          );
        };
        const timeout = () => {
          if (done) return;
          done = true;
          unsubscribe();
          reject(new Error("viewport session did not settle before timeout"));
        };
        if (typeof sessionActive === "function") {
          const poll = () => {
            if (done) return;
            if (!sessionActive()) return finish("session-off");
            observedActive = true;
            requestAnimationFrame(poll);
          };
          timer = setTimeout(timeout, timeoutMs);
          poll();
          return;
        }
        // 구 버전은 실제 gate 종료를 관측할 수 없다. 그래도 마지막 queued wheel 적용은 빠뜨리지 않는다.
        if (!sync) return finish("unsupported-two-rafs", false);
        if (!sync.getState().cameraGestureActive) return finish("already-off");
        observedActive = true;
        unsubscribe = sync.subscribe(
          (state) => state.cameraGestureActive,
          (active) => {
            if (active) return;
            finish("gate-off");
          },
        );
        timer = setTimeout(timeout, timeoutMs);
      }),
    timeoutMs,
  );

/** gesture/settle 창 분리 — `rec.markers.gateOff` 가 없으면 null. */
export function summarizeSettleWindows(rec) {
  const gateOff = rec.markers?.gateOff;
  const settleEnd = rec.markers?.settleEnd;
  if (gateOff == null || !Array.isArray(rec.frameTimes)) return null;
  const gestureGaps = [];
  const settleGaps = [];
  const settleRafGaps = [];
  for (let i = 0; i < rec.frameTimes.length; i += 1) {
    const at = rec.frameTimes[i];
    if (at <= gateOff) gestureGaps.push(rec.gaps[i]);
    else if (settleEnd == null || at <= settleEnd + 1) {
      settleGaps.push(rec.gaps[i]);
      // rafGaps 는 첫 프레임이 없어 index 가 1 밀린다
      if (i >= 1) settleRafGaps.push(rec.rafGaps[i - 1]);
    }
  }
  const settleLongTasks = (rec.longTaskEntries ?? []).filter(
    (e) => e.start + e.duration > gateOff - 1,
  );
  return {
    gateOffAtMs: +(gateOff - (rec.t0 ?? 0)).toFixed(1),
    settleEndAtMs:
      settleEnd == null ? null : +(settleEnd - (rec.t0 ?? 0)).toFixed(1),
    gesture: summarizeIntervals(gestureGaps, (1000 / 60) * 1.5),
    settle: {
      ...summarizeIntervals(settleGaps, 25),
      rafGapMax: +Math.max(0, ...settleRafGaps).toFixed(1),
      longTasks: settleLongTasks.length,
      longTaskMs: Math.round(
        settleLongTasks.reduce((a, b) => a + b.duration, 0),
      ),
    },
  };
}

const jumpToFixturePage = (page, ctx, toFar) =>
  page.evaluate(
    async ({ toFar, fixedInputs }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const rects = ws.root.pageFrameRects();
      const ids = [...rects.keys()];
      const home = rects.get(ids[0]);
      const dist = (r) => Math.hypot(r.x - home.x, r.y - home.y);
      const target = toFar
        ? ids.reduce((a, b) =>
            dist(rects.get(b)) > dist(rects.get(a)) ? b : a,
          )
        : ids[0];
      const frame = rects.get(target);
      ws.session.setPage(target);
      if (fixedInputs) {
        const zoom = h.canvas.camera().zoom;
        const el = document.querySelector(
          '[data-testid="skia-canvas-unified"]',
        );
        const { width, height } = el.getBoundingClientRect();
        await h.canvas.setCamera({
          scale: zoom,
          x: width / 2 - (frame.x + frame.width / 2) * zoom,
          y: height / 2 - (frame.y + frame.height / 2) * zoom,
        });
      } else ws.revealPage(target);
      await new Promise((r) => setTimeout(r, fixedInputs ? 0 : 400));
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    },
    { toFar, fixedInputs: ctx.fixedInputs },
  );

export const FRAME_CLASSES = {
  idle: async (page, ctx, ms) => {
    await page.waitForTimeout(ms);
  },
  // 팬: 좌→우→좌 왕복 (가시 집합이 바뀌는 경로 포함)
  pan: (page, ctx, ms) =>
    wheelBurst(
      page,
      ms,
      `return { deltaX: (Math.floor(i / 40) % 2 ? -1 : 1) * ${ctx.panSpeed === "fast" ? 96 : 24}, deltaY: 0 };`,
      ctx.fixedInputs,
    ),
  // 줌 오실레이션 ±30 (baseline 5K 와 같은 자극)
  zoom: (page, ctx, ms) =>
    wheelBurst(
      page,
      ms,
      "return { deltaY: (Math.floor(i / 12) % 2 ? 30 : -30), ctrlKey: true };",
      ctx.fixedInputs,
    ),
  // ADR-271 Phase 0: 배율 사다리 왕복 — 0.1 → 0.15 → 0.25 → 0.5 → 1 → 0.5 → 0.25 → 0.15 → … 를 단계마다
  // 8 tick 씩 (`setCamera` — 정확한 배율).
  "zoom-ladder": (page, ctx, ms) =>
    page.evaluate(
      async ({ ms, fixedInputs }) => {
        const canvas = window.__COMPOSITION_CATALOG__?.canvas;
        if (!canvas?.setCamera)
          throw new Error(
            "zoom-ladder: __COMPOSITION_CATALOG__.canvas.setCamera 없음 (dev 또는 harness 빌드 전용)",
          );
        const steps = [0.1, 0.15, 0.25, 0.5, 1, 0.5, 0.25, 0.15];
        const hold = 8;
        const ticks = Math.round((ms * 60) / 1000);
        const t0 = performance.now();
        for (
          let i = 0;
          fixedInputs ? i < ticks : performance.now() - t0 < ms;
          i += 1
        ) {
          if (i % hold === 0)
            canvas.setCamera({
              scale: steps[Math.floor(i / hold) % steps.length],
              x: 40,
              y: 80,
            });
          await new Promise((r) =>
            requestAnimationFrame(() =>
              fixedInputs ? requestAnimationFrame(() => r()) : r(),
            ),
          );
        }
      },
      { ms, fixedInputs: ctx.fixedInputs },
    ),
  // 선택 전환 (store 경로 — hit-test 는 안 거친다): 100ms 마다 다음 요소
  select: (page, ctx, ms) =>
    page.evaluate(
      async ({
        ids: seedIds,
        ms,
        selectionDriver,
        fixedInputs,
        selectOrder = "default",
      }) => {
        const store = window.__composition_STORE__;
        // ADR-330 진단 선택열 — type 은 seed 의 element type (많은 순, 같으면 이름 순).
        let ids = seedIds;
        if (selectOrder !== "default") {
          const typeOf = new Map(
            store.getState().elements.map((e) => [e.id, e.type]),
          );
          const byType = new Map();
          for (const id of seedIds) {
            const type = typeOf.get(id) ?? "?";
            byType.set(type, [...(byType.get(type) ?? []), id]);
          }
          const ranked = [...byType.entries()].sort(
            (a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1),
          );
          const [first = [], second = []] = ranked.map(([, list]) => list);
          if (selectOrder === "cross-type") {
            if (!second.length)
              throw new Error("cross-type: seed 에 type 이 하나뿐이다");
            ids = first.flatMap((id, k) => [id, second[k % second.length]]);
          } else if (selectOrder === "deselect")
            ids = first.flatMap((id) => [id, null]);
          else ids = first;
        }
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 100) : performance.now() - t0 < ms
        ) {
          const id = ids[i++ % ids.length];
          const s = store.getState();
          if (id === null) {
            s.setSelectedElement(null);
            await new Promise((r) => setTimeout(r, 100));
            continue;
          }
          if (selectionDriver === "id-only") s.setSelectedElement(id);
          else {
            const el = s.elements.find((e) => e.id === id);
            if (el)
              s.setSelectedElement(id, el.props, el.props?.style ?? {}, {});
          }
          await new Promise((r) => setTimeout(r, 100));
        }
        store.getState().setSelectedElement(null);
      },
      {
        ids: ctx.seedIds,
        ms,
        selectionDriver: ctx.selectionDriver,
        fixedInputs: ctx.fixedInputs,
        selectOrder: ctx.selectOrder,
      },
    ),
  // ADR-265 (리뷰 r1 M2): 규모와 함께 움직이는 선택열 — 앞 · 중간 · 끝을 같은 비율로 방문하는 결정적
  //   인덱스 열 [0, ⌊N/2⌋, N−1, 1, ⌊N/2⌋+1, N−2, …] 을 100ms 마다. `select` 는 규모와 무관하게 처음
  //   30 개만 골라 형제 선형 탐색을 기울기 0 으로 보인다. 선택은 Canvas 클릭 경로 (`selectRecords` —
  //   record → Layers 행 위치) 로 간다 — `select` 의 store 경로 (`session.select`) 는 그 탐색을 안 지난다.
  "select-spread": (page, ctx, ms) =>
    page.evaluate(
      async ({ ids, ms, fixedInputs }) => {
        const store = window.__composition_STORE__;
        const n = ids.length;
        const half = Math.floor(n / 2);
        const at = (i) => {
          const k = Math.floor(i / 3);
          const slot = i % 3;
          return slot === 0
            ? k % n
            : slot === 1
              ? (half + k) % n
              : (n - 1 - (k % n) + n) % n;
        };
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 100) : performance.now() - t0 < ms
        ) {
          store.getState().pickElement(ids[at(i++)]);
          await new Promise((r) => setTimeout(r, 100));
        }
        store.getState().setSelectedElement(null);
      },
      { ids: ctx.seedIds, ms, fixedInputs: ctx.fixedInputs },
    ),
  // ADR-228 G4 Q2 (codex round 3 m5): 다중 선택 + 편집 — 20개를 한 번에 선택한 채 그중 하나를
  //   5회/s 편집 (선택 overlay 20개 + 실체화가 매 프레임 걸리는 불리 조작). 선택 집합은 1초마다
  //   다음 20개로 옮긴다.
  "multi-select-edit": (page, ctx, ms) =>
    page.evaluate(
      async ({ ids, ms, fixedInputs }) => {
        const store = window.__composition_STORE__;
        const GROUP = 20;
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 200) : performance.now() - t0 < ms
        ) {
          const groupStart = (Math.floor(i / 5) * GROUP) % ids.length;
          const group = ids.slice(groupStart, groupStart + GROUP);
          if (i % 5 === 0) store.getState().setSelectedElements(group);
          const target = group[0];
          const el = store.getState().elements.find((e) => e.id === target);
          if (el) {
            await store.getState().updateElementProps(target, {
              ...el.props,
              style: {
                ...(el.props?.style ?? {}),
                width: `${160 + (i % 5) * 4}px`,
              },
            });
          }
          i++;
          await new Promise((r) => setTimeout(r, 200));
        }
        store.getState().setSelectedElement(null);
      },
      { ids: ctx.seedIds, ms, fixedInputs: ctx.fixedInputs },
    ),
  // 스타일 편집 5회/s (mutation 축: 동기 무효화 + persist)
  edit: (page, ctx, ms) =>
    page.evaluate(
      async ({ seedId, seedIds, ms, fixedInputs, editTarget }) => {
        const store = window.__composition_STORE__;
        const body = editTarget === "body";
        const pageId = store.getState().currentPageId;
        const id = body
          ? store
              .getState()
              .elements.find((e) => e.type === "body" && e.page_id === pageId)
              ?.id
          : seedId;
        // spread: 현재 페이지의 서로 다른 요소를 차례로 고친다 — patch 가 매번 다른 자리를
        // splice 해 piece-table segment 가 쌓이는 불리한 경우 (같은 요소 반복은 같은 자리를 바꿔 끼운다).
        if (editTarget === "spread") {
          const targets = seedIds
            .map((seed) => store.getState().elements.find((e) => e.id === seed))
            .filter(Boolean);
          if (targets.length === 0) throw new Error("edit spread: 대상 요소 0");
          const t0 = performance.now();
          let i = 0;
          while (
            fixedInputs ? i < Math.ceil(ms / 50) : performance.now() - t0 < ms
          ) {
            const target = targets[i % targets.length];
            const k = Math.floor(i / targets.length) % 2;
            i += 1;
            await store.getState().updateElementProps(target.id, {
              ...target.props,
              style: {
                ...(target.props?.style ?? {}),
                width: `${160 + k * 4}px`,
              },
            });
            await new Promise((r) => setTimeout(r, 50));
          }
          for (const target of targets)
            await store
              .getState()
              .updateElementProps(target.id, target.props ?? {});
          return;
        }
        const el = store.getState().elements.find((e) => e.id === id);
        const base = el?.props?.style ?? {};
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 200) : performance.now() - t0 < ms
        ) {
          const k = i++ % 5;
          await store.getState().updateElementProps(id, {
            ...el.props,
            style: body
              ? { ...base, backgroundColor: `#f${k}f${k}f${k}` }
              : { ...base, width: `${160 + k * 4}px` },
          });
          await new Promise((r) => setTimeout(r, 200));
        }
        await store
          .getState()
          .updateElementProps(id, { ...el.props, style: base });
      },
      {
        seedId: ctx.seedIds[1],
        seedIds: ctx.seedIds,
        ms,
        fixedInputs: ctx.fixedInputs,
        editTarget: ctx.editTarget,
      },
    ),
  // 패널 리사이즈: 첫 세로 splitter 를 ±60px 왕복 (실 포인터)
  "panel-resize": async (page, ctx, ms) => {
    const handle = page
      .locator('.panel-resize-handle[aria-orientation="vertical"]')
      .first();
    const box = await handle.boundingBox();
    if (!box) throw new Error("splitter 없음");
    const x0 = box.x + box.width / 2,
      y0 = box.y + box.height / 2;
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    const t0 = Date.now();
    let i = 0;
    // fixedInputs: 고정 이동 횟수 (ms/16) — 결정적 카운트용. 그 외: 벽시계.
    while (ctx.fixedInputs ? i < Math.ceil(ms / 16) : Date.now() - t0 < ms) {
      const dx = 60 * Math.sin((i++ / 30) * Math.PI);
      await page.mouse.move(x0 + dx, y0);
      await page.waitForTimeout(16);
    }
    await page.mouse.move(x0, y0);
    await page.mouse.up();
  },
  // ADR-272 Phase 0: 먼 페이지로 점프 (Pages 트리 선택과 같은 `revealPage` 의 끝 카메라 — `--fixed-inputs`
  // 는 애니메이션 시각이 카운트를 흔들지 않게 끝 자리로 `setCamera`) → 그 주변 팬 3 회 → 홈으로 돌아와 같은
  // 팬 — 캐시 · 미리 기록 차례에 불리한 경우 (Q2). 먼 페이지 = 홈 frame 에서 가장 먼 page frame.
  "page-jump": async (page, ctx, ms) => {
    const panMs = Math.max(250, Math.round(ms / 8));
    for (const toFar of [true, false]) {
      await jumpToFixturePage(page, ctx, toFar);
      for (let k = 0; k < 3; k += 1)
        await wheelBurst(
          page,
          panMs,
          `return { deltaX: ${k % 2 ? -1 : 1} * 96, deltaY: ${k === 1 ? 48 : 0} };`,
          ctx.fixedInputs,
        );
    }
  },
  "page-jump-zoom": async (page, ctx, ms) => {
    await jumpToFixturePage(page, ctx, true);
    const arrival = await page.evaluate(() => {
      const debug = window.__composition_RENDER_PATH_DEBUG__;
      const counters = window.__composition_RENDER_COUNTERS__;
      if (!debug?.flushWarmup || !counters) {
        throw new Error(
          "page-jump-zoom 기준선에 필요한 warmup 또는 render 계측이 없습니다",
        );
      }
      const before = counters.snapshot();
      const warmRoom =
        window.__composition_NODE_PICTURE_CACHE_DEBUG__.warmRoom();
      debug.flushWarmup();
      const after = counters.snapshot();
      return {
        start: after.contentRecordedElements,
        warmRoom,
        passesStarted: after.warmPassRebuilt - before.warmPassRebuilt,
        picturesRecorded:
          after.pictureWarmRecorded - before.pictureWarmRecorded,
      };
    });
    await FRAME_CLASSES.zoom(page, ctx, ms);
    await FRAME_CLASSES.pan(page, ctx, ms);
    await waitForCameraSettle(page);
    const afterPan = await page.evaluate(
      () =>
        window.__composition_RENDER_COUNTERS__.snapshot()
          .contentRecordedElements,
    );
    await jumpToFixturePage(page, ctx, false);
    const { start, ...warmupAtArrival } = arrival;
    return { contentRecordedElements: afterPan - start, warmupAtArrival };
  },
  "page-switch": (page, ctx, ms) =>
    page.evaluate(
      async ({ pageIds, home, ms, fixedInputs }) => {
        const other = pageIds.find((p) => p !== home);
        const store = window.__composition_STORE__;
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 300) : performance.now() - t0 < ms
        ) {
          store.getState().activatePage(i++ % 2 ? home : other);
          await new Promise((r) => setTimeout(r, 300));
        }
        store.getState().activatePage(home);
        store.getState().setSelectedElement(null);
      },
      {
        pageIds: ctx.pageIds,
        home: ctx.homePageId,
        ms,
        fixedInputs: ctx.fixedInputs,
      },
    ),
  // ADR-274 G3 불리 케이스: breakpoint 전환 (root 를 새로 만든다 — desktop → tablet → mobile 순환)
  "breakpoint-switch": (page, ctx, ms) =>
    page.evaluate(
      async ({ ms, fixedInputs }) => {
        const { workspace } = window.__COMPOSITION_CATALOG__;
        const order = ["tablet", "mobile", "desktop"];
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 400) : performance.now() - t0 < ms
        ) {
          workspace.setBreakpoint(order[i++ % order.length]);
          await new Promise((r) => setTimeout(r, 400));
        }
        workspace.setBreakpoint("desktop");
      },
      { ms, fixedInputs: ctx.fixedInputs },
    ),
  "theme-switch": (page, ctx, ms) =>
    page.evaluate(
      async ({ ms, fixedInputs }) => {
        const { workspace, commands } = window.__COMPOSITION_CATALOG__;
        const colorModel = workspace.themeState.snapshot().preset.colorModel;
        const theme = (name, preset) => ({
          kind: "theme",
          id: workspace.newId("theme"),
          name,
          tokenIds: [],
          preset: {
            tint: "blue",
            neutral: "gray",
            radius: "md",
            darkMode: "light",
            ...(colorModel ? { colorModel } : {}),
            ...preset,
          },
        });
        const a = theme("Perf A", {});
        const b = theme("Perf B", { tint: "red", radius: "lg" });
        workspace.execute(commands.createTheme({ theme: a, activate: true }));
        workspace.execute(commands.createTheme({ theme: b }));
        const counts = {
          switches: 0,
          flatten: 0,
          plan: 0,
          loadInitial: 0,
          computeLayout: 0,
        };
        const restores = [];
        let active = false;
        const wrap = (prototype, key) => {
          const original = prototype[key];
          if (typeof original !== "function")
            throw new Error(`theme-switch missing ${key}`);
          prototype[key] = function (...args) {
            if (active) counts[key]++;
            return original.apply(this, args);
          };
          restores.push(() => {
            prototype[key] = original;
          });
        };
        for (const key of ["flatten", "plan", "loadInitial"])
          wrap(Object.getPrototypeOf(workspace.root), key);
        wrap(Object.getPrototypeOf(workspace.root.layout), "computeLayout");
        const start = performance.now();
        let i = 0;
        try {
          while (
            fixedInputs
              ? i < Math.ceil(ms / 150)
              : performance.now() - start < ms
          ) {
            active = true;
            workspace.execute(
              commands.setActiveTheme({ id: i++ % 2 ? a.id : b.id }),
            );
            active = false;
            counts.switches++;
            await new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            );
          }
        } finally {
          for (const restore of restores.reverse()) restore();
        }
        return counts;
      },
      { ms, fixedInputs: ctx.fixedInputs },
    ),
  // ADR-274 G3 불리 케이스: Settings 의 페이지 gap 편집 (80 ↔ 160 — 한 step 마다 page grid 재배치)
  "grid-gap-edit": (page, ctx, ms) =>
    page.evaluate(
      async ({ ms, fixedInputs }) => {
        const { workspace, commands } = window.__COMPOSITION_CATALOG__;
        const original = workspace.readModel.pageLayout();
        const t0 = performance.now();
        let i = 0;
        while (
          fixedInputs ? i < Math.ceil(ms / 300) : performance.now() - t0 < ms
        ) {
          workspace.execute(
            commands.setPageLayoutSettings({
              pageLayout: { ...original, gap: i++ % 2 ? 80 : 160 },
              label: "Page layout",
            }),
          );
          await new Promise((r) => setTimeout(r, 300));
        }
        workspace.execute(
          commands.setPageLayoutSettings({
            pageLayout: original,
            label: "Page layout",
          }),
        );
      },
      { ms, fixedInputs: ctx.fixedInputs },
    ),
  "panel-toggle": async (page, ctx, ms) => {
    const buttons = page.locator(".panel-toggle-rail button[aria-pressed]");
    const n = await buttons.count();
    let target = -1;
    for (let i = 0; i < n; i += 1) {
      const label = (
        (await buttons.nth(i).getAttribute("aria-label")) ?? ""
      ).toLowerCase();
      if (!/monitor|모니터|\bai\b/.test(label)) {
        target = i;
        break;
      }
    }
    if (target < 0) throw new Error("토글 버튼 없음");
    const t0 = Date.now();
    let clicks = 0;
    while (
      ctx.fixedInputs ? clicks < Math.ceil(ms / 300) : Date.now() - t0 < ms
    ) {
      await buttons.nth(target).click();
      clicks += 1;
      await page.waitForTimeout(300);
    }
    if (clicks % 2 === 1) await buttons.nth(target).click();
  },
  // Layers(navigator) 패널 위 휠 스크롤 (DOM 트리)
  "layers-scroll": async (page, ctx, ms) => {
    const panel = page.locator('[data-panel-id="navigator"]').first();
    const box = await panel.boundingBox();
    if (!box) throw new Error("navigator 패널 없음");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const t0 = Date.now();
    let i = 0;
    while (ctx.fixedInputs ? i < Math.ceil(ms / 16) : Date.now() - t0 < ms) {
      await page.mouse.wheel(0, (Math.floor(i++ / 20) % 2 ? -1 : 1) * 40);
      await page.waitForTimeout(16);
    }
  },
  // ── 실포인터 부류 (2026-10-15, Canvas Rust 통합 기준선) ─────────────────────────
  // Playwright mouse → CDP Input → Canvas pointer 핸들러. store 경로가 아니라 hit-test ·
  // gesture · snap · marquee 판정을 실제로 거친다. 카메라는 FRAME_POINTER_SETUP 이 zoom 1 ·
  // body 좌상단 (60, 60) 으로 고정한다 — 같은 시드면 같은 좌표 열이 같은 노드 위를 지난다.
  // move 마다 1 rAF 를 기다린다 (fixedInputs 면 이동 수 = ceil(ms / 16)).
  hover: async (page, ctx, ms) => {
    const { box } = ctx.pointer;
    const cols = 24;
    const rows = 6;
    await pointerSteps(page, ctx, ms, (i) => {
      const k = i % (cols * rows);
      const row = Math.floor(k / cols);
      const col = row % 2 ? cols - 1 - (k % cols) : k % cols; // 지그재그
      return {
        x: box.left + 10 + ((box.right - box.left - 20) * col) / (cols - 1),
        y: box.top + 10 + ((box.bottom - box.top - 20) * row) / (rows - 1),
      };
    });
  },
  // 선택된 seed 를 눌러 끈다 — 가로 ±240px 삼각파 + 세로 ±45px (이웃 행 · 열 가장자리를 넘나들며
  // snap 후보를 바꾼다). 놓은 뒤 FRAME_POINTER_CLEANUP 이 문서를 되돌린다.
  drag: async (page, ctx, ms) => {
    const { start } = ctx.pointer;
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await pointerSteps(page, ctx, ms, (i) => {
      const phase = i % 160;
      const tri = phase < 80 ? phase / 80 : (160 - phase) / 80; // 0 → 1 → 0
      return {
        x: start.x + 6 + tri * 240,
        y: start.y + Math.round(Math.sin(i / 13) * 45),
      };
    });
    await page.mouse.up();
  },
  // page 밖 (body 왼쪽) 에서 눌러 body 안으로 사각형을 키웠다 줄인다 — 교차 집합이 계속 바뀐다.
  marquee: async (page, ctx, ms) => {
    const { start, box } = ctx.pointer;
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await pointerSteps(page, ctx, ms, (i) => {
      const phase = i % 120;
      const t = 0.1 + 0.8 * (phase < 60 ? phase / 60 : (120 - phase) / 60);
      return {
        x: start.x + 6 + (box.right - 10 - start.x) * t,
        y: start.y + 6 + (box.bottom - 10 - start.y) * t,
      };
    });
    await page.mouse.up();
  },
  // ADR-269 (사용자 결정 2, 2026-10-17): 요소 스크롤 — seedIds 의 scroll/auto 상자 (`scroll-boxes`
  // fixture) 를 차례로 선택하고 캔버스 위에서 휠을 굴린다. 선택된 스크롤 상자가 휠을 받는다
  // (`CatalogCanvas` wheel route → `scene.scrollBy`). 상자마다 이동 수의 절반 · 20 번마다 방향을
  // 바꾼다 (±40). 휠마다 1 rAF (다음 프레임의 sync 가 그 오프셋을 그린다).
  scroll: async (page, ctx, ms) => {
    const { box, scrollTargets } = ctx.pointer;
    await page.mouse.move(
      (box.left + box.right) / 2,
      (box.top + box.bottom) / 2,
    );
    const total = Math.ceil(ms / 16);
    const t0 = Date.now();
    for (let k = 0; k < scrollTargets.length; k += 1) {
      await page.evaluate(
        (id) => window.__composition_STORE__.getState().setSelectedElement(id),
        scrollTargets[k],
      );
      const share = Math.ceil(total / scrollTargets.length);
      for (
        let i = 0;
        ctx.fixedInputs
          ? i < share
          : Date.now() - t0 < (ms * (k + 1)) / scrollTargets.length;
        i += 1
      ) {
        await page.mouse.wheel(0, (Math.floor(i / 20) % 2 ? -1 : 1) * 40);
        await page.evaluate(
          () =>
            new Promise((resolve) => requestAnimationFrame(() => resolve())),
        );
      }
    }
  },
  // ADR-270 Phase 0 — 이미지 완료가 여러 프레임에 걸칠 때 (`app-pages-images*` 전용). 완료 순서는
  //   드라이버가 정한다 (정적 URL = 붙든 응답을 한 장씩 풀기, `asset:` = Image 상자의 fill 을 한 장씩
  //   새 ref 로) — 등급 A. edit: 완료 → 4 프레임 → 편집 → 2 프레임 · same-frame: 완료 통지 안에서 같은
  //   task 로 다른 노드 편집 (같은 RAF 전 — HC2 의 불리 케이스) · zoom: 줌 휠을 프레임마다 보내며 8 프레임마다
  //   완료 하나.
  "load-edit": (page, ctx) => runImageLoadDriver(page, ctx, "edit"),
  "load-same-frame": (page, ctx) => runImageLoadDriver(page, ctx, "same-frame"),
  "load-zoom": (page, ctx) => runImageLoadDriver(page, ctx, "zoom"),
};

const IMAGE_LOAD_CLASSES = new Set([
  "load-edit",
  "load-same-frame",
  "load-zoom",
]);

/** ADR-270 Phase 0: 이미지 fixture 상태 — 세대 · Image 노드 id (문서 순서) · 정적 URL 의 붙들기. */
const imageFixture = { kind: null, gen: 0, ids: [], routes: null };

const imageFixtureKind = (fixtureKind) =>
  fixtureKind === "app-pages-images"
    ? "static"
    : fixtureKind === "app-pages-images-asset"
      ? "asset"
      : null;

async function waitImagesSettled(page, expected) {
  await page.waitForFunction(
    (expected) => {
      const s = window.__composition_IMAGE_DEBUG__?.stats?.();
      return s && s.pending === 0 && s.images >= expected;
    },
    expected,
    { timeout: 60_000 },
  );
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
}

/** 시드 뒤 (창 밖): 세대 0 이미지를 Image 상자에 주고 전부 로드한다 — 이미지 부류가 아닌 부류는 로드된 상태를 잰다. */
async function prepareImageFixture(page, options) {
  const kind = imageFixtureKind(options.fixtureKind);
  if (!kind) return null;
  imageFixture.kind = kind;
  imageFixture.gen = 0;
  const urls =
    kind === "static"
      ? Array.from({ length: PERF_IMAGE_COUNT }, (_, k) => perfImageUrl(k, 0))
      : await storePerfImageAssets(page, 0);
  imageFixture.ids = await assignPerfImageFills(page, urls);
  if (kind === "static") {
    const deadline = Date.now() + 30_000;
    while (imageFixture.routes.held() < PERF_IMAGE_COUNT) {
      if (Date.now() > deadline)
        throw new Error(
          `이미지 요청 ${imageFixture.routes.held()} / ${PERF_IMAGE_COUNT}`,
        );
      await page.waitForTimeout(50);
    }
    await imageFixture.routes.releaseAll();
  }
  await waitImagesSettled(page, PERF_IMAGE_COUNT);
  return { kind, imageNodes: imageFixture.ids.length };
}

/**
 * 이미지 부류의 준비 (창 밖): 새 세대. 정적 URL 은 fill 을 새 URL 로 바꾸고 22 요청이 붙들릴 때까지,
 * `asset:` 은 새 세대 PNG 를 저장만 한다 (fill 교체는 창 안 — 놓기와 같은 길).
 */
async function setupImageLoadClass(page) {
  if (!imageFixture.kind)
    throw new Error("load-* 부류는 app-pages-images 계열 fixture 전용");
  imageFixture.gen += 1;
  const gen = imageFixture.gen;
  if (imageFixture.kind === "static") {
    await assignPerfImageFills(
      page,
      Array.from({ length: PERF_IMAGE_COUNT }, (_, k) => perfImageUrl(k, gen)),
    );
    const deadline = Date.now() + 30_000;
    while (imageFixture.routes.held() < PERF_IMAGE_COUNT) {
      if (Date.now() > deadline)
        throw new Error(
          `이미지 요청 ${imageFixture.routes.held()} / ${PERF_IMAGE_COUNT}`,
        );
      await page.waitForTimeout(50);
    }
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    return { kind: "static", refs: null, ids: imageFixture.ids };
  }
  return {
    kind: "asset",
    refs: await storePerfImageAssets(page, gen),
    ids: imageFixture.ids,
  };
}

function runImageLoadDriver(page, ctx, mode) {
  if (!ctx.imageLoad) throw new Error("이미지 부류 준비 없음");
  return page.evaluate(
    async ({ kind, refs, ids, count, seedId, mode }) => {
      const store = window.__composition_STORE__;
      const dbg = window.__composition_IMAGE_DEBUG__;
      const h = window.__COMPOSITION_CATALOG__;
      const raf = (n) =>
        new Promise((r) => {
          const step = (i) =>
            i ? requestAnimationFrame(() => step(i - 1)) : r();
          step(n);
        });
      const el = store.getState().elements.find((e) => e.id === seedId);
      const base = el?.props?.style ?? {};
      const edit = (k) =>
        store.getState().updateElementProps(seedId, {
          ...el.props,
          style: { ...base, width: `${160 + (k % 5) * 4}px` },
        });
      const start = async (k) => {
        if (kind === "static") return window.__perfReleaseImage();
        const graph = h.workspace.runtime.graph;
        h.workspace.execute(() =>
          h.commands.composeCommands(
            graph,
            "Image fill",
            ids
              .filter((_, i) => i % count === k)
              .map((id, j) =>
                h.commands.setWholeField({
                  targets: [{ kind: "node", id }],
                  field: "fills",
                  value: [
                    {
                      id: `perf-image-fill-${k}-${j}`,
                      enabled: true,
                      opacity: 1,
                      blendMode: "normal",
                      kind: "image",
                      url: refs[k],
                      mode: "fill",
                    },
                  ],
                }),
              ),
          ),
        );
        h.workspace.session.clearSelection();
      };
      let loaded = 0;
      let onLoaded = null;
      const off = dbg.onLoaded(() => {
        loaded += 1;
        onLoaded?.();
      });
      try {
        if (mode === "zoom") {
          const canvas = document.querySelector(
            '[data-testid="skia-canvas-unified"]',
          );
          const r = canvas.getBoundingClientRect();
          for (let i = 0; i < count * 8; i += 1) {
            canvas.dispatchEvent(
              new WheelEvent("wheel", {
                clientX: r.left + r.width / 2,
                clientY: r.top + r.height / 2,
                bubbles: true,
                cancelable: true,
                deltaY: Math.floor(i / 12) % 2 ? 30 : -30,
                ctrlKey: true,
              }),
            );
            if (i % 8 === 0) await start(i / 8);
            await raf(1);
          }
          while (loaded < count) await raf(1);
        } else {
          for (let k = 0; k < count; k += 1) {
            const before = loaded;
            // same-frame: the edit runs in the completion's task — before the frame that takes it.
            onLoaded = mode === "same-frame" ? () => edit(k) : null;
            await start(k);
            while (loaded === before) await raf(1);
            onLoaded = null;
            await raf(4);
            if (mode === "edit") {
              edit(k);
              await raf(2);
            }
          }
        }
      } finally {
        off();
      }
      await store
        .getState()
        .updateElementProps(seedId, { ...el.props, style: base });
      return { loaded };
    },
    {
      kind: ctx.imageLoad.kind,
      refs: ctx.imageLoad.refs,
      ids: ctx.imageLoad.ids,
      count: PERF_IMAGE_COUNT,
      seedId: ctx.seedIds[1],
      mode,
    },
  );
}

const POINTER_CLASSES = new Set(["hover", "drag", "marquee", "scroll"]);

async function pointerSteps(page, ctx, ms, pointAt) {
  const t0 = Date.now();
  let i = 0;
  while (ctx.fixedInputs ? i < Math.ceil(ms / 16) : Date.now() - t0 < ms) {
    const p = pointAt(i++);
    await page.mouse.move(p.x, p.y);
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
    );
  }
}

// 포인터 부류의 기록 전 준비: 카메라 고정 · (drag) 대상 선택 · 화면 좌표 계산. catalog Builder
// (`__COMPOSITION_CATALOG__.canvas`) 전용 — 옛 store 앱에는 없다.
async function setupPointerClass(page, cls, seed) {
  const targetSource = `project:node:${seed.seedIds[Math.min(8, seed.seedIds.length - 1)]}`;
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const w = h.workspace;
    const pageId = w.session.getSnapshot().pageId;
    const body = w.runtime.graph.getEntry(pageId).children[0];
    const b = h.canvas.boundsOf(w.root.recordsOfSource(body)[0]);
    h.canvas.setCamera({ scale: 1, x: 60 - b.x, y: 60 - b.y });
  });
  await page.waitForFunction(() => {
    const c = window.__COMPOSITION_CATALOG__.canvas.camera();
    return Math.abs(c.zoom - 1) < 1e-6;
  });
  await page.waitForTimeout(300);
  if (cls === "drag")
    await page.evaluate(
      (id) => window.__composition_STORE__.getState().setSelectedElement(id),
      targetSource.slice("project:node:".length),
    );
  await page.waitForTimeout(300);
  const plan = await page.evaluate((targetSource) => {
    const h = window.__COMPOSITION_CATALOG__;
    const w = h.workspace;
    const camera = h.canvas.camera();
    const rect = document
      .querySelector('[data-canvas-container="true"]')
      .getBoundingClientRect();
    const toClient = (x, y) => ({
      x: rect.left + x * camera.zoom + camera.x,
      y: rect.top + y * camera.zoom + camera.y,
    });
    const pageId = w.session.getSnapshot().pageId;
    const body = w.runtime.graph.getEntry(pageId).children[0];
    const b = h.canvas.boundsOf(w.root.recordsOfSource(body)[0]);
    const tl = toClient(b.x, b.y);
    const br = toClient(b.x + b.width, b.y + b.height);
    const box = {
      left: Math.max(tl.x, rect.left + 4),
      top: Math.max(tl.y, rect.top + 4),
      right: Math.min(br.x, rect.right - 4),
      bottom: Math.min(br.y, rect.bottom - 4),
    };
    // 컨테이너는 패널 아래까지 덮는다 — 실제로 캔버스가 받는 구간으로 좁힌다 (세로 가운데 줄 기준).
    const onCanvas = (x, y) =>
      Boolean(
        document
          .elementFromPoint(x, y)
          ?.closest('[data-canvas-container="true"]'),
      );
    const midY = (box.top + box.bottom) / 2;
    while (box.left < box.right && !onCanvas(box.left, midY)) box.left += 8;
    while (box.right > box.left && !onCanvas(box.right, midY)) box.right -= 8;
    const t = h.canvas.boundsOf(w.root.recordsOfSource(targetSource)[0]);
    const target = t ? toClient(t.x + t.width / 2, t.y + t.height / 2) : null;
    const surfaceAt = (p) =>
      Boolean(
        document
          .elementFromPoint(p.x, p.y)
          ?.closest('[data-canvas-container="true"]'),
      );
    // 본문 왼쪽 위 바깥에서 시작한다. 그 점을 플로팅 패널이 덮으면 (prod 빌드의 패널 위치)
    // 같은 x 에서 아래로 내려 캔버스가 받는 첫 점을 쓴다 — 덮이지 않으면 기존 점 그대로.
    const marqueeStart = { x: tl.x - 15, y: tl.y + 15 };
    while (!surfaceAt(marqueeStart) && marqueeStart.y < box.bottom - 40)
      marqueeStart.y += 8;
    const sceneBox = (source) => {
      const r = w.root.recordsOfSource(source)[0];
      const b = r && h.canvas.boundsOf(r);
      return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null;
    };
    return {
      camera,
      box,
      target,
      targetBounds: sceneBox(targetSource),
      // nested-flex: 카드 제목 Text — 줄바꿈되면 한 줄 높이보다 크다.
      titleBounds: sceneBox(`${targetSource}-ht`),
      targetOnCanvas: target ? surfaceAt(target) : false,
      marqueeStart,
      marqueeOnCanvas: surfaceAt(marqueeStart),
      marqueeHit: (() => {
        const el = document.elementFromPoint(marqueeStart.x, marqueeStart.y);
        return el
          ? `${el.tagName}.${el.className}#${el.id}[${el.getAttribute("data-testid") ?? ""}] < ${el.parentElement?.className ?? ""}`
          : null;
      })(),
      selection: w.session.getSnapshot().selection.map((s) => s.target.id),
      targetEntry: JSON.stringify(w.runtime.graph.getEntry(targetSource)),
    };
  }, targetSource);
  if (cls === "drag") {
    if (!plan.target || !plan.targetOnCanvas)
      throw new Error(`drag target off canvas: ${JSON.stringify(plan)}`);
    if (plan.selection[0] !== targetSource)
      throw new Error(`drag target not selected: ${plan.selection}`);
  }
  if (cls === "marquee" && !plan.marqueeOnCanvas)
    throw new Error(`marquee start off canvas: ${JSON.stringify(plan)}`);
  // ADR-269: 휠을 받을 상자 — 넘쳐 스크롤할 곳이 있어야 한다 (없으면 휠이 카메라를 옮긴다).
  let scrollTargets = [];
  if (cls === "scroll") {
    const unscrollable = await page.evaluate((ids) => {
      const h = window.__COMPOSITION_CATALOG__;
      return ids.filter((id) => {
        const record = h.workspace.root.recordsOfSource(
          `project:node:${id}`,
        )[0];
        // (A build before ADR-269 has no `scrollable` handle — then only the record is checked.)
        return (
          !record ||
          (typeof h.canvas.scrollable === "function" &&
            !h.canvas.scrollable(record))
        );
      });
    }, seed.seedIds);
    if (unscrollable.length)
      throw new Error(`scroll targets not scrollable: ${unscrollable}`);
    scrollTargets = seed.seedIds;
  }
  return {
    ...plan,
    scrollTargets,
    targetSource,
    start: cls === "marquee" ? plan.marqueeStart : plan.target,
  };
}

async function cleanupPointerClass(page, cls, pointer) {
  const result = await page.evaluate(
    ({ targetSource, targetEntry, cls }) => {
      const w = window.__COMPOSITION_CATALOG__.workspace;
      const out = {
        selected: w.session.getSnapshot().selection.length,
        moved: false,
      };
      if (cls === "drag") {
        out.moved =
          JSON.stringify(w.runtime.graph.getEntry(targetSource)) !==
          targetEntry;
        if (out.moved) w.undo();
        out.restored =
          JSON.stringify(w.runtime.graph.getEntry(targetSource)) ===
          targetEntry;
      }
      w.session.clearSelection();
      return out;
    },
    {
      targetSource: pointer.targetSource,
      targetEntry: pointer.targetEntry,
      cls,
    },
  );
  if (cls === "drag" && result.moved && !result.restored)
    throw new Error("drag undo did not restore the target");
  return result;
}

export async function runFrameLane(page, cdp, seed, options) {
  await page.addScriptTag({ content: RECORDER_SCRIPT });
  // ADR-266 Phase 4: idle 미리 기록은 idle 시각에 따라 창 안팎으로 갈린다 — 결정적 카운트에서는 idle 예약을
  // 멈추고 부류마다 창 밖에서 끝까지 기록한다 (문서를 연 뒤 쉬는 시간이 지난 상태). dev 전용 훅.
  if (options.fixedInputs)
    await page.evaluate(() =>
      window.__composition_RENDER_PATH_DEBUG__?.setWarmupManual?.(true),
    );
  if (options.contentPadMax != null) {
    const pad = await page.evaluate(
      (max) =>
        window.__composition_RENDER_PATH_DEBUG__?.setContentPadDeviceMax?.(
          max,
        ) ?? null,
      options.contentPadMax,
    );
    if (pad == null)
      throw new Error("--content-pad-max: dev 빌드의 renderer 핸들 없음");
    process.stderr.write(`[content-pad] ${pad} device px\n`);
  }
  const results = {};
  for (const cls of options.classes) {
    const driver = FRAME_CLASSES[cls];
    if (!driver) throw new Error(`unknown class ${cls}`);
    await page.evaluate(() =>
      window.__composition_STORE__.getState().setSelectedElement(null),
    );
    await page.waitForTimeout(500);
    // react-aria LiveAnnouncer 의 안내 ("Text selected." …) 는 7초 뒤에 지워진다 (`LIVEREGION_TIMEOUT_DELAY`).
    // 앞 부류가 남긴 안내가 다음 부류 창 안에서 지워지면, 창 시작 시각의 수십 ms 차이로 제거 수가 19 ↔ 20
    // 으로 갈리고 body MutationObserver 를 쓰는 함수 수 (`useActiveScope`) 가 840 ↔ 861 로 흔들린다
    // (2026-10-12 page-switch 14회 실측 — 「측정 불가」). 부류마다 빈 안내 영역에서 시작한다 — 남은 timer 의
    // `node.remove()` 는 이미 떨어진 노드라 DOM 변경이 없다.
    await page.evaluate(() => {
      for (const node of document.querySelectorAll(
        "[data-live-announcer] [aria-live] > *",
      ))
        node.remove();
    });
    // 같은 이유: 캔버스 스크롤바는 보인 뒤 1초 timer 로 숨는다 (`CanvasScrollbar.tsx` fade). 앞 부류 끝 +
    // 위 대기가 1초 언저리라 그 class 변경 (가로 · 세로 2건) 이 창 안팎으로 갈렸다 — page-switch
    // `domMutations.attributes` 188 ↔ 190 (같은 실측). 숨은 뒤에 시작한다 — class 가 빠진 뒤의 opacity
    // 전환 (0.2초) 까지 끝난 뒤. class 만 보면 앞 부류 (줌) 가 보인 스크롤바의 fade-out 이 창 안에서 돌아
    // `app-pages` edit `RecalcStyleCount` 가 4 ↔ 14 로 갈렸다 (2026-10-17, 스크롤바를 편집 때 켜지 않게 바꾼 뒤).
    await page
      .waitForFunction(
        () =>
          !document.querySelector(".canvas-scrollbar--visible") &&
          [...document.querySelectorAll(".canvas-scrollbar")].every(
            (bar) => bar.getAnimations().length === 0,
          ),
        null,
        { timeout: 3_000 },
      )
      .catch(() => {});
    // 포인터 부류 준비 (카메라 · 선택 · 좌표) 는 카운트 창 밖에서 한다.
    const pointer = POINTER_CLASSES.has(cls)
      ? await setupPointerClass(page, cls, seed)
      : null;
    const imageLoad = IMAGE_LOAD_CLASSES.has(cls)
      ? await setupImageLoadClass(page)
      : null;
    if (options.fixedInputs)
      await page.evaluate(() =>
        window.__composition_RENDER_PATH_DEBUG__?.flushWarmup?.(),
      );
    // ADR-307 후속: the pieces the patched command buffer is in when the class starts (gauge —
    // recorded, not ratcheted; read outside the count window).
    const segmentsBefore = await page.evaluate(
      () => window.__COMPOSITION_CATALOG__?.canvas?.bufferSegments?.() ?? null,
    );
    const before = await cdp.send("Performance.getMetrics");
    if (options.callCounts) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.startPreciseCoverage", {
        callCount: true,
        detailed: false,
        allowTriggeredUpdates: false,
      });
      await cdp.send("Profiler.takePreciseCoverage"); // 카운터 reset
    }
    await page.evaluate((opts) => window.__perfRecorder.start(opts), {
      profile: options.profile,
      instrumentation: options.instrumentation,
    });
    // diagnosis only: `PERF_TRACE=<dir>` writes a devtools timeline trace of each class window.
    const traceEvents = process.env.PERF_TRACE ? [] : null;
    if (traceEvents) {
      cdp.on("Tracing.dataCollected", (e) => traceEvents.push(...e.value));
      await cdp.send("Tracing.start", {
        categories:
          "devtools.timeline,disabled-by-default-devtools.timeline,v8.execute,blink.user_timing,toplevel",
        transferMode: "ReportEvents",
      });
    }
    const actionCounts = await driver(
      page,
      {
        ...seed,
        selectionDriver: options.selectionDriver,
        selectOrder: options.selectOrder,
        fixedInputs: options.fixedInputs,
        editTarget: options.editTarget,
        panSpeed: options.panSpeed,
        pointer,
        imageLoad,
      },
      options.durationMs,
    );
    // 휠 부류는 gate-off + 2 rAF 까지 기록 (ADR-226 G2 settle 창)
    const settle =
      cls === "pan" || cls === "zoom" ? await waitForCameraSettle(page) : null;
    // 그 밖의 부류도 2 rAF 까지 기록한다 — 드라이버의 마지막 갱신 (edit 의 원래 스타일 복귀 등) 은
    // Canvas 프레임과 DOM 커밋이 다음 rAF 에 온다. 바로 멈추면 둘이 창 경계에 걸려 같은 코드에서
    // 렌더 수가 14 ↔ 15 로 갈리고 게이트가 「측정 불가」 를 낸다 (2026-10-05 edit 6회 중 2회).
    if (!settle)
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    const rec = await page.evaluate(() => window.__perfRecorder.stop());
    if (settle) rec.settleWait = settle;
    if (process.env.PERF_TRACE && options.profile) {
      mkdirSync(process.env.PERF_TRACE, { recursive: true });
      writeFileSync(
        `${process.env.PERF_TRACE}/${cls}.jsprofile.json`,
        JSON.stringify(await page.evaluate(() => window.__rawProfile ?? null)),
      );
    }
    if (traceEvents) {
      const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
      await cdp.send("Tracing.end");
      await done;
      mkdirSync(process.env.PERF_TRACE, { recursive: true });
      writeFileSync(
        `${process.env.PERF_TRACE}/${cls}.json`,
        JSON.stringify({ traceEvents }),
      );
    }
    let coverage = null;
    if (options.callCounts) {
      coverage = summarizeCoverage(
        await cdp.send("Profiler.takePreciseCoverage"),
      );
      await cdp.send("Profiler.stopPreciseCoverage");
      await cdp.send("Profiler.disable");
    }
    const after = await cdp.send("Performance.getMetrics");
    // ADR-272 Phase 0: 이 부류가 남긴 카메라 · stream 으로 idle 미리 기록 한 차례 — 창 밖 (manual) 이라
    // 부류 카운트에 안 들어가므로 차례 준비 카운트를 `counts.warmAfter` (ratchet 대상) 로, 시간은
    // `warmAfterMs` (wall-clock — 판정 밖) 로 따로 남긴다.
    const warmAfter = options.fixedInputs
      ? await page.evaluate(() => {
          const counters = window.__composition_RENDER_COUNTERS__;
          const debug = window.__composition_RENDER_PATH_DEBUG__;
          if (!counters || !debug?.flushWarmup) return null;
          counters.reset();
          const t0 = performance.now();
          debug.flushWarmup();
          const ms = performance.now() - t0;
          const c = counters.snapshot();
          return {
            ms: +ms.toFixed(1),
            warmCandidatesScanned: c.warmCandidatesScanned,
            warmCandidatesSorted: c.warmCandidatesSorted,
            warmPassRebuilt: c.warmPassRebuilt,
            pictureWarmRecorded: c.pictureWarmRecorded,
          };
        })
      : null;
    results[cls] = summarizeRecording(rec);
    results[cls].raw = rec;
    results[cls].counts = buildCounts(
      rec,
      before.metrics,
      after.metrics,
      coverage,
    );
    if (cls === "page-jump-zoom") {
      const { warmupAtArrival, ...postFlush } = actionCounts;
      results[cls].counts.postFlush = postFlush;
      results[cls].warmupAtArrival = warmupAtArrival;
    }
    if (cls === "theme-switch") results[cls].counts.themeSwitch = actionCounts;
    if (warmAfter) {
      const { ms, ...warmCounts } = warmAfter;
      results[cls].warmAfterMs = ms;
      results[cls].counts.warmAfter = warmCounts;
    }
    results[cls].mainThread = summarizeTaskMetrics(
      before.metrics,
      after.metrics,
    );
    if (cls === "select")
      results[cls].selectionDriver = options.selectionDriver;
    if (cls === "edit" && options.editTarget !== "seed")
      results[cls].editTarget = options.editTarget;
    if (pointer)
      results[cls].pointer = {
        camera: pointer.camera,
        start: pointer.start,
        box: pointer.box,
        targetBounds: pointer.targetBounds,
        titleBounds: pointer.titleBounds,
        cleanup: await cleanupPointerClass(page, cls, pointer),
      };
    if (rec.profile) results[cls].profile = rec.profile;
    if (segmentsBefore != null)
      results[cls].bufferSegments = {
        before: segmentsBefore,
        after: await page.evaluate(() =>
          window.__COMPOSITION_CATALOG__.canvas.bufferSegments(),
        ),
      };
    // ADR-273 Phase 3: 자원별 보유량 표 (게이지 — 기록만, ratchet 키 아님. dev 빌드 전용).
    results[cls].memory = await page.evaluate(
      () => window.__composition_MEMORY_BUDGET__?.holdings?.() ?? null,
    );
    // ADR-270 Phase 0: the image cache after the class (gauge — recorded, not ratcheted).
    if (imageFixture.kind)
      results[cls].images = await page.evaluate(
        () => window.__composition_IMAGE_DEBUG__?.stats?.() ?? null,
      );
    await page.waitForTimeout(400);
  }
  return results;
}

// ── 결정적 카운트 ─────────────────────────────────────────────────────────────
// wall-clock 대신 ratchet 게이트가 될 수 있는 값. 같은 시드 + --fixed-inputs 면 실행 간
// 동일해야 한다 (동일성 확인 절차: 같은 옵션 2회 → counts 필드 diff 0).
// Nodes · JSEventListeners · Documents 는 카운터가 아니라 게이지 (GC 시점에 따라 음수) 라 제외
// (2026-09-27 60 요소 2회 실측: edit JSEventListeners +1396 → −1011).
const CDP_COUNT_METRICS = ["LayoutCount", "RecalcStyleCount"];

export function buildCounts(rec, beforeMetrics, afterMetrics, coverage) {
  const a = Object.fromEntries(beforeMetrics.map((m) => [m.name, m.value]));
  const b = Object.fromEntries(afterMetrics.map((m) => [m.name, m.value]));
  const cdp = Object.fromEntries(
    CDP_COUNT_METRICS.filter((k) => k in a && k in b).map((k) => [
      k,
      b[k] - a[k],
    ]),
  );
  // longtask.* 는 wall-clock 파생 (50ms 문턱) — 카운트가 아니다
  const perfLabels = Object.fromEntries(
    rec.perf
      .filter((p) => !p.label.startsWith("longtask."))
      .map((p) => [p.label, p.count]),
  );
  const caches = Object.fromEntries(
    rec.caches.map((c) => [
      c.name,
      { hits: c.hits, misses: c.misses, missReasons: c.missReasons },
    ]),
  );
  return {
    perfLabels,
    caches,
    cdp,
    domMutations: rec.domMutations ?? null,
    reactRenderMeasures: rec.measures?.reactComponents ?? null,
    fiberProbe: rec.fiberProbe ?? null,
    // diagnosis only (not a ratchet key): React dev component renders by name, top 40.
    reactRenderTop: rec.measures?.byName
      ? Object.entries(rec.measures.byName)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 40)
      : null,
    measuresTotal: rec.measures?.total ?? null,
    layoutVersionDelta: rec.layoutVersionDelta ?? null,
    // ADR-263: 그리기 명령 층 카운트 (renderCounters.ts — dev 빌드 전용)
    render: rec.renderCounters ?? null,
    // ADR-265: 문서 층 카운트 (catalog/docCounters.ts — dev 빌드 전용)
    doc: rec.docCounters ?? null,
    // ADR-268: 엔진 결정적 카운트 (wasm-bindings/engine.ts — dev 빌드 전용). 엔진을 안 부른
    // 부류도 0 으로 싣는다 (키 부재 ≠ 0 — ratchet 은 `engine.*` 를 0 포함 등급 A 로 본다)
    engine: rec.engineCounters ?? null,
    v8: coverage,
  };
}

/** CDP precise coverage → 전체 함수 카운트와 표시용 상위 목록. 순위 밖은 미실행 0과 다르다. */
export function summarizeCoverage(payload) {
  let total = 0;
  let app = 0;
  let deps = 0;
  const perFn = [];
  const fullAppCounts = [];
  const depFn = [];
  const allFn = [];
  for (const script of payload.result ?? []) {
    const url = String(script.url ?? "");
    const short = url
      .replace(/^.*[/]src[/]/, "src/")
      .replace(/^.*[/]node_modules[/]/, "nm/")
      .replace(/[?].*$/, "");
    const isApp = short.startsWith("src/");
    const isDep = short.startsWith("nm/");
    for (const fn of script.functions ?? []) {
      // detailed:false — 함수당 range 1개 (전체 함수), count = 호출 수
      const observedCount = fn.ranges?.[0]?.count;
      const n = observedCount ?? 0;
      if (isApp && typeof observedCount === "number")
        fullAppCounts.push({
          fn: fn.functionName || "(anonymous)",
          file: short,
          n,
          at: fn.ranges?.[0]?.startOffset ?? null,
          url: url.replace(/[?].*$/, ""),
        });
      if (!n) continue;
      total += n;
      allFn.push({
        fn: fn.functionName || "(anonymous)",
        file: url.replace(/[?].*$/, "").replace(/^.*[/]/, ""),
        n,
        at: fn.ranges?.[0]?.startOffset ?? null,
      });
      if (isApp) {
        app += n;
        // `at`: the function's offset in the served (transformed) module — names an anonymous one
        // (ADR-265 Phase 0 — diagnosis only; `topApp` is not a ratchet key).
        perFn.push({
          fn: fn.functionName || "(anonymous)",
          file: short,
          n,
          at: fn.ranges?.[0]?.startOffset ?? null,
          url: url.replace(/[?].*$/, ""),
        });
      } else if (isDep) {
        deps += n;
        depFn.push({
          fn: fn.functionName || "(anonymous)",
          file: short,
          n,
          at: fn.ranges?.[0]?.startOffset ?? null,
        });
      }
    }
  }
  perFn.sort((x, y) => y.n - x.n);
  depFn.sort((x, y) => y.n - x.n);
  // `topDeps`: diagnosis only (ADR-265 — which library calls a selection makes), not a ratchet key.
  return {
    total,
    app,
    deps,
    // 전체 관측 함수에는 실제 0도 포함한다. ratchet은 표시 순위에 따라 함수를 놓치지 않는다.
    fullAppCounts,
    topApp: perFn.slice(0, Number(process.env.PERF_TOP_FN ?? 20)),
    topDeps: depFn.slice(0, 15),
    // `topAll`: diagnosis only — a production bundle has no `src/` urls, so its functions are named
    // by chunk file and offset (ADR-307 Phase 4: the same dist in two arms compares by `at`).
    topAll: allFn.sort((x, y) => y.n - x.n).slice(0, 400),
  };
}

export function summarizeTaskMetrics(before, after) {
  const a = Object.fromEntries(before.map(({ name, value }) => [name, value]));
  const b = Object.fromEntries(after.map(({ name, value }) => [name, value]));
  const seconds = b.Timestamp - a.Timestamp;
  const taskSeconds = b.TaskDuration - a.TaskDuration;
  if (!(seconds > 0) || !Number.isFinite(taskSeconds) || taskSeconds < 0)
    return null;
  return {
    seconds,
    taskMs: taskSeconds * 1000,
    taskMsPerSecond: (taskSeconds * 1000) / seconds,
  };
}

function renderProfiles(results) {
  const lines = [];
  for (const [cls, r] of Object.entries(results)) {
    if (!r.profile) continue;
    lines.push(
      `\n**profile: ${cls}** (samples ${r.profile.samples}, idle ${r.profile.idlePct}%)`,
      "| self-time 상위 | % |",
      "| --- | ---: |",
    );
    for (const t of r.profile.topResolved ?? r.profile.top)
      lines.push(`| ${t.frame} | ${t.pct} |`);
    lines.push("| **앱 코드 (src/) 상위** | |");
    for (const t of r.profile.appResolved ?? r.profile.app)
      lines.push(`| ${t.frame} | ${t.pct} |`);
  }
  return lines.join("\n");
}

function renderFrameTable(results) {
  const lines = [
    "\n### frame lane",
    "callback gap/dropPct는 실행 간격이며 RAF timestamp 간격 및 실제 presentation과 다르다. RAF 첫 callback은 간격 표본에서 제외한다.",
    "| 부류 | frames/fps | callback gap p50 / p95 / p99 / max (ms) | callback >25ms % | 할당 MB/s | GC | longtask (n / ms) | scene.build p50/p95/max (n) | render.frame p50/p95 | record.content p50/p95 | flush p95/max | stream miss |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |",
  ];
  for (const [cls, r] of Object.entries(results)) {
    const miss = r.streamMiss
      ? `${r.streamMiss.misses}/${r.streamMiss.hits + r.streamMiss.misses}${
          r.streamMiss.reasons
            ? " " +
              Object.entries(r.streamMiss.reasons)
                .map(([k, v]) => `${k}:${v}`)
                .join(",")
            : ""
        }`
      : "-";
    lines.push(
      `| ${cls} | ${r.frames}/${r.fps} | ${r.gapP50} / ${r.gapP95} / ${r.gapP99} / ${r.gapMax} | ${r.dropPct} | ${r.allocMBps} | ${r.gcCount} | ${r.longTasks} / ${r.longTaskMs} | ${r.sceneBuild ? `${r.sceneBuild.p50}/${r.sceneBuild.p95}/${r.sceneBuild.max} (${r.sceneBuild.count})` : "-"} | ${r.renderFrame ? `${r.renderFrame.p50}/${r.renderFrame.p95} (${r.renderFrame.count})` : "-"} | ${r.recordContent ? `${r.recordContent.p50}/${r.recordContent.p95} (${r.recordContent.count})` : "-"} | ${r.flushContent ? `${r.flushContent.p95}/${r.flushContent.max}` : "-"} | ${miss} |`,
    );
  }
  lines.push(
    "\n| 부류 / 선택 driver | RAF timestamp p95 / max (ms) | RAF >25ms n / % | callback delay p95 / max (ms) | LayerTree rows |",
    "| --- | ---: | ---: | ---: | ---: |",
  );
  for (const [cls, r] of Object.entries(results)) {
    const raf = r.rafTimestampGap;
    lines.push(
      `| ${cls} / ${r.selectionDriver ?? "-"} | ${raf.p95} / ${raf.max} | ${raf.overThreshold} / ${raf.overThresholdPct} | ${r.callbackDelay.p95} / ${r.callbackDelay.max} | ${r.layerTreeRows} |`,
    );
  }
  // 결정적 카운트 표 — ratchet 후보. `(n)` 은 wall-clock 이 아니라 횟수.
  const counted = Object.entries(results).filter(([, r]) => r.counts);
  if (counted.length) {
    lines.push(
      "\n### 결정적 카운트 (ratchet 후보 — 같은 시드·--fixed-inputs 면 실행 간 동일)",
      "| 부류 | render.frame | scene.build | layout.publish | record.content | layout ver Δ | stream hit/miss | picture hit/miss | paragraph hit/miss | Layout / RecalcStyle | DOM mut (child/attr/text) | React render measure | V8 calls total / app |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    const hm = (c) => (c ? `${c.hits}/${c.misses}` : "-");
    for (const [cls, r] of counted) {
      const c = r.counts;
      const dm = c.domMutations;
      lines.push(
        `| ${cls} | ${c.perfLabels["render.frame"] ?? "-"} | ${c.perfLabels["scene.build"] ?? "-"} | ${c.perfLabels["layout.publish"] ?? "-"} | ${c.perfLabels["render.skia.record.content"] ?? "-"} | ${c.layoutVersionDelta ?? "-"} | ${hm(c.caches.commandStream)} | ${hm(c.caches.nodePicture)} | ${hm(c.caches.paragraph)} | ${c.cdp.LayoutCount ?? "-"} / ${c.cdp.RecalcStyleCount ?? "-"} | ${dm ? `${dm.childList}/${dm.attributes}/${dm.characterData}` : "-"} | ${c.reactRenderMeasures ?? "-"} | ${c.v8 ? `${c.v8.total} / ${c.v8.app}` : "-"} |`,
      );
    }
    for (const [cls, r] of counted) {
      if (!r.counts.v8) continue;
      lines.push(`\n${cls} — V8 호출 수 상위 (앱 코드):`);
      for (const f of r.counts.v8.topApp.slice(0, 10))
        lines.push(`  ${String(f.n).padStart(8)}  ${f.fn}  ${f.file}`);
    }
  }
  // ADR-226 G2: 휠 부류의 gesture 창 (gate-off 이전) / settle 창 (gate-off → 2 rAF) 분리
  const windowed = Object.entries(results).filter(([, r]) => r.windows);
  if (windowed.length) {
    lines.push(
      "\n| 부류 | refresh Hz / DPR | gesture callback gap p50 / p95 / max (n) | settle callback max / RAF max (n) | settle longtask (n / ms) | gate-off at / settle end (ms) |",
      "| --- | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const [cls, r] of windowed) {
      const w = r.windows;
      lines.push(
        `| ${cls} | ${r.environment?.refreshHz ?? "-"} / ${r.environment?.dpr ?? "-"} | ${w.gesture.p50} / ${w.gesture.p95} / ${w.gesture.max} (${w.gesture.count}) | ${w.settle.max} / ${w.settle.rafGapMax} (${w.settle.count}) | ${w.settle.longTasks} / ${w.settle.longTaskMs} | ${w.gateOffAtMs} / ${w.settleEndAtMs ?? "-"} |`,
      );
    }
  }
  return lines.join("\n");
}

// ── main ─────────────────────────────────────────────────────────────────────
async function runColdEntries(browser, options, storageState) {
  const runs = [];
  const outPath = resolve(options.out, `cold-${Date.now()}.json`);
  let failure = null;
  // 리포트 write 를 finally 로 — 중간 run 이 throw 해도 앞선 ready 샘플을 남긴다.
  try {
    for (let i = 0; i < options.coldEntries; i++) {
      const instrumented = await createInstrumentedContext(browser, {
        storageState,
        cpuThrottle: options.cpuThrottle,
      });
      const { context, page } = instrumented;
      // 실패한 run 도 리포트에 남도록 먼저 넣고 채운다.
      const run = { errors: [], errorLog: [] };
      runs.push(run);
      try {
        await page.goto(options.projectUrl, { waitUntil: "domcontentloaded" });
        await waitReady(page, { settleMs: 0 });
        Object.assign(
          run,
          await page.evaluate(() => ({
            readyObservedAtMs: performance.now(),
            visibility: document.visibilityState,
            capture: window.__composition_FRAME_CAPTURE__?.snapshot() ?? null,
            perf: window.__composition_PERF__?.snapshotAll() ?? [],
          })),
        );
      } finally {
        await context.close();
        // close 뒤에 읽는다 — unload/teardown pageerror 는 이 하니스가 감시하는
        // disposal 경로라 스냅샷을 먼저 뜨면 통째로 빠진다.
        run.errors = instrumented.errors;
        run.errorLog = instrumented.errorLog;
      }
      process.stderr.write(
        `[cold ${i + 1}] ready ${run.readyObservedAtMs.toFixed(1)}ms errors ${run.errors.length}\n`,
      );
      if (run.errors.length) throw new Error("cold entry errors");
    }
  } catch (error) {
    failure = String(error);
    throw error;
  } finally {
    writeFileSync(
      outPath,
      JSON.stringify(
        {
          kind: "new browser context cold entry; same browser process",
          buildId: options.buildId,
          projectUrl: options.projectUrl,
          chrome: browser.version(),
          cpuThrottle: options.cpuThrottle,
          requestedEntries: options.coldEntries,
          failure,
          runs,
        },
        null,
        2,
      ),
    );
    process.stdout.write(`[out] ${outPath}\n`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  mkdirSync(options.out, { recursive: true });
  const distServer = options.serveDist
    ? await serveHarnessDist(options.serveDist, options.distPort)
    : null;
  const distBuild = options.serveDist ? readDistBuild(options.serveDist) : null;
  if (distServer) {
    options.baseUrl = distServer.url;
    process.stderr.write(
      `[dist] ${options.serveDist} · head ${distBuild.head?.slice(0, 9) ?? "?"} · ${distServer.url}\n`,
    );
  }
  const measuredSource = await measurementSource(options.baseUrl, distBuild);
  const storageState = loadStorageState(
    options.storageState,
    new URL(options.baseUrl).origin,
  );
  const browser = await chromium.launch({
    channel: "chrome",
    headless: !options.headed,
  });
  let pageErrors = [];
  let consoleErrors = [];
  try {
    if (options.coldEntries > 0) {
      await runColdEntries(browser, options, storageState);
      return;
    }
    const instrumented = await createInstrumentedContext(browser, {
      storageState,
      cpuThrottle: options.cpuThrottle,
      frameCapture: options.frameCapture,
      gpuTimer: options.gpuTimer,
      initScript: PROBE_SCRIPT,
      onPageError: (e) => process.stderr.write(`[pageerror] ${e}\n`),
      deviceScaleFactor: options.dpr,
      viewport: options.viewport,
      screen: options.screen,
    });
    const { context, page, cdp } = instrumented;
    pageErrors = instrumented.pageErrors;
    consoleErrors = instrumented.consoleErrors;
    await cdp.send("Performance.enable", { timeDomain: options.cpuTimeDomain });
    await cdp.send("HeapProfiler.enable");

    const project = options.projectUrl
      ? await openExistingProject(page, options.projectUrl)
      : await createIsolatedProject(page, options.baseUrl);
    process.stderr.write(`[boot] ${project.projectUrl}\n`);
    await openPanels(page, options.openPanels);
    if (options.designTab !== "properties")
      await openDesignTab(page, options.designTab);
    if (imageFixtureKind(options.fixtureKind) === "static")
      imageFixture.routes = await installPerfImageRoutes(page);
    const seed = await seedDocument(
      page,
      options.seedCount,
      options.fixtureKind,
      options.pages,
      options.gridGap ?? undefined,
      options.pageColumns ?? undefined,
    );
    process.stderr.write(
      `[seed] elements ${seed.seedIds.length} · pages ${seed.pageIds.length}${seed.records ? ` · nodes ${seed.nodeCount} · records ${seed.records}` : ""}\n`,
    );
    const images = await prepareImageFixture(page, options);
    if (images)
      process.stderr.write(
        `[images] ${images.kind} · ${PERF_IMAGE_COUNT} images on ${images.imageNodes} Image boxes\n`,
      );
    const layerTreeSetup = options.openPanels.includes("navigator")
      ? await expandLayerTreeRoot(page)
      : null;
    if (layerTreeSetup) {
      process.stderr.write(
        `[layers] rows ${layerTreeSetup.initialRows} -> ${layerTreeSetup.finalRows}\n`,
      );
    }
    if (options.zoom !== null) {
      // ADR-221 G2 불리 케이스: 시드 뒤 카메라를 고정 (22 페이지 전부 뷰포트 안 = 0.1).
      // 카메라는 catalog Canvas 의 harness 핸들 (dev · `VITE_COMPOSITION_HARNESS=1` 빌드 모두) 로 —
      // 옛 `__composition_APPLY_VIEWPORT__` 는 ADR-248 Phase 4e-9-1 에서 지워졌다 (ADR-266 Phase 0).
      const applied = await page.evaluate(async (scale) => {
        const canvas = window.__COMPOSITION_CATALOG__?.canvas;
        if (!canvas?.setCamera)
          throw new Error(
            "__COMPOSITION_CATALOG__.canvas.setCamera 없음 (dev 또는 harness 빌드 전용)",
          );
        await canvas.setCamera({ scale, x: 40, y: 80 });
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        return canvas.camera?.() ?? null;
      }, options.zoom);
      process.stderr.write(
        `[zoom] requested ${options.zoom} · applied ${JSON.stringify(applied)}\n`,
      );
    }
    await page.waitForTimeout(1_500);
    const pointerExercise = options.pointerExercise
      ? await runPointerSelectionExercise(
          page,
          seed.seedIds[1] ?? seed.seedIds[0],
        )
      : null;
    if (pointerExercise) {
      process.stderr.write(
        `[pointer] ${pointerExercise.targetId} selected via canvas hit-test\n`,
      );
    }
    if (options.saveStorageState) {
      await context.storageState({
        path: options.saveStorageState,
        indexedDB: true,
      });
      process.stderr.write(
        `[storage] IndexedDB snapshot ${options.saveStorageState}\n`,
      );
    }

    if (options.lane === "frame") {
      const browserCdp = await browser.newBrowserCDPSession();
      const gpuInfo = await browserCdp.send("SystemInfo.getInfo");
      await browserCdp.detach();
      const environment = await page.evaluate(() => ({
        visibility: document.visibilityState,
        viewport: { width: innerWidth, height: innerHeight },
        screen: { width: screen.width, height: screen.height },
        dpr: devicePixelRatio,
        canvases: [...document.querySelectorAll("canvas")].map((c) => ({
          width: c.width,
          height: c.height,
        })),
        captureGauges:
          window.__composition_FRAME_CAPTURE__?.snapshot().gauges ?? null,
        build: window.__composition_FRAME_CAPTURE__?.snapshot().build
          ?.production
          ? "production"
          : document.querySelector('script[src*="/@vite/client"]')
            ? "development"
            : "unverified",
        userAgent: navigator.userAgent,
      }));
      environment.gpu = {
        devices: gpuInfo.gpu.devices,
        glRenderer: gpuInfo.gpu.auxAttributes?.glRenderer ?? null,
        glVendor: gpuInfo.gpu.auxAttributes?.glVendor ?? null,
      };
      environment.cpuThrottle = options.cpuThrottle;
      environment.cpuTimeDomain = options.cpuTimeDomain;
      environment.buildId = options.buildId;
      environment.seedPages = seed.pageIds.length;
      environment.initialZoom = options.zoom;
      environment.inputClock = options.fixedInputs
        ? "two-observer-RAFs; fixed 60 inputs per nominal second; actual duration recorded"
        : "legacy-duration";
      const fixture = await page.evaluate(readFixtureWorkload);
      const results = await runFrameLane(page, cdp, seed, options);
      if (distBuild) {
        environment.build = "production-harness";
        environment.dist = distBuild;
        resolveProfiles(results, createFrameResolver(options.serveDist));
      }
      const report = {
        lane: "frame",
        ...measuredSource,
        environment,
        fixture: {
          kind: "current-page-element-projection",
          count: fixture.elements.length,
          sha256: createHash("sha256")
            .update(JSON.stringify(fixture.elements))
            .digest("hex"),
          resolvedRenderNodeCount: fixture.resolved.length,
          resolvedTreeSha256: createHash("sha256")
            .update(JSON.stringify(fixture.resolved))
            .digest("hex"),
          renderBoundsCount:
            environment.captureGauges?.renderBoundsCount ?? null,
        },
        metricDefinitions: {
          measuredDurations:
            "최근 1000개 percentile과 reset 이후 전체 호출 수/누적 inclusive 시간. label 간 합산 금지; CPU thread time이 아님",
          mainThread:
            options.cpuTimeDomain === "threadTicks"
              ? "CDP TaskDuration threadTicks / monotonic CDP Timestamp. renderer main-thread task CPU; recorder/driver 포함, Skia 단독 또는 전체 process CPU 아님"
              : "CDP TaskDuration wall time / CDP Timestamp 구간. 모든 main-thread task와 recorder/driver 비용 포함; OS thread CPU가 아님",
          instrumentation:
            "off는 perfMarks만 중지. cache/GPU/recorder 계측은 유지하므로 전체 계측 off가 아님",
          gapP50:
            "callback performance.now interval; first sample includes recorder startup wait",
          dropPct:
            "callback interval >25ms percentage; legacy G1 metric, not presentation drops",
          rafTimestampGap: "RAF timestamp intervals; first callback excluded",
          callbackDelay:
            "callback performance.now minus RAF timestamp; not input-to-presentation latency",
          gapEvents:
            "callback or RAF interval >25ms; page performance time origin",
          layerTreeRows:
            '.layer-tree--rac-virtualized [role="row"] count at recording stop',
          counts:
            "결정적 카운트 (ratchet 후보). perfLabels = perfMarks reset 이후 호출 수 · caches = Skia 캐시 hit/miss · cdp = Performance.getMetrics before/after 차 (LayoutCount·RecalcStyleCount 는 renderer 누적 카운터) · domMutations = document subtree MutationObserver record 수 · reactRenderMeasures = React 19.2 dev 'Components ⚛' track measure 수 (dev 빌드 전용, 컴포넌트 렌더 1 = 1) · layoutVersionDelta = __composition_LAYOUT_DEBUG__.getSharedLayoutVersion 차 · render = 그리기 명령 층 카운트 (ADR-263 renderCounters.ts — 명령 방문 · 컬링 소비 · Proxy 읽기 · segment · 스크롤 범위 방문 · patch 검증 순회, dev 빌드 전용) · engine = 엔진 결정적 카운트 (ADR-268 — solveVisits = solve_node 진입 · intrinsicMeasureMiss = intrinsic 측정 MISS, dev 빌드 전용) · v8 = --call-counts 일 때 CDP precise coverage 함수 호출 수 (커버리지가 최적화를 막으므로 그 run 의 wall-clock 은 인용 금지)",
        },
        at: new Date().toISOString(),
        chrome: browser.version(),
        headless: !options.headed,
        options: {
          ...options,
          storageState: "(redacted)",
          saveStorageState: options.saveStorageState ? "(redacted)" : null,
        },
        project: project.projectUrl,
        seed: {
          elements: seed.seedIds.length,
          pages: seed.pageIds.length,
          ...(seed.records
            ? { nodes: seed.nodeCount, records: seed.records }
            : {}),
        },
        layerTreeSetup,
        pointerExercise,
        results,
        pageErrors,
        consoleErrors: consoleErrors.slice(0, 50),
      };
      const outPath = resolve(options.out, `frame-${Date.now()}.json`);
      writeFileSync(outPath, JSON.stringify(report, null, 2));
      process.stdout.write(
        renderFrameTable(results) +
          renderProfiles(results) +
          `\n\n[out] ${outPath}\n[errors] page ${pageErrors.length} · console ${consoleErrors.length}\n`,
      );
      return;
    }
    const report = {
      lane: "leak",
      at: new Date().toISOString(),
      chrome: browser.version(),
      options: {
        ...options,
        storageState: "(redacted)",
        saveStorageState: options.saveStorageState ? "(redacted)" : null,
      },
      project: project.projectUrl,
      layerTreeSetup,
      pointerExercise,
      series: {},
    };
    for (const action of options.actions) {
      const run = ACTIONS[action];
      if (!run) throw new Error(`unknown action ${action}`);
      if (options.mode === "retainers") {
        const r = await retainersForAction(page, cdp, action, seed, options);
        report.series[action] = r;
        process.stdout.write(renderRetainers(r) + "\n");
        continue;
      }
      if (options.mode === "attribute") {
        const r = await attributeAction(page, cdp, action, seed, options);
        report.series[action] = r;
        process.stdout.write(renderAttribution(r) + "\n");
        continue;
      }
      const samples = [await measure(page, cdp)];
      const t0 = Date.now();
      for (let c = 0; c < options.cycles; c += 1) {
        await run(page, seed);
        samples.push(await measure(page, cdp));
      }
      const rows = analyzeSeries(samples, options.warmup);
      report.series[action] = { samples, rows, elapsedMs: Date.now() - t0 };
      process.stdout.write(renderTable(action, rows) + "\n");
    }
    report.pageErrors = pageErrors;
    report.consoleErrors = consoleErrors.slice(0, 50);
    const outPath = resolve(
      options.out,
      `leak-${options.mode}-${Date.now()}.json`,
    );
    writeFileSync(outPath, JSON.stringify(report, null, 2));
    process.stdout.write(
      `\n[out] ${outPath}\n[errors] page ${pageErrors.length} · console ${consoleErrors.length}\n`,
    );
  } finally {
    await browser.close();
    await distServer?.close();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
)
  main().catch((error) => {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exit(1);
  });
