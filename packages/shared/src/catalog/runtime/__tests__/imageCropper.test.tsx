// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "react-aria-components/Button";
import {
  FileUploadStateContext,
  type FileUploadIntake,
} from "../../../upload/fileUploadContext";
import { CatalogImageCropper } from "../imageCropper.components";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function source(name: string): File {
  const bytes = new Uint8Array(24);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  const dimensions = new DataView(bytes.buffer);
  dimensions.setUint32(16, 4);
  dimensions.setUint32(20, 2);
  const file = new File([bytes], name, { type: "image/png" });
  vi.spyOn(file, "slice").mockReturnValue({
    arrayBuffer: async () => bytes.buffer,
  } as Blob);
  return file;
}

it("consumes a crop once and discards previous jobs across reselection, cancel, owner disable, and removal", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const bitmaps: {
    width: number;
    height: number;
    close: ReturnType<typeof vi.fn>;
  }[] = [];
  vi.stubGlobal("createImageBitmap", async () => {
    const bitmap = { width: 4, height: 2, close: vi.fn() };
    bitmaps.push(bitmap);
    return bitmap;
  });
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as never);
  const encoders: BlobCallback[] = [];
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(
    (callback) => {
      encoders.push(callback);
    },
  );
  const result = new Blob(["cropped"], { type: "image/png" });
  const addFiles = vi.fn<(files: File[]) => void>();
  const nextOwner = vi.fn<(files: File[]) => void>();
  const context = { addFiles, isDisabled: false };
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const render = (owner: FileUploadIntake) =>
    act(async () => {
      root.render(
        <FileUploadStateContext.Provider value={owner}>
          <CatalogImageCropper>
            <Button>Choose image</Button>
          </CatalogImageCropper>
        </FileUploadStateContext.Provider>,
      );
    });
  const choose = (file: File) =>
    act(async () => {
      const input = host.querySelector<HTMLInputElement>("input[type=file]")!;
      Object.defineProperty(input, "files", {
        configurable: true,
        value: { item: () => file },
      });
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  const button = (label: string) =>
    [...host.querySelectorAll("button")].find(
      (node) => node.textContent === label,
    )!;
  const press = (label: string) => act(async () => button(label).click());
  const finish = () => act(async () => encoders.shift()!(result));

  try {
    await render(context);
    await choose(source("reselected.png"));
    await act(async () => {
      button("Apply crop").click();
      button("Apply crop").click();
    });
    expect(encoders).toHaveLength(1);
    await choose(source("cancelled.png"));
    await finish();
    expect(addFiles).not.toHaveBeenCalled();
    await press("Apply crop");
    await press("Cancel");
    await finish();
    expect(addFiles).not.toHaveBeenCalled();

    await choose(source("disabled.png"));
    await press("Apply crop");
    await render({ addFiles, isDisabled: true });
    await finish();
    expect(addFiles).not.toHaveBeenCalled();

    await render(context);
    await choose(source("stale-owner.png"));
    await press("Apply crop");
    await render({ addFiles: nextOwner, isDisabled: false });
    await finish();
    expect(addFiles).not.toHaveBeenCalled();
    expect(nextOwner).not.toHaveBeenCalled();

    await choose(source("visible.png"));
    await press("Apply crop");
    await finish();
    expect(addFiles).not.toHaveBeenCalled();
    expect(nextOwner).toHaveBeenCalledOnce();
    const [upload] = nextOwner.mock.calls[0]![0];
    expect(upload).toMatchObject({
      name: "visible-crop.png",
      size: result.size,
      type: "image/png",
    });
    expect(drawImage).toHaveBeenLastCalledWith(
      bitmaps[4],
      1,
      0,
      2,
      2,
      0,
      0,
      2,
      2,
    );

    await choose(source("unmounted.png"));
    await press("Apply crop");
    await act(async () => root.render(null));
    await finish();
    expect(nextOwner).toHaveBeenCalledOnce();
    expect(bitmaps.every(({ close }) => close.mock.calls.length === 1)).toBe(
      true,
    );
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
