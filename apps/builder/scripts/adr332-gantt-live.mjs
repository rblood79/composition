// contract 97 실제 Builder에서 내보낸 --ordinary-timeline 문서를 production Publish에서 연다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
const [fixture, url] = process.argv.slice(2);
if (!fixture || !url) throw Error("검증할 JSON과 Publish URL이 필요합니다.");
const buttonStyle = (el) => {
  const s = getComputedStyle(el);
  return [
    s.fontSize,
    s.fontWeight,
    s.padding,
    s.height,
    s.borderRadius,
    s.backgroundColor,
    s.color,
  ];
};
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
    await page.goto(url);
    await page.locator("input[type=file]").setInputFiles({
      name: "gantt.json",
      mimeType: "application/json",
      buffer: readFileSync(fixture),
    });
    const add = page
      .getByRole("button", { name: "Add task", exact: true })
      .first();
    await add.waitFor();
    await page.waitForLoadState("networkidle");
    const dialog = page.getByRole("dialog").last();
    const title = dialog.getByRole("textbox", { name: /Task/ });
    await add.click();
    await title.fill("추가한 작업");
    const parent = dialog.getByRole("button", { name: /Parent task/ });
    await parent.click();
    await page.getByRole("option", { name: "Planning", exact: true }).click();
    await dialog
      .getByRole("option", { name: "Informative", exact: true })
      .click();
    assert.equal(
      await dialog
        .getByRole("option", { name: "Informative", exact: true })
        .getAttribute("aria-selected"),
      "true",
    );
    await title.press("Enter");
    await dialog.waitFor({ state: "hidden" });
    await page.getByText("추가한 작업", { exact: true }).first().waitFor();
    await add.click();
    assert.equal(await title.inputValue(), "");
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await dialog.waitFor({ state: "hidden" });
    await add.click();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    console.log(engine, "작업 추가 · 부모 · 색상 · 다시 열기 통과");
    for (const initial of ["Project brief", "Plain table task"]) {
      const bar = (label) =>
        page.getByRole("button", { name: new RegExp("^" + label + ",") });
      const original = bar(initial).first();
      const table = original.locator(
        "xpath=ancestor::*[@data-catalog-id and (@role='grid' or @role='treegrid' or local-name()='table')][1]",
      );
      // 원래 이름이 바뀐 뒤에도 같은 소유 표를 찾는다.
      const tableId = await table.getAttribute("data-catalog-id");
      assert.ok(tableId);
      await original.click();
      assert.equal(await title.inputValue(), initial);
      const progress = dialog.getByRole("textbox", { name: "Progress (%)" });
      if (await progress.count())
        assert.equal(
          await progress.locator('xpath=ancestor::*[@role="group"]').count(),
          0,
        );
      const changed = initial + " 수정";
      await title.fill(changed);
      await title.press("Enter");
      await dialog.waitFor({ state: "hidden" });
      const owner = page.locator(`[data-catalog-id="${tableId}"]`);
      await owner
        .getByRole("button", { name: new RegExp("^" + changed + ",") })
        .waitFor();
      assert.equal(await bar(changed).count(), 1);
      const slot = owner.locator('[data-gantt-create="slot"]').first();
      await slot.focus();
      await slot.press("Enter");
      const created = initial + " 새 일정";
      await title.fill(created);
      await dialog.getByRole("button", { name: "Save", exact: true }).click();
      await dialog.waitFor({ state: "hidden" });
      await owner
        .getByRole("button", { name: new RegExp("^" + created + ",") })
        .waitFor();
      assert.equal(await bar(created).count(), 1);
      console.log(
        engine,
        initial,
        "선택한 표에서 막대 수정 · 빈 칸 생성 각각 한 번 통과",
      );
    }
    if (engine === "chrome") {
      const project = JSON.parse(readFileSync(fixture, "utf8"));
      const entries = project.document.entries;
      const button = Object.values(entries).find(
        (entry) =>
          entry.props?.label?.value === "Close" &&
          entry.definitionId === "lib:definition:origin-component-button",
      );
      const reference = entries["project:node:home-body"].children
        .map((id) => entries[id])
        .find((entry) => entry.definitionId === button.definitionId);
      const toolbar = Object.values(entries).find(
        (entry) => entry.definitionId === "lib:definition:gantt-nav",
      );
      const actions = toolbar.descendantOverrides.find((entry) =>
        entry.childIds?.includes(button.id),
      );
      const groupSize = {
        kind: "patch",
        address: {
          instances: [toolbar.id],
          templatePath: [
            "lib:template:gantt-nav",
            "lib:template:gantt-nav__create",
            "lib:template:gantt-nav__create__modal",
            "lib:template:gantt-nav__create__modal__dialog",
            "lib:template:gantt-nav__create__modal__form",
            actions.address.instances.at(-1),
          ],
        },
        props: {},
      };
      toolbar.descendantOverrides.push(groupSize);
      const sizes = [];
      for (const [size, variant] of [
        ["M", "secondary"],
        ["XL", "negative"],
      ]) {
        for (const entry of [button, reference]) {
          entry.props.size = { kind: "set", value: size };
          entry.props.variant = { kind: "set", value: variant };
        }
        // 팔레트 ButtonGroup과 같이 동작 줄이 자식 Button의 크기를 소유한다.
        groupSize.props.size = { kind: "set", value: size };
        reference.props.label = { kind: "set", value: "Palette reference" };
        await page.goto(url);
        await page.locator("input[type=file]").setInputFiles({
          name: "palette.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify(project)),
        });
        const palette = page.getByRole("button", {
          name: "Palette reference",
          exact: true,
        });
        await palette.waitFor().catch(async (error) => {
          console.error(await page.locator("body").innerText());
          throw error;
        });
        await page.waitForLoadState("networkidle");
        const expected = await palette.evaluate(buttonStyle);
        await add.click();
        const actual = await dialog
          .getByRole("button", { name: "Close", exact: true })
          .evaluate(buttonStyle);
        assert.deepEqual(actual, expected);
        sizes.push(parseFloat(actual[3]));
      }
      assert.ok(sizes[1] > sizes[0]);
      console.log(
        engine,
        "닫기 버튼 원본 M/secondary와 XL/negative의 computed style이 팔레트와 일치",
        sizes,
      );
    }
  } finally {
    await browser.close();
  }
}
