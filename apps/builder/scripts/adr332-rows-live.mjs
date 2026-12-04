import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { openPrototype } from "./adr332PrototypePage.mjs";

const [fixture, out] = process.argv.slice(2);
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
for (const engine of ["chrome", "webkit"]) {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await webkit.launch();
  try {
    const p = await browser.newPage({ locale: "en-US" });
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => console.error(e));
    await openPrototype(p, url, fixture, "/scripts/adr332RowPrototype.jsx");
    await p.getByLabel("Candidates").waitFor();
    assert.equal(await p.locator("#parents").count(), 0);
    for (const n of [1, 200]) {
      await p.getByLabel("Candidates").selectOption(String(n));
      await p.locator("#parents button").first().click();
      await p.getByRole("option", { name: "Task 0", exact: true }).waitFor();
      assert.equal(
        await p.locator(".react-aria-ListBox").getByRole("option").count(),
        n,
      );
      await p.keyboard.press("End");
      await p.keyboard.press("Enter");
      assert.equal(await p.locator("#picked").innerText(), "task-" + (n - 1));
    }
    const trigger = (id) => p.locator('[data-row="' + id + '"] button').first();
    await trigger("B").click();
    const menu = p.getByRole("menu");
    await menu.waitFor();
    // 열린 메뉴의 focus를 이동하지 않고 목록 데이터가 갱신되는 상황.
    await p.locator("#reorder").evaluate((e) => e.click());
    assert.equal(await trigger("B").getAttribute("aria-expanded"), "true");
    assert.notEqual(await trigger("A").getAttribute("aria-expanded"), "true");
    await menu.getByRole("menuitem").first().click();
    assert.equal(await p.locator("#edits").innerText(), "B");
    await trigger("B").click();
    await p.locator("#delete").evaluate((e) => e.click());
    assert.equal(await menu.count(), 0);
    assert.notEqual(await trigger("C").getAttribute("aria-expanded"), "true");
    writeFileSync(
      out + "/" + engine + "-rows.json",
      JSON.stringify({
        candidates: [0, 1, 200],
        edited: "B",
        replacementOpen: false,
      }),
    );
  } finally {
    await browser.close();
  }
}
