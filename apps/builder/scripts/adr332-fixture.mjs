// 실제 Builder 팔레트 명령으로 기준 문서를 만들고 Publish에서 다시 열 수 있게 내보낸다.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

import { pathToFileURL } from "node:url";

export async function openFixture(
  page,
  url,
  ordinaryTimeline = false,
  extraMenus = false,
) {
  await page.goto(url + "/dashboard");
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.keyboard.type("ADR-332 dialog fixture");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  const result = await page.evaluate(
    async ({ repo, ordinaryTimeline, extraMenus }) => {
      const {
        workspace: ws,
        commands: c,
        binding,
        palette,
      } = window.__COMPOSITION_CATALOG__;
      const { setFilterBarTargets } = await import(
        repo + "/packages/shared/src/catalog/commands/filterBar.ts"
      );
      const { buildCatalogProjectJson, catalogProjectContent } = await import(
        repo + "/packages/shared/src/catalog/runtime/exchange.ts"
      );
      const host = {
        graph: ws.runtime.graph,
        get records() {
          return ws.root.domInputs;
        },
        selection: () => [],
        itemOfRecord: (id) => ws.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      const put = (type, props) => {
        const plan = palette.catalogPaletteInsertPlan(host, type, props);
        ws.execute(plan.command);
        return plan.id;
      };
      // (ADR-334 — the Gantt is its own type, no longer a Table creation preset.)
      put("Gantt");
      put("EventCalendar");
      const table = put("Table");
      ws.execute(
        c.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:users",
              name: "Users",
              schema: ["id", "name", "type", "status"].map((key) => ({
                id: "f-" + key,
                key,
                type: key === "status" ? "number" : "string",
              })),
              useMockData: true,
              mockData: Array.from({ length: 1000 }, (_, i) => ({
                id: "p" + i,
                name: "User " + i,
                type: i % 2 ? "A" : "B",
                status: i,
              })),
            },
          ],
        }),
      );
      ws.execute(
        binding.catalogBindingCommand(
          [{ kind: "node", id: table }],
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
          }),
        ),
      );
      const col = [...ws.root.domInputs.values()].find(
        (r) => r.ruleId === "Column" && r.props.key === "status",
      );
      ws.execute(
        c.setFields({
          targets: [ws.positionOfRecord(col.id).target],
          props: { allowsFiltering: { kind: "set", value: true } },
        }),
      );
      if (extraMenus) {
        const { catalogColumnEditableCommand } = await import(
          repo + "/apps/builder/src/builder/catalogRuntime/tableEditableCell.ts"
        );
        ws.execute(
          catalogColumnEditableCommand(
            ws.runtime.graph,
            ws.positionOfRecord(col.id).target,
            true,
            ws.newId,
            { edit: (name) => "Edit " + name },
          ),
        );
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id: table }],
            props: { allowsRowPinning: { kind: "set", value: true } },
          }),
        );
      }
      const bar = put("FilterBar");
      ws.execute(setFilterBarTargets(bar, [table]));
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id: bar }],
          props: {
            defaultQuery: {
              kind: "set",
              value: {
                id: "filter-scope",
                op: "and",
                items: [
                  {
                    id: "c1",
                    fields: [["data:field:f-type"]],
                    op: "equals",
                    value: "A",
                  },
                ],
              },
            },
          },
        }),
      );
      for (const type of [
        "TextField",
        "Select",
        "Button",
        "DateField",
        "ColorSwatchPicker",
        "Cascader",
        "Menu",
      ])
        put(type);
      if (ordinaryTimeline) {
        const owner = put("Table");
        const find = (type) =>
          [...ws.root.domInputs.values()].filter(
            (r) => r.id.includes(owner) && r.ruleId === type,
          );
        const set = (id, key, value) =>
          ws.execute(
            c.setFields({
              targets: [ws.positionOfRecord(id).target],
              props: { [key]: { kind: "set", value } },
            }),
          );
        const columns = find("Column").filter(
          (r) => r.props.slot !== "selection",
        );
        const rows = find("Row");
        const cells = rows[0].children
          .map((id) => ws.root.domInputs.get(id))
          .filter((r) => r.ruleId === "Cell");
        set(cells[0].id, "children", "Plain table task");
        set(cells[1].id, "children", "2026-11-23");
        set(cells[2].id, "children", "2026-11-25");
        set(columns.at(-1).id, "columnKind", "timeline");
        set(columns.at(-1).id, "axisStart", "2026-11-23");
        set(columns.at(-1).id, "axisScale", "week");
      }
      const counts = {};
      for (const r of ws.root.domInputs.values())
        counts[r.ruleId] = (counts[r.ruleId] ?? 0) + 1;
      return {
        file: await buildCatalogProjectJson(
          catalogProjectContent(ws.runtime.graph),
          async () => null,
        ),
        counts,
      };
    },
    { repo: "/@fs" + process.cwd(), ordinaryTimeline, extraMenus },
  );
  return result;
}

async function main(out) {
  if (!out) throw Error("결과 폴더가 필요합니다.");
  const url = process.env.BUILDER_URL ?? "http://localhost:5173";
  const auth = JSON.parse(
    readFileSync("apps/builder/scripts/.auth-session.json"),
  );
  auth.origins = auth.origins.map((o) => ({ ...o, origin: url }));
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ storageState: auth, locale: "en-US" });
    const result = await openFixture(
      page,
      url,
      process.argv.includes("--ordinary-timeline"),
      process.argv.includes("--extra-menus"),
    );
    writeFileSync(out + "/fixture.json", result.file);
    writeFileSync(
      out + "/records.json",
      JSON.stringify(result.counts, null, 2),
    );
  } finally {
    await browser.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv[2]);
