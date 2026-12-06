#!/usr/bin/env node
// Unlocked-origin slot ownership live (2026-12-06): with the Library unlocked, an origin placed from
// the palette owns its slots' contents (`materialize.ts` `librarySlotAddresses` walks the unlocked
// origin's copy) —
//   A. Card · Tabs · Select · Menu · Gantt placed while unlocked own their slot lists (`fillSlot`);
//   B. the placed Card's title is the unlocked origin's edited title (copied from the copy);
//   C. editing the placed Card's own title leaves the origin's copy as it was, and the other Card
//      placed before the edit keeps the origin's title;
//   D. Canvas draws the placed Card's own title (record text) and a Gantt's sample bars at the
//      placed day (task cells moved from the origin's Start date);
//   E. Publish (the project file) shows the same texts and the Gantt rows;
//   F. locking the Library again keeps the placed contents (the unedited copies go back to the
//      library, the placed nodes' addresses with them — no address left on a removed node);
//   G. a Korean site (`site.lang` ko): the unlocked copy shows the Korean texts the locked origin
//      shows, what is placed from it holds the Korean texts a locked placement writes (Timeline ·
//      StepList · Gantt), a placed Timeline shows the same texts locked · unlocked · locked again,
//      and locking again drops the unedited copies.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/unlocked-origin-slots-live.mjs [out-dir]
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT =
  process.argv.slice(2).find((arg) => !arg.startsWith("--")) ??
  "/tmp/unlocked-origin-slots-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const PUBLISH = `${BASE}/publish/`;
const state = loadStorageState(
  `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  storageState: state,
  locale: "en-US",
  viewport: { width: 1400, height: 900 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("zz unlocked origin slots live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
  await page.waitForTimeout(1500);

  const state1 = await page.evaluate(async () => {
    const {
      workspace: ws,
      commands: c,
      palette,
    } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const host = {
      graph,
      get records() {
        return ws.root.domInputs;
      },
      selection: () => [],
      itemOfRecord: (id) => ws.itemOfRecord(id),
      pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
      newId: ws.newId,
    };
    const owned = (entry) => {
      if (entry?.kind !== "node") return [];
      const ids = [...entry.children];
      for (const o of entry.descendantOverrides) {
        if (o.kind === "replace") ids.push(o.replacementId);
        if (o.kind === "fillSlot") ids.push(...o.childIds);
      }
      return ids;
    };
    const walk = (rootId, visit) => {
      const stack = [rootId];
      while (stack.length) {
        const entry = graph.getEntry(stack.pop());
        if (entry?.kind !== "node") continue;
        visit(entry);
        stack.push(...owned(entry));
      }
    };
    const fills = (rootId) => {
      let n = 0;
      walk(rootId, (e) => {
        n += e.descendantOverrides.filter((o) => o.kind === "fillSlot").length;
      });
      return n;
    };
    const titleOf = (rootId) => {
      let id;
      walk(rootId, (e) => {
        if (!id && e.props.slot?.value === "title") id = e.id;
      });
      return id;
    };
    const text = (id) => graph.getEntry(id)?.props.children?.value;

    ws.setLibraryUnlocked(true);
    const cardOrigin = graph.getDefinitionOverride(
      "lib:definition:origin-component-card",
    ).templateRootId;
    const originTitle = titleOf(cardOrigin);
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: originTitle }],
        props: { children: { kind: "set", value: "Edited origin title" } },
        label: "Title",
      }),
    );
    const placed = {};
    for (const type of ["Card", "Tabs", "Select", "Menu", "Gantt", "Card"]) {
      const plan = palette.catalogPaletteInsertPlan(host, type);
      ws.execute(plan.command);
      placed[type in placed ? type + "2" : type] = plan.id;
    }
    const fillsOf = Object.fromEntries(
      Object.entries(placed).map(([type, id]) => [type, fills(id)]),
    );
    const cardTitle = titleOf(placed.Card);
    const card2Title = titleOf(placed.Card2);
    const before = {
      card: text(cardTitle),
      card2: text(card2Title),
      origin: text(originTitle),
      ownedByCard: cardTitle !== originTitle,
    };
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: cardTitle }],
        props: { children: { kind: "set", value: "Placed own title" } },
        label: "Title",
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 800));
    const after = {
      card: text(cardTitle),
      card2: text(card2Title),
      origin: text(originTitle),
    };
    // Canvas records: the texts drawn for the two Cards' titles and the Gantt's day cells.
    const drawn = [...ws.root.canvasInputs.values()];
    const recordText = (nodeId) =>
      drawn
        .filter((r) => ws.itemOfRecord(r.id)?.target?.id === nodeId)
        .map((r) => r.props.children);
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const ganttDays = [];
    walk(placed.Gantt, (e) => {
      const v = e.props.children?.value;
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))
        ganttDays.push(v);
    });
    return {
      placed,
      fillsOf,
      before,
      after,
      canvas: {
        card: recordText(cardTitle),
        card2: recordText(card2Title),
      },
      today,
      ganttStart: graph.getEntry(placed.Gantt).props.defaultDate?.value,
      ganttDays: ganttDays.sort(),
    };
  });
  writeFileSync(`${OUT}/state.json`, JSON.stringify(state1, null, 2));

  check(
    "A. placed while unlocked own their slot lists",
    Object.values(state1.fillsOf).every((n) => n > 0),
    state1.fillsOf,
  );
  check(
    "B. the placed Card owns the unlocked origin's edited title",
    state1.before.card === "Edited origin title" && state1.before.ownedByCard,
    state1.before,
  );
  check(
    "C. editing the placed Card's title leaves the origin and the other Card",
    state1.after.card === "Placed own title" &&
      state1.after.origin === "Edited origin title" &&
      state1.after.card2 === "Edited origin title",
    state1.after,
  );
  check(
    "D1. Canvas draws each Card's own title",
    state1.canvas.card.includes("Placed own title") &&
      state1.canvas.card2.includes("Edited origin title"),
    state1.canvas,
  );
  check(
    "D2. the Gantt's sample tasks sit around the placed day",
    state1.ganttStart === state1.today &&
      state1.ganttDays.length > 0 &&
      state1.ganttDays[0] === state1.today,
    {
      start: state1.ganttStart,
      first: state1.ganttDays[0],
      n: state1.ganttDays.length,
    },
  );
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/canvas.png` });

  const relocked = await page.evaluate(async (placed) => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const count = () => {
      const out = {};
      for (const [type, id] of Object.entries(placed)) {
        let fills = 0;
        const dangling = [];
        const stack = [id];
        while (stack.length) {
          const e = graph.getEntry(stack.pop());
          if (e?.kind !== "node") continue;
          for (const o of e.descendantOverrides) {
            if (o.kind === "fillSlot") fills++;
            for (const step of [
              ...o.address.instances,
              ...o.address.templatePath,
            ])
              if (
                !step.startsWith("lib:") &&
                graph.getEntry(step)?.kind !== "node"
              )
                dangling.push(step);
          }
          stack.push(...e.children);
          for (const o of e.descendantOverrides) {
            if (o.kind === "fillSlot") stack.push(...o.childIds);
            if (o.kind === "replace") stack.push(o.replacementId);
          }
        }
        out[type] = { fills, dangling: dangling.length };
      }
      return out;
    };
    const before = count();
    ws.setLibraryUnlocked(false);
    await new Promise((resolve) => setTimeout(resolve, 800));
    const texts = [...ws.root.canvasInputs.values()].map(
      (r) => r.props.children,
    );
    return {
      before,
      after: count(),
      unlocked: ws.isLibraryUnlocked,
      ganttCopy: !!graph.getDefinitionOverride(
        "lib:definition:origin-component-gantt",
      )?.templateRootId,
      titles: ["Placed own title", "Edited origin title"].map((t) =>
        texts.includes(t),
      ),
    };
  }, state1.placed);
  check(
    "F. locking the Library again keeps the placed contents",
    !relocked.unlocked &&
      !relocked.ganttCopy &&
      Object.entries(relocked.after).every(
        ([type, v]) =>
          v.fills === relocked.before[type].fills && v.dangling === 0,
      ) &&
      relocked.titles.every(Boolean),
    relocked,
  );

  // E. Publish: the project file shows the same texts and the Gantt rows.
  const file = await page.evaluate(
    async ({ repo }) => {
      const { workspace: ws } = window.__COMPOSITION_CATALOG__;
      const { buildCatalogProjectJson, catalogProjectContent } = await import(
        repo + "/packages/shared/src/catalog/runtime/exchange.ts"
      );
      return buildCatalogProjectJson(
        catalogProjectContent(ws.runtime.graph),
        async () => null,
      );
    },
    { repo: "/@fs" + process.cwd() },
  );
  const pub = await context.newPage();
  pub.on("pageerror", (e) => errors.push("publish: " + e.message));
  await pub.goto(PUBLISH);
  await pub.locator("input[type=file]").setInputFiles({
    name: "slots.json",
    mimeType: "application/json",
    buffer: Buffer.from(file),
  });
  await pub
    .getByText("Placed own title")
    .first()
    .waitFor({ timeout: 20000 })
    .catch(() => {});
  await pub.waitForTimeout(1200);
  const shown = await pub.evaluate(() => ({
    own: document.body.innerText.includes("Placed own title"),
    origin: document.body.innerText.includes("Edited origin title"),
    tabs: document.querySelectorAll('[role="tab"]').length,
    ganttRows: document.querySelectorAll(
      ".react-aria-Table[data-gantt-body] [role='row']",
    ).length,
  }));
  await pub.screenshot({ path: `${OUT}/publish.png`, fullPage: true });
  check(
    "E. Publish shows both Card titles, the Tabs and the Gantt rows",
    shown.own && shown.origin && shown.tabs > 0 && shown.ganttRows > 1,
    shown,
  );
  // G. A Korean site.
  const korean = await page.evaluate(
    async ({ repo }) => {
      const { resolveCatalogNode } = await import(
        repo + "/packages/shared/src/catalog/resolution/resolver.ts"
      );
      const {
        workspace: ws,
        commands: c,
        palette,
      } = window.__COMPOSITION_CATALOG__;
      const graph = ws.runtime.graph;
      ws.execute(c.setSiteSettings({ patch: { lang: "ko" } }));
      const host = {
        graph,
        get records() {
          return ws.root.domInputs;
        },
        selection: () => [],
        itemOfRecord: (id) => ws.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      const texts = (rootId) => {
        const out = [];
        const stack = [rootId];
        while (stack.length) {
          const e = graph.getEntry(stack.pop());
          if (e?.kind !== "node") continue;
          if (e.id !== rootId)
            for (const w of Object.values(e.props))
              if (w?.kind === "set" && typeof w.value === "string")
                out.push(w.value);
          stack.push(...e.children);
          for (const o of e.descendantOverrides)
            if (o.kind === "fillSlot") stack.push(...o.childIds);
        }
        return out;
      };
      const place = (type) => {
        const plan = palette.catalogPaletteInsertPlan(host, type);
        ws.execute(plan.command);
        return plan.id;
      };
      const lockedIds = Object.fromEntries(
        ["Timeline", "StepList", "Gantt"].map((t) => [t, place(t)]),
      );
      const locked = Object.fromEntries(
        Object.entries(lockedIds).map(([t, id]) => [t, texts(id).sort()]),
      );
      const timelineShownLocked = (() => {
        const out = [];
        const walk = (record) => {
          for (const key of ["label", "children"])
            if (typeof record.props[key] === "string")
              out.push(record.props[key]);
          record.children.forEach(walk);
        };
        walk(resolveCatalogNode(graph, lockedIds.Timeline));
        return out;
      })();
      locked.__timeline = lockedIds.Timeline;
      ws.setLibraryUnlocked(true);
      // What the unlocked copy shows (it holds the library's English — shown in the site's language).
      const shown = (id) => {
        const out = [];
        const walk = (record) => {
          for (const key of ["label", "children"])
            if (typeof record.props[key] === "string")
              out.push(record.props[key]);
          record.children.forEach(walk);
        };
        walk(resolveCatalogNode(graph, id));
        return out;
      };
      const copyLabels = shown(
        graph.getDefinitionOverride("lib:definition:origin-component-timeline")
          .templateRootId,
      );
      const timelineShownUnlocked = shown(locked.__timeline);
      const unlocked = Object.fromEntries(
        ["Timeline", "StepList", "Gantt"].map((t) => [
          t,
          texts(place(t)).sort(),
        ]),
      );
      ws.setLibraryUnlocked(false);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const timelineShownRelocked = shown(locked.__timeline);
      delete locked.__timeline;
      return {
        toggleSame:
          JSON.stringify(timelineShownLocked) ===
            JSON.stringify(timelineShownUnlocked) &&
          JSON.stringify(timelineShownUnlocked) ===
            JSON.stringify(timelineShownRelocked),
        same: Object.fromEntries(
          Object.keys(locked).map((t) => [
            t,
            JSON.stringify(locked[t]) === JSON.stringify(unlocked[t]),
          ]),
        ),
        sample: unlocked.Timeline.slice(0, 3),
        copyKorean: copyLabels.includes("주문 접수"),
        timelineCopyLeft: !!graph.getDefinitionOverride(
          "lib:definition:origin-component-timeline",
        )?.templateRootId,
      };
    },
    { repo: "/@fs" + process.cwd() },
  );
  check(
    "G. Korean site: placed while unlocked holds the locked placement's Korean texts",
    Object.values(korean.same).every(Boolean) &&
      korean.copyKorean &&
      korean.toggleSame &&
      !korean.timelineCopyLeft,
    korean,
  );
  // H. The copy leaves the library's texts unwritten (Korean site still): a text the user writes is
  // shown as written — the library's English one too — and kept when locked again; a duplicate of
  // a copy node carries the Korean text.
  const written = await page.evaluate(
    async ({ repo }) => {
      const { resolveCatalogNode } = await import(
        repo + "/packages/shared/src/catalog/resolution/resolver.ts"
      );
      const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
      const graph = ws.runtime.graph;
      const TIMELINE = "lib:definition:origin-component-timeline";
      ws.setLibraryUnlocked(true);
      // (The Library page draws the unlocked copy.)
      ws.showDefinition("view:components");
      await new Promise((resolve) => setTimeout(resolve, 5000));
      const map = graph.getDefinitionOverride(TIMELINE).templateMap;
      const [, id] = Object.entries(map).find(
        ([templateId]) =>
          graph.library.templates.get(templateId)?.props.label ===
          "Order placed",
      );
      const raw = (nodeId) => graph.getEntry(nodeId)?.props.label?.value;
      const label = (nodeId) => resolveCatalogNode(graph, nodeId).props.label;
      const before = { raw: raw(id) ?? null, shown: label(id) };
      const duplicate = ws.execute(
        c.duplicateNodes({ ids: [id], newId: ws.newId }),
      ).plan.selectAfter[0];
      const dup = { raw: raw(duplicate), shown: label(duplicate) };
      ws.execute(
        c.removeTargets({ targets: [{ kind: "node", id: duplicate }] }),
      );
      const drawnBefore = [...ws.root.canvasInputs.values()].filter((record) =>
        Object.values(record.props).includes("Order placed"),
      ).length;
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          props: { label: { kind: "set", value: "Order placed" } },
          label: "Label",
        }),
      );
      const afterWrite = label(id);
      // (Canvas draws the written text.)
      await new Promise((resolve) => setTimeout(resolve, 300));
      const drawn = () =>
        [...ws.root.canvasInputs.values()].filter((record) =>
          Object.values(record.props).includes("Order placed"),
        ).length;
      const canvasHas = drawn() > drawnBefore;
      ws.setLibraryUnlocked(false);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const kept = !!graph.getDefinitionOverride(TIMELINE)?.templateRootId;
      const afterLock = label(id);
      // Clean up: the label back to the library's, and the unedited copy goes back on lock.
      ws.setLibraryUnlocked(true);
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          props: { label: { kind: "remove" } },
          label: "Label",
        }),
      );
      const reset = { raw: raw(id) ?? null, shown: label(id) };
      ws.setLibraryUnlocked(false);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const droppedAfterReset =
        !graph.getDefinitionOverride(TIMELINE)?.templateRootId;
      // Detaching a copy node keeps the texts it shows (its unwritten ones written in Korean).
      ws.setLibraryUnlocked(true);
      const item = Object.entries(
        graph.getDefinitionOverride(TIMELINE).templateMap,
      ).find(
        ([templateId]) =>
          graph.library.templates.get(templateId)?.props.label ===
          "Order placed",
      )[1];
      const texts = (nodeId) => {
        const out = [];
        const walk = (record) => {
          for (const key of ["label", "children"])
            if (typeof record.props[key] === "string")
              out.push(record.props[key]);
          record.children.forEach(walk);
        };
        walk(resolveCatalogNode(graph, nodeId));
        return out;
      };
      const beforeDetach = texts(item);
      ws.execute(c.detachInstances({ ids: [item], newId: ws.newId }));
      await new Promise((resolve) => setTimeout(resolve, 300));
      const detached = {
        before: beforeDetach,
        after: texts(item),
        canvas: [...ws.root.canvasInputs.values()].filter((record) =>
          Object.values(record.props).includes("Event"),
        ).length,
      };
      return {
        detached,
        before,
        dup,
        afterWrite,
        canvasHas,
        kept,
        afterLock,
        reset,
        droppedAfterReset,
      };
    },
    { repo: "/@fs" + process.cwd() },
  );
  check(
    "H. Korean site: the user's English text stays as written and is kept on lock; a duplicate holds the Korean; a detached copy node keeps its texts",
    written.before.raw === null &&
      written.before.shown === "주문 접수" &&
      written.dup.raw === "주문 접수" &&
      written.dup.shown === "주문 접수" &&
      written.afterWrite === "Order placed" &&
      written.canvasHas &&
      written.kept &&
      written.afterLock === "Order placed" &&
      written.reset.raw === null &&
      written.reset.shown === "주문 접수" &&
      written.droppedAfterReset &&
      JSON.stringify(written.detached.before) ===
        JSON.stringify(written.detached.after) &&
      written.detached.after.filter((t) => t === "주문 접수").length === 2 &&
      written.detached.canvas === 0,
    written,
  );
  check("no page errors", errors.length === 0, errors);
} catch (error) {
  check("run", false, String(error?.stack ?? error));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
