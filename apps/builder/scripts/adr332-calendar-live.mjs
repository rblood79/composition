// 실제 Builder에서 내보낸 문서로 일정 폼의 대상, 권한, 날짜 정밀도를 검증한다.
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
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const load = async (project) => {
      await page.goto(url);
      await page.locator("input[type=file]").setInputFiles({
        name: "calendar.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(project)),
      });
      await page.locator('[data-schedule-day="2026-11-23"]').waitFor();
      await page.waitForLoadState("networkidle");
    };
    await load(original);
    const create = page.getByRole("button", {
      name: "Create event",
      exact: true,
    });
    const form = page.locator('.react-aria-Modal [role="dialog"]').last();
    const title = form.getByRole("textbox", { name: "Title", exact: true });
    const allDay = form.getByRole("checkbox", { name: "All day" });
    const btn = (name) => form.getByRole("button", { name, exact: true });
    await create.click();
    assert.equal(await title.inputValue(), "");
    assert.equal(
      await title.evaluate((el) => el === document.activeElement),
      true,
    );
    assert.equal(await btn("Delete").count(), 0);
    await title.fill("검수 일정");
    await form.getByText("All day", { exact: true }).click();
    assert.equal(await allDay.isChecked(), true);
    assert.equal(
      await form
        .getByRole("spinbutton", { name: "hour, Start", exact: true })
        .count(),
      0,
    );
    await btn("Save").click();
    await form.waitFor({ state: "hidden" });
    await page.getByRole("radio", { name: "Agenda", exact: true }).click();
    const row = (name) => page.getByRole("row", { name: new RegExp(name) });
    await row("검수 일정").click();
    assert.equal(await allDay.isChecked(), true);
    await allDay.press("Space");
    await form
      .getByRole("spinbutton", { name: "hour, Start", exact: true })
      .waitFor();
    await title.fill("검수 일정 수정");
    await title.press("Enter");
    await form.waitFor({ state: "hidden" });
    await row("검수 일정 수정").click();
    assert.equal(await allDay.isChecked(), false);
    await btn("Delete").click();
    await form.waitFor({ state: "hidden" });
    assert.equal(await row("검수 일정").count(), 0);
    await row("Project kickoff").first().click();
    assert.equal(await title.inputValue(), "Project kickoff");
    await page.keyboard.press("Escape");
    await form.waitFor({ state: "hidden" });
    const readonly = structuredClone(original);
    const calendar = Object.values(readonly.document.entries).find(
      (el) =>
        el.definitionId === "lib:definition:origin-component-eventcalendar",
    );
    calendar.props.isReadOnly = { kind: "set", value: true };
    await load(readonly);
    assert.equal(await create.count(), 0);
    await page.locator('[data-schedule-day="2026-11-23"]').click();
    await row("Project kickoff").first().click();
    assert.equal(await title.inputValue(), "Project kickoff");
    assert.equal(await title.evaluate((el) => el.readOnly), true);
    assert.equal(await allDay.isDisabled(), true);
    assert.equal(await btn("Delete").count(), 0);
    assert.equal(await btn("Save").count(), 0);
    await btn("Close").click();
    await form.waitFor({ state: "hidden" });
    const korean = structuredClone(original);
    korean.document.entries[calendar.id].props.locale = {
      kind: "set",
      value: "ko-KR",
    };
    await load(korean);
    await create.click();
    const startParts = form
      .locator(".react-aria-DateField")
      .first()
      .locator("[data-type=year], [data-type=month], [data-type=day]");
    assert.deepEqual(
      await startParts.evaluateAll((parts) => parts.map((p) => p.dataset.type)),
      ["year", "month", "day"],
    );
    const day = startParts.locator("xpath=self::*[@data-type='day']");
    assert.equal(Number(await day.innerText()), 1);
    await day.press("ArrowUp");
    assert.equal(Number(await day.innerText()), 2);
    await page.keyboard.press("Escape");
    await form.waitFor({ state: "hidden" });
    await page.locator('[data-schedule-day="2026-11-23"]').click();
    await page
      .getByRole("row", { name: /Project kickoff/ })
      .first()
      .click();
    assert.equal(Number(await day.innerText()), 23);
    await page.keyboard.press("Escape");
    await form.waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    console.log(
      engine,
      "일정 생성·종일 전환·수정·삭제·대상 교체·읽기 전용 통과",
    );
  } finally {
    await browser.close();
  }
}
