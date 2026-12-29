/**
 * What a row's item lays out at the size the row gives it, on the Canvas and in the Preview DOM: a label
 * wraps in a row narrower than its text, and a Tag group stretched beside a taller box spreads its lines.
 *
 * **Why (2026-12-29)**: an item's min-content width was its text's max-content when the item is a column
 * (Checkbox) or has a dot (StatusLight), so it never shrank on the Canvas; and an item stretched in a row
 * of auto height was not laid out again at that height.
 */
import { beforeAll, expect, it } from "vitest";
import type { CatalogDocument } from "../../../../packages/shared/src/catalog/document/types";
import {
  compose,
  fieldDocument,
  installFieldScene,
  mountDom,
  set,
} from "./fieldScene";
import { lineBoxOf } from "./lineBox";

beforeAll(installFieldScene);

/** The boxes under the row that are not the same in both (each from the row's corner). */
function differences(document: CatalogDocument) {
  const root = compose(document);
  const row = root.recordsOfSource("project:node:row" as never)[0]!;
  const subject = root.recordsOfSource("project:node:subject" as never)[0]!;
  const dom = mountDom(root, row);
  try {
    const rects = root.getGeometry(root.canvasInputs.keys());
    const origin = dom.element(row).getBoundingClientRect();
    const out: string[] = [];
    let compared = 0;
    const walk = (id: string, x: number, y: number) => {
      const record = root.canvasInputs.get(id)!;
      const box = rects.get(id);
      if (record.hidden || !box) return;
      const at = { x: x + box.x, y: y + box.y };
      const element = dom.element(id);
      if (element) {
        compared += 1;
        const rect = lineBoxOf(element);
        const canvas = [at.x, at.y, box.width, box.height];
        const preview = [
          rect.x - origin.x,
          rect.y - origin.y,
          rect.width,
          rect.height,
        ];
        if (canvas.some((value, i) => Math.abs(value - preview[i]!) > 0.6))
          out.push(
            `${root.typeOf(record)} canvas ${canvas.map(Math.round)} dom ${preview.map(Math.round)}`,
          );
      }
      record.children.forEach((child) => walk(child, at.x, at.y));
    };
    walk(subject, 0, 0);
    return { out, compared, height: rects.get(subject)!.height };
  } finally {
    dom.unmount();
  }
}

it.each(["Checkbox", "Switch", "StatusLight"])(
  "%s: its label wraps in a narrow row",
  (type) => {
    const label = { children: "Accept terms and conditions" };
    const wide = differences(fieldDocument(type, label, "auto", 600));
    const narrow = differences(fieldDocument(type, label, "auto", 120));
    expect(narrow.compared).toBeGreaterThan(0);
    expect(narrow.out).toEqual([]);
    expect(narrow.height).toBeGreaterThan(wide.height * 1.9);
  },
);

it("a Tag group stretched beside a taller box spreads its lines", () => {
  const document = structuredClone(
    fieldDocument("TagGroup", { label: "Tags" }, "200px", 500),
  );
  const entries = document.entries as Record<string, any>;
  const row = entries["project:node:row"];
  entries["project:node:tall"] = {
    ...row,
    id: "project:node:tall",
    children: [],
    sizing: { width: set(60), height: set(300) },
  };
  row.children.push("project:node:tall");
  // (In a frame of its own: the row's height is its content's, not the page's.)
  entries["project:node:outer"] = {
    ...row,
    id: "project:node:outer",
    children: [row.id],
    sizing: { width: set(600) },
    layout: { ...row.layout, alignItems: set("flex-start") },
  };
  entries["project:page:main"].children = ["project:node:outer"];
  delete row.layout.alignItems;
  const { out, height } = differences(document);
  expect(height).toBe(300);
  expect(out).toEqual([]);
});
