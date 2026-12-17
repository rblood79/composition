import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { seedAppPages } from "./perfAppFixture.mjs";

test("app-pages는 Toolbar 세 버튼과 Card 배치 영역을 명시해 측정 입력을 보존한다", async () => {
  const inserted = [];
  const atomic = [];
  const flat = [];
  const pages = [{ id: "home" }];
  const state = {
    currentPageId: "home",
    elements: [{ id: "body", page_id: "home", type: "body" }],
    pages,
    insertTree(_parent, nodes) {
      flat.push(...nodes);
    },
    appendPageShell(page) {
      pages.push(page);
    },
    activatePage() {},
  };
  const graph = {
    library: {
      definitions: new Map([["Toolbar", { templateRootId: "toolbar-root" }]]),
    },
    getEntry() {},
  };
  const workspace = {
    runtime: { graph },
    root: { domInputs: new Map() },
    session: { clearSelection() {} },
    execute() {},
    itemOfRecord() {},
    newId: (() => {
      let id = 0;
      return () => `node-${id++}`;
    })(),
  };
  await runInNewContext(`(${seedAppPages.toString()})()`, {
    window: {
      __composition_STORE__: { getState: () => state },
      __COMPOSITION_CATALOG__: {
        workspace,
        commands: {
          insertNodes(input) {
            atomic.push(input);
            return {};
          },
        },
        palette: {
          catalogPaletteItemDefinition(_library, type, initialProps) {
            return { definitionId: type, initialProps };
          },
          catalogCreationProps(_graph, _definition, _type, props) {
            return Object.fromEntries(
              Object.entries(props ?? {}).map(([key, value]) => [
                key,
                { kind: "set", value },
              ]),
            );
          },
          catalogCreationStyle() {
            return { visual: {}, layout: {}, sizing: {} };
          },
          catalogPaletteInsertPlan(host, type, props) {
            const id = host.newId();
            inserted.push({
              id,
              type,
              props,
              parent: host.selection()[0].target.id,
            });
            return { id, command: {} };
          },
        },
      },
    },
    setTimeout,
  });
  assert.equal(atomic.length, 2);
  const cardLabel = flat.find((node) => node.text === "Card");
  const cardSection = flat.find((node) => node.children.includes(cardLabel.id));
  const cardRow = flat.find((node) => node.id === cardSection.children[1]);
  assert.equal(cardRow.sizing.minHeight, 345);
  assert.equal(cardRow.layout.alignItems, "flex-start");
  assert.equal(inserted.filter((node) => node.type === "Toolbar").length, 0);
  for (const command of atomic) {
    const [toolbar, ...children] = command.entries;
    assert.equal(toolbar.definitionId, "Toolbar");
    assert.deepEqual(Array.from(command.rootIds), [toolbar.id]);
    assert.equal(command.parent.kind, "node");
    assert.ok(command.parent.id.startsWith("project:node:"));
    const [fill] = toolbar.descendantOverrides;
    assert.equal(fill.kind, "fillSlot");
    assert.deepEqual(Array.from(fill.address.instances), [toolbar.id]);
    assert.deepEqual(Array.from(fill.address.templatePath), ["toolbar-root"]);
    assert.deepEqual(
      Array.from(fill.childIds),
      Array.from(children, (node) => node.id),
    );
    assert.deepEqual(
      Array.from(children, (node) => node.definitionId),
      ["ActionButton", "ActionButton", "Separator", "ActionButton"],
    );
    assert.deepEqual(
      Array.from(
        children,
        (node) => node.props.label?.value ?? node.props.orientation?.value,
      ),
      ["Action 1", "Action 2", "vertical", "Action 3"],
    );
  }
});
