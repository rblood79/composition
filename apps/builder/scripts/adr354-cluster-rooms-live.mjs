#!/usr/bin/env node
// ADR-354 G4 — panel clusters share the window's room, in the Builder itself (each case in a new
// project of its own browser profile, judged from the panels' DOM boxes):
//   A. two clusters on one side (Navigator at the top left, Theme dropped at the bottom left): no
//      overlap, 4 apart, the lower one squeezed first — not under its minimum.
//   B. the window lower and back: nothing overlaps or leaves the workspace; back, as it was.
//   C. the squeezed panel moved to another zone: its own height and width again — and the one
//      left alone on its line; loaded again, the same.
//   D. a panel dropped at another's bottom edge (two clusters into one): stacked; a high window
//      shows both at their own heights.
//   E. a boundary by the keyboard: the separator tells the sizes it reaches (min ≤ now ≤ max, now
//      = the box), Home and End take it there — it does not push the cluster beside it.
//   F. a panel opened and closed on a full line: nothing overlaps; closed, as before.
//   G. Data (as wide as the workspace) beside the right cluster: up to it, 4 apart; that cluster
//      closed: the whole width again, opened: beside it. A width the user gave (600) stays.
//   H. a cluster in the middle between one on the left and one on the right: 4 apart on both.
//   I. a boundary dragged for 5 s: the frames delivered, against the page idle.
//   J. the outer handles of clusters 4 apart (side by side, one above the other): each answers
//      on its own edge line — the edge grabbed moves, the other cluster is not resized.
//   K. a cluster of the middle held left of the middle by the one beside it: its edge toward
//      that one pulled in — that edge moves, the other stays.
//   L. a cluster of the middle above a squeezed one: its top edge pulled down — that edge moves,
//      the squeezed one does not take the room back; closed, it has its own height again.
//   M. a panel opened where the kept place leaves too little: the place is let go, nothing is
//      squeezed.
//   N. two columns in a cluster at the bottom: the lower column has a handle at its bottom (none
//      at its top — that edge is the cluster's), the highest at its top; the bottom pulled down
//      goes as far as the workspace's edge, the top stays.
//   O. the owner of a column comes back to it: the panel of the other column that stood there
//      goes back to its own — neither is squeezed beside room.
//   P. a hidden panel left in a cluster of another zone, opened where its column has no room:
//      it stands beside, as in its rail's own zone.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/adr354-cluster-rooms-live.mjs [out-dir]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr354-cluster-rooms-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const T = LOCALE.startsWith("ko")
  ? {
      navigator: "탐색기",
      components: "컴포넌트",
      data: "데이터",
      theme: "테마",
      design: "디자인",
      site: "사이트",
    }
  : {
      navigator: "Navigator",
      components: "Components",
      data: "Data",
      theme: "Theme",
      design: "Design",
      site: "Site",
    };
const GAP = 4;

const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const results = [];
const check = (id, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** A Builder with a new project, in a browser profile of its own (a default panel layout). */
async function builder(name, viewport) {
  const context = await browser.newContext({
    storageState: loadStorageState(
      new URL("./.auth-session.json", import.meta.url).pathname,
      new URL(BASE).origin,
    ),
    locale: LOCALE,
    viewport,
  });
  await context.addInitScript(
    (locale) => localStorage.setItem("composition-locale", locale),
    LOCALE,
  );
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  const ready = async () => {
    await page.waitForFunction(
      () => window.__COMPOSITION_CATALOG__?.workspace,
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(1500);
  };
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await ready();
  const rail = (label) =>
    page.locator(`.panel-toggle-rail button[aria-label="${label}"]`);
  const toggle = async (label, on) => {
    if (((await rail(label).getAttribute("aria-pressed")) === "true") !== on)
      await rail(label).click();
    await page.waitForTimeout(700); // (the frame's move, and the layout's save)
  };
  /** A header menu entry, found by its name (the menu's search lists the submenus' entries). */
  const menu = async (label) => {
    await page.locator("button.header-menu-button").click();
    await page.waitForTimeout(400);
    await page.keyboard.type(label);
    await page.waitForTimeout(500);
    await page
      .locator('[role="menu"] [role^="menuitem"]')
      .filter({ hasText: label })
      .first()
      .click();
    await page.waitForTimeout(900);
  };
  /** The workspace's box, and the shown panels' — `[x, y, width, height, zone]`, in its own px. */
  const shown = () =>
    page.evaluate(() => {
      const surface = document
        .querySelector("aside.panel-dock-surface")
        .getBoundingClientRect();
      return {
        surface: [surface.width, surface.height].map(Math.round),
        origin: [surface.x, surface.y],
        frames: Object.fromEntries(
          [...document.querySelectorAll(".panel-wrapper[data-panel]")]
            .map((node) => [node, node.getBoundingClientRect()])
            .filter(([, box]) => box.width > 0 && box.height > 0)
            .map(([node, box]) => [
              node.dataset.panel,
              [
                ...[
                  box.x - surface.x,
                  box.y - surface.y,
                  box.width,
                  box.height,
                ].map((value) => Math.round(value * 100) / 100),
                node.dataset.zone,
              ],
            ]),
        ),
      };
    });
  /** Drags a panel by its move handle to a point of the workspace. */
  const drag = async (panel, [x, y]) => {
    const { origin } = await shown();
    const grip = await page
      .locator(`.panel-wrapper[data-panel="${panel}"] .panel-move-handle`)
      .boundingBox();
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(origin[0] + x, origin[1] + y - 60, { steps: 10 });
    await page.mouse.move(origin[0] + x, origin[1] + y, { steps: 6 });
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(900);
  };
  const separator = (panel, edge) =>
    page.locator(
      `.panel-wrapper[data-panel="${panel}"] > .panel-resize-handle[data-edge="${edge}"]`,
    );
  const told = async (panel, edge) => {
    const handle = separator(panel, edge);
    const [min, now, max] = await Promise.all(
      ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map(async (name) =>
        Number(await handle.getAttribute(name)),
      ),
    );
    return { min, now, max };
  };
  /** The edges a panel has an outer handle at. */
  const edgesOf = (panel) =>
    page.evaluate(
      (id) =>
        [
          ...document.querySelectorAll(
            `.panel-wrapper[data-panel="${id}"] > .panel-resize-handle`,
          ),
        ]
          .map((handle) => handle.dataset.edge)
          .sort(),
      panel,
    );
  const press = async (panel, edge, key) => {
    await separator(panel, edge).focus();
    await page.keyboard.press(key);
    await page.waitForTimeout(700);
  };
  /**
   * Every outer handle, asked on its own frame's edge line (and 1 px to each side): the points
   * where another handle — or none — answers. Clusters stand 4 apart: the handles of two that
   * face each other must not lie over one another.
   */
  const strangers = () =>
    page.evaluate(() => {
      const surface = document
        .querySelector("aside.panel-dock-surface")
        .getBoundingClientRect();
      const faults = [];
      let points = 0;
      for (const handle of document.querySelectorAll(
        ".panel-wrapper[data-panel] > .panel-resize-handle",
      )) {
        const box = handle.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) continue;
        const frame = handle.parentElement.getBoundingClientRect();
        const edge = handle.dataset.edge;
        for (const off of [-1, 0, 1]) {
          const [x, y] =
            edge === "left" || edge === "right"
              ? [
                  (edge === "left" ? frame.left : frame.right) + off,
                  box.top + box.height / 2,
                ]
              : [
                  box.left + box.width / 2,
                  (edge === "top" ? frame.top : frame.bottom) + off,
                ];
          // (At the workspace's own edge the half outside is cut off.)
          if (
            x <= surface.left ||
            x >= surface.right ||
            y <= surface.top ||
            y >= surface.bottom
          )
            continue;
          points += 1;
          const hit = document
            .elementFromPoint(x, y)
            ?.closest(".panel-resize-handle");
          if (hit !== handle)
            faults.push(
              `${handle.parentElement.dataset.panel}.${edge}@${off} → ${
                hit
                  ? `${hit.parentElement.dataset?.panel ?? "splitter"}.${hit.dataset.edge}`
                  : "none"
              }`,
            );
        }
      }
      return { points, faults };
    });
  /** Pulls a panel's outer edge by a distance, grabbed on the edge's own line. */
  const pull = async (panel, edge, [dx, dy]) => {
    const frame = await page
      .locator(`.panel-wrapper[data-panel="${panel}"]`)
      .boundingBox();
    const box = await separator(panel, edge).boundingBox();
    const x =
      edge === "left"
        ? frame.x
        : edge === "right"
          ? frame.x + frame.width
          : box.x + box.width / 2;
    const y =
      edge === "top"
        ? frame.y
        : edge === "bottom"
          ? frame.y + frame.height
          : box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 6 });
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(800);
  };
  return {
    page,
    toggle,
    menu,
    shown,
    drag,
    told,
    edgesOf,
    press,
    separator,
    strangers,
    pull,
    size: async (next) => {
      await page.setViewportSize(next);
      await page.waitForTimeout(600);
    },
    reload: async () => {
      await page.reload();
      await ready();
    },
    shot: (file) => page.screenshot({ path: `${OUT}/${file}.png` }),
    close: () => context.close(),
  };
}

/** The area two boxes share. */
const shared = (a, b) =>
  Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) *
  Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
/** Nothing overlaps, everything inside the workspace, clusters at least the gap apart. */
function apart({ surface, frames }) {
  const list = Object.entries(frames);
  const faults = [];
  for (const [id, box] of list)
    if (
      box[0] < -0.5 ||
      box[1] < -0.5 ||
      box[0] + box[2] > surface[0] + 0.5 ||
      box[1] + box[3] > surface[1] + 0.5
    )
      faults.push(`${id} outside`);
  for (const [a, boxA] of list)
    for (const [b, boxB] of list) {
      if (a >= b) continue;
      if (shared(boxA, boxB) > 0.5) faults.push(`${a} over ${b}`);
      if (boxA[4] === boxB[4]) continue;
      // (Of different clusters: where they stand side by side or one above the other, the gap.)
      const across =
        Math.min(boxA[1] + boxA[3], boxB[1] + boxB[3]) -
        Math.max(boxA[1], boxB[1]);
      const down =
        Math.min(boxA[0] + boxA[2], boxB[0] + boxB[2]) -
        Math.max(boxA[0], boxB[0]);
      const gapAcross =
        Math.max(boxA[0], boxB[0]) -
        Math.min(boxA[0] + boxA[2], boxB[0] + boxB[2]);
      const gapDown =
        Math.max(boxA[1], boxB[1]) -
        Math.min(boxA[1] + boxA[3], boxB[1] + boxB[3]);
      if (across > 0.5 && gapAcross < GAP - 0.5 && down <= 0.5)
        faults.push(`${a} | ${b} ${gapAcross}`);
      if (down > 0.5 && gapDown < GAP - 0.5 && across <= 0.5)
        faults.push(`${a} / ${b} ${gapDown}`);
    }
  return faults;
}
const sizes = (frames, id) => frames[id]?.slice(2, 4);
const zoneOf = (frames, id) => frames[id]?.[4];

try {
  // A – F: the left side. 1700×720 — the workspace 1604×668.
  const LOW = { width: 1700, height: 720 };
  let b = await builder("adr354 cluster rooms live", LOW);
  await b.toggle(T.components, false);
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.menu(T.theme);
  const { surface } = await b.shown();
  const bottomLeft = [surface[0] / 6, (surface[1] * 5) / 6];
  await b.drag("theme", bottomLeft);
  const a = await b.shown();
  check(
    "A Navigator at the top left, Theme dropped at the bottom left: two clusters on one side, none over the other, 4 apart — Navigator at its own 320, Theme has the rest (344)",
    zoneOf(a.frames, "navigator") === "top-left" &&
      zoneOf(a.frames, "theme") === "bottom-left" &&
      apart(a).length === 0 &&
      same(sizes(a.frames, "navigator"), [228, 320]) &&
      same(sizes(a.frames, "theme"), [228, surface[1] - GAP - 320]) &&
      a.frames.theme[1] + a.frames.theme[3] === surface[1],
    { surface, frames: a.frames, faults: apart(a) },
  );
  await b.shot("a-two-clusters");

  await b.size({ width: 1700, height: 560 });
  const lower = await b.shown();
  await b.size(LOW);
  const back = await b.shown();
  check(
    "B the window 160 lower: still apart and inside — Theme gives first (184, its minimum is 160), the Navigator stays 320; back: as it was",
    apart(lower).length === 0 &&
      sizes(lower.frames, "navigator")[1] === 320 &&
      sizes(lower.frames, "theme")[1] === lower.surface[1] - GAP - 320 &&
      same(back.frames, a.frames),
    { lower: lower.frames, faults: apart(lower), back: back.frames },
  );

  await b.drag("theme", [(surface[0] * 5) / 6, surface[1] / 6]);
  const moved = await b.shown();
  await b.reload();
  const movedLoaded = await b.shown();
  check(
    "C Theme (shown 344 high) moved to the top right: its own 228×520 there, Navigator alone at 320 — loaded again, the same",
    zoneOf(moved.frames, "theme") === "top-right" &&
      same(sizes(moved.frames, "theme"), [228, 520]) &&
      same(sizes(moved.frames, "navigator"), [228, 320]) &&
      apart(moved).length === 0 &&
      same(movedLoaded.frames, moved.frames),
    { moved: moved.frames, loaded: movedLoaded.frames },
  );

  // (Back at the bottom left, then onto the Navigator's bottom edge.)
  await b.drag("theme", bottomLeft);
  const againTwo = await b.shown();
  const nav = againTwo.frames.navigator;
  await b.drag("theme", [nav[0] + nav[2] / 2, nav[1] + nav[3]]);
  const merged = await b.shown();
  await b.size({ width: 1700, height: 1100 });
  const mergedHigh = await b.shown();
  await b.size(LOW);
  check(
    "D Theme back at the bottom left (344 again), then dropped at the Navigator's bottom edge: one cluster, stacked 320 · 344; a high window shows both at their own heights (320 · 520)",
    same(againTwo.frames, a.frames) &&
      zoneOf(merged.frames, "theme") === "top-left" &&
      same(sizes(merged.frames, "navigator"), [228, 320]) &&
      same(sizes(merged.frames, "theme"), [228, surface[1] - GAP - 320]) &&
      merged.frames.theme[1] === 320 + GAP &&
      same(sizes(mergedHigh.frames, "theme"), [228, 520]),
    { merged: merged.frames, high: mergedHigh.frames },
  );
  await b.close();

  // E · F — a new project: two clusters again.
  b = await builder("adr354 boundary keyboard live", LOW);
  await b.toggle(T.components, false);
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.menu(T.theme);
  await b.drag("theme", bottomLeft);
  const e0 = await b.shown();
  const toldFull = await b.told("theme", "top");
  const navFull = await b.told("navigator", "bottom");
  await b.press("theme", "top", "End");
  const eEnd = await b.shown();
  await b.press("theme", "top", "Home");
  const eHome = await b.shown();
  const toldHome = await b.told("theme", "top");
  const navAfter = await b.told("navigator", "bottom");
  await b.press("navigator", "bottom", "End");
  const eNavEnd = await b.shown();
  const navEnd = await b.told("navigator", "bottom");
  check(
    "E Theme's top edge: the separator tells min 160 ≤ now 344 ≤ max 344 (now = the box; no farther than the Navigator leaves), End moves nothing, Home takes it to 160 — the Navigator is not pushed or pulled (320); then the Navigator's bottom edge reaches the room that is free (504) with End",
    same(toldFull, { min: 160, now: 344, max: 344 }) &&
      same(navFull, { min: 160, now: 320, max: 320 }) &&
      same(eEnd.frames, e0.frames) &&
      sizes(eHome.frames, "theme")[1] === 160 &&
      sizes(eHome.frames, "navigator")[1] === 320 &&
      toldHome.now === 160 &&
      toldHome.min === 160 &&
      toldHome.max === 344 &&
      navAfter.max === 504 &&
      sizes(eNavEnd.frames, "navigator")[1] === 504 &&
      navEnd.now === 504 &&
      apart(eNavEnd).length === 0,
    { toldFull, navFull, toldHome, navAfter, navEnd, frames: eNavEnd.frames },
  );
  await b.shot("e-boundary-keyboard");

  const fBefore = await b.shown();
  await b.toggle(T.components, true);
  const fOpened = await b.shown();
  await b.toggle(T.components, false);
  const fClosed = await b.shown();
  await b.toggle(T.components, true);
  const fAgain = await b.shown();
  await b.reload();
  const fLoaded = await b.shown();
  check(
    "F Components opened on the full left side: nothing overlaps or leaves the workspace (it stands beside the Navigator, not over Theme); closed: as before; opened again: as the first time — loaded again, the same",
    apart(fOpened).length === 0 &&
      fOpened.frames.components[0] > fOpened.frames.navigator[0] &&
      same(fClosed.frames, fBefore.frames) &&
      same(fAgain.frames, fOpened.frames) &&
      same(fLoaded.frames, fOpened.frames),
    { opened: fOpened.frames, faults: apart(fOpened), closed: fClosed.frames },
  );
  await b.shot("f-opened-on-a-full-side");
  await b.close();

  // G — across: Data and the right cluster. 1700×952 — the workspace 1604×900.
  b = await builder("adr354 data beside live", { width: 1700, height: 952 });
  await b.toggle(T.components, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.data, false);
  await b.toggle(T.design, true);
  await b.toggle(T.data, true);
  const g = await b.shown();
  const whole = g.surface[0];
  await b.toggle(T.design, false);
  const gAlone = await b.shown();
  await b.toggle(T.design, true);
  const gBeside = await b.shown();
  check(
    "G Data (as wide as the workspace by default) beside Design: up to it, 4 apart — not over it; Design closed: the whole width; opened: beside it again",
    apart(g).length === 0 &&
      g.frames.datatable[2] === whole - GAP - g.frames.properties[2] &&
      gAlone.frames.datatable[2] === whole &&
      same(gBeside.frames, g.frames),
    { beside: g.frames, alone: gAlone.frames, faults: apart(g) },
  );
  await b.shot("g-data-beside");
  const gHit = await b.strangers();
  check(
    "J Data and Design 4 apart: each outer handle answers on its own edge line and 1 px to each side — none lies over the other's",
    gHit.points > 0 && gHit.faults.length === 0,
    gHit,
  );
  // (A width of the user's own: the right edge dragged to 600 — grabbed on the edge's own line,
  //  Design's left edge 4 away.)
  const edge = await b.separator("datatable", "right").boundingBox();
  await b.page.mouse.move(
    g.origin[0] + g.frames.datatable[0] + g.frames.datatable[2],
    edge.y + edge.height / 2,
  );
  await b.page.mouse.down();
  await b.page.mouse.move(g.origin[0] + 700, edge.y + 40, { steps: 8 });
  await b.page.mouse.move(g.origin[0] + 600, edge.y + 40, { steps: 6 });
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const gSet = await b.shown();
  await b.toggle(T.design, false);
  const gSetAlone = await b.shown();
  await b.toggle(T.design, true);
  await b.reload();
  const gSetLoaded = await b.shown();
  check(
    "G Data given a width of its own (600): the same with Design closed, opened, and loaded again",
    gSet.frames.datatable[2] === 600 &&
      gSetAlone.frames.datatable[2] === 600 &&
      gSetLoaded.frames.datatable[2] === 600 &&
      apart(gSetLoaded).length === 0,
    { set: gSet.frames, alone: gSetAlone.frames, loaded: gSetLoaded.frames },
  );
  await b.close();

  // H — a cluster in the middle. Navigator (left) · Components moved to the top · Design (right).
  b = await builder("adr354 middle cluster live", { width: 1700, height: 952 });
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, true);
  await b.toggle(T.design, true);
  const h0 = await b.shown();
  await b.drag("components", [h0.surface[0] / 2, h0.surface[1] / 6]);
  const hTop = await b.shown();
  // (Its right edge dragged far to the right: it grows on both sides, as far as the two leave.)
  const right = await b.separator("components", "right").boundingBox();
  await b.page.mouse.move(right.x + right.width / 2, right.y + 60);
  await b.page.mouse.down();
  await b.page.mouse.move(right.x + 400, right.y + 60, { steps: 8 });
  await b.page.mouse.move(right.x + 1200, right.y + 60, { steps: 8 });
  await b.page.mouse.up();
  await b.page.waitForTimeout(800);
  const hWide = await b.shown();
  const hTold = await b.told("components", "right");
  await b.reload();
  const hLoaded = await b.shown();
  check(
    "H Components moved to the top (middle) between the Navigator and Design, then widened as far as it goes: it stands between the two, 4 apart on both sides — neither is pushed; the separator tells that width as its most; loaded again, the same",
    zoneOf(hTop.frames, "components") === "top" &&
      apart(hTop).length === 0 &&
      apart(hWide).length === 0 &&
      same(sizes(hWide.frames, "navigator"), sizes(hTop.frames, "navigator")) &&
      same(
        sizes(hWide.frames, "properties"),
        sizes(hTop.frames, "properties"),
      ) &&
      hWide.frames.components[2] > hTop.frames.components[2] &&
      hTold.now === hWide.frames.components[2] &&
      hTold.max === hTold.now &&
      same(hLoaded.frames, hWide.frames),
    { top: hTop.frames, wide: hWide.frames, told: hTold, faults: apart(hWide) },
  );
  await b.shot("h-middle-cluster");

  // I — frames delivered while a boundary is dragged for 5 s, against the page idle.
  const count = (ms) =>
    b.page.evaluate(
      (span) =>
        new Promise((resolve) => {
          let frames = 0;
          const start = performance.now();
          const tick = (now) => {
            frames += 1;
            if (now - start < span) requestAnimationFrame(tick);
            else resolve((frames * 1000) / (now - start));
          };
          requestAnimationFrame(tick);
        }),
      ms,
    );
  const idle = await count(2000);
  const grip = await b.separator("navigator", "bottom").boundingBox();
  const [gx, gy] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
  await b.page.mouse.move(gx, gy);
  await b.page.mouse.down();
  const dragging = count(5000);
  const until = Date.now() + 5000;
  for (let step = 0; Date.now() < until; step += 1)
    await b.page.mouse.move(gx, gy + 120 * Math.sin(step / 12));
  const delivered = await dragging;
  await b.page.mouse.up();
  await b.page.waitForTimeout(500);
  check(
    "I a boundary dragged for 5 s: the frames delivered are within 5 %p of the page idle",
    delivered >= idle * 0.95,
    {
      idleFps: Math.round(idle * 10) / 10,
      draggingFps: Math.round(delivered * 10) / 10,
      viewport: "1700x952",
      dpr: await b.page.evaluate(() => devicePixelRatio),
      visibility: await b.page.evaluate(() => document.visibilityState),
    },
  );
  await b.close();

  // J — the handles of two clusters one above the other, 4 apart (독립 확인 F2): the edge that
  //     is grabbed is the one that moves, and the other cluster is not resized for it.
  b = await builder("adr354 handles live", LOW);
  await b.toggle(T.components, false);
  await b.toggle(T.data, false);
  await b.toggle(T.navigator, true);
  await b.menu(T.theme);
  const low = (await b.shown()).surface;
  await b.drag("theme", [low[0] / 6, (low[1] * 5) / 6]);
  const j = await b.shown();
  const jHit = await b.strangers();
  await b.pull("theme", "top", [0, 60]);
  const jDown = await b.shown();
  await b.pull("navigator", "bottom", [0, -60]);
  const jUp = await b.shown();
  check(
    "J Navigator above Theme, 4 apart: every handle answers on its own edge line; Theme's top edge pulled 60 down — Theme is 60 lower, the Navigator as it was; the Navigator's bottom edge pulled 60 up — the Navigator is 60 lower, Theme as it was",
    jHit.points > 0 &&
      jHit.faults.length === 0 &&
      jDown.frames.theme[1] === j.frames.theme[1] + 60 &&
      jDown.frames.theme[3] === j.frames.theme[3] - 60 &&
      same(jDown.frames.navigator, j.frames.navigator) &&
      jUp.frames.navigator[3] === j.frames.navigator[3] - 60 &&
      same(jUp.frames.theme, jDown.frames.theme),
    { hit: jHit, before: j.frames, down: jDown.frames, up: jUp.frames },
  );
  await b.close();

  // K — a cluster of the middle held away from the middle by the one beside it (독립 확인 F1).
  //     Data (as wide as the workspace) moved to the top: beside Design it has the width up to
  //     it, and stands at the window's left edge — left of the middle.
  b = await builder("adr354 held middle live", { width: 1700, height: 952 });
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  await b.toggle(T.design, true);
  await b.toggle(T.data, true);
  const k0 = await b.shown();
  await b.drag("datatable", [k0.surface[0] / 2, k0.surface[1] / 6]);
  const kHeld = await b.shown();
  await b.pull("datatable", "right", [60, 0]);
  const kStill = await b.shown();
  await b.pull("datatable", "right", [-100, 0]);
  const kIn = await b.shown();
  const kTold = await b.told("datatable", "right");
  // (By the keyboard from there: a key moves that edge by 1 — the left one not at all.)
  for (let times = 0; times < 3; times += 1)
    await b.press("datatable", "right", "ArrowLeft");
  const kKeys = await b.shown();
  await b.pull("datatable", "right", [300, 0]);
  const kOut = await b.shown();
  await b.reload();
  const kLoaded = await b.shown();
  const ends = (frames) => [
    frames.datatable[0],
    frames.datatable[0] + frames.datatable[2],
  ];
  const beforeDesign = k0.frames.properties[0] - GAP;
  check(
    "K Data at the top (middle) beside Design — held at the window's left edge, left of the middle: its right edge pulled 60 out — no room, nothing moves; 100 in — that edge is 100 in, the left one as it was, the separator tells the width; ArrowLeft three times — 3 more in, the left one still; 300 out — up to Design again, no further, the left one still; Design never resized; loaded again, the same",
    zoneOf(kHeld.frames, "datatable") === "top" &&
      same(ends(kHeld.frames), [0, beforeDesign]) &&
      same(kStill.frames, kHeld.frames) &&
      same(ends(kIn.frames), [0, beforeDesign - 100]) &&
      kTold.now === kIn.frames.datatable[2] &&
      same(ends(kKeys.frames), [0, beforeDesign - 103]) &&
      same(kOut.frames, kHeld.frames) &&
      same(kLoaded.frames, kOut.frames) &&
      [kHeld, kIn, kOut].every(
        (state) =>
          apart(state).length === 0 &&
          same(state.frames.properties, k0.frames.properties),
      ),
    {
      held: kHeld.frames,
      still: kStill.frames,
      in: kIn.frames,
      told: kTold,
      keys: kKeys.frames,
      out: kOut.frames,
      loaded: kLoaded.frames,
    },
  );
  await b.shot("k-held-middle");
  await b.close();

  // L — the squeezed neighbor does not take back the room of the cluster being resized
  //     (user decision 2026-12-25). Components in the middle of the left, Theme under it.
  b = await builder("adr354 kept place live", { width: 1700, height: 952 });
  await b.toggle(T.navigator, false);
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.components, true);
  const l0 = (await b.shown()).surface;
  await b.drag("components", [l0[0] / 6, l0[1] / 2]);
  await b.menu(T.theme);
  const lAlone = await b.shown();
  await b.drag("theme", [l0[0] / 6, (l0[1] * 5) / 6]);
  const lBoth = await b.shown();
  await b.pull("components", "top", [0, 60]);
  const lDown = await b.shown();
  const lTold = await b.told("theme", "top");
  await b.reload();
  const lLoaded = await b.shown();
  await b.toggle(T.components, false);
  const lClosed = await b.shown();
  const bottomOf = (box) => box[1] + box[3];
  check(
    "L Components (left, middle) above a squeezed Theme: its top edge pulled 60 down — that edge is 60 lower, its bottom and Theme as they were; Theme's separator tells its height as its most; loaded again, the same; Components closed — Theme has its own height again",
    zoneOf(lBoth.frames, "components") === "left" &&
      zoneOf(lBoth.frames, "theme") === "bottom-left" &&
      lBoth.frames.theme[3] < lAlone.frames.theme[3] &&
      lDown.frames.components[1] === lBoth.frames.components[1] + 60 &&
      bottomOf(lDown.frames.components) === bottomOf(lBoth.frames.components) &&
      same(lDown.frames.theme, lBoth.frames.theme) &&
      lTold.max === lDown.frames.theme[3] &&
      same(lLoaded.frames, lDown.frames) &&
      lClosed.frames.theme[3] === lAlone.frames.theme[3] &&
      [lBoth, lDown].every((state) => apart(state).length === 0),
    {
      alone: lAlone.frames,
      both: lBoth.frames,
      down: lDown.frames,
      told: lTold,
      closed: lClosed.frames,
    },
  );
  await b.shot("l-kept-place");
  await b.close();

  // M — a panel opened above a cluster keeping its place, with no room there for it: the place
  //     is let go (user decision 2026-12-25). Navigator at the top, Components under it.
  b = await builder("adr354 place let go live", { width: 1700, height: 1152 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.components, true);
  await b.toggle(T.navigator, true);
  const m0 = (await b.shown()).surface;
  await b.drag("components", [m0[0] / 6, m0[1] / 2]);
  await b.pull("components", "bottom", [0, -280]);
  const mKept = await b.shown();
  await b.menu(T.theme);
  const mOpened = await b.shown();
  await b.reload();
  const mLoaded = await b.shown();
  check(
    "M Navigator above Components (made smaller, keeping its place): Theme opened into the Navigator's column — neither is squeezed (320 · 520), Components stands below them at the height it was given; loaded again, the same",
    zoneOf(mKept.frames, "components") === "left" &&
      mOpened.frames.navigator[3] === 320 &&
      mOpened.frames.theme[3] === 520 &&
      mOpened.frames.components[3] === mKept.frames.components[3] &&
      mOpened.frames.components[1] >= mOpened.frames.theme[1] + 520 + GAP &&
      same(mLoaded.frames, mOpened.frames) &&
      apart(mOpened).length === 0,
    { surface: m0, kept: mKept.frames, opened: mOpened.frames },
  );
  await b.shot("m-place-let-go");
  await b.close();

  // N — the columns of a cluster stand at its top. Components at the bottom left (520), the
  //     Navigator (320) dropped at its right edge: the Navigator's top is the cluster's.
  b = await builder("adr354 column edges live", { width: 1700, height: 1152 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.components, true);
  await b.toggle(T.navigator, true);
  const n0 = (await b.shown()).surface;
  await b.drag("components", [n0[0] / 6, (n0[1] * 5) / 6]);
  const nAlone = (await b.shown()).frames.components;
  await b.drag("navigator", [nAlone[0] + nAlone[2], nAlone[1] + nAlone[3] / 2]);
  const nBoth = await b.shown();
  const nEdges = {
    navigator: await b.edgesOf("navigator"),
    components: await b.edgesOf("components"),
  };
  await b.pull("navigator", "bottom", [0, 60]);
  const nPulled = await b.shown();
  await b.pull("navigator", "bottom", [0, 600]);
  const nEnd = await b.shown();
  const nTold = await b.told("navigator", "bottom");
  await b.reload();
  const nLoaded = await b.shown();
  check(
    "N Navigator (320) beside Components (520) at the bottom left: the Navigator has a handle at its bottom and none at its top, Components at its top and none at its bottom; the Navigator's bottom pulled 60 down is 60 lower — its top and Components as they were; pulled on, it stops at the workspace's edge (as high as Components), and its separator tells that as its most; loaded again, the same",
    zoneOf(nBoth.frames, "navigator") === "bottom-left" &&
      zoneOf(nBoth.frames, "components") === "bottom-left" &&
      nBoth.frames.navigator[1] === nBoth.frames.components[1] &&
      nBoth.frames.navigator[3] === 320 &&
      nBoth.frames.components[3] === 520 &&
      nEdges.navigator.includes("bottom") &&
      !nEdges.navigator.includes("top") &&
      nEdges.components.includes("top") &&
      !nEdges.components.includes("bottom") &&
      nPulled.frames.navigator[1] === nBoth.frames.navigator[1] &&
      nPulled.frames.navigator[3] === 380 &&
      nEnd.frames.navigator[1] === nBoth.frames.navigator[1] &&
      nEnd.frames.navigator[3] === 520 &&
      nTold.max === 520 &&
      [nPulled, nEnd].every((state) =>
        same(state.frames.components, nBoth.frames.components),
      ) &&
      same(nLoaded.frames, nEnd.frames) &&
      [nBoth, nPulled, nEnd].every((state) => apart(state).length === 0),
    {
      surface: n0,
      both: nBoth.frames,
      edges: nEdges,
      pulled: nPulled.frames,
      end: nEnd.frames,
      told: nTold,
    },
  );
  await b.shot("n-column-edges");
  await b.close();

  // O — the owner of a column comes back. Site | Components (Site dropped at the left edge of
  //     Components). 1468×852 — the workspace 1372×800.
  b = await builder("adr354 owner returns live", { width: 1468, height: 852 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, true);
  await b.menu(T.site);
  const oOpened = (await b.shown()).frames.components;
  await b.drag("site", [oOpened[0] + 2, oOpened[1] + oOpened[3] / 2]);
  const oTwo = await b.shown();
  await b.toggle(T.data, true);
  await b.menu(T.site); // closed: Components takes the column it left
  await b.toggle(T.navigator, true);
  await b.toggle(T.components, false); // Data takes the room it left
  const oFilled = await b.shown();
  await b.menu(T.site);
  const oBack = await b.shown();
  await b.reload();
  const oLoaded = await b.shown();
  check(
    "O Site | Components; Data opened, Site closed, the Navigator opened, Components closed (Data stands in Site's column); Site opened again: it has its column and its height (560), Data is back under the Navigator (320 · 476) — not squeezed in with Site beside room; loaded again, the same",
    oTwo.frames.site[0] < oTwo.frames.components[0] &&
      oFilled.frames.datatable[0] < oFilled.frames.navigator[0] &&
      oBack.frames.site[0] === 0 &&
      oBack.frames.site[3] === 560 &&
      oBack.frames.navigator[0] === oBack.frames.datatable[0] &&
      oBack.frames.navigator[0] > 0 &&
      oBack.frames.navigator[3] === 320 &&
      oBack.frames.datatable[3] === 476 &&
      same(oLoaded.frames, oBack.frames) &&
      apart(oBack).length === 0,
    { two: oTwo.frames, filled: oFilled.frames, back: oBack.frames },
  );
  await b.shot("o-owner-returns");
  await b.close();

  // P — a hidden panel in a cluster of another zone. Site moved to the bottom left and closed,
  //     Components moved there, Site opened: no room under Components (520 + 560 in 800).
  b = await builder("adr354 other zone live", { width: 1700, height: 852 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  await b.menu(T.site);
  const p0 = (await b.shown()).surface;
  await b.drag("site", [p0[0] / 6, (p0[1] * 5) / 6]);
  await b.menu(T.site);
  await b.toggle(T.components, true);
  await b.drag("components", [p0[0] / 6, (p0[1] * 5) / 6]);
  const pAlone = await b.shown();
  await b.menu(T.site);
  const pBoth = await b.shown();
  await b.reload();
  const pLoaded = await b.shown();
  check(
    "P Components at the bottom left, the hidden Site of that cluster opened: it stands beside Components, each at its own height (520 · 560) — not under it, squeezed; loaded again, the same",
    zoneOf(pAlone.frames, "components") === "bottom-left" &&
      zoneOf(pBoth.frames, "site") === "bottom-left" &&
      pBoth.frames.components[3] === 520 &&
      pBoth.frames.site[3] === 560 &&
      pBoth.frames.site[0] > pBoth.frames.components[0] &&
      same(pLoaded.frames, pBoth.frames) &&
      apart(pBoth).length === 0,
    { surface: p0, alone: pAlone.frames, both: pBoth.frames },
  );
  await b.shot("p-other-zone");
  await b.close();

  // Q — closed and opened again, the cluster is as it was. Data | Site · Theme (Site dropped at
  //     the right edge of Data; Theme, opened with no room under Data, stands in Site's column).
  //     Sending Theme back under Data would leave the panels short of less (324 → 284), and did
  //     so for a while: Theme changed columns each time Site was closed and opened.
  //     1468×852 — the workspace 1372×800.
  b = await builder("adr354 reopen as closed live", {
    width: 1468,
    height: 852,
  });
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  await b.toggle(T.data, true);
  await b.menu(T.theme);
  await b.menu(T.site);
  await b.menu(T.theme); // closed
  const qData = (await b.shown()).frames.datatable;
  await b.drag("site", [qData[0] + qData[2] - 2, qData[1] + qData[3] / 2]);
  await b.menu(T.theme);
  const qBefore = await b.shown();
  await b.menu(T.site);
  const qClosed = await b.shown();
  await b.menu(T.site);
  const qAgain = await b.shown();
  await b.reload();
  const qLoaded = await b.shown();
  check(
    "Q Data | Site · Theme (Theme stands in Site's column: 520 | 560 · 236); Site closed and opened again: the same frames — Theme does not go under Data; loaded again, the same",
    qBefore.frames.datatable[3] === 520 &&
      qBefore.frames.site[3] === 560 &&
      qBefore.frames.theme[3] === 236 &&
      qBefore.frames.theme[0] === qBefore.frames.site[0] &&
      qBefore.frames.site[0] > qBefore.frames.datatable[0] &&
      qClosed.frames.site === undefined &&
      same(qAgain.frames, qBefore.frames) &&
      same(qLoaded.frames, qBefore.frames) &&
      apart(qAgain).length === 0,
    { before: qBefore.frames, closed: qClosed.frames, again: qAgain.frames },
  );
  await b.shot("q-reopen-as-closed");
  await b.close();

  // R — opened and closed again, the cluster is as it was. Theme | Site (Site dropped at the
  //     right edge of Theme), Site closed, Data opened: no room under Theme, it stands in Site's
  //     column. Site opened: Data goes back under Theme (the panels short of less so). Site
  //     closed: Data has the room again — it did not, for a while (Data stayed under Theme or
  //     the two changed sides). 1700×852 — the workspace 1604×800.
  b = await builder("adr354 open and close live", { width: 1700, height: 852 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  await b.menu(T.site);
  await b.menu(T.theme);
  const rTheme = (await b.shown()).frames.theme;
  await b.drag("site", [rTheme[0] + rTheme[2] - 2, rTheme[1] + rTheme[3] / 2]);
  await b.menu(T.site); // closed
  await b.toggle(T.data, true);
  const rBefore = await b.shown();
  await b.menu(T.site);
  const rOpened = await b.shown();
  await b.reload();
  await b.menu(T.site); // closed, from what was saved
  const rAgain = await b.shown();
  check(
    "R Theme | Data (Data stands in the hidden Site's column, 520 | 520); Site opened: Data goes back under Theme (476 · 320 | 560); loaded again and Site closed: the frames of before — Data has the room Site left",
    rBefore.frames.theme[3] === 520 &&
      rBefore.frames.datatable[3] === 520 &&
      rBefore.frames.datatable[0] > rBefore.frames.theme[0] &&
      rOpened.frames.site[3] === 560 &&
      rOpened.frames.site[0] > rOpened.frames.theme[0] &&
      rOpened.frames.datatable[0] === rOpened.frames.theme[0] &&
      rOpened.frames.theme[3] === 476 &&
      rOpened.frames.datatable[3] === 320 &&
      same(rAgain.frames, rBefore.frames) &&
      apart(rAgain).length === 0,
    { before: rBefore.frames, opened: rOpened.frames, again: rAgain.frames },
  );
  await b.shot("r-open-and-close");
  await b.close();

  // S — a panel closed keeps its place while another is opened and closed. Components | Navigator
  //     (opened without room, beside), Components closed, Data opened: Navigator is the column's
  //     own. Data closed: it is as it was, and Components opened again stands on its left — it
  //     stood on its right (the two changed sides). 1700×852 — the workspace 1604×800.
  b = await builder("adr354 closed place live", { width: 1700, height: 852 });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, false);
  await b.toggle(T.components, true);
  await b.toggle(T.navigator, true);
  const sBefore = await b.shown();
  await b.toggle(T.components, false);
  await b.toggle(T.data, true);
  const sOpened = await b.shown();
  await b.toggle(T.data, false);
  await b.reload();
  await b.toggle(T.components, true); // opened, from what was saved
  const sAgain = await b.shown();
  check(
    "S Components | Navigator; Components closed, Data opened (Navigator | Data) and closed, loaded again, Components opened: the frames of before — Components on the left",
    sBefore.frames.components[0] < sBefore.frames.navigator[0] &&
      sBefore.frames.navigator[1] === sBefore.frames.components[1] &&
      sOpened.frames.navigator[0] < sOpened.frames.datatable[0] &&
      same(sAgain.frames, sBefore.frames) &&
      apart(sAgain).length === 0,
    { before: sBefore.frames, opened: sOpened.frames, again: sAgain.frames },
  );
  await b.shot("s-closed-place");
  await b.close();

  // T — Theme dropped under Components: the two squeezed in one column. Navigator opened (beside)
  //     and closed: they stand as before — Theme went on beside, into the room Navigator left.
  //     1700×900 — the workspace 1604×848.
  // U — Data dropped under them and Navigator opened again, the window made lower: Theme and Data
  //     keep their sides — in one lower than 484 the two changed sides.
  b = await builder("adr354 squeezed column live", {
    width: 1700,
    height: 900,
  });
  await b.toggle(T.data, false);
  await b.toggle(T.design, false);
  await b.toggle(T.navigator, false);
  await b.toggle(T.components, true);
  await b.menu(T.theme);
  const dropUnder = async (panel, target) => {
    const [x, y, width, height] = (await b.shown()).frames[target];
    await b.drag(panel, [x + width / 2, y + height]);
  };
  await dropUnder("theme", "components");
  const tBefore = await b.shown();
  await b.toggle(T.navigator, true);
  const tOpened = await b.shown();
  await b.reload();
  await b.toggle(T.navigator, false); // closed, from what was saved
  const tClosed = await b.shown();
  check(
    "T Theme dropped under Components (squeezed), Navigator opened beside, loaded again, closed: the frames of before",
    tBefore.frames.theme[0] === tBefore.frames.components[0] &&
      tBefore.frames.theme[3] < 400 &&
      tOpened.frames.navigator[0] > tOpened.frames.components[0] &&
      same(tClosed.frames, tBefore.frames),
    { before: tBefore.frames, opened: tOpened.frames, closed: tClosed.frames },
  );
  await b.shot("t-open-and-close");
  await b.toggle(T.data, true);
  await dropUnder("datatable", "theme");
  await b.toggle(T.navigator, true);
  const uSeen = [];
  for (const height of [
    720, 700, 660, 600, 552, 540, 532, 500, 460, 540, 700,
  ]) {
    await b.size({ width: 1700, height });
    const { surface, frames } = await b.shown();
    uSeen.push({
      height: surface[1],
      left: Object.keys(frames)
        .filter((id) => frames[id][0] === 0)
        .sort(),
      apart: apart({ surface, frames }),
    });
  }
  check(
    "U Components, Theme, Data | Navigator in windows 668 – 408 high and back: one column down to its minimums (648), and under that Data — no other — beside in every one",
    uSeen.every(
      ({ height, left, apart: faults }) =>
        same(
          left,
          height >= 648
            ? ["components", "datatable", "theme"]
            : ["components", "theme"],
        ) && faults.length === 0,
    ),
    uSeen,
  );
  await b.shot("u-low-window");
  await b.close();
} catch (error) {
  check("the run", false, {
    error: String(error.stack ?? error).slice(0, 800),
  });
} finally {
  check("no page error", errors.length === 0, errors.slice(0, 5));
  await browser.close(); // (the projects lived in this run's own browser profiles)
  const pass = results.filter(Boolean).length;
  console.log(`${LOCALE} ${pass}/${results.length}`);
  process.exit(pass === results.length ? 0 : 1);
}
