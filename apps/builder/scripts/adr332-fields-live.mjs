import assert from "node:assert/strict";
import { openPrototype } from "./adr332PrototypePage.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [fixture, out, publishUrl] = process.argv.slice(2);
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
for (const engine of process.env.BROWSER
  ? [process.env.BROWSER]
  : ["chrome", "webkit"]) {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await webkit.launch();
  try {
    const p = await browser.newPage({ locale: "en-US" });
    p.on("requestfailed", (request) =>
      console.error(request.failure()?.errorText, request.url()),
    );
    p.on("pageerror", (e) => console.error(e));
    p.setDefaultTimeout(12000);
    await openPrototype(p, url, fixture, "/scripts/adr332FieldPrototype.jsx");
    const title = p.locator("#title input");
    await title.focus();
    await title.evaluate((e) => {
      window.initialInput = e;
      e.setSelectionRange(1, 1);
    });
    if (engine === "chrome") {
      const cdp = await p.context().newCDPSession(p);
      await cdp.send("Input.imeSetComposition", {
        text: "ㄴ",
        selectionStart: 1,
        selectionEnd: 1,
      });
      await cdp.send("Input.imeSetComposition", {
        text: "나",
        selectionStart: 1,
        selectionEnd: 1,
      });
      await cdp.send("Input.insertText", { text: "나" });
    } else {
      await title.dispatchEvent("compositionstart", { data: "" });
      await title.dispatchEvent("compositionupdate", { data: "나" });
      await p.keyboard.insertText("나");
      await title.dispatchEvent("compositionend", { data: "나" });
    }
    assert.deepEqual(
      await title.evaluate((e) => [
        e.value,
        e.selectionStart,
        e === document.activeElement,
        e === window.initialInput,
      ]),
      ["가나다", 2, true, true],
    );
    await p.keyboard.press("Tab");
    assert.equal(
      await title.evaluate((e) => e === document.activeElement),
      false,
    );
    const day = p.locator('#date [data-type="day"]');
    assert.equal(Number(await day.innerText()), 1);
    await p.getByText("Target B").click();
    assert.equal(Number(await day.innerText()), 4);
    await day.focus();
    await p.keyboard.press("ArrowUp");
    assert.equal(Number(await day.innerText()), 4);
    assert.equal(await p.locator("#changes").innerText(), "0");
    await p.getByText("Allow changes").click();
    await day.focus();
    await p.keyboard.press("ArrowUp");
    assert.equal(Number(await day.innerText()), 5);
    assert.equal(await p.locator("#changes").innerText(), "1");
    const cases = [];
    for (const [kind, op, values, expected] of [
      ["number", "exists", [], { op: "exists" }],
      ...[-12, 125, 12.5].map((n) => [
        "number",
        "equals",
        [String(n)],
        { op: "equals", value: n },
      ]),
      ["number", "between", ["", "125"], { op: "between", value: ["", 125] }],
      ["number", "between", ["-12", ""], { op: "between", value: [-12, ""] }],
      ["date", "equals", ["2026-12-04"], { op: "equals", value: "2026-12-04" }],
    ]) {
      await p.getByLabel("Kind").selectOption(kind);
      await p.getByLabel("Comparison").selectOption(op);
      const inputs = p.locator("#filter input");
      assert.equal(await inputs.count(), values.length);
      for (const [index, v] of values.entries()) {
        assert.equal(await inputs.nth(index).evaluate((e) => e.type), kind);
        await inputs.nth(index).fill(v);
      }
      await p.getByText("Apply", { exact: true }).click();
      await p.getByText("Reopen", { exact: true }).waitFor();
      assert.deepEqual(
        JSON.parse(await p.locator("#condition").innerText()),
        expected,
      );
      await p.getByText("Reopen", { exact: true }).click();
      assert.deepEqual(
        await inputs.evaluateAll((es) => es.map((e) => e.value)),
        values,
      );
      cases.push(expected);
    }
    // 같은 브라우저의 전환 전 production 열 필터가 사용하는 native 날짜 키 순서를 재생한다.
    if (!publishUrl) throw Error("기준 Publish URL이 필요합니다.");
    const base = await browser.newPage({ locale: "en-US" });
    const document = JSON.parse(readFileSync(fixture, "utf8"));
    const collection = document.document.entries["data:collection:users"];
    collection.schema.find((field) => field.key === "status").type = "date";
    for (const row of collection.mockData) row.status = "2026-12-04";
    await base.goto(publishUrl);
    await base.locator("input[type=file]").setInputFiles({
      name: "date.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(document)),
    });
    await base.getByRole("button", { name: "Status", exact: true }).click();
    await base.getByRole("menuitem", { name: /^Filter/ }).click();
    async function dateKeys(input) {
      await input.page().bringToFront();
      await input.fill("2026-12-04");
      await input.focus();
      const keyboard = input.page().keyboard;
      for (
        let n = 0;
        n < 6 &&
        (await input.evaluate((el) => el === el.ownerDocument.activeElement));
        n++
      )
        await keyboard.press("Shift+Tab");
      await keyboard.press("Tab");
      assert.equal(
        await input.evaluate((el) => el === el.ownerDocument.activeElement),
        true,
      );
      const steps = [];
      for (const key of [
        "ArrowLeft",
        "ArrowUp",
        "ArrowRight",
        "ArrowDown",
        "Tab",
      ]) {
        await keyboard.press(key);
        steps.push(
          await input.evaluate((el) => ({
            value: el.value,
            focused: el === el.ownerDocument.activeElement,
          })),
        );
      }
      return steps;
    }
    const before = await dateKeys(
      base.locator('[role="dialog"][aria-label="Filter"] input[type=date]'),
    );
    await p.getByText("Test date in overlay").click();
    const after = await dateKeys(p.locator("#filter input[type=date]"));
    const details = (el) => ({
      html: el.outerHTML,
      dir: getComputedStyle(el).direction,
      indicator: getComputedStyle(el, "::-webkit-calendar-picker-indicator")
        .display,
      owner: el.closest("form")?.className,
    });
    writeFileSync(
      out + "/" + engine + "-native-date.json",
      JSON.stringify(
        {
          before,
          after,
          base: await base
            .locator('[role="dialog"][aria-label="Filter"] input[type=date]')
            .evaluate(details),
          sample: await p.locator("#filter input").evaluate(details),
        },
        null,
        2,
      ),
    );
    assert.deepEqual(after, before);
    await base.close();
    writeFileSync(
      out + "/" + engine + "-fields.json",
      JSON.stringify(
        {
          editor: "가나다",
          cursor: 2,
          dateChange: 1,
          nativeDateKeys: { before, after },
          ime:
            engine === "chrome" ? "CDP IME" : "composition events + insertText",
          cases,
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
}
