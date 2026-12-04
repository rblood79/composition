// 표의 행 메뉴와 셀 편집기가 현재 행의 상태만 바꾸는지 실제 Publish에서 확인한다.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const [fixture, url] = process.argv.slice(2);
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1920, height: 1080 },
    });
    await page.goto(url);
    await page.locator("input[type=file]").setInputFiles(fixture);
    const edit = page
      .getByRole("button", { name: "Edit Status", includeHidden: true })
      .first();
    const cell = edit.locator(
      "xpath=ancestor::*[@role='gridcell' or @role='rowheader'][1]",
    );
    async function openCell() {
      await cell.scrollIntoViewIfNeeded();
      await cell.hover();
      await edit.click();
      return page.getByRole("dialog", { name: "Edit cell" });
    }
    let editor = await openCell();
    const original = await editor.getByRole("textbox").inputValue();
    await editor.getByRole("textbox").fill("13");
    await editor.getByRole("button", { name: "Cancel" }).click();
    editor = await openCell();
    assert.equal(await editor.getByRole("textbox").inputValue(), original);
    await editor.getByRole("textbox").fill("7");
    await editor.getByRole("button", { name: "Save" }).click();
    await editor.waitFor({ state: "hidden" });
    assert.match(await cell.innerText(), /7/);

    const pin = page.locator(".table-row-pin-button").first();
    const row = pin.locator("xpath=ancestor::*[@role='row'][1]");
    await row.hover();
    await pin.click();
    await page.getByRole("menuitem", { name: "Pin to top" }).click();
    const pinned = page.locator('[role="row"][data-pinned-row="top"]').first();
    await pinned.waitFor();
    await pinned.hover();
    await pinned.locator(".table-row-pin-button").click();
    await page.getByRole("menuitem", { name: "Unpin" }).click();
    await pinned.waitFor({ state: "detached" });
    console.log(engine.name(), "셀 취소·저장, 행 고정·해제 통과");
  } finally {
    await browser.close();
  }
}
