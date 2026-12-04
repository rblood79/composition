// G1. 기존 GanttNav의 원본 버튼과 실제 공개 화면의 키보드·작업 제어.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [fixture, out, url] = process.argv.slice(2);
for (const engine of ["chrome", "webkit"]) {
  const browser =
    engine === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await webkit.launch();
  try {
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1600, height: 1000 },
      reducedMotion: "reduce",
    });
    await p.goto(url);
    await p.locator("input[type=file]").setInputFiles({
      name: "toolbar.json",
      mimeType: "application/json",
      buffer: readFileSync(fixture),
    });
    const nav = p.getByRole("toolbar", { name: "Gantt navigation" }).first();
    const button = (name) => nav.getByRole("button", { name, exact: true });
    await nav.waitFor();
    writeFileSync(
      out + "/toolbar-before-" + engine + ".txt",
      await nav.ariaSnapshot(),
    );
    const today = button("Today");
    await today.focus();
    await p.keyboard.press("ArrowRight");
    const scale = nav.getByRole("button", { name: /Week/ });
    const afterArrow = await nav.evaluate((el) =>
      el.contains(document.activeElement)
        ? [
            document.activeElement?.textContent,
            document.activeElement?.getAttribute("aria-label"),
          ]
        : null,
    );
    await scale.focus();
    await p.keyboard.press("Enter");
    await p.getByRole("option", { name: "Month", exact: true }).click();
    await nav.getByRole("button", { name: /Month/ }).waitFor();
    await today.click();
    const heading = nav.locator('[data-catalog-id$="__period"]').first();
    const initial = await heading.innerText();
    await button("Previous period").click();
    await p.waitForFunction(
      ({ id, initial }) =>
        document.querySelector('[data-catalog-id="' + CSS.escape(id) + '"]')
          ?.textContent !== initial,
      { id: await heading.getAttribute("data-catalog-id"), initial },
    );
    await button("Next period").click();
    await p.waitForFunction(
      ({ id, initial }) =>
        document.querySelector('[data-catalog-id="' + CSS.escape(id) + '"]')
          ?.textContent === initial,
      { id: await heading.getAttribute("data-catalog-id"), initial },
    );
    await button("Zoom in").click();
    await button("Zoom out").click();
    const add = button("Add task");
    await add.click();
    const dialog = p.getByRole("dialog", { name: "Add task", exact: true });
    await dialog.waitFor();
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    writeFileSync(
      out + "/toolbar-" + engine + ".json",
      JSON.stringify(
        {
          initial,
          afterArrow,
          scale: "Month",
          focus: await add.evaluate((el) => el === document.activeElement),
          buttons: await nav.getByRole("button").allTextContents(),
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
}
