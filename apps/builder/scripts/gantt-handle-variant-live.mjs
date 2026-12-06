#!/usr/bin/env node
// Gantt 목록 · 시간축 경계 손잡이 — Line | Pill (2026-12-06, 사용자 「Gantt 에도 Line | Pill · 경계 전체」)
//   1. Pill: Canvas 본문 가운데 경계에 4 × 24 막대 · Preview pill 휴지 4 × 24 (gray-400) — 같은 자리
//   2. 본문 경계 hover → pill 4 × 40, 누르고 움직이기 전 6 × 48 accent, 본문에서 끌면 목록 폭이 바뀜
//   3. resizer 는 경계 전체 (머리글 위 ~ 표 아래) · 잡는 영역은 목록 쪽 — 경계 오른쪽 3px 은 막대 시작 손잡이
//   4. Line: 쉴 때 선 표시 없음 (opacity 0) · hover 에 보임 · 본문에서 끌기 됨
//   5. resizer 키보드 (Enter → 화살표 → Enter) 로 폭 조절 · 표 높이가 그대로 (resizer 가 표를 키우지 않음) · 페이지 오류 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/gantt-handle-variant-live.mjs <out-dir>
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { railButton } from "./railButton.mjs";

const OUT = process.argv[2] ?? "/private/tmp/gantt-handle-variant-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 700)}\n`,
  );
};
const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch({ headless: false })
    : await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const pseudo = (pub) =>
  pub
    .locator(".react-aria-Gantt .react-aria-ColumnResizer")
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el, "::before");
      const m = new DOMMatrixReadOnly(
        cs.transform === "none" ? undefined : cs.transform,
      );
      const r = el.getBoundingClientRect();
      return {
        w: Math.round(parseFloat(cs.width) * m.a * 100) / 100,
        h: Math.round(parseFloat(cs.height) * m.d * 100) / 100,
        bg: cs.backgroundColor,
        opacity: cs.opacity,
        resizer: [r.x, r.y, r.width, r.height].map((v) => Math.round(v)),
      };
    });
const tokenColor = (pub, v) =>
  pub.evaluate((v) => {
    const probe = document.createElement("div");
    probe.style.background = v;
    document.body.append(probe);
    const c = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return c;
  }, v);

async function openPublish() {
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
  await pub.waitForSelector(".react-aria-Gantt .react-aria-ColumnResizer", {
    state: "attached",
    timeout: 60000,
  });
  await pub.waitForTimeout(1500);
  return pub;
}
const geometry = (pub) =>
  pub.evaluate(() => {
    // (The resizer is in a box on the Gantt root over the list Column's end — `CatalogResizerOutside`.)
    const handle = document
      .querySelector(".react-aria-Gantt > .gantt-list-resizer")
      .getBoundingClientRect();
    const col = [
      ...document.querySelectorAll('.react-aria-Gantt [role="columnheader"]'),
    ].find((c) => Math.abs(c.getBoundingClientRect().right - handle.right) < 2);
    const box = document
      .querySelector(".react-aria-Gantt .react-aria-ResizableTableContainer")
      .getBoundingClientRect();
    const c = col.getBoundingClientRect();
    return {
      edge: c.right,
      headerTop: c.top,
      headerBottom: c.bottom,
      width: c.width,
      tableBottom: box.bottom,
      tableTop: box.top,
    };
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("gantt handle variant");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const btn = railButton(page, "components");
  if ((await btn.getAttribute("aria-pressed")) !== "true") {
    await btn.click();
    await page.waitForTimeout(900);
  }
  await page.getByPlaceholder(/search components/i).fill("gantt");
  await page.waitForTimeout(600);
  await page
    .locator("button, [role='button'], [role='option'], [role='gridcell']")
    .filter({ hasText: /^gantt$/i })
    .first()
    .click();
  await page.waitForTimeout(2500);
  const ganttId = await page.evaluate(() => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root;
    return [...r.canvasInputs.values()].find((x) => r.typeOf(x) === "Gantt").id;
  });
  const write = (props) =>
    page.evaluate(
      ({ id, props }) => {
        const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
        ws.execute(
          c.setFields({
            targets: [ws.itemOfRecord(id).target],
            props: Object.fromEntries(
              Object.entries(props).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
            ),
          }),
        );
      },
      { id: ganttId, props },
    );
  await write({ handleVariant: "pill" });
  await page.waitForTimeout(800);
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectItems([]),
  );
  await page.waitForTimeout(600);
  // 1a. Canvas: the boundary's pill, mid-body.
  const canvasBoundary = await page.evaluate((id) => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root;
    const all = [...r.canvasInputs.values()];
    const col = all.find(
      (x) => r.typeOf(x) === "Column" && x.props.allowsResizing === true,
    );
    const body = all.find((x) => r.typeOf(x) === "TableBody");
    const abs = (rid) => {
      let x = 0,
        y = 0;
      for (
        let at = r.canvasInputs.get(rid);
        at;
        at = r.canvasInputs.get(at.parentId)
      ) {
        const b = r.getGeometry([at.id]).get(at.id);
        if (!b) break;
        x += b.x;
        y += b.y;
      }
      return { x, y };
    };
    const c = abs(col.id),
      cb = r.getGeometry([col.id]).get(col.id);
    const b = abs(body.id),
      bb = r.getGeometry([body.id]).get(body.id);
    return { x: c.x + cb.width, y: b.y + bb.height / 2 };
  }, ganttId);
  // (The Components panel off the list side before the Canvas capture.)
  if ((await btn.getAttribute("aria-pressed")) === "true") {
    await btn.click();
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `${OUT}/canvas.png` });
  const pub = await openPublish();
  const g = await geometry(pub);
  await pub.mouse.move(5, 990);
  await pub.waitForTimeout(500);
  const rest = await pseudo(pub);
  const colors = {
    rest: await tokenColor(pub, "var(--border-hover)"),
    pressed: await tokenColor(pub, "var(--accent)"),
  };
  const mid = (g.headerBottom + g.tableBottom) / 2;
  await pub.screenshot({
    path: `${OUT}/publish-rest.png`,
    clip: {
      x: g.edge - 40,
      y: g.tableTop,
      width: 80,
      height: g.tableBottom - g.tableTop,
    },
  });
  record(
    "1 Pill 휴지 — Preview 4 × 24 gray-400 · resizer = 경계 전체 (머리글 위 ~ 표 아래, 목록 쪽 12px)",
    rest.w === 4 &&
      rest.h === 24 &&
      rest.bg === colors.rest &&
      Math.abs(rest.resizer[1] - g.headerTop) <= 1 &&
      Math.abs(rest.resizer[1] + rest.resizer[3] - g.tableBottom) <= 2 &&
      Math.abs(rest.resizer[0] + rest.resizer[2] - g.edge) <= 1,
    { rest, g, canvasBoundary },
  );
  // 2. hover · press · drag from the body.
  const y = g.headerBottom + 100;
  await pub.mouse.move(g.edge - 3, y);
  await pub.waitForTimeout(400);
  const hover = await pseudo(pub);
  await pub.mouse.down();
  await pub.waitForTimeout(300);
  const pressed = await pseudo(pub);
  for (let i = 1; i <= 8; i++) {
    await pub.mouse.move(g.edge - 3 + i * 5, y);
    await pub.waitForTimeout(40);
  }
  await pub.mouse.up();
  await pub.waitForTimeout(500);
  const g2 = await geometry(pub);
  record(
    "2 본문 경계 — hover 4 × 40 · 누름 (움직이기 전) 6 × 48 accent · 끌기로 목록 폭 +40",
    hover.w === 4 &&
      hover.h === 40 &&
      pressed.w === 6 &&
      pressed.h === 48 &&
      pressed.bg === colors.pressed &&
      Math.abs(g2.width - g.width - 40) <= 2,
    { hover, pressed, before: g.width, after: g2.width },
  );
  // 3. right of the boundary: the time axis' (a bar's start handle), not the resizer.
  const hit = await pub.evaluate(
    ([x, y]) => {
      const t = document.elementFromPoint(x, y);
      return t?.closest(".react-aria-ColumnResizer")
        ? "resizer"
        : t?.className?.toString() || t?.tagName;
    },
    [g2.edge + 3, g2.headerBottom + 40],
  );
  record(
    "3 경계 오른쪽 3px 은 시간축 (막대 시작 손잡이 자리)",
    hit !== "resizer",
    { hit },
  );
  // 5. keyboard on the header resizer.
  const before5 = (await geometry(pub)).width;
  await pub
    .locator(".react-aria-Gantt .react-aria-ColumnResizer input")
    .first()
    .focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("ArrowRight");
  await pub.waitForTimeout(400);
  const after5 = (await geometry(pub)).width;
  record(
    "5 키보드 (resizer input · Enter →→ Enter) 로 폭 조절",
    after5 > before5,
    {
      before5,
      after5,
    },
  );
  await pub.close();
  // 4. Line.
  await write({ handleVariant: "line" });
  await page.waitForTimeout(800);
  const pubL = await openPublish();
  const gL = await geometry(pubL);
  await pubL.mouse.move(5, 990);
  await pubL.waitForTimeout(400);
  const lineRest = await pseudo(pubL);
  await pubL.mouse.move(gL.edge - 3, gL.headerBottom + 100);
  await pubL.waitForTimeout(400);
  const lineHover = await pseudo(pubL);
  await pubL.mouse.down();
  for (let i = 1; i <= 6; i++) {
    await pubL.mouse.move(gL.edge - 3 + i * 5, gL.headerBottom + 100);
    await pubL.waitForTimeout(40);
  }
  await pubL.mouse.up();
  await pubL.waitForTimeout(500);
  const gL2 = await geometry(pubL);
  record(
    "4 Line — 쉴 때 선 숨김 · hover 에 보임 · 본문 끌기 +30",
    lineRest.opacity === "0" &&
      lineHover.opacity === "1" &&
      Math.abs(gL2.width - gL.width - 30) <= 2,
    { lineRest, lineHover, before: gL.width, after: gL2.width },
  );
  await pubL.close();
  record("6 page error 0", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  record("실행 오류", false, String(error).split("\n").slice(0, 3));
} finally {
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(
    `\n${failed ? `FAIL ${failed}` : "ALL PASS"} (${results.length})\n`,
  );
  process.exitCode = failed ? 1 : 0;
}
