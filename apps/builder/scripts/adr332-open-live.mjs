// 실제 Builder와 Publish에서 저장한 Open을 확인한다. --prototype은 G0 대조군을 재현한다.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { openFixture } from "./adr332-fixture.mjs";

const [out, publishUrl] = process.argv.slice(2);
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const auth = JSON.parse(
  readFileSync("apps/builder/scripts/.auth-session.json"),
);
auth.origins = auth.origins.map((o) => ({ ...o, origin: url }));
const browser =
  process.env.BROWSER === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({
    storageState: auth,
    viewport: { width: 1920, height: 1080 },
    reducedMotion: "reduce",
    locale: "en-US",
  });
  if (process.argv.includes("--prototype"))
    await context.route(/\/codeCatalogLibrary\.ts(?:\?|$)/, async (route) => {
      const response = await route.fetch();
      const original = await response.text();
      const code = original.replace(
        "export async function buildCodeCatalogLibrary(",
        "async function baseLibrary(",
      );
      assert.notEqual(code, original);
      await route.fulfill({
        response,
        body:
          code +
          "\nimport {dialogPrototypeLibrary} from " +
          JSON.stringify(
            "/@fs" +
              process.cwd() +
              "/apps/builder/scripts/adr332PrototypeLibrary.ts",
          ) +
          ";\nexport async function buildCodeCatalogLibrary(theme){return dialogPrototypeLibrary(await baseLibrary(theme));}\n",
      });
    });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  // (ADR-334 — a timeline column stands only in a Gantt: no ordinary timeline Table.)
  await openFixture(page, url);
  const slots = await page.evaluate(() => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    return [...ws.root.domInputs.values()]
      .filter(
        (n) =>
          /__create$|__task-editor$|__column-filter$/.test(n.sourceId) ||
          // (ADR-334 — a placed Gantt owns its parts (project ids): its editor is the Modal
          //  straight in the Gantt, its add-task trigger holds the `addTask` button.)
          (n.ruleId === "Modal" &&
            ws.root.domInputs.get(n.parentId)?.ruleId === "Gantt") ||
          (n.ruleId === "DialogTrigger" &&
            n.children.some(
              (id) => ws.root.domInputs.get(id)?.props.slot === "addTask",
            )) ||
          (n.ruleId === "Modal" &&
            ws.root.domInputs.get(n.parentId)?.ruleId === "EventCalendar"),
      )
      .flatMap((n) => {
        const variants =
          n.ruleId === "Popover"
            ? ["exists", "equals", "between"]
            : ws.root.domInputs.get(n.parentId)?.ruleId === "EventCalendar"
              ? ["create", "detail", "empty"]
              : ["task"];
        return variants.map((variant) => ({
          id: n.id,
          type: n.ruleId,
          source: n.sourceId,
          variant,
        }));
      });
  });
  writeFileSync(out + "/slots.json", JSON.stringify(slots, null, 2));
  // (The Gantt's two dialogs are found — a stale lookup would skip them and still pass.)
  assert.equal(
    slots.filter((slot) => slot.type === "DialogTrigger").length,
    1,
    JSON.stringify(slots),
  );
  assert.equal(
    slots.filter((slot) => slot.type === "Modal" && slot.variant === "task")
      .length,
    1,
    JSON.stringify(slots),
  );
  const compareEditing = !process.argv.includes("--canvas-only");
  const compare = page.getByRole("button", {
    name: "Compare mode (Preview + Skia)",
  });
  if (compareEditing && (await compare.getAttribute("aria-pressed")) !== "true")
    await compare.click();
  const frame = page.frameLocator("iframe#previewFrame");
  if (compareEditing)
    await frame
      .locator(".react-aria-EventCalendar")
      .first()
      .waitFor({ timeout: 20000 });
  const design = page.getByRole("button", { name: "Design", exact: true });
  if ((await design.getAttribute("aria-pressed")) !== "true")
    await design.click();
  const results = [];
  for (const slot of slots) {
    const setOpen = (value) =>
      page.evaluate(
        ({ id, value }) => {
          const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
          ws.execute(
            commands.setFields({
              targets: [ws.positionOfRecord(id).target],
              props: { isOpen: { kind: "set", value } },
            }),
          );
        },
        { id: slot.id, value },
      );
    await page.evaluate(({ id, variant }) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const records = ws.root.domInputs;
      const body = records.get(id);
      const put = (r, key, value) =>
        ws.execute(
          commands.setFields({
            targets: [ws.positionOfRecord(r.id).target],
            props: { [key]: { kind: "set", value } },
          }),
        );
      if (["empty", "detail"].includes(variant)) {
        const owner = records.get(body.parentId);
        put(owner, "isReadOnly", true);
        if (variant === "empty") put(owner, "defaultDate", "2030-02-01");
      }
      if (body.ruleId === "Popover") {
        const bar = [...records.values()].find((r) => r.ruleId === "FilterBar");

        put(bar, "defaultQuery", {
          id: "scope",
          op: "and",
          items: [
            {
              id: "table-filter:status",
              fields: [["data:field:f-status"]],
              op: variant,
              ...(variant === "between" ? { value: [1, 12] } : {}),
            },
          ],
        });
      }
    }, slot);
    await page.evaluate((id) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      ws.selectItems([ws.itemOfRecord(id)]);
    }, slot.id);
    const open = page
      .locator('.panel-wrapper[data-panel="properties"]')
      .getByRole("button", { name: "Open", exact: true });
    await open.click({ timeout: 15000 });

    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    if (slot.type !== "DialogTrigger" && slot.variant !== "empty")
      await page
        .waitForFunction(
          (id) =>
            !!window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(id)
              ?.props.catalogDialogTarget,
          slot.id,
          { timeout: 3000 },
        )
        .catch(() => {});
    if (slot.variant !== "empty")
      await page
        .waitForFunction(
          (id) => {
            const { canvas, workspace } = window.__COMPOSITION_CATALOG__;
            const n = workspace.root.canvasInputs.get(id);
            const body =
              n.ruleId === "DialogTrigger"
                ? n.children
                    .map((key) => workspace.root.canvasInputs.get(key))
                    .find((child) => child.ruleId === "Modal")
                : n;
            return body && canvas.boundsOf(body.id)?.width > 0;
          },
          slot.id,
          { timeout: 4000 },
        )
        .catch(() => {});
    if (slot.variant === "exists") {
      const field = await page.evaluate((id) => {
        const { workspace: ws } = window.__COMPOSITION_CATALOG__;
        function find(owner) {
          if (!owner) return;
          if (owner.sourceId.endsWith("__to")) return owner;
          for (const child of owner.children) {
            const found = find(ws.root.canvasInputs.get(child));
            if (found) return found;
          }
        }
        const field = find(ws.root.canvasInputs.get(id));
        if (!field?.hidden)
          throw Error(
            "exists에서 끝 칸 " +
              JSON.stringify([
                field?.sourceId,
                field?.props,
                ws.root.canvasInputs.get(id)?.props,
              ]),
          );
        ws.selectItems([ws.itemOfRecord(field.id)]);
        return field.id;
      }, slot.id);
      const design = page.getByRole("button", { name: "Design", exact: true });
      if ((await design.getAttribute("aria-pressed")) !== "true")
        await design.click();
      const navigator = page.getByRole("button", {
        name: "Navigator",
        exact: true,
      });
      if ((await navigator.getAttribute("aria-pressed")) !== "true")
        await navigator.click();
      const layers = page.locator('[aria-label="Layers"]');
      await layers.waitFor({ timeout: 5000 });
      // Navigator가 보인 뒤 현재 원본의 조상을 펼친다. 가상 트리의 실제 행을 누른다.
      await page.evaluate((id) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        ws.selectItems([ws.itemOfRecord(id)]);
      }, field);
      const selected = layers.locator('[data-key="' + field + '"]');
      // 가상 목록은 스크롤 창에 들어온 행만 DOM에 올린다.
      for (let step = 0; step < 30 && !(await selected.count()); step++) {
        const moved = await layers.evaluate((tree) => {
          let box = tree;
          while (
            box &&
            (box.scrollHeight <= box.clientHeight + 1 ||
              !["auto", "scroll"].includes(getComputedStyle(box).overflowY))
          )
            box = box.parentElement;
          if (!box) return false;
          const previous = box.scrollTop;
          box.scrollBy(0, Math.max(28, box.clientHeight - 28));
          return box.scrollTop !== previous;
        });
        await page.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(done)),
            ),
        );
        if (!moved) break;
      }
      await selected.click({ timeout: 3000 });
      const panel = page.locator('.panel-wrapper[data-panel="properties"]');
      await panel.waitFor({ state: "visible" });
      const input = panel
        .locator("fieldset")
        .filter({ has: page.locator("legend", { hasText: /^Label$/ }) })
        .locator("input");

      assert.ok((await input.inputValue()).length > 0);
      await input.click();
      await input.press("ControlOrMeta+a");
      await input.pressSequentially("Upper limit", { delay: 20 });
      await input.press("Tab");
      await page
        .waitForFunction(
          (id) =>
            window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(id)
              ?.props.label === "Upper limit",
          field,
          { timeout: 3000 },
        )
        .catch(async (error) => {
          const evidence = await page.evaluate((id) => {
            const ws = window.__COMPOSITION_CATALOG__.workspace;
            return {
              record: id,
              value: ws.root.domInputs.get(id)?.props.label,
              selected: document
                .querySelector('[aria-label="Layers"] [aria-selected=true]')
                ?.getAttribute("data-key"),
              focus:
                document.activeElement?.id || document.activeElement?.tagName,
            };
          }, field);
          writeFileSync(
            out + "/p5-layer-failure.json",
            JSON.stringify(evidence, null, 2),
          );
          throw error;
        });
    }
    const row = await page.evaluate((id) => {
      const { workspace: ws, canvas } = window.__COMPOSITION_CATALOG__;
      const n = ws.root.domInputs.get(id);
      const body =
        n.ruleId === "DialogTrigger"
          ? n.children
              .map((cid) => ws.root.domInputs.get(cid))
              .find((c) => c.ruleId === "Modal")
          : n;
      const anchor =
        n.ruleId === "Popover" &&
        [...ws.root.domInputs.values()].find(
          (record) =>
            record.ruleId === "Column" &&
            record.props.key === "status" &&
            record.props.allowsFiltering,
        );
      return {
        anchor: anchor && canvas.boundsOf(anchor.id),
        open: n.props.isOpen,
        target: body?.props.catalogDialogTarget,
        unavailable: body?.props.catalogDialogUnavailable,
        fields: [...ws.root.canvasInputs.values()]
          .filter((r) => {
            if (!/__(from|to)$/.test(r.sourceId)) return false;
            let parent = r;
            while (parent && parent.id !== id)
              parent = ws.root.canvasInputs.get(parent.parentId);
            return !!parent;
          })
          .map((r) => ({
            id: r.id,
            hidden: r.hidden ?? false,
            box: canvas.boundsOf(r.id),
            label: r.props.label,
          })),
        parts: (() => {
          const parts = [];
          function visit(node) {
            if (!node) return;
            parts.push({
              id: node.id,
              source: node.sourceId,
              type: node.ruleId,
              value: node.props.value,
              hidden: node.hidden,
              box: canvas.boundsOf(node.id),
            });
            for (const child of node.children)
              visit(ws.root.canvasInputs.get(child));
          }
          visit(body && ws.root.canvasInputs.get(body.id));
          return parts;
        })(),
        column: body?.props.catalogDialogColumn,
        body: body?.id,
        hidden: body?.hidden,
        bounds: body && canvas.boundsOf(body.id),
        children: body?.children.map((cid) => [
          ws.root.domInputs.get(cid)?.ruleId,
          canvas.boundsOf(cid),
        ]),
      };
    }, slot.id);
    if (publishUrl) {
      const file = await page.evaluate(
        async (filepath) => {
          const { workspace } = window.__COMPOSITION_CATALOG__;
          const { buildCatalogProjectJson, catalogProjectContent } =
            await import(filepath);
          return await buildCatalogProjectJson(
            catalogProjectContent(workspace.runtime.graph),
            async () => null,
          );
        },
        "/@fs" +
          process.cwd() +
          "/packages/shared/src/catalog/runtime/exchange.ts",
      );
      writeFileSync(
        out +
          "/" +
          slot.source.split(":").at(-1) +
          "-" +
          slot.variant +
          ".json",
        file,
      );
      const publish = await context.newPage();
      const errors = [];
      publish.on("pageerror", (e) => errors.push(e.message));
      await publish.goto(publishUrl);
      await publish.locator("input[type=file]").setInputFiles({
        name: "open.json",
        mimeType: "application/json",
        buffer: Buffer.from(file),
      });
      const dialog = publish.locator("[role=dialog]:visible").first();
      try {
        await dialog.waitFor({ timeout: 4000 });
      } catch {
        console.log(slot.type, "Publish dialog was absent");
      }
      const surface = publish
        .locator(`[data-catalog-id="${row.body}"]:visible`)
        .first();
      if (await dialog.count())
        await publish.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect?.getTiming().iterations !== Infinity)
              .map((a) => a.finished.catch(() => {})),
          ),
        );
      await publish.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        );
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        );
      });
      if (await dialog.count()) {
        await publish.bringToFront();
        // WebKit can keep compositing a modal transition after getAnimations() resolves.
        await surface.evaluate(async (element) => {
          let previous = "";
          let stable = 0;
          const start = performance.now();
          while (stable < 6) {
            await new Promise(requestAnimationFrame);
            const rect = element.getBoundingClientRect();
            const current = [rect.x, rect.y, rect.width, rect.height].join(",");
            stable =
              current === previous &&
              !element.closest("[data-entering],[data-exiting]")
                ? stable + 1
                : 0;
            previous = current;
            if (performance.now() - start > 5000)
              throw Error("Dialog geometry did not settle");
          }
        });
      }
      row.publish = {
        surface: await surface.boundingBox({ timeout: 200 }).catch(() => null),
        errors,
        parts: await surface.locator("[data-catalog-id]").evaluateAll((nodes) =>
          nodes.map((el) => ({
            id: el.dataset.catalogId,
            box: el.getBoundingClientRect().toJSON(),
          })),
        ),
        dialogs: await dialog.count(),
        text: await dialog
          .locator("input")
          .evaluateAll((nodes) =>
            nodes.map((e) => [e.value, e.getAttribute("aria-label")]),
          ),
        body: await dialog.boundingBox({ timeout: 300 }).catch(() => null),
      };
      await publish.close();
      await page.bringToFront();
    }
    if (compareEditing) {
      const previewBody = frame
        .locator('[data-catalog-id="' + row.body + '"]:visible')
        .first();
      await previewBody
        .waitFor({
          state: slot.variant === "empty" ? "hidden" : "visible",
          timeout: 5000,
        })
        .catch(() => {});
      if (slot.type === "Modal" && slot.variant === "task") {
        const splitter = page.locator(".workspace-compare-splitter");
        await splitter.press("End");
        const field = previewBody.locator("input").first();
        await field.click({ timeout: 5000 });
        assert.equal(
          await field.evaluate(
            (element) => element.ownerDocument.activeElement === element,
          ),
          true,
        );
        await page.keyboard.press("Tab");
        assert.equal(
          await previewBody.evaluate(
            (element) =>
              element.ownerDocument.hasFocus() &&
              element.contains(element.ownerDocument.activeElement),
          ),
          true,
        );
      }
      row.preview = {
        open: await previewBody.count(),
        values: await previewBody
          .locator("input")
          .evaluateAll((nodes) => nodes.map((e) => e.value)),
      };
    }
    results.push({ ...slot, ...row });
    writeFileSync(out + "/p5-builder.json", JSON.stringify(results, null, 2));
    await setOpen(false);
    if (slot.variant === "between") {
      const readOpen = () =>
        page.evaluate(
          (id) =>
            window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(id)
              ?.props.isOpen,
          slot.id,
        );
      assert.equal(await readOpen(), false);
      await page.evaluate(() =>
        window.__COMPOSITION_CATALOG__.workspace.undo(),
      );
      assert.equal(await readOpen(), true);
      await page.evaluate(() =>
        window.__COMPOSITION_CATALOG__.workspace.redo(),
      );
      assert.equal(await readOpen(), false);
    }
  }
  writeFileSync(out + "/p5-builder.json", JSON.stringify(results, null, 2));
  // (ADR-334 — 8: no ordinary timeline Table's task editor; the Gantt's editor · add-task, the
  //  EventCalendar's three, the column filter's three.)
  assert.equal(slots.length, 8);
  for (const result of results) {
    if (result.variant === "empty") {
      assert.equal(result.unavailable, true);
      if (publishUrl) assert.equal(result.publish.dialogs, 0);
      if (compareEditing) assert.equal(result.preview.open, 0);
      continue;
    }
    if (compareEditing) assert.equal(result.preview.open, 1, result.source);
    if (publishUrl) {
      assert.equal(result.publish.dialogs, 1, result.source);
      assert.deepEqual(result.publish.errors, []);
      if (compareEditing)
        assert.deepEqual(
          result.preview.values,
          result.publish.text.map(([value]) => value),
        );
      if (!process.argv.includes("--prototype")) {
        const inputValues = result.publish.text.map(([value]) => value);
        const checked =
          result.variant === "task"
            ? ["title", "progress"]
            : ["create", "detail"].includes(result.variant)
              ? ["title", "start", "end"]
              : [];
        for (const name of checked) {
          const field = result.parts.find(
            (part) =>
              part.source.endsWith("__" + name) &&
              !part.hidden &&
              part.value !== undefined,
          );
          if (field)
            assert.ok(
              inputValues.includes(String(field.value)),
              result.variant + " " + name + " " + field.value,
            );
        }
      }
      for (const key of ["x", "y", "width", "height"])
        assert.ok(
          Math.abs(result.bounds[key] - result.publish.surface[key]) <= 1,
          result.source + " " + key,
        );
    }
    if (result.type === "Popover") {
      const count = { exists: 0, equals: 1, between: 2 }[result.variant];
      assert.equal(
        result.fields.filter((f) => !f.hidden).length,
        count,
        JSON.stringify(result),
      );
      assert.equal(result.fields.at(-1).label, "Upper limit");
    }
  }
  const filter = results.find((row) => row.type === "Popover");
  assert.ok(filter.anchor && filter.bounds);
  const horizontal =
    Math.min(
      filter.anchor.x + filter.anchor.width,
      filter.bounds.x + filter.bounds.width,
    ) - Math.max(filter.anchor.x, filter.bounds.x);
  assert.ok(
    horizontal > 0 &&
      Math.min(
        Math.abs(filter.anchor.y + filter.anchor.height + 8 - filter.bounds.y),
        Math.abs(filter.bounds.y + filter.bounds.height + 8 - filter.anchor.y),
      ) <= 1,
    JSON.stringify({ anchor: filter.anchor, body: filter.bounds }),
  );
  assert.ok(
    results
      .filter((row) => row.variant !== "empty")
      .every((row) => row.open && !row.hidden && row.bounds?.width > 0),
  );
} finally {
  await browser.close();
}
