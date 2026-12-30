#!/usr/bin/env node
// adr212-p7-a11y-live.mjs — ADR-212 Phase 7 (a11y 검수 + closure) 통합 live:
//   리서치 §4-5 전 표면을 한 번에 axe critical 0 로 확인하고, 키보드만 시나리오 5 를 exercise 한다.
//   표면: Data 목록 · 격자 편집기 · 필드 설정 (열 머리글의 popover) · API 편집기 · 상태 live region —
//   ADR-288 뒤로 모두 Data 패널 하나 안이다. 시드는 문서 명령 (`setDataEntries`) — ADR-248 뒤로 IDB 에
//   표 · API store 가 없다. 화면 이름은 en-US (`railButton` 과 같은 전제).
//   Phase 2·3 하니스가 격자·필드 패널 axe 를 이미 봤지만, Phase 7 은 전 표면 한 판을 요구한다
//   (완료 기준 = 실제 builder 에서 1회 exercise). native dialog 0 · page error 0 도 재확인.
// 사용: node apps/builder/scripts/adr212-p7-a11y-live.mjs [--headless]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState, waitReady } from "./perf-baseline.mjs";
import { railButton } from "./railButton.mjs";

const require = createRequire(import.meta.url);
const BASE_URL = process.env.BUILDER_URL ?? "http://localhost:5173";
const STORAGE_STATE = resolve("apps/builder/scripts/.auth-session.json");
const OUT_DIR = process.env.ADR212_OUT ?? "/private/tmp/adr212-p7";
const headless = process.argv.includes("--headless");
const log = (...a) => console.log("[ADR-212 p7 a11y]", ...a);
const findings = [];
const record = (name, pass, detail) => {
  findings.push({ name, pass, detail });
  log(`${pass ? "PASS" : "FAIL"} — ${name} :: ${detail}`);
};

async function setPanel(page, panelId, open) {
  const button = railButton(page, panelId);
  if (((await button.getAttribute("aria-pressed")) === "true") !== open) {
    await button.click();
    await page.waitForTimeout(900);
  }
}

/** Puts data entries (a table · an API) into the document, as one command. */
async function putDataEntries(page, entries) {
  await page.evaluate((entries) => {
    const harness = window.__COMPOSITION_CATALOG__;
    harness.workspace.execute(
      harness.commands.setDataEntries({ label: "data", puts: entries }),
    );
  }, entries);
}

/** axe critical 위반을 셀렉터 노드에 대해 센다. 노드 없으면 null. */
async function axeCritical(page, selector) {
  return page.evaluate(async (sel) => {
    const node = document.querySelector(sel);
    if (!node) return null;
    const results = await window.axe.run(node, { resultTypes: ["violations"] });
    return results.violations
      .filter((v) => v.impact === "critical")
      .map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.html.slice(0, 120)),
      }));
  }, selector);
}

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch({ headless });
const context = await browser.newContext({
  storageState: loadStorageState(STORAGE_STATE, new URL(BASE_URL).origin),
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
let dialogs = 0;
page.on("dialog", (d) => {
  dialogs += 1;
  d.dismiss().catch(() => {});
});

try {
  await page.goto(`${BASE_URL}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(`adr212-p7-${Date.now()}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\/[^/?]+$/, { timeout: 90_000 });
  await waitReady(page);
  const projectId = page.url().split("/builder/")[1];
  log("project", projectId);

  await putDataEntries(page, [
    {
      kind: "collection",
      id: "data:collection:users",
      name: "Users",
      schema: [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string" },
        { id: "f-age", key: "age", type: "number" },
      ],
      mockData: [
        { id: "u1", name: "Ann", age: 30 },
        { id: "u2", name: "Bob", age: 22 },
      ],
      useMockData: true,
    },
    {
      kind: "apiServer",
      id: "data:apiServer:api",
      name: "api",
      key: "api",
      baseUrl: "https://api.example.com",
      credentials: "same-origin",
    },
    {
      kind: "endpoint",
      id: "data:endpoint:getUsers",
      name: "getUsers",
      method: "GET",
      serverId: "data:apiServer:api",
      path: "/users",
      headers: [],
      queryParams: [],
      bodyType: "none",
      bodyTemplate: "",
      responseMapping: { dataPath: "data" },
      executionMode: "client",
    },
  ]);

  // axe 주입 (한 번)
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });

  // ── 표면 1: Data 목록 패널 ──
  await setPanel(page, "datatable", true);
  const panel = page.locator(".datatable-panel");
  await panel.waitFor({ timeout: 15_000 });
  await page.waitForTimeout(500);
  {
    const c = await axeCritical(page, ".datatable-panel");
    record("Data 목록 패널 axe critical 0", c?.length === 0, JSON.stringify(c));
  }

  // 키보드 시나리오 S1: 목록 항목을 키보드로 열기 (Tab 도달 + Enter)
  const usersRow = panel
    .locator('.datatable-tree [role="row"]')
    .filter({ hasText: "Users" });
  await usersRow.waitFor({ timeout: 15_000 });
  await usersRow.focus();
  const rowFocused = await usersRow.evaluate(
    (el) =>
      el === document.activeElement || el.contains(document.activeElement),
  );
  await page.keyboard.press("Enter");
  const editor = page.locator('[data-panel-id="datatable"]');
  const grid = editor.locator(".datagrid-table");
  await grid.waitFor({ timeout: 15_000 });
  record(
    "S1 목록 항목 키보드 열기 (focus + Enter → 격자)",
    rowFocused && (await grid.isVisible()),
    `rowFocused=${rowFocused}`,
  );

  // ── 표면 2: 격자 편집기 ──
  {
    const c = await axeCritical(page, '[data-panel-id="datatable"]');
    record("격자 편집기 axe critical 0", c?.length === 0, JSON.stringify(c));
  }

  // S2: 격자 단일 tab stop (role=grid 컨테이너 tabindex + Arrow 이동)
  const gridTabStops = await editor.evaluate((el) => {
    // 격자 안에서 Tab 순회 대상(tabindex>=0 또는 자연 포커스 가능)이 RAC grid 규약대로
    // 소수(격자 자체 1 + 툴바)인지 — 셀 수만큼 폭증하지 않는지
    const grid = el.querySelector(".datagrid-table");
    if (!grid) return { gridTabIndex: null, cellInputs: 0 };
    // 선택 컬럼의 RAC Checkbox(slot="selection", 자체 접근 이름 있음)는 제외 —
    // "셀 수만큼 텍스트 input" 안티패턴만 센다 (비편집 시 0 기대).
    const cellInputs = grid.querySelectorAll(
      '[role="gridcell"] input:not([type="checkbox"]), [role="rowheader"] input:not([type="checkbox"])',
    ).length;
    return {
      gridTabIndex: grid.getAttribute("tabindex"),
      cellInputs,
    };
  });
  record(
    "S2 격자 단일 tab stop (비편집 시 상시 셀 input 0)",
    gridTabStops.cellInputs === 0,
    JSON.stringify(gridTabStops),
  );

  // S2b: Arrow 로 셀 이동 → Enter/타이핑 편집 진입 (값 셀에서 — 행의 첫 칸은 선택 · 행 열기다)
  await grid.locator('[role="gridcell"]', { hasText: "Ann" }).click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const editing = await editor.evaluate(
    () => !!document.querySelector(".datagrid-table input.datagrid-cell-input"),
  );
  await page.keyboard.press("Escape");
  record("S2b Arrow 이동 + Enter 편집 진입", editing, `editing=${editing}`);

  // ── 표면 3: 필드 설정 (열 머리글 → popover) ──
  await editor
    .locator(".datagrid-column-label", { hasText: "name" })
    .first()
    .click();
  const fieldDialog = page.locator(".datatable-field-dialog");
  await fieldDialog.waitFor({ timeout: 10_000 });
  {
    const c = await axeCritical(page, ".datatable-field-dialog");
    record(
      "S3 필드 설정 열림 + axe critical 0",
      c?.length === 0,
      JSON.stringify(c),
    );
  }
  await page.keyboard.press("Escape");
  await fieldDialog.waitFor({ state: "detached", timeout: 10_000 });

  // ── 표면 4: API 편집기 ──
  await panel.getByRole("tab", { name: "APIs" }).click();
  await page.waitForTimeout(500);
  await panel
    .locator('[role="row"]')
    .filter({ hasText: "getUsers" })
    .first()
    .click();
  await editor.locator(".datatable-api-editor").waitFor({ timeout: 15_000 });
  await page.waitForTimeout(600);
  {
    const c = await axeCritical(page, '[data-panel-id="datatable"]');
    record("API 편집기 axe critical 0", c?.length === 0, JSON.stringify(c));
  }
  // Method/URL aria-label i18n 반영 (하드코딩 제거 확인)
  const apiNames = await editor.evaluate(() => {
    // Method 는 RAC Select(CompactSelect) — aria-label 이 래퍼가 아니라 내부 접근 컨트롤
    // (hidden <select> / trigger)에 실린다. 래퍼 하위 어디든 aria-label 이 있으면 라벨됨.
    const mWrap = document.querySelector(".datatable-api-method");
    const method =
      mWrap?.getAttribute("aria-label") ??
      mWrap?.querySelector("[aria-label]")?.getAttribute("aria-label") ??
      "";
    const u = document.querySelector(".datatable-api-url");
    return { method, url: u?.getAttribute("aria-label") ?? "" };
  });
  record(
    "API 요청바 Method/URL 접근 가능한 이름 존재",
    apiNames.method.length > 0 && apiNames.url.length > 0,
    JSON.stringify(apiNames),
  );

  // Auth 탭 exercise — secret 입력들이 렌더되는 표면 (빈 endpoint 로는 안 그려짐).
  // fieldset+legend 만으로 라벨하던 결함(개별 input aria-label 없음)을 live 로 확인.
  const authTab = editor.getByRole("tab", { name: /Auth|인증/ }).first();
  await authTab.click();
  await page.waitForTimeout(400);
  // 인증 타입 Select 열고 API Key 선택 → keyName/secretName/value 3 input 모두 렌더
  await editor
    .locator('button[aria-haspopup="listbox"][aria-label="Auth"]')
    .click();
  await page.waitForTimeout(300);
  await page
    .locator('.react-aria-ListBoxItem, [role="option"]', {
      hasText: /API Key/i,
    })
    .first()
    .click();
  await page.waitForTimeout(400);
  const authInputs = await editor.evaluate(() => {
    const inputs = [
      ...document.querySelectorAll(
        '.datatable-api-tabs [role="tabpanel"] input',
      ),
    ].filter((i) => i.type !== "checkbox" && i.type !== "radio");
    return {
      total: inputs.length,
      unlabeled: inputs.filter((i) => !i.getAttribute("aria-label")).length,
    };
  });
  {
    const c = await axeCritical(page, '[data-panel-id="datatable"]');
    record(
      "Auth 탭 secret input 전부 접근 이름 + axe critical 0",
      authInputs.total > 0 && authInputs.unlabeled === 0 && c?.length === 0,
      `${JSON.stringify(authInputs)} axe=${JSON.stringify(c)}`,
    );
  }

  // ── 표면 5: 상태 live region (role=status) ──
  const statusRegion = await page.evaluate(() => {
    const el = document.querySelector(".datatable-status");
    return el
      ? {
          role: el.getAttribute("role"),
          live: el.getAttribute("aria-live"),
          hasLabel: !!el.getAttribute("aria-label"),
        }
      : null;
  });
  record(
    "상태 live region role=status + aria-live=polite",
    statusRegion?.role === "status" && statusRegion?.live === "polite",
    JSON.stringify(statusRegion),
  );

  record(
    "native dialog 0 (prompt/confirm/alert 없음)",
    dialogs === 0,
    String(dialogs),
  );
  record("page error 0", errors.length === 0, errors.join(" | "));

  const passed = findings.filter((f) => f.pass).length;
  log(`${passed}/${findings.length} PASS`);
  await page.screenshot({ path: `${OUT_DIR}/p7.png` });
  if (passed !== findings.length) process.exitCode = 1;
} catch (e) {
  log("FAIL — harness ::", e.message);
  await page.screenshot({ path: `${OUT_DIR}/p7-error.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
