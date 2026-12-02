#!/usr/bin/env node
// ADR-327 Phase 4 live (headless Chrome) — 범례 토글 · 시리즈 숨김 · 강조 Do 가 실제 Builder → Publish 에서 돈다.
//   Users (6 행: name User 1..6 · type A A B B C C · score 10..60) 하나에 묶은 노드들.
//   1. 범례 토글 (bar, color = type): 범례 「B」 를 마우스로 누르면 막대 6 → 4, 눌림 false, When 「숨긴 시리즈가 바뀔 때」
//      가 hid = !event.keys 를 쓴다 (Text). 다시 누르면 6.
//   2. Do 시리즈 숨기기 · 보이기 · 모두 보이기 (Button 셋 → 두 번째 bar Chart).
//   3. Do 강조 (max) · 강조 지우기 — 그림이 바뀌고 처음으로 돌아온다.
//   4. pie (범주 범례) — 「A」 를 누르면 조각 3 → 2.
//   5. family (marimekko) — 토글이 범례 글자 자리에 있고, 첫 항목을 누르면 그림 칸이 준다, 다시 누르면 처음 그림.
//   9. skyline (앞 블록 없음) — 모두 숨기면 「No data」 + 흐린 범례 · 토글이 남아 하나를 다시 켠다.
//   8. Interactions 패널 — 「시리즈 숨기기」 값 칸: 범례 있는 대상 = 범례 항목 선택지 (B 고름 → 값), 범례 없는 sonar = 글자 칸.
//   6. HC1 — legendToggle 이 꺼진 Chart 는 토글이 없다 (그 Chart 의 패널 기본값 [B] 로 막대 4).
//   7. builder — 「숨긴 시리즈」 칸 (Design 패널) 이 범례 항목을 선택지로 내고 고른 B 를 defaultHiddenSeries 로 쓴다.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p4-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p4-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: true, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 1000 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr327 p4 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const setup = await page.evaluate(async () => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    const loaded = (pattern, fallback) =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((entry) => pattern.test(new URL(entry).pathname))
        .at(-1) ?? fallback;
    const ix = await import(
      loaded(
        /catalogRuntime\/interactions\.ts$/,
        "/src/builder/catalogRuntime/interactions.ts",
      )
    );
    const set = (value) => ({ kind: "set", value });
    const schema = [
      { id: "f-id", key: "id", type: "string" },
      { id: "f-name", key: "name", type: "string", label: "Name" },
      { id: "f-type", key: "type", type: "string", label: "Type" },
      { id: "f-score", key: "score", type: "number", label: "Score" },
    ];
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:users",
            name: "Users",
            schema,
            mockData: ["A", "A", "B", "B", "C", "C"].map((type, i) => ({
              id: `u${i + 1}`,
              name: `User ${i + 1}`,
              type,
              score: (i + 1) * 10,
            })),
            useMockData: true,
          },
        ],
      }),
    );
    const graph = () => ws.runtime.graph;
    const pageId = graph().getEntry(graph().projectId).pageIds[0];
    const body = graph().getEntry(pageId).children[0];
    const insert = (id, type) =>
      ws.execute(
        c.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: palette.catalogPaletteDefinitionId(
                graph().library,
                type,
              ),
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    const bind = (id) =>
      ws.execute(
        binding.catalogBindingCommand(
          [{ kind: "node", id }],
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          }),
        ),
      );
    const props = (id, values) =>
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          props: Object.fromEntries(
            Object.entries(values).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
    const rule = (ownerId, trigger, action) => {
      const owner = { ownerId };
      ws.execute(
        ix.catalogInteractionsCommand(
          owner,
          [ix.catalogNewInteraction(owner, trigger, action, ws.newId)],
          "Rules",
        ),
      );
    };
    const B = JSON.stringify(["group", "B"]);
    const BAR = {
      chartType: "bar",
      dimension: "name",
      metric: "score",
      color: "type",
      legendToggle: true,
    };
    // 1. 토글 + When.
    const hid = "project:stateVariable:hid";
    ws.execute(
      c.addRecord({
        entry: {
          kind: "stateVariable",
          id: hid,
          ownerId: pageId,
          name: "hid",
          valueType: "string",
          defaultValue: "",
        },
      }),
    );
    insert("project:node:p4-toggle", "Chart");
    bind("project:node:p4-toggle");
    props("project:node:p4-toggle", BAR);
    rule("project:node:p4-toggle", "onHiddenSeriesChange", {
      opcode: "setState",
      variableId: hid,
      op: "set",
      value: "!event.keys",
    });
    insert("project:node:p4-hid-text", "Text");
    props("project:node:p4-hid-text", { children: "hid={{ hid }}" });
    // 2. Do 숨기기 · 보이기 · 모두 보이기.
    insert("project:node:p4-do", "Chart");
    bind("project:node:p4-do");
    props("project:node:p4-do", BAR);
    for (const [id, label, capabilityId, value] of [
      ["project:node:p4-hide", "Hide B", "hideSeries", B],
      ["project:node:p4-show", "Show B", "showSeries", B],
      ["project:node:p4-all", "Show all", "showAllSeries", undefined],
    ]) {
      insert(id, "Button");
      props(id, { label });
      rule(id, "onPress", {
        opcode: "capability",
        target: { nodeId: "project:node:p4-do" },
        capabilityId,
        ...(value !== undefined ? { value } : {}),
      });
    }
    // 3. 강조.
    insert("project:node:p4-hl", "Chart");
    bind("project:node:p4-hl");
    props("project:node:p4-hl", {
      chartType: "bar",
      dimension: "name",
      metric: "score",
      color: "",
    });
    for (const [id, label, capabilityId, value] of [
      ["project:node:p4-mark", "Mark max", "highlightItem", "max"],
      ["project:node:p4-clear", "Clear mark", "clearHighlight", undefined],
    ]) {
      insert(id, "Button");
      props(id, { label });
      rule(id, "onPress", {
        opcode: "capability",
        target: { nodeId: "project:node:p4-hl" },
        capabilityId,
        ...(value !== undefined ? { value } : {}),
      });
    }
    // 4. pie.
    insert("project:node:p4-pie", "Chart");
    bind("project:node:p4-pie");
    props("project:node:p4-pie", {
      chartType: "pie",
      dimension: "type",
      metric: "score",
      color: "",
      legendToggle: true,
    });
    // 5. family.
    insert("project:node:p4-family", "Chart");
    bind("project:node:p4-family");
    props("project:node:p4-family", {
      chartType: "marimekko",
      dimension: "type",
      metric: "score",
      color: "name",
      legendToggle: true,
    });
    // 8. Interactions 패널 — 값 없는 「시리즈 숨기기」 규칙 둘 (범례 있는 bar · 범례 없는 sonar).
    insert("project:node:p4-panel-btn", "Button");
    props("project:node:p4-panel-btn", { label: "Panel hide" });
    rule("project:node:p4-panel-btn", "onPress", {
      opcode: "capability",
      target: { nodeId: "project:node:p4-toggle" },
      capabilityId: "hideSeries",
    });
    insert("project:node:p4-sonar", "Chart");
    bind("project:node:p4-sonar");
    props("project:node:p4-sonar", {
      chartType: "sonar",
      dimension: "name",
      metric: "score",
      color: "type",
    });
    insert("project:node:p4-sonar-btn", "Button");
    props("project:node:p4-sonar-btn", { label: "Sonar hide" });
    rule("project:node:p4-sonar-btn", "onPress", {
      opcode: "capability",
      target: { nodeId: "project:node:p4-sonar" },
      capabilityId: "hideSeries",
    });
    // 6. HC1.
    insert("project:node:p4-plain", "Chart");
    bind("project:node:p4-plain");
    props("project:node:p4-plain", { ...BAR, legendToggle: false });
    // 9. skyline (앞 블록 없음) — 값 열을 모두 숨겨도 범례 토글이 남는다 (Codex 종료 판독).
    insert("project:node:p4-skyline", "Chart");
    bind("project:node:p4-skyline");
    props("project:node:p4-skyline", {
      chartType: "skyline",
      dimension: "name",
      metric: "score",
      color: "type",
      legendToggle: true,
    });
    const stored = graph().getEntry("project:node:p4-toggle").props;
    // 7. Design 패널 — 토글을 끈 Chart (HC1) 를 고르고 「숨긴 시리즈」 칸에서 B 를 고른다.
    const recordId = [...ws.root.domInputs.values()].find(
      (r) => r.sourceId === "project:node:p4-plain",
    )?.id;
    ws.selectRecords(recordId ? [recordId] : []);
    return { legendToggleStored: stored.legendToggle?.value, recordId };
  });
  await page.waitForTimeout(2500);
  // Design 패널을 열고 「Behavior」 구획을 편다 (닫힌 구획은 내용을 그리지 않는다).
  const rail = await page.evaluate(() =>
    [...document.querySelectorAll(".panel-toggle-rail button")].map((b) => [
      b.getAttribute("aria-label"),
      b.getAttribute("aria-pressed"),
    ]),
  );
  const design = rail.find(([label]) =>
    /^(design|properties|디자인|속성)$/i.test(label ?? ""),
  );
  if (design && design[1] === "false")
    await page
      .locator(`.panel-toggle-rail button[aria-label="${design[0]}"]`)
      .first()
      .click();
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('button[aria-expanded="false"]'))
      if (/^(Behavior|동작)$/.test(b.textContent.trim())) b.click();
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/0-builder.png` });
  // Design 패널의 「숨긴 시리즈」 칸 — 범례 항목 A · B · C.
  const panel = await page.evaluate(() => {
    const field = [...document.querySelectorAll("[data-selection-keys]")].find(
      (el) =>
        /Hidden series|숨긴 시리즈/.test(
          el.querySelector("legend")?.textContent ?? "",
        ),
    );
    return { found: Boolean(field), text: field?.textContent ?? null };
  });
  let options = [];
  if (panel.found) {
    const trigger = page
      .locator("[data-selection-keys]")
      .filter({ hasText: /Hidden series|숨긴 시리즈/ })
      .locator("button")
      .first();
    await trigger.click();
    await page.waitForTimeout(500);
    options = await page.evaluate(() =>
      [...document.querySelectorAll('[role="option"]')].map((o) =>
        o.textContent.trim(),
      ),
    );
    await page.getByRole("option", { name: "B", exact: true }).click();
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
  }
  const written = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "project:node:p4-plain",
      ).props.defaultHiddenSeries?.value ?? null,
  );
  await page.screenshot({ path: `${OUT}/0-builder-field.png` });
  record(
    "7. builder — legendToggle stored · Hidden series field lists A · B · C",
    setup.legendToggleStored === true &&
      panel.found &&
      ["A", "B", "C"].every((name) => options.includes(name)) &&
      JSON.stringify(written) === JSON.stringify([JSON.stringify(["group", "B"])]),
    { setup, rail, panel, options, written },
  );

  // 8. Interactions 패널 — 규칙의 값 칸: bar 대상 = 범례 항목 선택지 A · B · C (B 고름 → 값), sonar 대상 = 글자 칸.
  const selectNode = (source) =>
    page.evaluate((source) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const id = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === source,
      )?.id;
      ws.selectRecords(id ? [id] : []);
    }, source);
  await page
    .locator('.panel-toggle-rail button[aria-label="Interactions"]')
    .first()
    .click();
  await page.waitForTimeout(800);
  await selectNode("project:node:p4-panel-btn");
  await page.waitForTimeout(1200);
  const events = page.locator('.panel-wrapper[data-panel="events"]');
  const openRule = async () => {
    const row = events.locator('[aria-expanded="false"]').filter({ hasText: /Hide series/ }).first();
    if (await row.count()) await row.click();
    await page.waitForTimeout(700);
  };
  await openRule();
  await page.screenshot({ path: `${OUT}/8-interactions.png` });
  const seriesField = () =>
    events.locator("fieldset").filter({ has: page.locator("legend", { hasText: /^Series$/ }) }).first();
  let barOptions = [];
  let barValue = null;
  if (await seriesField().count()) {
    await seriesField().locator("button").first().click();
    await page.waitForTimeout(500);
    barOptions = await page.evaluate(() =>
      [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim()),
    );
    await page.getByRole("option", { name: "B", exact: true }).click();
    await page.waitForTimeout(800);
    barValue = await page.evaluate(() => {
      const g = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
      const p = g.getEntry(g.projectId);
      return (p.interactionIds ?? [])
        .map((id) => g.getEntry(id))
        .find((r) => r?.ownerId === "project:node:p4-panel-btn")?.actions?.[0]?.value ?? null;
    });
  }
  await selectNode("project:node:p4-sonar-btn");
  await page.waitForTimeout(1200);
  await openRule();
  const sonarField = await page.evaluate(() => {
    const root = document.querySelector('.panel-wrapper[data-panel="events"]');
    const fs = [...(root?.querySelectorAll("fieldset") ?? [])].find(
      (f) => f.querySelector("legend")?.textContent.trim() === "Series",
    );
    return fs
      ? { input: Boolean(fs.querySelector("input")), select: Boolean(fs.querySelector('button[aria-haspopup="listbox"]')) }
      : null;
  });
  await page.screenshot({ path: `${OUT}/8-interactions-sonar.png` });
  record(
    "8. Interactions — Hide series value: bar target lists A · B · C (B stored); sonar target is a text field",
    ["A", "B", "C"].every((n) => barOptions.includes(n)) &&
      barValue === JSON.stringify(["group", "B"]) &&
      sonarField?.input === true &&
      sonarField?.select === false,
    { barOptions, barValue, sonarField },
  );
  const panelDump = await page.evaluate(() => {
    const root = document.querySelector('.panel-wrapper[data-panel="events"], .panel-wrapper[data-panel="interactions"]');
    return {
      panel: root?.getAttribute("data-panel") ?? null,
      fieldsets: [...(root?.querySelectorAll("fieldset legend") ?? [])].map(
        (l) => l.textContent.trim(),
      ),
      expanders: [...(root?.querySelectorAll('[aria-expanded="false"]') ?? [])]
        .map((b) => b.textContent.trim())
        .slice(0, 12),
    };
  });
  writeFileSync(`${OUT}/8-dump.json`, JSON.stringify(panelDump, null, 2));

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () => document.querySelectorAll(".react-aria-Chart svg").length >= 6,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const chart = (i) => pub.locator(".react-aria-Chart").nth(i);
  const INDEX = { toggle: 0, doChart: 1, hl: 2, pie: 3, family: 4, sonar: 5, plain: 6, skyline: 7 };
  const bars = (i) =>
    chart(i).evaluate(
      (el) =>
        [
          ...el.querySelectorAll(
            ".recharts-bar-rectangle path, .recharts-bar-rectangle rect",
          ),
        ].filter((m) => m.getBBox().height > 0).length,
    );
  const toggles = (i) =>
    chart(i).evaluate((el) =>
      [...el.querySelectorAll("[data-chart-legend-toggle]")].map((b) => [
        b.getAttribute("aria-label"),
        b.getAttribute("aria-pressed"),
      ]),
    );
  const pressToggle = (i, name) =>
    chart(i)
      .locator(`[data-chart-legend-toggle][aria-label="${name}"]`)
      .click();
  const hidText = () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("*")]
          .map((el) => el.childNodes)
          .flatMap((nodes) => [...nodes])
          .filter((n) => n.nodeType === 3 && /hid=/.test(n.textContent))
          .map((n) => n.textContent)[0] ?? null,
    );

  // 1. 토글 — 버튼이 범례 글자 위에 있다 (자리) · 누르면 숨김 · When.
  const placement = await chart(INDEX.toggle).evaluate((el) => {
    const button = el.querySelector(
      '[data-chart-legend-toggle][aria-label="B"]',
    );
    const text = [...el.querySelectorAll("svg text")].find(
      (t) => t.textContent === "B",
    );
    if (!button || !text) return null;
    const a = button.getBoundingClientRect();
    const b = text.getBoundingClientRect();
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    return {
      inside: cx >= a.left && cx <= a.right && cy >= a.top && cy <= a.bottom,
    };
  });
  const before1 = { bars: await bars(INDEX.toggle), t: await toggles(INDEX.toggle) };
  await pressToggle(INDEX.toggle, "B");
  await pub.waitForTimeout(800);
  const after1 = {
    bars: await bars(INDEX.toggle),
    t: await toggles(INDEX.toggle),
    hid: await hidText(),
  };
  await pub.screenshot({ path: `${OUT}/1-toggle.png`, fullPage: true });
  await pressToggle(INDEX.toggle, "B");
  await pub.waitForTimeout(800);
  const back1 = { bars: await bars(INDEX.toggle), hid: await hidText() };
  record(
    "1. legend toggle (mouse) — B hides 2 of 6 bars, pressed false, When writes hid; again shows",
    placement?.inside === true &&
      before1.bars === 6 &&
      after1.bars === 4 &&
      JSON.stringify(after1.t) ===
        JSON.stringify([
          ["A", "true"],
          ["B", "false"],
          ["C", "true"],
        ]) &&
      /group.*B/.test(after1.hid ?? "") &&
      back1.bars === 6,
    { placement, before1, after1, back1 },
  );

  // 2. Do.
  const press = async (name) => {
    await pub.getByRole("button", { name, exact: true }).click();
    await pub.waitForTimeout(700);
  };
  await press("Hide B");
  const hide2 = { bars: await bars(INDEX.doChart), t: await toggles(INDEX.doChart) };
  await press("Show B");
  const show2 = await bars(INDEX.doChart);
  await pressToggle(INDEX.doChart, "A");
  await press("Hide B");
  const both2 = await bars(INDEX.doChart);
  await press("Show all");
  const all2 = { bars: await bars(INDEX.doChart), t: await toggles(INDEX.doChart) };
  record(
    "2. Do hide · show · show all (with a toggle-hidden A)",
    hide2.bars === 4 &&
      hide2.t[1]?.[1] === "false" &&
      show2 === 6 &&
      both2 === 2 &&
      all2.bars === 6 &&
      all2.t.every(([, pressed]) => pressed === "true"),
    { hide2, show2, both2, all2 },
  );

  // 3. 강조.
  const drawing = () =>
    chart(INDEX.hl).evaluate((el) =>
      el.querySelector("svg").innerHTML.replace(/_r_[0-9a-z]+_/g, "_r_"),
    );
  const hl0 = await drawing();
  await press("Mark max");
  const hl1 = await drawing();
  await pub.screenshot({ path: `${OUT}/3-highlight.png`, fullPage: true });
  await press("Clear mark");
  const hl2 = await drawing();
  record(
    "3. Do highlight (max) changes the drawing; clear restores it",
    hl1 !== hl0 && hl2 === hl0,
    { changed: hl1 !== hl0, restored: hl2 === hl0 },
  );

  // 4. pie.
  const slices = () =>
    chart(INDEX.pie).evaluate(
      (el) =>
        [...el.querySelectorAll(".recharts-pie-sector path, .recharts-sector")]
          .filter((p) => (p.getAttribute("d") ?? "").length > 0).length,
    );
  const pie0 = { slices: await slices(), t: await toggles(INDEX.pie) };
  await pressToggle(INDEX.pie, "A");
  await pub.waitForTimeout(800);
  const pie1 = { slices: await slices(), t: await toggles(INDEX.pie) };
  record(
    "4. pie — toggling category A drops one slice",
    pie0.slices === 3 && pie1.slices === 2 && pie1.t[0]?.[1] === "false",
    { pie0, pie1 },
  );

  // 5. family (marimekko).
  const familyDrawing = () =>
    chart(INDEX.family).evaluate((el) => ({
      marks: el.querySelectorAll("svg rect, svg path").length,
      html: el
        .querySelector("svg")
        .innerHTML.replace(/_r_[0-9a-z]+_/g, "_r_"),
    }));
  const fam0 = { ...(await familyDrawing()), t: await toggles(INDEX.family) };
  const firstName = fam0.t[0]?.[0];
  // (토글 자리 — 모든 버튼의 가운데에 같은 이름의 범례 글자가 있다.)
  const famPlacement = await chart(INDEX.family).evaluate((el) =>
    [...el.querySelectorAll("[data-chart-legend-toggle]")].map((button) => {
      const a = button.getBoundingClientRect();
      const name = button.getAttribute("aria-label");
      const text = [...el.querySelectorAll("svg text")].find(
        (t) => t.textContent === name,
      );
      if (!text) return false;
      const b = text.getBoundingClientRect();
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      return cx >= a.left && cx <= a.right && cy >= a.top && cy <= a.bottom;
    }),
  );
  if (firstName) await pressToggle(INDEX.family, firstName);
  await pub.waitForTimeout(800);
  const fam1 = { ...(await familyDrawing()), t: await toggles(INDEX.family) };
  await pub.screenshot({ path: `${OUT}/5-family.png`, fullPage: true });
  if (firstName) await pressToggle(INDEX.family, firstName);
  await pub.waitForTimeout(800);
  const fam2 = await familyDrawing();
  record(
    "5. family (marimekko) — first legend toggle hides marks; again restores",
    fam0.t.length > 1 &&
      famPlacement.length === fam0.t.length &&
      famPlacement.every(Boolean) &&
      fam1.t[0]?.[1] === "false" &&
      fam1.marks < fam0.marks &&
      fam2.html === fam0.html,
    {
      t0: fam0.t,
      famPlacement,
      marks: [fam0.marks, fam1.marks, fam2.marks],
      restored: fam2.html === fam0.html,
    },
  );

  // 6. HC1.
  const plain = { t: await toggles(INDEX.plain), bars: await bars(INDEX.plain) };
  record(
    "6. HC1 — legendToggle off → no toggles; the panel's default [B] draws 4 of 6",
    plain.t.length === 0 && plain.bars === 4,
    plain,
  );

  // 9. skyline — 모두 숨기면 「No data」 + 흐린 범례, 토글이 남아 하나를 다시 켤 수 있다.
  const sky0 = await toggles(INDEX.skyline);
  for (const [name] of sky0) await pressToggle(INDEX.skyline, name);
  await pub.waitForTimeout(800);
  const noDataShown = () =>
    chart(INDEX.skyline).evaluate((el) =>
      [...el.querySelectorAll("svg text")].some((t) => t.textContent === "No data"),
    );
  const sky1 = { t: await toggles(INDEX.skyline), noData: await noDataShown() };
  await pub.screenshot({ path: `${OUT}/9-skyline.png`, fullPage: true });
  if (sky0[1]) await pressToggle(INDEX.skyline, sky0[1][0]);
  await pub.waitForTimeout(800);
  const sky2 = { t: await toggles(INDEX.skyline), noData: await noDataShown() };
  record(
    "9. skyline (no front) — hiding every series keeps the toggles; one turns back on",
    sky0.length > 1 &&
      sky1.t.length === sky0.length &&
      sky1.t.every(([, pressed]) => pressed === "false") &&
      sky1.noData &&
      sky2.t[1]?.[1] === "true" &&
      !sky2.noData,
    { sky0, sky1, sky2 },
  );

  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
