#!/usr/bin/env node
// code-font-offline-live.mjs — 코드 서체 (Monoplex KR · 저장소의 파일) 를 외부 요청이 막힌 상태에서 본다.
//
//   Builder  Code · Kbd · OTP input 을 팔레트로 놓는다 (한글이 든 글자). Canvas 가 서체 파일을 받는다.
//   Preview  비교 모드 iframe — 그 요소가 Monoplex KR 로 그려지고 Canvas 의 상자 폭과 같다.
//   Publish  새 창 — 같은 서체, 서체를 받으러 나간 외부 요청 0.
//
// localhost 밖으로 가는 요청은 모두 끊는다 (폐쇄망). 끊긴 요청은 host 별로 적는다.
// 사용: dev 서버 (5173) 를 띄운 뒤
//   node apps/builder/scripts/code-font-offline-live.mjs [--out <dir>]   (BUILDER_URL 로 서버 지정)
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : undefined;
};
const BASE = (process.env.BUILDER_URL ?? "http://localhost:5173").replace(
  /\/$/,
  "",
);
const OUT = resolve(arg("--out") ?? "/private/tmp/code-font-offline-live");
mkdirSync(OUT, { recursive: true });

const FAMILY = "Monoplex KR";
const TEXT = { Code: 'status = "검수 완료" 0O 1lI', Kbd: "저장" };
const MONO_TEXT = "재고수량 1204 Bold";

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    resolve("apps/builder/scripts/.auth-session.json"),
    new URL(BASE).origin,
  ),
  viewport: { width: 1680, height: 1050 },
  locale: "en-US",
});
const blocked = new Map();
const fonts = [];
await context.route(
  (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
  (route) => {
    const host = new URL(route.request().url()).hostname;
    blocked.set(host, (blocked.get(host) ?? 0) + 1);
    return route.abort("internetdisconnected");
  },
);
context.on("response", (response) => {
  const url = new URL(response.url());
  if (/\.(ttf|woff2?)$/.test(url.pathname))
    fonts.push(`${response.status()} ${url.pathname}`);
});
const errors = [];
context.on("page", (p) =>
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 200))),
);

const page = await context.newPage();
page.setDefaultTimeout(30000);
await page.goto(`${BASE}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const name = page.getByRole("textbox", { name: /project name/i });
await name.fill("zz-code-font-offline");
await name.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForSelector(".app:not(.builder-booting)");
await page.waitForTimeout(800);

async function place(label) {
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await search.waitFor();
  }
  await search.fill(label);
  await page.waitForTimeout(400);
  const item = page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${label}$`, "i") })
    .first();
  if (!(await item.isVisible().catch(() => false))) {
    const shown = await page.locator("button.list-item").allTextContents();
    await page.screenshot({ path: join(OUT, `palette-${label}.png`) });
    throw new Error(
      `팔레트에 「${label}」 가 없다 — 보이는 항목: ${shown.join(" | ")}`,
    );
  }
  await item.click();
  await page.waitForTimeout(1200);
}
/** 프로젝트가 가진 그 type 의 record 들. */
const recordsOf = (type) =>
  page.evaluate((type) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.canvasInputs.values()]
      .filter((r) => ws.root.typeOf(r) === type)
      .map((r) => r.id);
  }, type);
/** 팔레트에 없는 type (Code · Kbd) 은 편집 명령으로 넣는다 — AI · 코드 보기가 쓰는 길과 같다. */
const insert = (type, text) =>
  page.evaluate(
    ([type, text]) => {
      const { workspace, commands } = window.__COMPOSITION_CATALOG__;
      const library = workspace.runtime.graph.library;
      const definitionId = [
        `lib:definition:${type.toLowerCase()}`,
        `lib:definition:type-${type}`,
      ].find((id) => library.definitions.has(id));
      if (!definitionId) throw new Error(`${type} 의 정의가 없다`);
      const id = `project:node:code-font-${type.toLowerCase()}`;
      workspace.execute(
        commands.insertNodes({
          parent: { kind: "node", id: "project:node:home-body" },
          entries: [
            {
              kind: "node",
              id,
              definitionId,
              children: [],
              props: { children: { kind: "set", value: text } },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: workspace.newId,
        }),
      );
      workspace.session.clearSelection();
    },
    [type, text],
  );
/** 사용자의 편집과 같은 명령으로 값을 쓴다. */
const setFields = (id, fields) =>
  page.evaluate(
    ([id, fields]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const wrap = (o) =>
        o &&
        Object.fromEntries(
          Object.entries(o).map(([k, v]) => [k, { kind: "set", value: v }]),
        );
      ws.selectRecords([id]);
      const snapshot = ws.session.getSnapshot();
      ws.execute(
        commands.setFields({
          targets: snapshot.selection.map((item) => item.target),
          breakpoint: snapshot.breakpoint,
          props: wrap(fields.props),
          visual: wrap(fields.visual),
        }),
      );
      ws.selectRecords([]);
    },
    [id, fields],
  );

// --otp-only: OTP input 하나만 있는 문서 — 그 숫자의 서체는 record 가 아니라 rule 의 도형이 갖는다.
//   Canvas 가 그 서체를 받는지 본다 (Code · Kbd 가 먼저 받아 두면 가려진다).
if (process.argv.includes("--otp-only")) {
  await place("OTP input");
  const otp = (await recordsOf("OtpInput"))[0];
  await setFields(otp, { props: { value: "407192" } });
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Alt+Digit2");
  await page.waitForTimeout(3000);
  const code = await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.canvasInputs.values()]
      .map((r) => r.derivedProps?._otpCode)
      .find((value) => typeof value === "string");
  });
  await page.screenshot({ path: join(OUT, "otp-only-canvas.png") });
  const checks = {
    "OTP 칸에 값이 실렸다": code === "407192",
    "Canvas 가 저장소의 ttf 를 받았다": fonts.some((f) =>
      /^200 .*\/fonts\/MonoplexKR-Regular\.ttf$/.test(f),
    ),
    "페이지 오류 0": errors.length === 0,
  };
  const result = {
    base: BASE,
    code,
    fonts: [...new Set(fonts)],
    blocked: Object.fromEntries(blocked),
    errors,
    checks,
    pass: Object.values(checks).every(Boolean),
  };
  writeFileSync(join(OUT, "otp-only.json"), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
  process.exit(result.pass ? 0 : 1);
}

const ids = {};
for (const type of ["Code", "Kbd"]) {
  await insert(type, TEXT[type]);
  ids[type] = (await recordsOf(type))[0];
}
await place("OTP input");
ids.OtpInput = (await recordsOf("OtpInput"))[0];
// 글꼴 「Monospace」 를 고른 굵은 글자 — 굵은 face 가 없어 두 쪽 모두 Regular 를 그려야 한다.
await place("Text");
ids.Text = (await recordsOf("Text")).at(-1);
await setFields(ids.Text, {
  props: { children: MONO_TEXT },
  visual: { fontFamily: "monospace", fontWeight: 700 },
});
// Components 패널이 페이지 왼쪽 위를 가린다 — 닫고 본다.
await page.evaluate(() => document.activeElement?.blur());
await page.keyboard.press("Alt+Digit2");
await page.waitForTimeout(2500);

const builder = await page.evaluate(
  ([ids, family]) => {
    const { canvas } = window.__COMPOSITION_CATALOG__;
    return {
      domFace: document.fonts.check(`14px "${family}"`),
      bounds: Object.fromEntries(
        Object.entries(ids).map(([type, id]) => [
          type,
          id ? canvas.boundsOf(id) : null,
        ]),
      ),
    };
  },
  [ids, FAMILY],
);
await page.screenshot({ path: join(OUT, "builder-canvas.png") });

/** DOM 쪽 (Preview iframe · Publish 창) 의 그 요소들 — 서체, 상자, 글자 폭. */
const domState = (frame) =>
  frame.evaluate(
    async ([family, mono]) => {
      await document.fonts.ready;
      const read = (el) => {
        if (!el) return null;
        const style = getComputedStyle(el);
        const range = document.createRange();
        range.selectNodeContents(el);
        const box = el.getBoundingClientRect();
        // 그 글자를 코드 서체만으로 쟀을 때의 폭 — 실제로 그 서체로 그려졌는지의 근거
        const context = document.createElement("canvas").getContext("2d");
        context.font = `${style.fontWeight} ${style.fontSize} "${family}"`;
        const text = el.textContent ?? el.value ?? "";
        return {
          text,
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontSize: style.fontSize,
          width: +box.width.toFixed(2),
          height: +box.height.toFixed(2),
          textWidth: +range.getBoundingClientRect().width.toFixed(2),
          monoWidth: +context.measureText(text).width.toFixed(2),
        };
      };
      return {
        face: [...document.fonts]
          .filter((face) => face.family.replace(/"/g, "") === family)
          .map((face) => `${face.weight} ${face.status}`),
        check: document.fonts.check(`14px "${family}"`),
        Code: read(document.querySelector("code")),
        Kbd: read(document.querySelector("kbd")),
        OtpInput: read(document.querySelector("[data-otp-cell]")),
        Text: read(
          [...document.querySelectorAll("body *")].find(
            (el) => el.childElementCount === 0 && el.textContent === mono,
          ),
        ),
      };
    },
    [FAMILY, MONO_TEXT],
  );

const compare = page.locator('.header [aria-label*="Compare mode"]').first();
if (!(await compare.isVisible().catch(() => false)))
  throw new Error(
    `비교 모드 버튼이 없다 — header 의 aria-label: ${(
      await page
        .locator(".header [aria-label]")
        .evaluateAll((els) =>
          els.map((el) => `${el.tagName}:${el.getAttribute("aria-label")}`),
        )
    ).join(" | ")}`,
  );
await compare.click();
await page.locator("iframe#previewFrame").waitFor();
await page.waitForTimeout(3500);
const preview = await domState(page.frame({ url: /preview\.html/ }));
await page.screenshot({ path: join(OUT, "builder-compare.png") });
await page.locator('.header [aria-label*="Skia"]').first().click();

const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^Preview$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//);
await pub.waitForTimeout(3500);
// OTP 칸에 숫자를 넣어 그 글자의 서체를 본다 (빈 칸에는 글자가 없다).
await pub.locator(".react-aria-OtpInput input").first().focus();
await pub.keyboard.type("407192");
await pub.waitForTimeout(500);
const publish = await domState(pub);
await pub.screenshot({ path: join(OUT, "publish.png") });

const near = (a, b, slack = 0.6) => Math.abs(a - b) <= slack;
const checks = {
  "Canvas 가 저장소의 ttf 를 받았다": fonts.some((f) =>
    /^200 .*\/fonts\/MonoplexKR-Regular\.ttf$/.test(f),
  ),
  "DOM 이 저장소의 woff2 를 받았다": fonts.some((f) =>
    /^200 .*\/fonts\/MonoplexKR-Regular\.woff2$/.test(f),
  ),
  "Preview: 코드 서체가 실렸다": preview.face.some((f) => /loaded/.test(f)),
  "Publish: 코드 서체가 실렸다": publish.face.some((f) => /loaded/.test(f)),
  ...Object.fromEntries(
    ["Code", "Kbd", "Text"].flatMap((type) => [
      [
        `${type}: Preview 의 글자가 코드 서체 폭이다`,
        !!preview[type] &&
          near(preview[type].textWidth, preview[type].monoWidth, 0.1),
      ],
      [
        `${type}: Publish 의 글자가 코드 서체 폭이다`,
        !!publish[type] &&
          near(publish[type].textWidth, publish[type].monoWidth, 0.1),
      ],
      [
        `${type}: Canvas 상자 폭 = Preview 상자 폭`,
        !!preview[type] &&
          !!builder.bounds[type] &&
          near(builder.bounds[type].width, preview[type].width),
      ],
      [
        `${type}: Canvas 상자 높이 = Preview 상자 높이`,
        !!preview[type] &&
          !!builder.bounds[type] &&
          near(builder.bounds[type].height, preview[type].height),
      ],
    ]),
  ),
  "굵게 청한 Monospace 글자: DOM 이 합성하지 않는다 (폭 = Regular 폭)":
    !!preview.Text &&
    preview.Text.fontWeight === "700" &&
    near(preview.Text.textWidth, preview.Text.monoWidth, 0.1),
  "OtpInput: Publish 의 칸이 코드 서체로 숫자를 그린다":
    !!publish.OtpInput &&
    publish.OtpInput.text === "4" &&
    publish.OtpInput.fontFamily.startsWith(`"${FAMILY}"`) &&
    near(publish.OtpInput.textWidth, publish.OtpInput.monoWidth, 0.1),
  "서체를 받으러 나간 외부 요청 0 (Google · Adobe)": ![...blocked.keys()].some(
    (host) => /typekit|googleapis|gstatic/.test(host),
  ),
  "페이지 오류 0": errors.length === 0,
};
const result = {
  base: BASE,
  ids,
  builder,
  preview,
  publish,
  fonts: [...new Set(fonts)],
  blocked: Object.fromEntries(blocked),
  errors,
  checks,
  pass: Object.values(checks).every(Boolean),
};
writeFileSync(join(OUT, "result.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
process.exit(result.pass ? 0 : 1);
