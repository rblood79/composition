import { expect, it } from "vitest";
import { openAdr280Preview } from "./support/adr280Harness";

it("inherits palette settings on materialized Cropper nodes with no saved template bindings", async () => {
  const h = await openAdr280Preview(["ImageCropper"]);
  try {
    const [owner] = h.ids;
    const child = [...h.workspace.root.domInputs.values()].find(
      (record) => h.workspace.root.typeOf(record) === "ImageCropper",
    )!;
    const childId = child.sourceId as typeof owner;
    // Legacy documents own a plain primitive under the FileUpload origin.
    expect(h.workspace.runtime.graph.getEntry(childId)).toMatchObject({
      definitionId: "lib:definition:type-ImageCropper",
      props: {},
    });
    const panel = () =>
      h.element(owner)!.querySelector(".react-aria-ImageCropper");
    expect(panel()?.getAttribute("data-mode")).toBe("frame");

    h.declare(owner, { cropMode: "box", cropShape: "circle" });
    expect(panel()?.getAttribute("data-mode")).toBe("box");
    expect(panel()?.getAttribute("data-shape")).toBe("circle");

    h.declare(childId, { cropMode: "frame" });
    expect(panel()?.getAttribute("data-mode")).toBe("frame");
    expect(panel()?.getAttribute("data-shape")).toBe("circle");
    h.declare(owner, { isDisabled: true });
    expect(panel()?.querySelector("button")?.disabled).toBe(true);
  } finally {
    h.view.unmount();
    h.workspace.dispose();
  }
});
