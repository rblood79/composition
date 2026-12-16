import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * S2 체크리스트 §9.3 (6-7) — S2 AssetCard · UserCard · ProductCard and a Card with S2's
 * CollectionCardPreview as palette origins (the root a Card — no type of their own). Each is S2's
 * Card.md example: AssetCard (density regular — a square preview, the title's ActionMenu), UserCard
 * (spacious — a 3:1 banner, the Avatar over its edge at the card's size: M 64 up 32 · XL 80 up 40),
 * ProductCard (spacious — a 5:1 banner, the thumbnail over it: M 40 up 20 · XL 56 up 28, the Footer's
 * Button at the card's size), CollectionCard (4 images, the first across the 3 columns at 3:2).
 */
afterEach(() => vi.restoreAllMocks());

async function open(type: string) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr280Preview([type]);
  const id = h.ids[0] as NodeId;
  const root = () => h.workspace.root;
  const records = () => [...root().canvasInputs.values()];
  const typeOf = (record: { definitionId: string }) =>
    root().typeOf(record as never);
  const card = () => records().find((record) => typeOf(record) === "Card")!;
  const child = (
    type: string,
    where?: (props: Record<string, unknown>) => boolean,
  ) =>
    records().find(
      (record) =>
        record.parentId === card().id &&
        typeOf(record) === type &&
        (!where || where(record.props)),
    )!;
  const box = (record: { id: string }) =>
    root().getGeometry([record.id]).get(record.id)!;
  const dom = () =>
    h.view.container.querySelector<HTMLElement>(".react-aria-Card")!;
  return { h, id, root, records, typeOf, card, child, box, dom };
}

describe("S2 §9.3 Card presets — AssetCard · UserCard · ProductCard · CollectionCard", () => {
  it.each(["AssetCard", "UserCard", "ProductCard", "CollectionCard"])(
    "%s: Preview has no derived or inline margins",
    async (type) => {
      const t = await open(type);
      expect(
        Object.keys(t.child("CardPreview").fillLayout ?? {}).filter((key) =>
          key.startsWith("margin"),
        ),
      ).toEqual([]);
      const preview = t
        .dom()
        .querySelector<HTMLElement>(".react-aria-CardPreview")!;
      expect(
        Array.from(preview.style).filter((key) => key.startsWith("margin")),
      ).toEqual([]);
      t.h.view.unmount();
    },
    120_000,
  );

  it.each(["AssetCard", "CollectionCard", "UserCard", "ProductCard"])(
    "%s: Content uses the card spacing even without a footer",
    async (type) => {
      const t = await open(type);
      for (const [index, size] of ["XS", "S", "M", "L", "XL"].entries()) {
        t.h.declare(t.id, { size });
        const pad =
          size === "M"
            ? 16
            : (t.card().props.density === "spacious" ? 12 : 8) + 4 * index;
        const content = t
          .dom()
          .querySelector<HTMLElement>(":scope > .react-aria-Content")!;
        expect(t.child("Content").visual.gap).toBe(8);
        expect(content.style.rowGap || content.style.gap).toBe("8px");
        expect(content.style.columnGap || content.style.gap).toBe("8px");
        for (const part of type === "UserCard" || type === "ProductCard"
          ? ["Content", "Footer"]
          : ["Content"]) {
          const mediumOverlayCard =
            size === "M" && (type === "UserCard" || type === "ProductCard");
          const expected = mediumOverlayCard
            ? part === "Content"
              ? { top: 0, right: 16, bottom: 0, left: 16 }
              : { top: 16, right: 16, bottom: 16, left: 16 }
            : {
                top: part === "Footer" ? 0 : pad,
                right: pad,
                bottom: pad,
                left: pad,
              };
          expect(catalogBoxModel(t.child(part)).padding).toEqual(expected);
          const section = t
            .dom()
            .querySelector<HTMLElement>(`:scope > .react-aria-${part}`)!;
          for (const [edge, value] of Object.entries(expected))
            expect(section.style.getPropertyValue("padding-" + edge)).toBe(
              value + "px",
            );
        }
      }
      t.h.view.unmount();
    },
    120_000,
  );

  it("AssetCard: a regular square-preview card with the title's ActionMenu", async () => {
    const t = await open("AssetCard");
    expect(t.card().props).toMatchObject({ size: "M", density: "regular" });
    expect(t.dom().dataset.density).toBe("regular");
    expect(t.box(t.card()).width).toBe(240);
    const preview = t.child("CardPreview");
    const image = t.records().find((record) => record.parentId === preview.id)!;
    expect(t.box(image).width).toBe(t.box(image).height);
    const trigger = t
      .records()
      .find(
        (record) =>
          t.typeOf(record) === "ActionButton" &&
          record.props.icon === undefined &&
          record.props.isQuiet === true,
      )!;
    expect(trigger.props.size).toBe("S");
    expect(t.dom().textContent).toContain("Desert Sunset");
    expect(t.dom().querySelector("button[aria-label]")).not.toBeNull();
    t.h.view.unmount();
  }, 120_000);

  it.each([
    ["UserCard", "Avatar"],
    ["ProductCard", "Image"],
  ])(
    "%s starts with an absolute layer across the banner edge",
    async (type, part) => {
      const t = await open(type);
      for (const size of ["XS", "S", "M", "L", "XL"]) {
        t.h.declare(t.id, { size });
        const node = t.child(part);
        const layer = t.box(node);
        const preview = t.box(t.child("CardPreview"));
        const content = t.box(t.child("Content"));
        expect(node.layout.position).toBe("absolute");
        expect(node.fillLayout?.position).toBeUndefined();
        expect((t.dom().children[1] as HTMLElement).style.position).toBe(
          "absolute",
        );
        if (size === "M") {
          const top = type === "UserCard" ? 48 : 28;
          const style = (t.dom().children[1] as HTMLElement).style;
          expect(style.marginTop).toBe(`${top}px`);
          expect(style.marginLeft).toBe("16px");
          expect(layer).toMatchObject({ x: 17, y: 1 + top });
        } else {
          expect(layer.x).toBe(1);
          expect(layer.y + layer.height / 2).toBeCloseTo(
            preview.y + preview.height,
            1,
          );
        }
        expect(content.y).toBeCloseTo(
          preview.y + preview.height + layer.height / 2,
          1,
        );
      }
      t.h.view.unmount();
    },
  );

  it("UserCard: a spacious card, the Avatar over the banner's edge at the card's size", async () => {
    const t = await open("UserCard");
    expect(t.card().props).toMatchObject({ density: "spacious" });
    const avatar = t.child("Avatar");
    const preview = t.child("CardPreview");
    expect(avatar.props.size).toBe(64);
    expect(t.box(preview).width / t.box(preview).height).toBeCloseTo(3, 1);
    t.h.declare(t.id, { size: "XL" });
    expect(t.child("Avatar").props.size).toBe(80);
    expect(t.box(t.child("Avatar")).y).toBeCloseTo(
      t.box(t.child("CardPreview")).y +
        t.box(t.child("CardPreview")).height -
        40,
      1,
    );
    t.h.view.unmount();
  }, 120_000);

  it.each([
    ["ProductCard", "Image"],
    ["UserCard", "Avatar"],
  ])(
    "%s respects absolute placement immediately after the preview",
    async (type, part) => {
      const t = await open(type);
      const target = t.h.workspace.itemOfRecord(t.child(part).id)!.target;
      const contentY = t.box(t.child("Content")).y;
      t.h.workspace.execute(
        setFields({
          targets: [target],
          layout: {
            position: { kind: "set", value: "absolute" },
            insetTop: { kind: "set", value: "13px" },
            insetLeft: { kind: "set", value: "7px" },
          },
        }),
      );
      t.h.flush();
      const node = t.child(part);
      expect(node.layout.position).toBe("absolute");
      expect(node.fillLayout?.position).toBeUndefined();
      expect(t.box(node)).toMatchObject({ x: 8, y: 14 });
      expect(t.box(t.child("Content")).y).toBeCloseTo(contentY, 1);
      const dom = t.dom().children[1] as HTMLElement;
      expect(dom.style.position).toBe("absolute");
      expect(dom.style.marginTop).toBe("");
      expect(dom.style.marginLeft).toBe("");
      t.h.view.unmount();
    },
  );

  it("ProductCard: the thumbnail over the 5:1 banner, the Button at the card's size", async () => {
    const t = await open("ProductCard");
    const thumbnail = t.child("Image", (props) => props.slot === "thumbnail");
    expect(t.box(thumbnail)).toMatchObject({ width: 40, height: 40 });
    const domThumb = t
      .dom()
      .querySelector<HTMLElement>(":scope > .react-aria-Image")!;
    expect(domThumb.style.width).not.toBe("40px");
    // (S2 `borderRadius: default` — the Card's part rule.)
    expect(domThumb.style.borderRadius).toBe("8px");
    expect(thumbnail.visual.radius).toBeGreaterThan(0);
    const button = t.records().find((record) => t.typeOf(record) === "Button")!;
    expect(button.props.size).toBe("M");
    t.h.declare(t.id, { size: "XL" });
    const big = t.child("Image", (props) => props.slot === "thumbnail");
    expect(t.box(big)).toMatchObject({ width: 56, height: 56 });
    expect(big.fillLayout).toMatchObject({ marginTop: "-28px" });
    expect(
      t.records().find((record) => t.typeOf(record) === "Button")!.props.size,
    ).toBe("XL");
    t.h.view.unmount();
  }, 120_000);

  it("CollectionCard: four images, the first across the three columns", async () => {
    const t = await open("CollectionCard");
    const preview = t.child("CardPreview");
    const grid = t.records().find((record) => record.parentId === preview.id)!;
    const images = t.records().filter((record) => record.parentId === grid.id);
    expect(images).toHaveLength(4);
    const [first, ...rest] = images.map((image) => t.box(image));
    expect(first!.width).toBeCloseTo(t.box(grid).width, 0);
    expect(first!.width / first!.height).toBeCloseTo(1.5, 1);
    for (const each of rest) expect(each.width).toBeCloseTo(each.height, 0);
    expect(t.dom().textContent).toContain("20 photos");
    t.h.view.unmount();
  }, 120_000);
});
