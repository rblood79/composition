// Business action — isolated test project, intercepted endpoint.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT =
  process.argv[2] ?? ".agent/runs/2026-12-16-ontology-remaining/artifacts";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1920, height: 1100 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const SERVER_MESSAGE = "이미 가입된 주소입니다";
const RULE_MESSAGE = "admin 은 쓸 수 없습니다";

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("form validation live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await page.waitForTimeout(1500);

  // Place a Form; its first field is named `username` (the palette's Email field is `email`).
  const placed = await page.evaluate(async (repo) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const r = ws.root;
    const ctx = {
      graph: ws.runtime.graph,
      records: ws.root.domInputs,
      selection: () => [],
      itemOfRecord: (i) => ws.itemOfRecord(i),
      pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
      newId: ws.newId,
    };
    const before = new Set(r.canvasInputs.keys());
    ws.execute(h.palette.catalogPaletteInsertPlan(ctx, "Form").command);
    const form = [...r.canvasInputs.values()].find(
      (x) => r.typeOf(x) === "Form" && !before.has(x.id),
    );
    const fields = [];
    const visit = (id) => {
      const x = r.canvasInputs.get(id);
      if (!x) return;
      if (["TextField", "TextArea"].includes(r.typeOf(x)))
        fields.push({ record: x.id, source: x.sourceId, type: r.typeOf(x) });
      x.children.forEach(visit);
    };
    visit(form.id);
    const { setFields } = await import(
      `/@fs${repo}/packages/shared/src/catalog/commands/index.ts`
    );
    ws.execute(
      setFields({
        targets: [{ kind: "node", id: fields[0].source }],
        props: { name: { kind: "set", value: "username" } },
        label: "Edit properties",
      }),
    );
    ws.selectItems([ws.itemOfRecord(fields[0].record)]);
    return { form: form.sourceId, formRecord: form.id, fields };
  }, REPO);
  await page.waitForTimeout(1000);

  const endpoint = await page.evaluate(
    async ({ repo, form }) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      // (The app's own module instances — after an edit the dev server serves them with `?t=`.)
      const loaded = (path) =>
        performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((name) => new URL(name).pathname === path)
          .at(-1) ?? path;
      const { useDataStore } = await import(
        loaded("/src/builder/stores/data.ts")
      );
      const { toEndpointDraft } = await import(
        loaded("/src/builder/stores/utils/dataChange.ts")
      );
      await useDataStore.getState().applyDataChange({
        ops: [
          {
            op: "define_api_server",
            server: {
              id: "api",
              key: "api",
              baseUrl: "https://api.example.test",
            },
          },
        ],
        origin: "user",
      });
      const created = await useDataStore.getState().createApiEndpoint({
        name: "signup",
        method: "POST",
        serverId: "api",
        path: "/signup",
        headers: [],
        queryParams: [],
        bodyType: "json",
        responseMapping: { dataPath: "" },
      });
      // (The endpoint editor's response path row — `save({responseMapping})` → a define_endpoint draft.)
      // (The store is the document's projection — wait for the created endpoint to come back.)
      let current;
      for (let i = 0; i < 40 && !current; i += 1) {
        current = [...useDataStore.getState().apiEndpoints.values()].find(
          (item) => item.id === created.id,
        );
        if (!current) await new Promise((r) => setTimeout(r, 100));
      }
      if (!current)
        throw new Error(
          `endpoint not projected: ${JSON.stringify([...useDataStore.getState().apiEndpoints.keys()])}`,
        );
      await useDataStore.getState().applyDataChange({
        ops: [
          {
            op: "define_endpoint",
            endpoint: toEndpointDraft({
              ...current,
              responseMapping: { dataPath: "", errorsPath: "errors" },
            }),
          },
        ],
        origin: "user",
      });
      const { catalogInteractionsCommand, catalogNewInteraction } =
        await import("/src/builder/catalogRuntime/interactions.ts");
      const h = window.__COMPOSITION_CATALOG__;
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:accounts",
              name: "Accounts",
              useMockData: true,
              schema: [{ id: "username", key: "username", type: "string" }],
              mockData: [],
              actions: [
                {
                  id: "save",
                  name: "Signup",
                  allowed: {
                    field: "username",
                    values: ["alice@example.test"],
                  },
                  refusal: "Account blocked",
                  endpointId: created.id,
                },
              ],
            },
          ],
        }),
      );
      const owner = { ownerId: form };
      ws.execute(
        catalogInteractionsCommand(
          owner,
          [
            catalogNewInteraction(
              owner,
              "onSubmit",
              [
                {
                  opcode: "invokeCollectionAction",
                  collectionId: "data:collection:accounts",
                  actionId: "save",
                  value: "!event.formData",
                },
                { opcode: "toast", message: "saved" },
              ],
              ws.newId,
            ),
          ],
          "Rules",
        ),
      );
      await new Promise((r) => setTimeout(r, 300));
      const entry = ws.runtime.graph.getEntry(`data:endpoint:${created.id}`);
      return { id: created.id, mapping: entry?.responseMapping };
    },
    { repo: REPO, form: placed.form },
  );
  record(
    "2 endpoint 필드 오류 경로 → 문서 endpoint responseMapping.errorsPath",
    endpoint.mapping?.errorsPath === "errors",
    endpoint,
  );
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectItems([]),
  );
  await page.waitForTimeout(500);

  // 3 – 5. Publish, the endpoint answered by a route (422 with field errors, then 200).
  const sent = [];
  let answer = 422;
  await context.route("https://api.example.test/**", async (route) => {
    sent.push(route.request().postData());
    if (answer === 422)
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({ errors: { username: SERVER_MESSAGE } }),
      });
    else
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: 1 }),
      });
  });
  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.setViewportSize({ width: 1920, height: 1100 });
  await pub.waitForURL((u) => String(u) !== "about:blank", { timeout: 30000 });
  await pub.waitForSelector("form", { timeout: 60000 });
  await pub.waitForTimeout(1500);
  const field = (n) =>
    pub.locator("form .react-aria-TextField, form .react-aria-TextArea").nth(n);
  const inputOf = (n) => field(n).locator("input, textarea").first();
  const count = await pub
    .locator("form .react-aria-TextField, form .react-aria-TextArea")
    .count();
  // (The other fields get valid values — only the rule and the server refuse.)
  for (let n = 1; n < count; n += 1) {
    const input = inputOf(n);
    const type = await input.getAttribute("type");
    await input.fill(type === "email" ? `user${n}@example.test` : `value ${n}`);
  }

  const send = async (name) => {
    await inputOf(0).fill(name);
    await pub.locator('form button[type="submit"]').first().click();
    await pub.waitForTimeout(700);
  };
  await send("blocked@example.test");
  record(
    "blocked",
    sent.length === 0 &&
      (await pub.locator("body").innerText()).includes("Account blocked"),
    sent.length,
  );
  await send("alice@example.test");
  record(
    "server refusal",
    sent.length === 1 &&
      !(await pub.locator("body").innerText()).includes("saved"),
    sent.length,
  );
  answer = 200;
  await send("alice@example.test");
  record(
    "success",
    sent.length === 2 &&
      (await pub.locator("body").innerText()).includes("saved"),
    sent.length,
  );
  await pub.screenshot({ path: OUT + "/action.png" });
  writeFileSync(OUT + "/action.json", JSON.stringify({ results, errors }));
  if (errors.length || results.some((r) => !r.pass)) process.exitCode = 1;
} finally {
  await browser.close();
}
