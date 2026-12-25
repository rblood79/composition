#!/usr/bin/env node
// adr352-chart-visual-sweep.mjs — ADR-352 G0 · G-Visual ① 의 제품 화면 훑기 하니스.
//
// 팔레트의 Chart 삽입 경로 전부와 유형별 프리셋 전부를 실제 Builder 에 넣고, 화면마다 Canvas (Skia) 와
// Preview (DOM) 를 따로 찍어 측정값과 함께 색인한다. 같은 하니스를 디자인 변경 전 (`--arm before`) 과 뒤
// (`--arm after`) 에 돌려 두 폴더를 나란히 놓는다. 제품 소스는 읽기만 한다.
//
//   # 얼려 둔 production harness 빌드 (pnpm perf:build-dist — base `/composition/`)
//   node apps/builder/scripts/adr352-chart-visual-sweep.mjs --serve-dist <dist> --arm before --out <dir>
//   # dev 서버 (주소에 `/composition` 없음)
//   node apps/builder/scripts/adr352-chart-visual-sweep.mjs --base-url http://localhost:5174 --arm after --out <dir>
//
//   --serve-dist <dir> | --base-url <url>   찍을 Builder (둘 중 하나). --port <n> 은 dist 서버 포트 (기본 4191)
//   --out <dir>                             산출물 폴더 (index.json · env.json · shots/ · summary.md · index.html · README.md)
//   --arm <이름>                            기본 before
//   --only <유형,유형>                      chartType · paletteId 로 범위 줄이기 (bar,chart-donut)
//   --presets on|off                        프리셋 화면 (기본 on)
//   --themes light,dark                     기본 light,dark
//   --sizes auto,640x360,320x180            프리셋 화면의 크기 (기본 셋 다 — 삽입 직후 화면은 늘 auto)
//   --preset-via panel|command              프리셋 적용 경로 (기본 panel — 아래)
//   --cross-check <유형,유형|off>           다른 경로로 다시 적용해 props 를 대조할 유형 (기본 bar,funnel,gauge)
//   --storage-state <file>                  인증 (기본 <저장소>/apps/builder/scripts/.auth-session.json, 없으면 $ADR352_AUTH_STATE)
//   --source-rev auto|worktree|<rev>        분모 (CHART_DESCRIPTORS) 를 읽을 코드. auto = dist 의 head (dirty 0 일 때), 아니면 작업 폴더
//   --margin <px>                           상자 바깥 여백 (기본 8 — 상자 밖으로 넘친 그림이 보이게)
//   --resume                                색인에 이미 다 찍힌 삽입 경로는 건너뛴다
//   --fresh                                 기존 색인을 잇지 않고 새로 쓴다 (기본: 같은 arm 의 색인이 있으면 이어 찍는다 —
//                                           이번에 찍은 칸만 갈아 끼우고 계획은 합친다. `--only meter` 로 한 유형만 다시 찍을 때)
//   --no-report                             summary.md · index.html 을 만들지 않는다 (집계는 adr352-chart-visual-report.mjs)
//
// 화면을 만드는 경로 (전부 사용자 경로이거나 workspace 명령):
//   삽입    삽입 경로마다 새 프로젝트 → Components 패널 검색 → Charts 분류에서 이름이 같은 항목 클릭
//           (CatalogComponentsPanel `handleAddElement` — family 종류는 표본을 받은 뒤 삽입)
//   프리셋  panel   = Design 패널 Chart type 칸의 프리셋 메뉴 항목 클릭 (ChartAuthoringControls `onAction` →
//                     `chartPresetPatch` → CatalogPropertiesPanel `handlePatch` → `catalogPropertiesPatchCommand`)
//           command = 같은 patch 를 `setFields` 로 (하니스 전역에 `catalogPropertiesPatchCommand` 가 없어 같은 규칙 —
//                     지금 값과 같으면 건너뜀 · undefined 는 remove · funnel 은 `pinFunnelOrientation` — 을 여기서 적용)
//   크기    workspace 명령 `setFields` 의 `sizing` (auto 는 width · height 쓰기를 지운다)
//   테마    Themes 패널 (⌥4) 의 다크 모드 버튼 (`setActiveThemePreset({ darkMode })`)
//   캡처    Compare mode 의 splitter 를 Home (Canvas 전부) · End (Preview 전부) 로, 카메라 배율 1
//
// 「안정된 화면」 은 기다린 시간이 아니라 상태로 판정한다: Preview 로 보낸 revision = 문서 revision → iframe 메시지 왕복
// → Chart 루트 `data-chart-status="ready"` 이고 「Loading」 글자 없음 · svg 있음 → 진행 중 요청 0 → 같은 clip 의
// 연속 두 캡처가 바이트까지 같음. 하나라도 안 되면 그 화면은 「미검증」 으로 남는다 (찍힌 그림은 증거로 보관).
//
// 종료 코드: 0 = 필수 칸에 누락 · 미검증 없음, 1 = 있음 (산출물은 그대로 남는다), 2 = 인자 · 환경 오류.
// 필수 칸은 코드의 분모 (삽입 경로 · 유형 · 프리셋 전부) 기준이라 `--only` 로 줄인 실행은 1 로 끝난다.
// Chromium 은 에이전트 샌드박스 안에서 뜨지 않는다 (mach port) — 샌드박스 밖에서 실행한다.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import {
  createIsolatedProject,
  loadStorageState,
  openPanels,
} from "./perf-baseline.mjs";
import { readDistBuild, serveHarnessDist } from "./perfDist.mjs";
import {
  CONSUMERS,
  REPO_ROOT,
  SIZES,
  THEMES,
  cellKey,
  chartDenominators,
  loadChartAuthoring,
  writeReport,
} from "./adr352-chart-visual-report.mjs";

const SCHEMA = "adr352-chart-visual-sweep/1";
/** Chart 상자의 왼쪽 위가 놓이는 화면 자리 — header · 레일 · Compare 라벨 밖, Design 패널 (오른쪽) 왼편. */
const ORIGIN = { x: 80, y: 110 };
/** auto 크기 (desktop page 폭 1920 × 16:9) 가 패널에 가리지 않고 들어가는 창. */
const VIEWPORT = { width: 2400, height: 1400 };
const UI_TIMEOUT = 15_000;
const SETTLE_TIMEOUT = 30_000;
const STABLE_TRIES = 10;
const BLANK_RATIO = 0.002;
/** 팔레트의 Charts 분류 구역 (`paletteSectionId("charts")`). */
const CHARTS_SECTION = '.section[data-section-id="comp-charts"]';
const PRESET_BUTTON =
  '.panel-wrapper[data-panel="properties"] .actions-chart-preset button';

// ── 인자 ─────────────────────────────────────────────────────────────────────
const FLAGS = new Set(["resume", "fresh", "no-report"]);
function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) throw new Error(`알 수 없는 인자 ${key}`);
    const name = key.slice(2);
    if (FLAGS.has(name)) {
      args[name] = true;
      continue;
    }
    const value = argv[i + 1];
    if (value === undefined || value.startsWith("--"))
      throw new Error(`${key} 에 값이 없다`);
    args[name] = value;
    i++;
  }
  return args;
}
const list = (text) =>
  text
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
function oneOf(name, values, allowed) {
  for (const value of values)
    if (!allowed.includes(value))
      throw new Error(`--${name} ${value} — ${allowed.join(" · ")} 중에서`);
  return values;
}
function resolveStorageState(args) {
  const candidates = [
    args["storage-state"],
    path.join(REPO_ROOT, "apps/builder/scripts/.auth-session.json"),
    process.env.ADR352_AUTH_STATE,
  ].filter(Boolean);
  const found = candidates.find((file) => existsSync(file));
  if (!found)
    throw new Error(
      `인증 파일이 없다 (${candidates.join(" → ")}) — --storage-state 또는 $ADR352_AUTH_STATE`,
    );
  return path.resolve(found);
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** 키 순서와 무관한 직렬화 (props 지문). */
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}
function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(tmp, file);
}
const gitText = (...argv) => {
  try {
    return execFileSync("git", ["-C", REPO_ROOT, ...argv], {
      encoding: "utf8",
    }).trim();
  } catch {
    return null;
  }
};

// ── 페이지 안에서 도는 함수 ─────────────────────────────────────────────────
const twoFrames = (target) =>
  target.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(true))),
      ),
  );

const findChart = () => {
  const ws = window.__COMPOSITION_CATALOG__?.workspace;
  if (!ws) return null;
  const charts = [...ws.root.domInputs.values()].filter(
    (record) => ws.root.typeOf(record) === "Chart",
  );
  return charts.length === 1
    ? { domId: charts[0].id, sourceId: charts[0].sourceId }
    : charts.length
      ? { many: charts.length }
      : null;
};

/** 노드의 해석된 props (Canvas · DOM 이 그리는 값) 와 문서에 쓴 값. */
const readNodeInPage = ({ domId, sourceId }) => {
  const h = window.__COMPOSITION_CATALOG__;
  const ws = h.workspace;
  const dom = ws.root.domInputs.get(domId);
  const canvas = [...ws.root.canvasInputs.values()].find(
    (record) => record.sourceId === sourceId,
  );
  const entry = ws.runtime.graph.getEntry(sourceId);
  const project = ws.runtime.graph.getEntry(ws.projectId);
  return {
    props: dom.props,
    canvasPropsSame:
      JSON.stringify(canvas?.props) === JSON.stringify(dom.props),
    ownPropKeys: Object.keys(entry?.props ?? {}),
    ownSizing: entry?.sizing ?? {},
    revision: ws.runtime.graph.revision,
    colorMode: ws.root.colorMode,
    breakpoint: ws.session.getSnapshot().breakpoint,
    themeIds: project?.themeIds ?? [],
    visibilityState: document.visibilityState,
  };
};

/** 선택을 풀고 Chart 상자의 왼쪽 위를 ORIGIN 에 놓는다 (배율 1). clip 을 가리는 chrome 을 같이 본다. */
const placeInPage = ({ domId, origin, margin }) => {
  const h = window.__COMPOSITION_CATALOG__;
  h.workspace.selectRecords([]);
  let box = h.canvas.boundsOf(domId);
  if (!box) return null;
  h.canvas.setCamera({ scale: 1, x: origin.x - box.x, y: origin.y - box.y });
  box = h.canvas.boundsOf(domId);
  const camera = h.canvas.camera();
  const surface = document.querySelector("canvas").getBoundingClientRect();
  const zoom = camera.zoom ?? camera.scale;
  const screen = {
    x: surface.x + camera.x + box.x * zoom,
    y: surface.y + camera.y + box.y * zoom,
    width: box.width * zoom,
    height: box.height * zoom,
  };
  const clip = {
    x: screen.x - margin,
    y: screen.y - margin,
    width: screen.width + margin * 2,
    height: screen.height + margin * 2,
  };
  const occluders = [
    ...document.querySelectorAll(
      '.panel-wrapper, .panel-toggle-rail, .workspace-compare-label, header, [role="menu"], [role="dialog"], [role="tooltip"]',
    ),
  ]
    .map((el) => [el, el.getBoundingClientRect()])
    .filter(
      ([, r]) =>
        r.width > 0 &&
        r.height > 0 &&
        r.x < clip.x + clip.width &&
        r.x + r.width > clip.x &&
        r.y < clip.y + clip.height &&
        r.y + r.height > clip.y,
    )
    .map(
      ([el, r]) =>
        `${el.getAttribute("data-panel") ?? el.getAttribute("role") ?? el.className}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}`,
    );
  return {
    box,
    camera,
    screen,
    clip,
    occluders,
    viewport: { width: innerWidth, height: innerHeight },
  };
};

/** Builder 가 Preview 로 보낸 revision 이 지금 문서 revision 인가 (`CatalogPreviewChannel`). */
const previewSentInPage = () => {
  const ws = window.__COMPOSITION_CATALOG__.workspace;
  const channel = ws.preview;
  if (!channel || !("sentRevision" in channel)) return "unknown";
  return channel.sentRevision === ws.runtime.graph.revision &&
    !channel.flushScheduled &&
    channel.pendingIds.size === 0
    ? "sent"
    : false;
};

/** iframe 이 자기에게 보낸 메시지가 돌아오면 그 전에 온 Builder 메시지는 처리된 뒤다 — 이어 두 프레임. */
const previewRoundTripInFrame = () =>
  new Promise((done) => {
    const token = `adr352-settle-${Math.random()}`;
    const on = (event) => {
      if (event.data !== token) return;
      removeEventListener("message", on);
      requestAnimationFrame(() => requestAnimationFrame(() => done(true)));
    };
    addEventListener("message", on);
    postMessage(token, location.origin);
  });

/** Preview 의 Chart 가 그려졌는가 — `Chart.tsx` 의 상태 · family 로드 · Suspense fallback 을 그대로 읽는다. */
const chartDomStateInFrame = () => {
  const roots = document.querySelectorAll(".react-aria-Chart");
  if (roots.length === 0) return "no-chart";
  if (roots.length > 1) return `charts:${roots.length}`;
  const root = roots[0];
  const status = root.getAttribute("data-chart-status");
  if (status !== "ready") return `status:${status}`;
  if (
    [...root.querySelectorAll('[role="alert"]')].some((el) =>
      /failed/i.test(el.textContent ?? ""),
    )
  )
    return "family-failed";
  if (
    [...root.querySelectorAll('[role="status"]')].some((el) =>
      /^Loading/.test(el.textContent ?? ""),
    )
  )
    return "loading";
  if (!root.querySelector("svg")) return "no-svg";
  return "ready";
};
/** 대기식 — 끝난 상태 (그려짐 · family 로드 실패) 만 값을 낸다. 판정은 위 함수 하나다. */
const CHART_DOM_SETTLED = `(() => {
  const state = (${chartDomStateInFrame})();
  return state === "ready" || state === "family-failed" ? state : false;
})()`;

/** Preview 측정 — Chart 상자 · svg · 글자 · 범례 · 도형 수 · 계산된 글꼴과 색 · 상자 밖으로 나간 정도. */
const measurePreviewInFrame = () => {
  const root = document.querySelector(".react-aria-Chart");
  if (!root) return null;
  const round = (n) => Math.round(n * 100) / 100;
  const base = root.getBoundingClientRect();
  const rel = (r) => ({
    x: round(r.x - base.x),
    y: round(r.y - base.y),
    width: round(r.width),
    height: round(r.height),
  });
  const style = getComputedStyle(root);
  const hidden = (el) =>
    !!el.closest(
      "defs, clipPath, mask, pattern, linearGradient, radialGradient, symbol, marker",
    );
  const all = (selector) =>
    [...root.querySelectorAll(selector)].filter((el) => !hidden(el));
  const svgs = all("svg").map((el) => ({
    ...rel(el.getBoundingClientRect()),
    overflow: getComputedStyle(el).overflow,
    family: el.getAttribute("data-chart-family"),
    markCount: el.getAttribute("data-chart-mark-count"),
  }));
  const textOf = (el) => {
    const s = getComputedStyle(el);
    return {
      text: (el.textContent ?? "").slice(0, 60),
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      fontFamily: s.fontFamily.slice(0, 60),
      fill: s.fill,
      opacity: s.opacity,
      ...rel(el.getBoundingClientRect()),
    };
  };
  const texts = all("svg text");
  const axisTicks = all(
    ".recharts-cartesian-axis-tick text, .recharts-polar-angle-axis-tick text, .recharts-polar-radius-axis-tick text",
  );
  const legend = new Map();
  for (const el of all("[data-chart-legend-key]"))
    if (!legend.has(el.getAttribute("data-chart-legend-key")))
      legend.set(
        el.getAttribute("data-chart-legend-key"),
        (el.textContent ?? "").trim().slice(0, 60),
      );
  for (const el of all(".recharts-legend-item-text"))
    legend.set(`recharts:${legend.size}`, (el.textContent ?? "").trim());
  const count = (selector) => all(selector).length;
  const tally = (elements, read) => {
    const seen = new Map();
    for (const el of elements.slice(0, 600)) {
      const value = read(getComputedStyle(el));
      if (!value || value === "none") continue;
      seen.set(value, (seen.get(value) ?? 0) + 1);
    }
    return [...seen.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([value, n]) => ({ value, n }));
  };
  const marks = all("svg path, svg rect, svg circle, svg ellipse, svg polygon");
  // 그린 것 (도형 · 선 · 글자) 의 합친 상자가 Chart 상자를 얼마나 벗어나는가 — 잘림 · 넘침 후보.
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const el of all(
    "svg path, svg rect, svg circle, svg ellipse, svg polygon, svg line, svg polyline, svg text",
  )) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.display === "none" || s.opacity === "0")
      continue;
    left = Math.min(left, r.left);
    top = Math.min(top, r.top);
    right = Math.max(right, r.right);
    bottom = Math.max(bottom, r.bottom);
  }
  const drawn = Number.isFinite(left)
    ? {
        x: round(left - base.x),
        y: round(top - base.y),
        width: round(right - left),
        height: round(bottom - top),
      }
    : null;
  return {
    box: {
      x: round(base.x),
      y: round(base.y),
      width: round(base.width),
      height: round(base.height),
    },
    attrs: {
      status: root.getAttribute("data-chart-status"),
      rowCount: root.getAttribute("data-chart-row-count"),
      notice: root.getAttribute("data-chart-notice"),
      variant: root.getAttribute("data-variant"),
      palette: root.getAttribute("data-palette"),
      ariaLabel: root.getAttribute("aria-label"),
      role: root.getAttribute("role"),
    },
    style: {
      color: style.color,
      backgroundColor: style.backgroundColor,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      aspectRatio: style.aspectRatio,
      padding: style.padding,
      borderRadius: style.borderRadius,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      overflow: style.overflow,
      containerBg: style.getPropertyValue("--container-bg").trim(),
      bodyBackground: getComputedStyle(document.body).backgroundColor,
    },
    svgs,
    counts: {
      svg: svgs.length,
      path: count("svg path"),
      rect: count("svg rect"),
      circle: count("svg circle"),
      line: count("svg line"),
      polygon: count("svg polygon"),
      text: texts.length,
      legendKeys: legend.size,
      targets: count("[data-chart-target]"),
      htmlButtons: count("button"),
    },
    texts: { count: texts.length, first: texts.slice(0, 30).map(textOf) },
    axisTicks: {
      count: axisTicks.length,
      first: axisTicks.slice(0, 30).map(textOf),
    },
    legend: [...legend.entries()].map(([key, text]) => ({ key, text })),
    fills: tally(marks, (s) => s.fill),
    strokes: tally(marks, (s) => s.stroke),
    drawn,
    overflow: drawn
      ? {
          left: round(Math.max(0, -drawn.x)),
          top: round(Math.max(0, -drawn.y)),
          right: round(Math.max(0, drawn.x + drawn.width - base.width)),
          bottom: round(Math.max(0, drawn.y + drawn.height - base.height)),
        }
      : null,
    statusTexts: [...root.querySelectorAll('[role="status"], [role="alert"]')]
      .map((el) => (el.textContent ?? "").trim().slice(0, 80))
      .filter(Boolean),
    innerText: (root.innerText ?? "").replace(/\s+/g, " ").slice(0, 300),
  };
};

const realmEnv = () => ({
  url: location.href,
  userAgent: navigator.userAgent,
  language: navigator.language,
  languages: navigator.languages,
  documentLang: document.documentElement.lang,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  intlLocale: Intl.DateTimeFormat().resolvedOptions().locale,
  devicePixelRatio,
  innerSize: { width: innerWidth, height: innerHeight },
  screen: { width: screen.width, height: screen.height },
  reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  prefersDark: matchMedia("(prefers-color-scheme: dark)").matches,
  visibilityState: document.visibilityState,
  hasFocus: document.hasFocus(),
  fontsStatus: document.fonts.status,
  fontsSize: document.fonts.size,
  fontFaces: [...document.fonts]
    .map((face) => `${face.family} ${face.weight} ${face.style} ${face.status}`)
    .slice(0, 60),
  pretendardReady: document.fonts.check("12px Pretendard"),
  hardwareConcurrency: navigator.hardwareConcurrency,
  webgl: (() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl
      ? {
          renderer: info
            ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
            : gl.getParameter(gl.RENDERER),
          version: gl.getParameter(gl.VERSION),
        }
      : null;
  })(),
});

// ── 화면 조작 ────────────────────────────────────────────────────────────────
/** 레일 패널은 Design 만 열어 둔다 (오른쪽 — Chart 자리와 겹치지 않는다). Themes 패널이 남아 있으면 닫는다. */
async function normalizeChrome(page) {
  const open = page.locator('.panel-toggle-rail button[aria-pressed="true"]');
  for (const label of await open.evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label")),
  )) {
    if (label === "Design") continue;
    await closePanel(page, label);
  }
  if (await themePanelOpen(page)) await page.keyboard.press("Alt+Digit4");
  await openPanels(page, ["Design"]);
}
async function closePanel(page, label) {
  const button = page
    .locator(
      `.panel-toggle-rail button[aria-pressed="true"][aria-label="${label}" i]`,
    )
    .first();
  if ((await button.count()) === 0) return;
  await button.click();
  await page
    .locator(
      `.panel-toggle-rail button[aria-pressed="false"][aria-label="${label}" i]`,
    )
    .first()
    .waitFor({ timeout: UI_TIMEOUT });
}
const themePanelOpen = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('.panel-wrapper[data-panel="theme"]');
    return !!panel && panel.getBoundingClientRect().width > 0;
  });

async function ensureCompare(page) {
  const splitter = page.locator(".workspace-compare-splitter");
  if ((await splitter.count()) === 0)
    await page.locator('button[aria-label*="Compare mode"]').first().click();
  await splitter.waitFor({ timeout: UI_TIMEOUT });
  const handle = await page.waitForSelector("#previewFrame", {
    timeout: UI_TIMEOUT,
  });
  const frame = await handle.contentFrame();
  if (!frame) throw new Error("Preview iframe 의 frame 을 얻지 못했다");
  return { splitter, frame };
}

/**
 * 서빙한 빌드의 팔레트가 보이는 Chart 항목 이름 — 「chart」 로 검색하면 Charts 분류 전체가 나온다. 코드의 삽입 경로
 * 이름과 대조해 분모 (코드) 와 찍는 빌드가 같은 판인지 본다 (참고 값 — 검색 규칙이 바뀌면 달라진다).
 */
async function listPaletteCharts(page) {
  await openPanels(page, ["Components"]);
  const search = page.getByRole("searchbox", { name: "Search components" });
  await search.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await search.fill("chart");
  await page
    .locator("button.list-item")
    .first()
    .waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await twoFrames(page);
  const names = await page
    .locator(`${CHARTS_SECTION} button.list-item .list-item-name`)
    .evaluateAll((els) => els.map((el) => (el.textContent ?? "").trim()));
  await search.fill("");
  return names;
}

/** 실제 팔레트로 넣는다 — 검색 → 이름이 같은 항목 하나 → 클릭. Chart 가 문서에 생길 때까지 (family 표본 로드 포함). */
async function insertFromPalette(page, descriptor) {
  await openPanels(page, ["Components"]);
  const search = page.getByRole("searchbox", { name: "Search components" });
  await search.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await search.fill(descriptor.label);
  const name = descriptor.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const named = {
    has: page.locator(".list-item-name", {
      hasText: new RegExp(`^\\s*${name}\\s*$`, "i"),
    }),
  };
  // Charts 분류 안에서 고른다 — 다른 분류에 같은 이름의 컴포넌트가 있다 (Content 의 Meter ↔ Charts 의 Meter).
  const item = page.locator(`${CHARTS_SECTION} button.list-item`).filter(named);
  await item.first().waitFor({ state: "visible", timeout: UI_TIMEOUT });
  const matches = await item.count();
  const listed = await page.locator("button.list-item").count();
  const sameNameElsewhere =
    (await page.locator("button.list-item").filter(named).count()) - matches;
  const startedAt = Date.now();
  await item.first().click();
  const found = await page
    .waitForFunction(findChart, null, { timeout: SETTLE_TIMEOUT })
    .then((handle) => handle.jsonValue());
  if (!found?.domId)
    throw new Error(`삽입 뒤 Chart 가 하나가 아니다: ${JSON.stringify(found)}`);
  const insertMs = Date.now() - startedAt;
  await closePanel(page, "Components");
  return {
    ids: found,
    palette: { matches, listed, sameNameElsewhere, insertMs },
  };
}

/** Themes 패널의 다크 모드 버튼으로 문서 테마를 바꾼다. 바뀌었으면 true. */
async function ensureTheme(page, theme) {
  const current = await page.evaluate(
    () => window.__COMPOSITION_CATALOG__.workspace.root.colorMode,
  );
  if (current === theme) return false;
  const toggle = page.locator(`button[aria-label="Switch to ${theme} mode"]`);
  if (!(await themePanelOpen(page))) await page.keyboard.press("Alt+Digit4");
  await toggle.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await toggle.click();
  await page.waitForFunction(
    (want) => window.__COMPOSITION_CATALOG__.workspace.root.colorMode === want,
    theme,
    { timeout: UI_TIMEOUT },
  );
  await page.keyboard.press("Alt+Digit4");
  await page.waitForFunction(
    () => {
      const panel = document.querySelector(
        '.panel-wrapper[data-panel="theme"]',
      );
      return !panel || panel.getBoundingClientRect().width === 0;
    },
    null,
    { timeout: UI_TIMEOUT },
  );
  return true;
}

const selectChart = (page, domId) =>
  page.evaluate(
    (id) =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords(id ? [id] : []),
    domId,
  );

async function openPresetMenu(page) {
  const button = page.locator(PRESET_BUTTON).first();
  await button.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  await twoFrames(page);
  await button.scrollIntoViewIfNeeded();
  await button.click();
  const menu = page.getByRole("menu");
  await menu.waitFor({ state: "visible", timeout: UI_TIMEOUT });
  return { button, menu };
}
/** 제품 자신의 판정 — Design 패널 프리셋 메뉴의 ✓ (없으면 custom) 와 메뉴의 항목 목록. */
async function readPanelPreset(page, domId) {
  await selectChart(page, domId);
  const { button, menu } = await openPresetMenu(page);
  const items = await menu
    .locator('[role="menuitemradio"]')
    .evaluateAll((els) =>
      els.map((el) => ({
        id: el.getAttribute("data-key"),
        label: (el.textContent ?? "").trim(),
        checked: el.getAttribute("aria-checked") === "true",
      })),
    );
  const label = await button.getAttribute("aria-label");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached", timeout: UI_TIMEOUT });
  return {
    checked: items.find((item) => item.checked)?.id ?? "custom",
    items: items.map((item) => item.id),
    label,
  };
}
async function applyPresetViaPanel(page, domId, presetId) {
  await selectChart(page, domId);
  const { menu } = await openPresetMenu(page);
  const item = menu.locator(`[role="menuitemradio"][data-key="${presetId}"]`);
  if ((await item.count()) !== 1) {
    await page.keyboard.press("Escape");
    throw new Error(`프리셋 메뉴에 ${presetId} 항목이 없다`);
  }
  await item.click();
  await menu.waitFor({ state: "detached", timeout: UI_TIMEOUT });
  await twoFrames(page);
}
/** 패널이 쓰는 patch 를 `setFields` 로 — `catalogSemanticPatchCommand` 의 건너뜀 · remove 규칙을 따른다. */
async function applyPresetViaCommand(
  page,
  authoring,
  ids,
  chartType,
  presetId,
) {
  const preset = authoring
    .getChartDescriptor(chartType)
    .presets.find((p) => p.id === presetId);
  const current = (await page.evaluate(readNodeInPage, ids)).props;
  const patch = authoring.pinFunnelOrientation(
    { ...authoring.chartPresetPatch(preset, current) },
    (key) => current[key],
  );
  const writes = Object.entries(patch)
    .filter(([key, value]) => !same(current[key], value))
    .map(([key, value]) =>
      value === undefined ? { key, remove: true } : { key, value },
    );
  if (writes.length)
    await page.evaluate(
      ({ sourceId, writes }) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: sourceId }],
            props: Object.fromEntries(
              writes.map((w) => [
                w.key,
                w.remove ? { kind: "remove" } : { kind: "set", value: w.value },
              ]),
            ),
            label: "Edit properties",
          }),
        );
      },
      { sourceId: ids.sourceId, writes },
    );
  return writes.map((w) => w.key);
}

function sizeOf(label) {
  if (label === "auto") return null;
  const [width, height] = label.split("x").map(Number);
  return { width, height };
}
/** 크기 — workspace 명령 `setFields` 의 sizing. auto 는 쓴 값을 지운다 (삽입 그대로). */
async function setSize(page, ids, label) {
  const size = sizeOf(label);
  return page.evaluate(
    ({ sourceId, size }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const own = ws.runtime.graph.getEntry(sourceId)?.sizing ?? {};
      const write = (key) =>
        size
          ? own[key]?.kind === "set" && own[key].value === size[key]
            ? undefined
            : { kind: "set", value: size[key] }
          : own[key]
            ? { kind: "remove" }
            : undefined;
      const sizing = Object.fromEntries(
        ["width", "height"]
          .map((key) => [key, write(key)])
          .filter(([, value]) => value),
      );
      if (!Object.keys(sizing).length) return false;
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: sourceId }],
          sizing,
          label: "Resize",
        }),
      );
      return true;
    },
    { sourceId: ids.sourceId, size },
  );
}

/** 캡처에서 바깥 여백을 뺀 Chart 상자 — 여백에는 pasteboard 점 격자 (Canvas 만) 가 있어 통계 · 비교에서 뺀다. */
function innerBox(png, margin) {
  const inset = Math.round(margin);
  const width = png.width - inset * 2;
  const height = png.height - inset * 2;
  if (inset <= 0 || width <= 0 || height <= 0) return png;
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = ((y + inset) * png.width + inset) * 4;
    png.data.copy(data, y * width * 4, from, from + width * 4);
  }
  return { width, height, data };
}

/** 캡처 한 장의 화소 통계 — 가장 많은 색 (바탕) 과 다른 화소의 비율. 빈 화면 판정용. */
function pixelStats(png) {
  const { data, width, height } = png;
  const seen = new Map();
  let sampled = 0;
  for (let y = 0; y < height; y += 2)
    for (let x = 0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      const key =
        ((data[i] >> 2) << 12) | ((data[i + 1] >> 2) << 6) | (data[i + 2] >> 2);
      seen.set(key, (seen.get(key) ?? 0) + 1);
      sampled++;
    }
  let dominant = 0;
  let dominantKey = 0;
  for (const [key, n] of seen)
    if (n > dominant) {
      dominant = n;
      dominantKey = key;
    }
  return {
    width,
    height,
    colors: seen.size,
    dominant: `rgb(${((dominantKey >> 12) & 63) << 2},${((dominantKey >> 6) & 63) << 2},${(dominantKey & 63) << 2})`,
    nonDominantRatio: Math.round((1 - dominant / sampled) * 1e5) / 1e5,
  };
}

// ── 실행 ─────────────────────────────────────────────────────────────────────
async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.out || (!args["serve-dist"] && !args["base-url"])) {
    console.error(
      "사용법: node apps/builder/scripts/adr352-chart-visual-sweep.mjs (--serve-dist <dist> | --base-url <url>) --out <dir> [--arm before] [--only bar,funnel] [--presets on|off] [--themes light,dark] [--sizes auto,640x360,320x180]",
    );
    process.exit(2);
  }
  const outDir = path.resolve(args.out);
  const arm = args.arm ?? "before";
  const themes = oneOf("themes", list(args.themes ?? THEMES.join(",")), THEMES);
  const sizes = oneOf("sizes", list(args.sizes ?? SIZES.join(",")), SIZES);
  const withPresets = (args.presets ?? "on") !== "off";
  const presetVia = oneOf(
    "preset-via",
    [args["preset-via"] ?? "panel"],
    ["panel", "command"],
  )[0];
  const margin = Number(args.margin ?? 8);
  const only = args.only ? list(args.only) : null;
  const storageStateFile = resolveStorageState(args);
  mkdirSync(outDir, { recursive: true });

  // 찍을 Builder.
  const distDir = args["serve-dist"] ? path.resolve(args["serve-dist"]) : null;
  const distBuild = distDir ? readDistBuild(distDir) : null;
  const server = distDir
    ? await serveHarnessDist(distDir, Number(args.port ?? 4191))
    : null;
  const baseUrl = (server?.url ?? args["base-url"]).replace(/\/$/, "");
  const servedHead = distBuild?.head ?? null;

  // 분모 — 찍는 빌드와 같은 코드에서 (dist 가 깨끗한 commit 이면 그 commit, 아니면 작업 폴더).
  const sourceArg = args["source-rev"] ?? "auto";
  const sourceRev =
    sourceArg === "worktree"
      ? null
      : sourceArg === "auto"
        ? servedHead && (distBuild?.dirtyFiles ?? []).length === 0
          ? servedHead
          : null
        : sourceArg;
  const loaded = await loadChartAuthoring({ rev: sourceRev });
  const authoring = loaded.mod;
  const den = chartDenominators(authoring);
  const selected = den.paths.filter(
    (p) => !only || only.includes(p.chartType) || only.includes(p.paletteId),
  );
  if (only && selected.length === 0)
    throw new Error(`--only ${only.join(",")} 에 맞는 삽입 경로가 없다`);
  const crossArg = args["cross-check"] ?? "bar,funnel,gauge";
  const crossTypes =
    crossArg === "off" || !withPresets
      ? []
      : list(crossArg).filter((type) =>
          selected.some((p) => p.isTypeRow && p.chartType === type),
        );

  // 색인 — 같은 arm 의 기존 색인이 있으면 잇는다 (이번에 도는 삽입 경로의 행만 갈아 끼운다).
  const indexFile = path.join(outDir, "index.json");
  const previous =
    !args.fresh && existsSync(indexFile)
      ? JSON.parse(readFileSync(indexFile, "utf8"))
      : null;
  if (previous && previous.arm !== arm)
    throw new Error(
      `${indexFile} 는 arm ${previous.arm} 의 색인이다 — 다른 --out 을 쓰거나 --fresh`,
    );
  const plan = {
    only,
    presets: withPresets,
    themes,
    sizes,
    presetVia,
    margin,
  };
  const index = {
    schema: SCHEMA,
    arm,
    generatedAt: new Date().toISOString(),
    env: "env.json",
    plan: previous
      ? {
          ...plan,
          // 이어 찍은 색인의 계획 = 지금까지 찍은 범위의 합 (집계의 필수 칸).
          only: null,
          presets: previous.plan.presets || plan.presets,
          themes: THEMES.filter(
            (t) => previous.plan.themes.includes(t) || themes.includes(t),
          ),
          sizes: SIZES.filter(
            (s) => previous.plan.sizes.includes(s) || sizes.includes(s),
          ),
        }
      : plan,
    denominators: {
      insertPaths: den.insertPaths,
      types: den.types,
      presets: den.presets,
    },
    runs: previous?.runs ?? [],
    paths: previous?.paths ?? [],
    rows: previous?.rows ?? [],
    failures: previous?.failures ?? [],
    crossCheck: previous?.crossCheck ?? [],
  };
  const run = {
    startedAt: new Date().toISOString(),
    finishedAt: null,
    argv: process.argv.slice(2),
    baseUrl,
    servedHead,
    plan,
    paths: [],
  };
  index.runs.push(run);
  const saveIndex = () => {
    index.generatedAt = new Date().toISOString();
    writeJson(indexFile, index);
  };

  /** 이 삽입 경로에 이번 계획이 만드는 칸. */
  const plannedCells = (p) => {
    const cells = [];
    for (const theme of themes)
      for (const consumer of CONSUMERS)
        cells.push({
          paletteId: p.paletteId,
          state: "insert",
          preset: null,
          theme,
          size: "auto",
          consumer,
        });
    if (withPresets)
      for (const preset of p.presets)
        for (const theme of themes)
          for (const size of sizes)
            for (const consumer of CONSUMERS)
              cells.push({
                paletteId: p.paletteId,
                state: "preset",
                preset: preset.id,
                theme,
                size,
                consumer,
              });
    return cells;
  };
  const complete = (p) => {
    const have = new Map(index.rows.map((row) => [cellKey(row), row]));
    return plannedCells(p).every((cell) => {
      const row = have.get(cellKey(cell));
      return (
        row?.status === "ok" && existsSync(path.join(outDir, row.file ?? "-"))
      );
    });
  };

  const browser = await chromium.launch({ headless: true });
  const contextOptions = {
    storageState: loadStorageState(storageStateFile, new URL(baseUrl).origin),
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    locale: "en-US",
    colorScheme: "light",
    // 진입 애니메이션은 끝 상태 (DOM 호스트가 `prefers-reduced-motion` 에서 끈다).
    reducedMotion: "reduce",
  };
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  /** 아직 어느 화면에도 붙이지 않은 오류의 시작 (`shootScreen` 이 옮긴다). */
  let errorMark = 0;
  /** 진행 중 요청 — 끝 이벤트가 오면 뺀다. */
  const pending = new Set();
  let current = "(boot)";
  page.on("pageerror", (error) =>
    errors.push({ at: current, source: "pageerror", text: String(error) }),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      errors.push({ at: current, source: "console", text: message.text() });
  });
  page.on("request", (request) => pending.add(request));
  page.on("requestfinished", (request) => pending.delete(request));
  page.on("requestfailed", (request) => pending.delete(request));
  // 문서를 새로 열면 (삽입 경로마다 새 프로젝트) 앞 문서에서 끊긴 요청은 끝 이벤트가 오지 않는다 — 세지 않는다.
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) pending.clear();
  });
  /** 살아 있는 frame 의 진행 중 요청 (떨어진 frame 의 것은 버린다). */
  const pendingRequests = () => {
    for (const request of pending) {
      let gone = false;
      try {
        gone = request.frame().isDetached();
      } catch {
        gone = true;
      }
      if (gone) pending.delete(request);
    }
    return [...pending];
  };
  /** 포인터를 page · 패널 · 레일 밖 (아래 가운데 pasteboard) 에 둔다 — hover 표시가 캡처에 들지 않게. */
  const park = () => page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height - 4);

  const env = {
    schema: SCHEMA,
    arm,
    recordedAt: new Date().toISOString(),
    served: {
      mode: distDir ? "dist" : "url",
      baseUrl,
      distDir,
      build: distBuild,
      head: servedHead,
    },
    harness: {
      repoRoot: REPO_ROOT,
      repoHead: gitText("rev-parse", "HEAD"),
      node: process.version,
      platform: `${process.platform} ${os.release()} ${process.arch}`,
      cpus: os.cpus().length,
      cpuModel: os.cpus()[0]?.model ?? null,
    },
    descriptorSource: loaded.source,
    denominators: index.denominators,
    browser: {
      name: "chromium",
      version: browser.version(),
      headless: true,
    },
    viewport: VIEWPORT,
    context: {
      deviceScaleFactor: contextOptions.deviceScaleFactor,
      locale: contextOptions.locale,
      colorScheme: contextOptions.colorScheme,
      reducedMotion: contextOptions.reducedMotion,
      timezoneId: "(시스템 — page.timeZone 참고)",
      cpuThrottle: "없음",
      cache:
        "삽입 경로마다 새 프로젝트를 문서 로드로 연다 (모듈 캐시 없음 · HTTP 캐시는 같은 context 라 따뜻함)",
    },
    capture: { origin: ORIGIN, margin, stableTries: STABLE_TRIES },
    palette: null,
    page: null,
    preview: null,
    valid: null,
  };

  /** 화면 한 장 — 자리 잡기 → 안정 확인 → 측정 → Canvas · Preview 캡처 → 색인 행 둘. */
  async function shootScreen(target, spec) {
    const { descriptor, ids, splitter, frame } = target;
    const label = `${descriptor.paletteId}/${spec.state === "insert" ? "insert" : `preset-${spec.preset}`}/${spec.theme}-${spec.size}`;
    current = label;
    const dir = `shots/${descriptor.paletteId}/${spec.state === "insert" ? "insert" : `preset-${spec.preset}`}`;
    const stem = `${spec.theme}-${spec.size}`;
    const issues = [];

    let placed = await page.evaluate(placeInPage, {
      domId: ids.domId,
      origin: ORIGIN,
      margin,
    });
    if (!placed) throw new Error("Canvas 에 Chart 상자가 없다 (boundsOf)");
    await park();

    // 안정 — 상태로 확인한다 (머리 주석).
    const settle = { previewSent: null, dom: null, inflight: null };
    settle.previewSent = await page
      .waitForFunction(previewSentInPage, null, { timeout: SETTLE_TIMEOUT })
      .then((handle) => handle.jsonValue())
      .catch(() => "timeout");
    if (settle.previewSent === "timeout") issues.push("preview-sync-timeout");
    await frame.evaluate(previewRoundTripInFrame);
    settle.dom = await frame
      .waitForFunction(CHART_DOM_SETTLED, null, { timeout: SETTLE_TIMEOUT })
      .then((handle) => handle.jsonValue())
      .catch(
        async () => `timeout:${await frame.evaluate(chartDomStateInFrame)}`,
      );
    if (settle.dom !== "ready") issues.push("not-ready");
    const deadline = Date.now() + SETTLE_TIMEOUT;
    while (pendingRequests().length > 0 && Date.now() < deadline)
      await page.waitForTimeout(50);
    settle.inflight = pendingRequests().length;
    if (settle.inflight > 0) {
      settle.pendingUrls = pendingRequests()
        .slice(0, 8)
        .map((request) => request.url());
      issues.push("network-busy");
    }
    await frame.evaluate(previewRoundTripInFrame);
    // (Preview 가 크기를 다시 잡은 뒤의 상자로 한 번 더 — 카메라는 Canvas 상자 기준.)
    placed = await page.evaluate(placeInPage, {
      domId: ids.domId,
      origin: ORIGIN,
      margin,
    });
    if (placed.occluders.length) issues.push("occluded");
    if (
      placed.clip.x < 0 ||
      placed.clip.y < 0 ||
      placed.clip.x + placed.clip.width > placed.viewport.width ||
      placed.clip.y + placed.clip.height > placed.viewport.height
    )
      issues.push("occluded");

    const node = await page.evaluate(readNodeInPage, ids);
    const preview = await frame.evaluate(measurePreviewInFrame);
    const frameState = await frame.evaluate(() => ({
      visibilityState: document.visibilityState,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      fontsStatus: document.fonts.status,
    }));
    if (
      node.visibilityState !== "visible" ||
      frameState.visibilityState !== "visible"
    )
      issues.push("hidden");
    if (node.colorMode !== spec.theme) issues.push("not-ready");
    const domBox = await frame
      .locator(".react-aria-Chart")
      .first()
      .boundingBox();
    const want = sizeOf(spec.size);
    if (
      want &&
      (Math.abs(placed.box.width - want.width) > 1 ||
        Math.abs(placed.box.height - want.height) > 1)
    )
      issues.push("size-not-applied");
    if (
      !domBox ||
      Math.abs(domBox.width - placed.screen.width) > 1 ||
      Math.abs(domBox.height - placed.screen.height) > 1
    )
      issues.push("size-mismatch");
    if (preview?.overflow && Math.max(...Object.values(preview.overflow)) > 2)
      issues.push("overflow");

    const clips = {
      canvas: placed.clip,
      preview: domBox
        ? {
            x: domBox.x - margin,
            y: domBox.y - margin,
            width: domBox.width + margin * 2,
            height: domBox.height + margin * 2,
          }
        : placed.clip,
    };
    const shots = {};
    for (const consumer of CONSUMERS) {
      await splitter.press(consumer === "canvas" ? "Home" : "End");
      await page.waitForFunction(
        (edge) => {
          const el = document.querySelector(".workspace-compare-splitter");
          return (
            !!el && el.getAttribute("aria-valuenow") === el.getAttribute(edge)
          );
        },
        consumer === "canvas" ? "aria-valuemin" : "aria-valuemax",
        { timeout: UI_TIMEOUT },
      );
      await park();
      let buffer = null;
      let tries = 0;
      let stableShot = false;
      while (tries < STABLE_TRIES) {
        await twoFrames(page);
        const shot = await page.screenshot({ clip: clips[consumer] });
        tries++;
        if (buffer && buffer.equals(shot)) {
          stableShot = true;
          break;
        }
        buffer = shot;
      }
      const file = `${dir}/${stem}-${consumer}.png`;
      mkdirSync(path.join(outDir, dir), { recursive: true });
      writeFileSync(path.join(outDir, file), buffer);
      const png = innerBox(PNG.sync.read(buffer), margin);
      shots[consumer] = {
        file,
        tries,
        stable: stableShot,
        clip: clips[consumer],
        png,
        pixel: pixelStats(png),
      };
    }
    let cross = null;
    if (
      shots.canvas.png.width === shots.preview.png.width &&
      shots.canvas.png.height === shots.preview.png.height
    ) {
      const { width, height } = shots.canvas.png;
      const differing = pixelmatch(
        shots.canvas.png.data,
        shots.preview.png.data,
        null,
        width,
        height,
        { threshold: 0.1 },
      );
      cross = {
        diffPixels: differing,
        diffRatio: Math.round((differing / (width * height)) * 1e5) / 1e5,
        canvasFile: shots.canvas.file,
        previewFile: shots.preview.file,
      };
    }

    const { data, ...propsNoData } = node.props;
    const rows = Array.isArray(data) ? data : [];
    const propsHash = sha256(stable(propsNoData)).slice(0, 12);
    const judged = {
      applied: spec.preset,
      source: authoring.getChartPresetId(descriptor.chartType, node.props),
      panel: spec.panel?.checked ?? null,
      panelLabel: spec.panel?.label ?? null,
    };
    // 앞 화면 뒤부터 이 화면까지 난 오류 (프리셋 적용 · 크기 · 테마 전환 중의 것 포함 — 어느 단계인지는 `at`).
    const screenErrors = errors.slice(errorMark);
    errorMark = errors.length;
    const measureFile = `${dir}/${stem}.json`;
    writeJson(path.join(outDir, measureFile), {
      schema: SCHEMA,
      arm,
      paletteId: descriptor.paletteId,
      chartType: descriptor.chartType,
      family: descriptor.family,
      state: spec.state,
      preset: spec.preset,
      theme: spec.theme,
      size: spec.size,
      capturedAt: new Date().toISOString(),
      settle,
      issues,
      node: {
        // 삽입 직후 화면은 data 전부, 그 밖은 지문만 (프리셋 · 크기 · 테마는 data 를 바꾸지 않는다).
        props:
          spec.state === "insert"
            ? node.props
            : { ...propsNoData, data: `(rows ${rows.length})` },
        propsHash,
        data: {
          rows: rows.length,
          sha256: sha256(stable(rows)).slice(0, 12),
          columns: rows[0] ? Object.keys(rows[0]) : [],
          first: rows.slice(0, 2),
        },
        canvasPropsSame: node.canvasPropsSame,
        ownPropKeys: node.ownPropKeys,
        ownSizing: node.ownSizing,
        revision: node.revision,
        colorMode: node.colorMode,
        breakpoint: node.breakpoint,
        themeIds: node.themeIds,
      },
      judged,
      animation: {
        isAnimationActive: node.props.isAnimationActive,
        animationDuration: node.props.animationDuration,
        animationEasing: node.props.animationEasing,
        animationBegin: node.props.animationBegin,
        resolved: authoring.resolveChartAnimation(node.props),
      },
      canvas: {
        box: placed.box,
        screen: placed.screen,
        camera: placed.camera,
        occluders: placed.occluders,
      },
      preview: { ...preview, pageBox: domBox, frame: frameState },
      captures: Object.fromEntries(
        CONSUMERS.map((consumer) => [
          consumer,
          {
            file: shots[consumer].file,
            clip: shots[consumer].clip,
            tries: shots[consumer].tries,
            stable: shots[consumer].stable,
            pixel: shots[consumer].pixel,
          },
        ]),
      ),
      cross,
      errors: screenErrors,
    });

    for (const consumer of CONSUMERS) {
      const own = [...issues];
      if (!shots[consumer].stable) own.push("unstable");
      if (shots[consumer].pixel.nonDominantRatio < BLANK_RATIO)
        own.push("blank");
      const unverified = own.some((issue) =>
        [
          "not-ready",
          "unstable",
          "hidden",
          "occluded",
          "preview-sync-timeout",
          "network-busy",
        ].includes(issue),
      );
      const row = {
        arm,
        paletteId: descriptor.paletteId,
        chartType: descriptor.chartType,
        family: descriptor.family,
        state: spec.state,
        preset: spec.preset,
        theme: spec.theme,
        size: spec.size,
        consumer,
        file: shots[consumer].file,
        measure: measureFile,
        status: unverified ? "unverified" : "ok",
        issues: own,
        errors: screenErrors.length,
        judged,
        propsHash,
        box: { width: placed.box.width, height: placed.box.height },
        pixel: shots[consumer].pixel,
        tries: shots[consumer].tries,
        cross,
        summary: preview
          ? {
              width: preview.box.width,
              height: preview.box.height,
              texts: preview.counts.text,
              legend: preview.counts.legendKeys,
              path: preview.counts.path,
              rect: preview.counts.rect,
              circle: preview.counts.circle,
            }
          : null,
      };
      const key = cellKey(row);
      index.rows = index.rows.filter((other) => cellKey(other) !== key);
      index.rows.push(row);
    }
    return { node, judged, propsHash, propsNoData, issues };
  }

  /** 새 프로젝트에 이 삽입 경로를 넣고 준비한다. */
  async function openWithChart(descriptor, stage) {
    stage("project");
    await createIsolatedProject(page, baseUrl);
    stage("chrome");
    await normalizeChrome(page);
    const { splitter, frame } = await ensureCompare(page);
    if (!env.palette) {
      stage("palette-list");
      const names = await listPaletteCharts(page);
      const lower = (text) => text.toLowerCase();
      const listed = new Set(names.map(lower));
      const coded = new Set(den.paths.map((p) => lower(p.label)));
      env.palette = {
        query: "chart",
        listed: names.length,
        names,
        missingInPalette: den.paths
          .filter((p) => !listed.has(lower(p.label)))
          .map((p) => p.paletteId),
        extraInPalette: names.filter((name) => !coded.has(lower(name))),
      };
    }
    stage("insert");
    const { ids, palette } = await insertFromPalette(page, descriptor);
    return { descriptor, ids, palette, splitter, frame };
  }

  async function sweepPath(descriptor) {
    const startedAt = Date.now();
    const source = authoring.CHART_DESCRIPTORS.find(
      (d) => d.paletteId === descriptor.paletteId,
    );
    const entry = {
      paletteId: descriptor.paletteId,
      chartType: descriptor.chartType,
      family: descriptor.family,
      label: descriptor.label,
      isTypeRow: descriptor.isTypeRow,
      status: "ok",
      insert: null,
      presets: [],
      durationMs: null,
    };
    index.paths = index.paths.filter(
      (p) => p.paletteId !== descriptor.paletteId,
    );
    index.paths.push(entry);
    // (행은 칸 단위로 갈아 끼운다 — 범위를 넓혀 이어 찍을 때 앞서 찍은 칸이 남는다.)
    index.failures = index.failures.filter(
      (f) => f.paletteId !== descriptor.paletteId,
    );
    let stageName = "start";
    const stage = (name) => {
      stageName = name;
      current = `${descriptor.paletteId}/${name}`;
    };
    const fail = async (error, scope = stageName) => {
      const shot = `failures/${descriptor.paletteId}-${scope.replace(/[^\w.-]+/g, "_")}.png`;
      mkdirSync(path.join(outDir, "failures"), { recursive: true });
      const saved = await page
        .screenshot({ path: path.join(outDir, shot) })
        .then(() => shot)
        .catch(() => null);
      index.failures.push({
        paletteId: descriptor.paletteId,
        stage: scope,
        message: String(error?.message ?? error),
        screenshot: saved,
      });
      console.log(
        `  FAIL ${descriptor.paletteId} · ${scope} — ${String(error?.message ?? error).split("\n")[0]}`,
      );
    };
    const primaryProps = new Map();
    try {
      const target = await openWithChart(descriptor, stage);
      if (!env.page) {
        env.page = await page.evaluate(realmEnv);
        env.preview = await target.frame.evaluate(realmEnv);
        env.valid =
          env.page.visibilityState === "visible" &&
          env.preview.visibilityState === "visible";
        writeJson(path.join(outDir, "env.json"), env);
      }
      // 삽입 직후 — 어떤 스타일도 고치지 않은 화면 (선택 · 테마 전환 · 카메라는 Chart 값을 쓰지 않는다).
      stage("insert-judge");
      const insertPanel = await readPanelPreset(page, target.ids.domId);
      let first = null;
      for (const theme of themes) {
        stage(`insert-${theme}`);
        await ensureTheme(page, theme);
        const shot = await shootScreen(target, {
          state: "insert",
          preset: null,
          theme,
          size: "auto",
          panel: insertPanel,
        });
        first ??= shot;
      }
      // 삽입한 값이 이 경로의 생성 props (`createChartInitialProps` + family 표본) 와 같은가.
      const expected = await authoring.completeChartCreationProps(
        authoring.createChartInitialProps(source.chartType, source.paletteId),
      );
      const actual = first.node.props;
      entry.insert = {
        palette: target.palette,
        animation: {
          isAnimationActive: actual.isAnimationActive,
          animationDuration: actual.animationDuration,
          animationEasing: actual.animationEasing,
          animationBegin: actual.animationBegin,
        },
        judged: first.judged,
        panelPresetItems: insertPanel.items,
        panelItemsMatchCode: same(
          insertPanel.items,
          authoring
            .getChartDescriptor(source.chartType)
            .presets.map((p) => p.id),
        ),
        creationMismatch: Object.keys(expected).filter(
          (key) => !same(expected[key], actual[key]),
        ),
        rows: Array.isArray(actual.data) ? actual.data.length : null,
        propsHash: first.propsHash,
      };

      if (withPresets && descriptor.presets.length) {
        for (const theme of themes) {
          stage(`theme-${theme}`);
          await ensureTheme(page, theme);
          for (const preset of descriptor.presets) {
            const scope = `preset-${preset.id}-${theme}`;
            stage(scope);
            try {
              if (presetVia === "panel")
                await applyPresetViaPanel(page, target.ids.domId, preset.id);
              else
                await applyPresetViaCommand(
                  page,
                  authoring,
                  target.ids,
                  descriptor.chartType,
                  preset.id,
                );
              const panel = await readPanelPreset(page, target.ids.domId);
              let last = null;
              for (const size of sizes) {
                stage(`${scope}-${size}`);
                await setSize(page, target.ids, size);
                last = await shootScreen(target, {
                  state: "preset",
                  preset: preset.id,
                  theme,
                  size,
                  panel,
                });
              }
              await setSize(page, target.ids, "auto");
              if (!primaryProps.has(preset.id))
                primaryProps.set(preset.id, last.propsNoData);
              entry.presets.push({
                id: preset.id,
                theme,
                judged: last.judged,
                propsHash: last.propsHash,
              });
            } catch (error) {
              entry.status = "partial";
              await fail(error, scope);
              await page.keyboard.press("Escape").catch(() => {});
              await setSize(page, target.ids, "auto").catch(() => {});
            }
          }
        }
      }

      // 프리셋 적용 경로 대조 — 새 프로젝트에 다시 넣고 다른 경로로 같은 순서를 적용해 props 를 본 실행과 비교.
      if (crossTypes.includes(descriptor.chartType) && descriptor.isTypeRow) {
        const via = presetVia === "panel" ? "command" : "panel";
        const check = {
          paletteId: descriptor.paletteId,
          chartType: descriptor.chartType,
          primaryVia: presetVia,
          via,
          presets: [],
        };
        index.crossCheck = index.crossCheck.filter(
          (c) => c.paletteId !== descriptor.paletteId,
        );
        index.crossCheck.push(check);
        try {
          const again = await openWithChart(descriptor, (name) =>
            stage(`cross-${name}`),
          );
          for (const preset of descriptor.presets) {
            stage(`cross-${preset.id}`);
            if (via === "panel")
              await applyPresetViaPanel(page, again.ids.domId, preset.id);
            else
              await applyPresetViaCommand(
                page,
                authoring,
                again.ids,
                descriptor.chartType,
                preset.id,
              );
            const { data: _data, ...other } = (
              await page.evaluate(readNodeInPage, again.ids)
            ).props;
            const primary = primaryProps.get(preset.id);
            const keys = primary
              ? [...new Set([...Object.keys(primary), ...Object.keys(other)])]
              : [];
            const diff = keys
              .filter((key) => !same(primary[key], other[key]))
              .map((key) => ({
                key,
                primary: primary[key],
                other: other[key],
              }));
            check.presets.push({
              id: preset.id,
              equal: !!primary && diff.length === 0,
              diff: primary ? diff : [{ key: "(본 실행 props 없음)" }],
            });
          }
        } catch (error) {
          check.error = String(error?.message ?? error).split("\n")[0];
          await fail(error, `cross-check`);
        }
      }
    } catch (error) {
      entry.status = "failed";
      entry.error = String(error?.message ?? error).split("\n")[0];
      await fail(error);
    }
    entry.durationMs = Date.now() - startedAt;
    run.paths.push(descriptor.paletteId);
    saveIndex();
    const own = index.rows.filter((r) => r.paletteId === descriptor.paletteId);
    console.log(
      `${entry.status === "ok" ? "ok  " : entry.status} ${descriptor.paletteId.padEnd(22)} ${String(own.length).padStart(3)}칸 · 미검증 ${own.filter((r) => r.status !== "ok").length} · ${(entry.durationMs / 1000).toFixed(1)}s`,
    );
  }

  let exitCode = 0;
  try {
    console.log(
      `ADR-352 chart sweep — arm ${arm} · ${baseUrl} (head ${servedHead ?? "?"}) · 삽입 경로 ${selected.length}/${den.insertPaths} · 프리셋 ${withPresets ? "on" : "off"} (${presetVia}) · 테마 ${themes.join(",")} · 크기 ${sizes.join(",")}`,
    );
    for (const descriptor of selected) {
      if (args.resume && complete(descriptor)) {
        console.log(`skip ${descriptor.paletteId} (이미 다 찍힘)`);
        continue;
      }
      await sweepPath(descriptor);
    }
  } finally {
    run.finishedAt = new Date().toISOString();
    run.errors = errors.length;
    saveIndex();
    if (env.page) {
      env.finishedAt = run.finishedAt;
      env.errorsTotal = errors.length;
      writeJson(path.join(outDir, "env.json"), env);
    }
    // 이어 찍은 실행의 오류는 앞 실행의 것 뒤에 붙인다 (실행마다 `run` = 시작 시각).
    const errorsFile = path.join(outDir, "errors.json");
    const earlier =
      previous && existsSync(errorsFile)
        ? JSON.parse(readFileSync(errorsFile, "utf8"))
        : [];
    writeJson(errorsFile, [
      ...earlier,
      ...errors.map((error) => ({ run: run.startedAt, ...error })),
    ]);
    await browser.close();
    if (server) await server.close();
  }

  writeFileSync(
    path.join(outDir, "README.md"),
    readme({ arm, env, plan: index.plan, runs: index.runs }),
  );
  if (!args["no-report"]) {
    const report = await writeReport({ outDir, authoring: loaded });
    const c = report.counts;
    console.log(
      `삽입 경로 ${c.pathsDone}/${den.insertPaths} · 유형 ${c.typesDone}/${den.types} · 프리셋 ② ${c.presetsG2}/${den.presets} · ③ ${c.presetsG3}/${den.presets} · ④ ${c.presetsG4}/${den.presets} · 캡처 ${c.files}`,
    );
    if (report.failing.length) {
      exitCode = 1;
      console.log(
        `누락 · 파일 없음 · 미검증 ${report.failing.length}칸 — ${path.join(outDir, "summary.md")}`,
      );
    }
  }
  if (env.valid === false) {
    exitCode = 1;
    console.log(
      "document.visibilityState 가 visible 이 아니었다 — 이 결과는 무효다",
    );
  }
  console.log(`out: ${outDir}`);
  process.exit(exitCode);
}

function readme({ arm, env, plan, runs }) {
  return `# ADR-352 Chart 제품 화면 — arm \`${arm}\`

\`apps/builder/scripts/adr352-chart-visual-sweep.mjs\` 가 만든 폴더다. 같은 하니스를 다른 빌드에 돌린 폴더와 나란히 놓고 본다.

- 서빙: ${env.served.mode === "dist" ? `정적 dist \`${env.served.distDir}\` (head \`${env.served.head}\`, dirty ${(env.served.build?.dirtyFiles ?? []).length})` : `\`${env.served.baseUrl}\``}
- 찍은 범위 (실행을 이어 붙인 합): 테마 ${plan.themes.join(", ")} · 크기 ${plan.sizes.join(", ")} · 프리셋 ${plan.presets ? "켬" : "끔"}
- 실행 ${runs.length}회 (같은 폴더에 이어 찍으면 그 삽입 경로의 칸만 갈아 끼운다):
${runs.map((r) => `  - ${r.startedAt} → ${r.finishedAt} · 삽입 경로 ${r.paths.length}개 · 오류 ${r.errors ?? 0} · head \`${r.servedHead ?? "?"}\` · \`${r.argv.join(" ")}\``).join("\n")}

## 파일

| 파일 | 내용 |
| --- | --- |
| \`index.html\` | 유형별로 Canvas · Preview 를 나란히 (삽입 직후 · 프리셋 × 크기 × 테마) |
| \`summary.md\` | 분모별 집계 · 누락 · 미검증 · 프리셋 재판별 · 진입 애니메이션 표 |
| \`index.json\` | 캡처 한 장마다 한 행 (arm · 삽입 경로 · 유형 · 프리셋 · 테마 · 크기 · 소비자 · 파일 · 측정 · 오류) |
| \`env.json\` | 서빙한 빌드 head · Chromium 판 · viewport · DPR · locale · timezone · 동작 줄이기 · visibilityState · 폰트 |
| \`errors.json\` | 실행 중 pageerror · console error 전부 (어느 화면에서 났는지) |
| \`shots/<삽입 경로>/<insert \\| preset-<id>>/<테마>-<크기>-<canvas \\| preview>.png\` | 캡처 (Chart 상자 + 바깥 ${plan.margin}px) |
| \`shots/…/<테마>-<크기>.json\` | 그 화면의 측정 (노드 props · 프리셋 판정 · Preview 상자와 글자 · Canvas 상자 · 안정 확인 · 오류) |
| \`failures/\` | 화면을 만들지 못한 단계의 전체 화면 |

## 화면을 만든 경로

| 무엇 | 경로 |
| --- | --- |
| 삽입 | 삽입 경로마다 새 프로젝트 (문서 로드) → Components 패널 검색 → 이름이 같은 항목 클릭. 제품의 \`CatalogComponentsPanel.handleAddElement\` 가 family 종류의 표본을 받은 뒤 삽입 명령을 실행한다 |
| 프리셋 (\`${plan.presetVia}\`) | ${plan.presetVia === "panel" ? "Design 패널 → Chart type 칸의 프리셋 메뉴 → 항목 클릭. 제품 경로: `ChartAuthoringControls` `onAction` → `chartPresetPatch(preset, props)` → `CatalogPropertiesPanel` `handlePatch` (funnel 은 `pinFunnelOrientation`) → `catalogPropertiesPatchCommand` → `setFields`" : "`chartPresetPatch(preset, props)` (+ `pinFunnelOrientation`) 의 결과를 `setFields` 로 — 지금 값과 같은 키는 건너뛰고 undefined 는 remove (패널의 `catalogSemanticPatchCommand` 와 같은 규칙)"} |
| 프리셋 판정 | \`source\` = 분모와 같은 코드의 \`getChartPresetId\` 를 노드의 해석된 props 에 적용 · \`panel\` = 서빙한 빌드의 프리셋 메뉴가 ✓ 로 표시한 항목 |
| 크기 | workspace 명령 \`setFields\` 의 \`sizing\` (width · height). auto 는 그 쓰기를 지운다 |
| 테마 | Themes 패널 (⌥4) 의 다크 모드 버튼 — 문서의 활성 테마 \`darkMode\` |
| 캡처 | Compare mode 에서 splitter 를 Home (Canvas) · End (Preview) 로. 카메라 배율 1, Chart 상자 왼쪽 위 = 화면 (${ORIGIN.x}, ${ORIGIN.y}) |

삽입 직후 화면은 Chart 의 어떤 값도 쓰지 않은 상태다 (선택 · 테마 전환 · 카메라 이동만 했다). 프리셋 화면은 light pass 에서 프리셋을 순서대로 적용하며 크기를 바꿔 찍고, dark pass 에서 같은 순서로 다시 적용한다.

## 안정 판정 (상태로)

1. Builder 가 Preview 로 보낸 revision = 문서 revision (\`CatalogPreviewChannel.sentRevision\`)
2. iframe 자기 메시지 왕복 + 두 프레임 (앞서 받은 메시지를 처리한 뒤)
3. Chart 루트 \`data-chart-status="ready"\` · 「Loading」 글자 없음 · svg 있음 (family 지연 로드 끝)
4. 진행 중 요청 0
5. 같은 clip 의 연속 두 캡처가 바이트까지 같음 (최대 ${STABLE_TRIES} 장)

하나라도 안 되면 그 행은 \`status: "unverified"\` (미검증) 다. 진입 애니메이션은 \`prefers-reduced-motion: reduce\` 로 끝 상태다.
`;
}

main().catch((error) => {
  console.error(error?.stack ?? String(error));
  process.exit(2);
});
