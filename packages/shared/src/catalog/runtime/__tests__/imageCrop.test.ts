import { describe, expect, it, vi } from "vitest";
import { canNest } from "../../nesting/nestingRules";
import {
  cropSourceRectangle,
  decodeCropSource,
  encodeCrop,
  orientedCropSize,
} from "../imageCrop";

function pngHeader(width: number, height: number) {
  const bytes = new Uint8Array(24);
  bytes.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return new File([bytes], "test.png", { type: "image/png" });
}

describe("Image Cropper", () => {
  it("is permitted only as a direct FileUpload input", () => {
    expect(canNest("FileUpload", "ImageCropper")).toBe(true);
    expect(canNest("frame", "ImageCropper", ["FileUpload"])).toBe(false);
    expect(canNest("body", "ImageCropper")).toBe(false);
  });

  it("rejects oversized sources before reserving decoded pixel memory", async () => {
    const decode = vi.fn();
    await expect(
      decodeCropSource(pngHeader(8192, 8192), decode),
    ).rejects.toThrow();
    expect(decode).not.toHaveBeenCalled();
  });

  it("maps normalized controls to integer original-pixel bounds", () => {
    expect(
      cropSourceRectangle(4, 2, { ratio: "square", x: 100, y: 50, zoom: 100 }),
    ).toEqual({ x: 2, y: 0, width: 2, height: 2 });
    expect(
      cropSourceRectangle(15, 12, {
        ratio: "standard",
        x: 100,
        y: 100,
        zoom: 150,
      }),
    ).toEqual({ x: 7, y: 6, width: 8, height: 6 });
  });

  it("honors pixel minimums and caps a ratio to available original pixels", () => {
    expect(
      cropSourceRectangle(
        24,
        24,
        {
          ratio: "square",
          x: 100,
          y: 100,
          zoom: 500,
        },
        { minWidth: 12, minHeight: 9 },
      ),
    ).toEqual({ x: 12, y: 12, width: 12, height: 12 });
    expect(
      cropSourceRectangle(4, 2, {
        ratio: "wide",
        x: 50,
        y: 50,
        zoom: 500,
      }),
    ).toEqual({ x: 1, y: 1, width: 2, height: 1 });
  });

  it("swaps the image extent for quarter turns without touching the bitmap", () => {
    expect(orientedCropSize(4, 2, 1)).toEqual({ width: 2, height: 4 });
    expect(orientedCropSize(4, 2, 2)).toEqual({ width: 4, height: 2 });
  });

  it("keeps custom aspect ratios and bounds in image space", () => {
    expect(
      cropSourceRectangle(
        20,
        10,
        { ratio: "custom", x: 50, y: 50, zoom: 100 },
        {
          aspectRatio: 1.5,
        },
      ),
    ).toEqual({ x: 3, y: 0, width: 15, height: 10 });
  });

  it("applies a transform to the output pixels and encodes circles as PNG", async () => {
    const canvas = {
      width: 0,
      height: 0,
      toBlob: vi.fn((receive: BlobCallback) =>
        receive(new Blob(["crop"], { type: "image/png" })),
      ),
    };
    const context = {
      scale: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      drawImage: vi.fn(),
      ellipse: vi.fn(),
      beginPath: vi.fn(),
      clip: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
    };
    vi.stubGlobal("document", {
      createElement: () => ({ ...canvas, getContext: () => context }),
    });
    const bitmap = { width: 4, height: 2 } as ImageBitmap;
    try {
      const file = await encodeCrop(
        bitmap,
        { x: 0, y: 1, width: 2, height: 2 },
        "photo.jpg",
        "image/jpeg",
        { rotation: 1, flipX: true, circle: true },
      );
      expect(context.rotate).toHaveBeenCalledWith(Math.PI / 2);
      expect(context.scale).toHaveBeenLastCalledWith(-1, 1);
      expect(context.clip).toHaveBeenCalledOnce();
      expect(canvas.toBlob).toHaveBeenCalledWith(
        expect.any(Function),
        "image/png",
        0.92,
      );
      expect(file.name).toBe("photo-crop.png");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    [
      "image/jpeg",
      [
        0xff,
        0xd8,
        0xff,
        0xc0,
        0,
        8,
        8,
        0,
        2,
        0,
        4,
        0,
        0xff,
        0xd9,
        ...Array(10).fill(0),
      ],
    ],
    [
      "image/webp",
      [
        82, 73, 70, 70, 22, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0,
        0, 0, 0, 0, 0, 3, 0, 0, 1, 0, 0,
      ],
    ],
  ] as const)(
    "recognizes a bounded %s source before invoking the decoder",
    async (mime, bytes) => {
      const file = new File([new Uint8Array(bytes)], "image", { type: mime });
      const bitmap = { width: 4, height: 2 } as ImageBitmap;
      const decode = vi.fn(async () => bitmap);
      await expect(decodeCropSource(file, decode)).resolves.toEqual({
        bitmap,
        mime,
      });
      expect(decode).toHaveBeenCalledOnce();
    },
  );

  it("rejects files with an image MIME and an unsupported signature", async () => {
    const decode = vi.fn();
    await expect(
      decodeCropSource(
        new File(["unknown"], "fake.png", { type: "image/png" }),
        decode,
      ),
    ).rejects.toThrow();
    expect(decode).not.toHaveBeenCalled();
  });
});
