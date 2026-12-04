// production Publish의 실제 열 메뉴에서 문자열 초안을 적용한 후 같은 열을 다시 연다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
const [fixture, url] = process.argv.slice(2);
const original = JSON.parse(readFileSync(fixture, "utf8"));
for (const engine of ["chrome", "webkit"]) {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await webkit.launch();
  try {
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1400, height: 1000 },
    });
    page.setDefaultTimeout(7000);
    const load = async (project) => {
      await page.goto(url);
      await page.locator("input[type=file]").setInputFiles({
        name: "filter.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(project)),
      });
      await page.getByRole("button", { name: "Status", exact: true }).waitFor();
      await page.waitForLoadState("networkidle");
    };
    const form = page.getByRole("dialog", { name: "Filter", exact: true });
    const open = async () => {
      await page.getByRole("button", { name: "Status", exact: true }).click();
      await page.getByRole("menuitem", { name: /^Filter/ }).click();
      await form.waitFor();
    };
    const action = async (name) => {
      await form.getByRole("button", { name, exact: true }).click();
      await form.waitFor({ state: "hidden" });
    };
    const compare = async (name) => {
      await form.getByRole("button", { name: /Condition/ }).click();
      await page.getByRole("option", { name, exact: true }).click();
    };
    await load(original);
    await open();
    for (const text of ["-12", "125", "12.5"]) {
      const value = form.getByRole("spinbutton", {
        name: "Value",
        exact: true,
      });
      assert.equal(await value.getAttribute("step"), "any");
      await value.fill(text);
      await action("Apply");
      await open();
      assert.equal(await value.inputValue(), text);
    }
    await compare("Between");
    const limits = form.getByRole("spinbutton");
    assert.equal(await limits.count(), 2);
    await limits.first().fill("");
    await limits.last().fill("12.5");
    await action("Apply");
    await open();
    assert.deepEqual(
      await limits.evaluateAll((inputs) => inputs.map((el) => el.value)),
      ["", "12.5"],
    );
    await compare("Has a value");
    assert.equal(await limits.count(), 0);
    await action("Apply");
    await open();
    assert.equal(await limits.count(), 0);
    await action("Clear");
    const dates = structuredClone(original);
    const collection = dates.document.entries["data:collection:users"];
    collection.schema.find((f) => f.key === "status").type = "date";
    for (const [i, row] of collection.mockData.entries())
      row.status = i % 2 ? "2026-11-23" : "2026-12-01";
    await load(dates);
    await open();
    const date = form.locator('input[type="date"]');
    await date.fill("2026-11-23");
    await date.press("ArrowUp");
    const result = await date.inputValue();
    assert.notEqual(result, "2026-11-23");
    await action("Apply");
    await open();
    assert.equal(await date.inputValue(), result);
    await action("Clear");
    console.log(
      engine,
      "음수·정수·소수·빈 범위 끝·값 없는 비교·native 날짜 재열기 통과",
    );
  } finally {
    await browser.close();
  }
}
