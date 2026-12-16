import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { detachInstances } from "../../../../../../packages/shared/src/catalog/commands/components";
import { catalogCanvasNodeData } from "../../../builder/catalogRuntime/canvasBinding";
import { openAdr280Preview } from "./support/adr280Harness";

import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";

afterEach(() => vi.restoreAllMocks());

async function openCard() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr280Preview(["Card"]);
  const id = h.ids[0] as NodeId;
  const root = () => h.workspace.root;
  const typeOf = (record: { definitionId: string }) =>
    root().typeOf(record as never);
  const record = (type: string): CatalogConsumerNode =>
    [...root().canvasInputs.values()].find(
      (each) =>
        typeOf(each) === type &&
        (type === "Card" ||
          root().canvasInputs.get(each.parentId)?.id === record("Card").id),
    )!;
  const box = (type: string) => {
    const at = record(type);
    return root().getGeometry([at.id]).get(at.id)!;
  };
  const card = () =>
    h.view.container.querySelector<HTMLElement>(".react-aria-Card")!;
  const part = (className: string) =>
    card().querySelector<HTMLElement>(`:scope > .${className}`)!;
  return { h, id, root, record, box, card, part };
}

describe("S2 §9.3 Card density — the card spacing", () => {
  it("keeps the preview inside only the border and preserves size and quiet corners", async () => {
    const t = await openCard();
    expect(t.box("Card").width).toBe(240);
    expect(t.card().dataset.density).toBe("regular");
    expect(t.box("CardPreview")).toMatchObject({ x: 1, y: 1, width: 238 });
    expect(t.box("Content").x).toBe(1);
    t.h.declare(t.id, { density: "compact" });
    expect(t.card().dataset.density).toBe("compact");
    t.h.declare(t.id, { density: "regular", size: "L" });
    expect(t.box("Card").width).toBe(320);
    t.h.declare(t.id, { density: "spacious", size: "XL" });
    expect(t.box("Card").width).toBe(400);
    t.h.declare(t.id, { variant: "quiet", size: "M", density: "regular" });
    expect(t.record("Card").visual.paddingX).toBe(0);
    expect(t.record("Card").visual.overflow).toBe("visible");
    expect(t.part("react-aria-CardPreview").style.marginLeft).toBe("");
    expect(t.part("react-aria-CardPreview").style.borderRadius).toBe("10px");
    expect(
      catalogCanvasNodeData(t.root(), t.record("CardPreview").id).box,
    ).toMatchObject({ borderRadius: 10 });
    expect(t.part("react-aria-Content").style.paddingTop).toBe("16px");
    t.h.view.unmount();
  }, 120_000);

  it("re-derives a detached card's sections when its density changes", async () => {
    // (A detached Card's parts are its own nodes — its prop write does not re-resolve them: the
    //  sections follow it through the Card's derived dependents.)
    const t = await openCard();
    t.h.workspace.execute(
      detachInstances({ ids: [t.id], newId: t.h.workspace.newId }),
    );
    t.h.flush();
    expect(t.part("react-aria-Content").style.paddingTop).toBe("16px");
    t.h.declare(t.id, { density: "compact" });

    expect(t.record("CardPreview").fillLayout).toMatchObject({
      width: "auto",
      alignSelf: "stretch",
    });
    expect(t.part("react-aria-Content").style.paddingTop).toBe("12px");
    expect(t.part("react-aria-Footer").style.paddingTop).toBe("0px");
    t.h.view.unmount();
  }, 120_000);

  it("moves size and density padding to both sections, leaving Preview margin-free", async () => {
    const t = await openCard();
    for (const [density, values] of Object.entries({
      compact: [6, 8, 12, 16, 20],
      regular: [8, 12, 16, 20, 24],
      spacious: [12, 16, 20, 24, 28],
    })) {
      for (const [index, size] of ["XS", "S", "M", "L", "XL"].entries()) {
        t.h.declare(t.id, { size, density });
        const pad = values[index];
        expect(t.box("CardPreview").x).toBe(1);
        expect(t.record("Content").visual.gap).toBe(8);
        for (const type of ["Content", "Footer"]) {
          const expected =
            size === "M"
              ? type === "Content"
                ? { top: 16, right: 16, bottom: 0, left: 16 }
                : { top: 16, right: 16, bottom: 16, left: 16 }
              : {
                  top: type === "Footer" ? 0 : pad,
                  right: pad,
                  bottom: pad,
                  left: pad,
                };
          expect(catalogBoxModel(t.record(type)).padding).toEqual(expected);
          const section = t.part("react-aria-" + type).style;
          for (const [edge, value] of Object.entries(expected))
            expect(section.getPropertyValue("padding-" + edge)).toBe(
              value + "px",
            );
        }
        const preview = t.record("CardPreview");
        expect(
          Object.keys(preview.fillLayout ?? {}).filter((key) =>
            key.startsWith("margin"),
          ),
          `${size}/${density} Canvas`,
        ).toEqual([]);
        const style = t.part("react-aria-CardPreview").style;
        expect(
          Array.from(style).filter((key) => key.startsWith("margin")),
          `${size}/${density} DOM`,
        ).toEqual([]);
      }
    }
    t.h.view.unmount();
  }, 120_000);

  it("fills a CardView's cell", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const h = await openAdr280Preview(["CardView"]);
    const root = h.workspace.root;
    const cards = [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record as never) === "Card",
    );
    expect(cards.length).toBeGreaterThan(1);
    for (const card of cards) {
      expect(card.fillLayout).toMatchObject({ width: "100%" });
      expect(root.getGeometry([card.id]).get(card.id)!.width).toBeGreaterThan(
        240,
      );
    }
    for (const card of h.view.container.querySelectorAll<HTMLElement>(
      ".react-aria-Card",
    ))
      expect(card.style.width).toBe("100%");
    h.view.unmount();
  }, 120_000);
});
