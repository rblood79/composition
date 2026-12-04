// production Publish에서 같은 조건 행 원본을 쓰는 A·B의 순서, 값, 열림 상태를 확인한다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [fixture, url] = process.argv.slice(2);
const project = JSON.parse(readFileSync(fixture, "utf8"));
const bar = Object.values(project.document.entries).find(
  (entry) => entry.definitionId === "lib:definition:origin-component-filterbar",
);
const query = bar.props.defaultQuery.value;
query.items.push({ ...query.items[0], id: "condition-b", value: "B" });
for (const name of ["chrome", "webkit"]) {
  const browser =
    name === "chrome"
      ? await chromium.launch({ channel: "chrome" })
      : await webkit.launch();
  try {
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1400, height: 1000 },
    });
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await page.locator("input[type=file]").setInputFiles({
      name: "conditions.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
    await page.getByRole("button", { name: "Edit conditions" }).click();
    const tree = page.getByRole("treegrid", { name: "Conditions" });
    const row = (value) =>
      tree.getByRole("row", { name: "type Equals " + value, exact: true });
    const actions = async (value, action) => {
      await row(value)
        .getByRole("button", { name: "Condition actions" })
        .click();
      const menu = page.getByRole("menu", { name: "Condition actions" });
      await menu.getByRole("menuitem", { name: action, exact: true }).click();
      await menu.waitFor({ state: "hidden" });
    };
    await actions("B", "Move up");
    await tree
      .getByRole("row", { name: "type Equals B", exact: true })
      .first()
      .waitFor();
    assert.match(
      await tree.getByRole("row").first().ariaSnapshot(),
      /row "type Equals B"/,
    );
    await row("B").getByRole("button", { name: "B", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "Filter", exact: true });
    await editor.waitFor().catch(async (error) => {
      console.error(
        (await page.locator("body").ariaSnapshot()).slice(-4300),
        errors,
      );
      throw error;
    });
    assert.equal(
      await editor
        .getByRole("textbox", { name: "Value", exact: true })
        .inputValue(),
      "B",
    );
    await editor
      .getByRole("textbox", { name: "Value", exact: true })
      .fill("BB");
    await editor.getByRole("button", { name: "Apply", exact: true }).click();
    await row("BB").waitFor();
    assert.equal(await row("A").count(), 1);
    await actions("BB", "Delete");
    await row("BB").waitFor({ state: "detached" });
    await page
      .getByRole("button", { name: "Add condition", exact: true })
      .click();
    const search = page.getByRole("searchbox");
    await search.fill("type");
    await page.getByRole("menuitem", { name: "type", exact: true }).click();
    await page
      .getByRole("menuitemradio", { name: "Has a value", exact: true })
      .click();
    assert.equal(await editor.count(), 0);
    assert.equal(await row("A").count(), 1);
    assert.equal(await tree.getByRole("row").count(), 2);
    assert.deepEqual(errors, []);
    console.log(name, "B 재정렬·단독 변경·삭제, 새 조건 검색·추가, A 보존");
  } finally {
    await browser.close();
  }
}
