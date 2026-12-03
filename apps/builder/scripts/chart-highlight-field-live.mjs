#!/usr/bin/env node
// Chart 강조 칸 live (사용자 결정 2026-12-03 「모드 선택과 항목 고르기」, headed Chrome).
//   1. Components 패널에서 Bar · Funnel · Gauge 를 넣는다
//   2. bar 를 고르고 Design 패널 — 「Highlight」 칸이 글자 입력이 아니라 고르기 목록이다 (트리거 「Default」).
//      열면 「Rule」 (Default · None · Largest · Smallest · First item · Last item) 과 「Items」 (항목 이름) 구역
//   3. 고르기가 문서를 쓴다 — Largest → [max], 항목 추가 → [max, 항목], None → [none], Default → 비움
//   4. funnel (강조 하나만 쓰는 종류) — 항목 둘을 차례로 고르면 뒤의 것 하나만 남는다
//   5. gauge (강조를 읽지 않음) — 칸이 없다
//   6. Publish — bar 의 강조 [항목] 과 [none] 의 막대 칠이 다르다 (Canvas 는 스크린샷)
//   7. 연결 + 보기 (Codex 판독 2026-12-03) — collection 에 Mon ~ Fri, 보기가 Tue · Thu 를 거른 bar 의 Items 는
//      Canvas record 가 그리는 범주 (Mon · Wed · Fri) 뿐이다
//   8. 컴포넌트 instance 안의 Chart (Codex 판독 2026-12-03) — Sales 에 연결한 funnel 을 frame 에 넣어 컴포넌트로
//      만들고 instance 안 Chart 를 고르면, Items 가 Canvas record 가 그리는 collection 범주 (Mon ~ Fri) 다. 패널
//      계약은 template 자리의 연결을 읽지 않아 (`catalogTargetBinding` — node 대상만) template 표본 단계가 나왔다
//   9. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-highlight-field-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-highlight-field-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const INSERTS = [
  ["bar chart", /^Bar Chart$/i],
  ["funnel chart", /^Funnel Chart$/i],
  ["gauge", /^Gauge$/i],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart highlight live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await page.waitForTimeout(500);
  }
  const charts = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "Chart")
        .map((r) => ({
          type: r.props.chartType,
          highlight: r.props.highlight,
        }));
    });
  for (const [query, name] of INSERTS) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(query);
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: name })
      .first()
      .click();
    await page.waitForFunction(
      (n) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        return (
          [...ws.root.domInputs.values()].filter(
            (r) => ws.root.typeOf(r) === "Chart",
          ).length > n
        );
      },
      before,
      { timeout: 20000 },
    );
  }
  record("1. bar · funnel · gauge placed", (await charts()).length === 3, {
    charts: await charts(),
  });

  const select = async (type) => {
    await page.evaluate((t) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === t,
      );
      ws.selectRecords([r.id]);
    }, type);
    await page.waitForTimeout(800);
  };
  const highlightOf = async (type) =>
    (await charts()).find((c) => c.type === type)?.highlight;
  const field = () => page.locator("fieldset[data-chart-highlight]");
  const trigger = () => field().getByRole("button").first();
  const open = async () => {
    await trigger().click();
    await page.waitForTimeout(400);
  };
  const close = async () => {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  };
  const pick = async (name) => {
    await open();
    await page
      .getByRole("option", { name: new RegExp(`^${name}$`) })
      .first()
      .click();
    await page.waitForTimeout(500);
    await close();
  };

  // 2. Design 패널 — bar.
  await select("bar");
  const chartTypeShown = () =>
    page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false);
  if (!(await chartTypeShown())) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  await field().scrollIntoViewIfNeeded();
  const triggerText = (await trigger().innerText()).trim();
  const textInputs = await field()
    .locator("input[type=text], input:not([type])")
    .count();
  await open();
  const listing = await page.evaluate(() => {
    const list = [...document.querySelectorAll("[role=listbox]")].at(-1);
    return {
      headers: [...(list?.querySelectorAll("header") ?? [])].map((h) =>
        h.textContent.trim(),
      ),
      options: [...(list?.querySelectorAll("[role=option]") ?? [])].map((o) =>
        o.textContent.trim(),
      ),
    };
  });
  await page.screenshot({ path: `${OUT}/2-bar-highlight-open.png` });
  await close();
  const rules = [
    "Default",
    "None",
    "Largest",
    "Smallest",
    "First item",
    "Last item",
  ];
  const items = listing.options.filter((o) => !rules.includes(o));
  record(
    "2. bar — Highlight is a pick list (trigger Default, Rule + Items sections)",
    triggerText === "Default" &&
      textInputs === 0 &&
      listing.headers.join("|") === "Rule|Items" &&
      rules.every((r) => listing.options.includes(r)) &&
      items.length > 0,
    { triggerText, textInputs, listing },
  );

  // 3. 쓰기.
  await pick("Largest");
  const afterMax = await highlightOf("bar");
  await pick(items[0]);
  const afterItem = await highlightOf("bar");
  const triggerTwo = (await trigger().innerText()).trim();
  await pick("None");
  const afterNone = await highlightOf("bar");
  await pick("Default");
  const afterDefault = await highlightOf("bar");
  record(
    "3. picks write the document — Largest · +item · None · Default",
    JSON.stringify(afterMax) === '["max"]' &&
      JSON.stringify(afterItem) === JSON.stringify(["max", items[0]]) &&
      JSON.stringify(afterNone) === '["none"]' &&
      afterDefault === undefined,
    { afterMax, afterItem, triggerTwo, afterNone, afterDefault },
  );

  // 4. funnel — 하나만.
  await select("funnel");
  await field().scrollIntoViewIfNeeded();
  await open();
  const funnelOptions = await page
    .getByRole("option")
    .allInnerTexts()
    .then((all) => all.map((t) => t.trim()));
  await close();
  const funnelItems = funnelOptions.filter((o) => !rules.includes(o));
  await pick(funnelItems[0]);
  await pick(funnelItems[1]);
  const funnelAfter = await highlightOf("funnel");
  record(
    "4. funnel (single highlight) — picking a second item replaces the first",
    JSON.stringify(funnelAfter) === JSON.stringify([funnelItems[1]]),
    { funnelItems, funnelAfter },
  );

  // 5. gauge — 칸 없음.
  await select("gauge");
  const gaugeField = await field().count();
  record("5. gauge (no highlight) — no Highlight field", gaugeField === 0, {
    gaugeField,
  });

  // 6. Publish — bar 막대 칠.
  const setBar = (value) =>
    page.evaluate((v) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "bar",
      );
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: r.sourceId }],
          props: { highlight: { kind: "set", value: v } },
        }),
      );
    }, value);
  const publishFills = async () => {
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
      () => document.querySelectorAll(".react-aria-Chart svg").length >= 3,
      null,
      { timeout: 60000 },
    );
    await pub.waitForTimeout(2500);
    const fills = await pub.evaluate(() => {
      const chart = document.querySelector(".react-aria-Chart");
      return [...chart.querySelectorAll("path, rect")]
        .map((e) => e.getAttribute("fill") ?? "")
        .filter((f) => f && f !== "none" && f !== "transparent");
    });
    return { pub, fills };
  };
  const byValue = {};
  for (const [name, value] of [
    ["none", ["none"]],
    ["item", [items[0]]],
  ]) {
    await setBar(value);
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/6-canvas-${name}.png` });
    const { pub, fills } = await publishFills();
    await pub.screenshot({ path: `${OUT}/6-publish-${name}.png` });
    byValue[name] = fills;
    await pub.close();
    await page.bringToFront();
  }
  record(
    "6. Publish — bar fills differ between [item] and [none]",
    byValue.none.length > 0 &&
      JSON.stringify(byValue.none) !== JSON.stringify(byValue.item),
    byValue,
  );
  // 7. 연결 + 보기.
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const r = [...ws.root.domInputs.values()].find(
      (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "bar",
    );
    ws.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:sales",
            name: "Sales",
            schema: [
              { id: "f-category", key: "category", type: "string" },
              { id: "f-value", key: "value", type: "number" },
            ],
            mockData: ["Mon", "Tue", "Wed", "Thu", "Fri"].map((c, i) => ({
              category: c,
              value: 10 + i * 5,
            })),
            useMockData: true,
          },
        ],
      }),
    );
    const ref = h.binding.catalogBindingRef({
      source: "dataTable",
      collectionId: "sales",
      name: "Sales",
    });
    ws.execute(
      h.binding.catalogBindingCommand([{ kind: "node", id: r.sourceId }], {
        ...ref,
        view: {
          where: {
            id: "g",
            op: "and",
            items: [
              {
                id: "c1",
                fields: [["data:field:f-category"]],
                op: "notEquals",
                value: "Tue",
              },
              {
                id: "c2",
                fields: [["data:field:f-category"]],
                op: "notEquals",
                value: "Thu",
              },
            ],
          },
        },
      }),
    );
  });
  await page.waitForTimeout(1200);
  const boundData = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const r = [...ws.root.domInputs.values()].find(
      (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "bar",
    );
    return (r.props.data ?? []).map((row) => row.category);
  });
  await select("bar");
  await field().scrollIntoViewIfNeeded();
  await open();
  const boundOptions = await page
    .getByRole("option")
    .allInnerTexts()
    .then((all) => all.map((t) => t.trim()));
  await page.screenshot({ path: `${OUT}/7-bound-view-open.png` });
  await close();
  const boundItems = boundOptions.filter((o) => !rules.includes(o));
  record(
    "7. bound + view — Items are the categories the Canvas record draws",
    // (저장한 강조 이름 — 앞 단계의 「A」 — 은 목록에 남는다: 저장 값 보존.)
    JSON.stringify(boundData) === '["Mon","Wed","Fri"]' &&
      ["Mon", "Wed", "Fri"].every((c) => boundItems.includes(c)) &&
      !boundItems.includes("Tue") &&
      !boundItems.includes("Thu"),
    { boundData, boundItems },
  );
  // 8. 컴포넌트 instance 안의 연결된 Chart.
  const instanceId = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const c = h.commands;
    const g = ws.runtime.graph;
    const funnel = [...ws.root.domInputs.values()].find(
      (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "funnel",
    );
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: funnel.sourceId }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "sales",
          name: "Sales",
        }),
      ),
    );
    const body = g.getEntry(ws.session.getSnapshot().pageId).children[0];
    const F = ws.newId("node");
    ws.execute(
      c.insertNodes({
        parent: { kind: "node", id: body },
        entries: [
          {
            kind: "node",
            id: F,
            definitionId: "lib:definition:type-frame",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [F],
        newId: ws.newId,
      }),
    );
    ws.execute(
      c.moveNodes({
        ids: [funnel.sourceId],
        parent: { kind: "node", id: F },
        newId: ws.newId,
      }),
    );
    const before = new Set(g.getEntry(body).children);
    ws.execute(
      c.createComponent({ id: F, name: "Funnel card", newId: ws.newId }),
    );
    const I = g.getEntry(body).children.find((id) => !before.has(id));
    const inst = [...ws.root.domInputs.values()].find(
      (x) =>
        ws.root.typeOf(x) === "Chart" &&
        x.props.chartType === "funnel" &&
        x.sourceId !== funnel.sourceId,
    );
    const target =
      inst ??
      [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "funnel",
      );
    ws.selectRecords([target.id]);
    return target.id;
  });
  await page.waitForTimeout(1200);
  const instanceDrawn = await page.evaluate((id) => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(id);
    return (r.props.data ?? []).map((row) => row.category);
  }, instanceId);
  const instanceTarget = await page.evaluate(
    () =>
      window.__COMPOSITION_CATALOG__.workspace.session.getSnapshot()
        .selection[0]?.target.kind,
  );
  await field().scrollIntoViewIfNeeded();
  await open();
  const instanceOptions = await page
    .getByRole("option")
    .allInnerTexts()
    .then((all) => all.map((t) => t.trim()));
  await page.screenshot({ path: `${OUT}/8-instance-open.png` });
  await close();
  const instanceItems = instanceOptions.filter((o) => !rules.includes(o));
  record(
    "8. bound Chart inside a component instance — Items are the categories the Canvas draws",
    instanceTarget === "descendant" &&
      JSON.stringify(instanceDrawn) === '["Mon","Tue","Wed","Thu","Fri"]' &&
      ["Mon", "Tue", "Wed", "Thu", "Fri"].every((c) =>
        instanceItems.includes(c),
      ) &&
      // (template 표본 단계가 돌아오지 않는다 — 「Product view」 는 저장한 강조 값이라 남는다.)
      !["Visit", "Cart", "Purchase"].some((c) => instanceItems.includes(c)),
    { instanceTarget, instanceDrawn, instanceItems },
  );
  record("9. no page error", errors.length === 0, { errors });
} catch (error) {
  record("live run", false, { error: String(error), errors });
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
