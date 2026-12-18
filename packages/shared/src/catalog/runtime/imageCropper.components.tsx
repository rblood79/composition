import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
} from "react";
import { useLocale } from "@react-aria/i18n";
import { ButtonContext } from "react-aria-components/Button";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import { Button } from "../../components/Button";
import { Radio } from "../../components/Radio";
import { RadioGroup } from "../../components/RadioGroup";
import { Slider } from "../../components/Slider";
import { useFileUploadIntake } from "../../upload/fileUploadContext";
import {
  CROP_IMAGE_TYPES,
  CROP_RATIOS,
  cropRatioFits,
  cropSourceRectangle,
  decodeCropSource,
  drawCrop,
  encodeCrop,
  orientedCropSize,
  type CropPosition,
  type CropRatio,
} from "./imageCrop";

const TEXT = {
  en: {
    ratio: "Aspect ratio",
    source: "Original",
    custom: "Custom",
    horizontal: "Horizontal position",
    vertical: "Vertical position",
    zoom: "Zoom",
    rotate: "Rotate clockwise",
    flipX: "Flip horizontally",
    flipY: "Flip vertically",
    preview: "Crop preview",
    apply: "Apply crop",
    cancel: "Cancel",
    decoding: "Opening image…",
    encoding: "Preparing crop…",
    readError:
      "Choose a valid PNG, JPEG, or WebP image up to 16 MB and 16 megapixels.",
    writeError: "The cropped image could not be prepared.",
  },
  ko: {
    ratio: "가로 세로 비율",
    source: "원본",
    custom: "사용자 지정",
    horizontal: "가로 위치",
    vertical: "세로 위치",
    zoom: "확대",
    rotate: "시계 방향 회전",
    flipX: "좌우 반전",
    flipY: "상하 반전",
    preview: "자르기 미리보기",
    apply: "자르기 적용",
    cancel: "취소",
    decoding: "이미지를 여는 중…",
    encoding: "자른 이미지를 준비하는 중…",
    readError:
      "16MB 및 1,600만 화소 이하의 유효한 PNG, JPEG 또는 WebP 이미지를 선택하세요.",
    writeError: "자른 이미지를 준비할 수 없습니다.",
  },
};
const RATIOS = Object.keys(CROP_RATIOS) as CropRatio[];

interface CropOptions {
  aspectRatio?: unknown;
  customAspectRatio?: unknown;
  initialCropX?: unknown;
  initialCropY?: unknown;
  cropMode?: unknown;
  cropShape?: unknown;
  minCropWidth?: unknown;
  minCropHeight?: unknown;
  maxZoom?: unknown;
  initialZoom?: unknown;
  isDisabled?: unknown;
}

function boundedNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

type Position = CropPosition & {
  rotation: number;
  flipX: boolean;
  flipY: boolean;
};
const DEFAULT_TRANSFORM = { rotation: 0, flipX: false, flipY: false };
type CropRectangle = ReturnType<typeof cropSourceRectangle>;
type Drag = {
  pointer: number;
  x: number;
  y: number;
  position: Position;
  crop: CropRectangle;
  corner?: readonly [number, number];
};

function normalizedOrigin(origin: number, free: number, fallback: number) {
  return free > 0
    ? Math.max(0, Math.min(100, (origin * 100) / free))
    : fallback;
}

type Decoded = Awaited<ReturnType<typeof decodeCropSource>>;
type CropJob = { source?: Decoded; file: File; applying: boolean };
type CropView =
  | { kind: "idle" | "decoding" | "readError" | "writeError" }
  | { kind: "ready" | "encoding"; source: Decoded };

function CropPreview({
  bitmap,
  crop,
  position,
  boxMode,
  circle,
  label,
  onDrag,
  onRevert,
  onWheel,
  onKey,
  disabled,
}: {
  bitmap: ImageBitmap;
  crop: ReturnType<typeof cropSourceRectangle>;
  position: Position;
  boxMode: boolean;
  circle: boolean;
  label: string;
  onDrag: (start: Drag, event: PointerEvent<HTMLCanvasElement>) => void;
  onRevert: (position: Position) => void;
  onWheel: (delta: number, x: number, y: number) => void;
  onKey: (event: ReactKeyboardEvent<HTMLCanvasElement>) => void;
  disabled: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const { x, y, width, height } = crop;
  const { rotation, flipX, flipY } = position;
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d");
    if (!context) return;
    const transform = { rotation, flipX, flipY };
    if (boxMode) {
      const size = orientedCropSize(bitmap.width, bitmap.height, rotation);
      const scale = Math.min(360 / size.width, 200 / size.height);
      drawCrop(canvas, bitmap, { x: 0, y: 0, ...size }, scale, transform);
      const left = x * scale,
        top = y * scale;
      const w = width * scale,
        h = height * scale;
      context.beginPath();
      context.rect(0, 0, canvas.width, canvas.height);
      if (circle)
        context.ellipse(
          left + w / 2,
          top + h / 2,
          w / 2,
          h / 2,
          0,
          0,
          2 * Math.PI,
        );
      else context.rect(left, top, w, h);
      context.fillStyle = "rgb(0 0 0 / 50%)";
      context.fill("evenodd");
      context.fillStyle = "white";
      for (const handleX of [left, left + w])
        for (const handleY of [top, top + h])
          context.fillRect(handleX - 3, handleY - 3, 6, 6);
    } else {
      drawCrop(
        canvas,
        bitmap,
        { x, y, width, height },
        Math.min(360 / width, 200 / height),
        { ...transform, circle },
      );
    }
    return () => {
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [bitmap, boxMode, circle, x, y, width, height, rotation, flipX, flipY]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || disabled || boxMode) return;
    const handleWheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      if (rect.width && rect.height)
        onWheel(
          event.deltaY,
          (event.clientX - rect.left) / rect.width,
          (event.clientY - rect.top) / rect.height,
        );
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [onWheel, disabled, boxMode]);
  useEffect(() => {
    const canvas = ref.current;
    const document = canvas?.ownerDocument;
    const handleEscape = (event: KeyboardEvent) => {
      const start = drag.current;
      if (event.key !== "Escape" || !start) return;
      event.preventDefault();
      event.stopPropagation();
      drag.current = null;
      canvas?.releasePointerCapture(start.pointer);
      onRevert(start.position);
    };
    document?.addEventListener("keydown", handleEscape, true);
    return () => document?.removeEventListener("keydown", handleEscape, true);
  }, [onRevert]);
  return (
    <canvas
      className="react-aria-ImageCropper-preview"
      ref={ref}
      role="img"
      aria-label={label}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={disabled ? undefined : onKey}
      style={{ touchAction: "none" }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary || disabled) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const size = orientedCropSize(bitmap.width, bitmap.height, rotation);
        const localX = ((event.clientX - rect.left) * size.width) / rect.width;
        const localY = ((event.clientY - rect.top) * size.height) / rect.height;
        const horizontal =
          (Math.abs(localX - x) * rect.width) / size.width <= 8
            ? -1
            : (Math.abs(localX - x - width) * rect.width) / size.width <= 8
              ? 1
              : 0;
        const vertical =
          (Math.abs(localY - y) * rect.height) / size.height <= 8
            ? -1
            : (Math.abs(localY - y - height) * rect.height) / size.height <= 8
              ? 1
              : 0;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          pointer: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          position,
          crop,
          ...(boxMode && horizontal && vertical
            ? { corner: [horizontal, vertical] }
            : {}),
        };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start?.pointer === event.pointerId) onDrag(start, event);
      }}
      onPointerCancel={(event) => {
        const start = drag.current;
        if (start?.pointer === event.pointerId) onRevert(start.position);
        drag.current = null;
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    />
  );
}

export function CatalogImageCropper({
  children,
  cropOptions = {},
  ...attributes
}: ComponentPropsWithoutRef<"div"> & { cropOptions?: CropOptions }) {
  const intake = useFileUploadIntake();
  const isDisabled =
    !intake || intake.isDisabled || cropOptions.isDisabled === true;
  const boxMode = cropOptions.cropMode === "box";
  const circle = cropOptions.cropShape === "circle";
  const maxZoom = Math.round(boundedNumber(cropOptions.maxZoom, 3, 1, 8) * 100);
  const bounds = {
    aspectRatio: boundedNumber(cropOptions.customAspectRatio, 1, 0.1, 10),
    minWidth: boundedNumber(cropOptions.minCropWidth, 1, 1, 8192),
    minHeight: boundedNumber(cropOptions.minCropHeight, 1, 1, 8192),
  };
  const initialPosition: Position = {
    ...DEFAULT_TRANSFORM,
    ratio: circle
      ? "square"
      : RATIOS.includes(cropOptions.aspectRatio as CropRatio)
        ? (cropOptions.aspectRatio as CropRatio)
        : "square",
    x: boundedNumber(cropOptions.initialCropX, 50, 0, 100),
    y: boundedNumber(cropOptions.initialCropY, 50, 0, 100),
    zoom: Math.round(
      boundedNumber(cropOptions.initialZoom, 1, 1, maxZoom / 100) * 100,
    ),
  };
  const { locale } = useLocale();
  const text = locale.startsWith("ko") ? TEXT.ko : TEXT.en;
  const current = useRef<CropJob | null>(null);
  const decoder = useRef(Promise.resolve());
  const picker = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<CropView>({ kind: "idle" });
  const [position, setPosition] = useState(initialPosition);

  const release = useCallback(() => {
    const invalidated = current.current;
    current.current = null;
    invalidated?.source?.bitmap.close();
  }, []);

  // The intake is stable while its owner queues files. Owner replacement, disable,
  // and unmount invalidate the captured job before any async completion can enqueue.
  useLayoutEffect(() => {
    setView({ kind: "idle" });
    return release;
  }, [intake, isDisabled, release]);

  function select(files: FileList | null) {
    const file = files?.item(0);
    if (isDisabled || !file) return;
    release();
    const job: CropJob = { file, applying: false };
    current.current = job;
    setPosition(initialPosition);
    setView({ kind: "decoding" });

    decoder.current = decoder.current.then(async () => {
      if (current.current !== job) return;
      try {
        const source = await decodeCropSource(file, (blob) => {
          if (current.current !== job)
            throw new Error("CROP_SOURCE_SUPERSEDED");
          return createImageBitmap(blob);
        });
        if (current.current !== job) {
          source.bitmap.close();
          return;
        }
        job.source = source;
        setView({ kind: "ready", source });
      } catch {
        if (current.current !== job) return;
        release();
        setView({ kind: "readError" });
        announce(text.readError);
      }
    });
  }

  function cancel() {
    release();
    setView({ kind: "idle" });
    picker.current?.focus();
  }

  async function apply() {
    const job = current.current;
    if (!intake || isDisabled || !job?.source || job.applying) return;
    job.applying = true;
    const { bitmap, mime } = job.source;
    const size = orientedCropSize(
      bitmap.width,
      bitmap.height,
      position.rotation,
    );
    const crop = cropSourceRectangle(
      size.width,
      size.height,
      activePosition,
      bounds,
    );
    setView({ kind: "encoding", source: job.source });
    try {
      const result = await encodeCrop(bitmap, crop, job.file.name, mime, {
        ...activePosition,
        circle,
      });
      if (current.current !== job) return;
      release();
      setView({ kind: "idle" });
      intake.addFiles([result]);
      picker.current?.focus();
    } catch {
      if (current.current !== job) return;
      release();
      setView({ kind: "writeError" });
      announce(text.writeError);
    }
  }

  const bitmap = "source" in view ? view.source.bitmap : null;
  const activePosition = {
    ...position,
    ratio: circle ? ("square" as const) : position.ratio,
    zoom: Math.min(position.zoom, maxZoom),
  };
  const size = bitmap
    ? orientedCropSize(bitmap.width, bitmap.height, activePosition.rotation)
    : null;
  const crop =
    size &&
    cropSourceRectangle(size.width, size.height, activePosition, bounds);
  const working = view.kind === "encoding";
  const zoomAt = (value: number, x = 0.5, y = 0.5) => {
    if (!crop || !size) return;
    const next = {
      ...activePosition,
      zoom: Math.max(100, Math.min(maxZoom, value)),
    };
    const resized = cropSourceRectangle(size.width, size.height, next, bounds);
    setPosition({
      ...next,
      x: normalizedOrigin(
        crop.x + (crop.width - resized.width) * x,
        size.width - resized.width,
        position.x,
      ),
      y: normalizedOrigin(
        crop.y + (crop.height - resized.height) * y,
        size.height - resized.height,
        position.y,
      ),
    });
  };
  const rotate = (direction: 1 | -1) =>
    setPosition((p) => ({
      ...p,
      rotation: (p.rotation + direction + 4) % 4,
      x: direction === 1 ? 100 - p.y : p.y,
      y: direction === 1 ? p.x : 100 - p.x,
      flipX: p.flipY,
      flipY: p.flipX,
    }));

  const keyControl = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (!crop || !size || event.ctrlKey || event.metaKey || event.altKey)
      return;
    const key = event.key;
    if (key === "+" || key === "=" || key === "-") {
      zoomAt(activePosition.zoom + (key === "-" ? -5 : 5));
    } else if (key.toLowerCase() === "r") {
      rotate(event.shiftKey ? -1 : 1);
    } else if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key)
    ) {
      const delta = event.shiftKey ? 10 : 1;
      const dx =
        key === "ArrowRight" ? delta : key === "ArrowLeft" ? -delta : 0;
      const dy = key === "ArrowDown" ? delta : key === "ArrowUp" ? -delta : 0;
      setPosition({
        ...activePosition,
        x: normalizedOrigin(
          crop.x + dx,
          size.width - crop.width,
          activePosition.x,
        ),
        y: normalizedOrigin(
          crop.y + dy,
          size.height - crop.height,
          activePosition.y,
        ),
      });
    } else return;
    event.preventDefault();
  };

  const setAxis = (axis: "x" | "y") => (value: number) =>
    setPosition((previous) => ({ ...previous, [axis]: value }));
  const chooseRatio = (ratio: string) => {
    if (RATIOS.includes(ratio as CropRatio))
      setPosition((previous) => ({ ...previous, ratio: ratio as CropRatio }));
  };

  return (
    <div
      {...attributes}
      data-mode={boxMode ? "box" : "frame"}
      data-shape={circle ? "circle" : "rectangle"}
    >
      <ButtonContext.Provider value={{ isDisabled, ref: picker }}>
        <FileTrigger acceptedFileTypes={CROP_IMAGE_TYPES} onSelect={select}>
          {children}
        </FileTrigger>
      </ButtonContext.Provider>
      {bitmap && crop && (
        <>
          <CropPreview
            bitmap={bitmap}
            crop={crop}
            position={activePosition}
            boxMode={boxMode}
            circle={circle}
            label={text.preview}
            disabled={working || isDisabled}
            onKey={keyControl}
            onWheel={(delta, x, y) =>
              zoomAt(activePosition.zoom + (delta > 0 ? -5 : 5), x, y)
            }
            onDrag={(start, event) => {
              if (working || isDisabled || !size) return;
              const rect = event.currentTarget.getBoundingClientRect();
              if (start.corner && rect.width && rect.height) {
                const [horizontal, vertical] = start.corner;
                const dX =
                  ((event.clientX - start.x) * size.width * horizontal) /
                  rect.width;
                const dY =
                  ((event.clientY - start.y) * size.height * vertical) /
                  rect.height;
                const widthScale = (start.crop.width + dX) / start.crop.width;
                const heightScale =
                  (start.crop.height + dY) / start.crop.height;
                const scale =
                  Math.abs(widthScale - 1) > Math.abs(heightScale - 1)
                    ? widthScale
                    : heightScale;
                const next = {
                  ...start.position,
                  zoom: Math.round(
                    Math.max(
                      100,
                      Math.min(
                        maxZoom,
                        start.position.zoom / Math.max(0.01, scale),
                      ),
                    ),
                  ),
                };
                const resized = cropSourceRectangle(
                  size.width,
                  size.height,
                  next,
                  bounds,
                );
                setPosition({
                  ...next,
                  x: normalizedOrigin(
                    start.crop.x +
                      (horizontal < 0 ? start.crop.width - resized.width : 0),
                    size.width - resized.width,
                    next.x,
                  ),
                  y: normalizedOrigin(
                    start.crop.y +
                      (vertical < 0 ? start.crop.height - resized.height : 0),
                    size.height - resized.height,
                    next.y,
                  ),
                });
                return;
              }
              const direction = boxMode ? 1 : -1;
              const move = (
                axis: "x" | "y",
                delta: number,
                available: number,
                pixels: number,
                rendered: number,
              ) =>
                available > 0 && rendered > 0
                  ? Math.max(
                      0,
                      Math.min(
                        100,
                        start.position[axis] +
                          (direction * delta * pixels * 100) /
                            (rendered * available),
                      ),
                    )
                  : start.position[axis];
              setPosition({
                ...start.position,
                x: move(
                  "x",
                  event.clientX - start.x,
                  size.width - crop.width,
                  boxMode ? size.width : crop.width,
                  rect.width,
                ),
                y: move(
                  "y",
                  event.clientY - start.y,
                  size.height - crop.height,
                  boxMode ? size.height : crop.height,
                  rect.height,
                ),
              });
            }}
            onRevert={setPosition}
          />
          <div className="react-aria-ImageCropper-actions">
            <Button
              type="button"
              isDisabled={working}
              onPress={() => rotate(1)}
            >
              {text.rotate}
            </Button>
            <Button
              type="button"
              isDisabled={working}
              onPress={() =>
                setPosition((p) => ({
                  ...p,
                  flipX: !p.flipX,
                  x: 100 - p.x,
                }))
              }
            >
              {text.flipX}
            </Button>
            <Button
              type="button"
              isDisabled={working}
              onPress={() =>
                setPosition((p) => ({
                  ...p,
                  flipY: !p.flipY,
                  y: 100 - p.y,
                }))
              }
            >
              {text.flipY}
            </Button>
          </div>
          <RadioGroup
            label={text.ratio}
            value={activePosition.ratio}
            onChange={chooseRatio}
            isDisabled={working || circle}
          >
            {RATIOS.filter(
              (ratio) =>
                ratio !== "custom" || cropOptions.aspectRatio === "custom",
            ).map((ratio) => (
              <Radio
                key={ratio}
                value={ratio}
                isDisabled={!cropRatioFits(ratio, size!.width, size!.height)}
              >
                {ratio === "custom"
                  ? text.custom
                  : (CROP_RATIOS[ratio]?.join(":") ?? text.source)}
              </Radio>
            ))}
          </RadioGroup>
          <Slider
            label={text.horizontal}
            minValue={0}
            maxValue={100}
            value={position.x}
            onChange={setAxis("x")}
            isDisabled={working}
          />
          <Slider
            label={text.vertical}
            minValue={0}
            maxValue={100}
            value={position.y}
            onChange={setAxis("y")}
            isDisabled={working}
          />
          <Slider
            label={text.zoom}
            minValue={100}
            maxValue={maxZoom}
            value={activePosition.zoom}
            onChange={(value) => zoomAt(value)}
            isDisabled={working}
            customFormatter={(value) => `${value}%`}
          />
        </>
      )}
      {view.kind === "readError" || view.kind === "writeError" ? (
        <p>{text[view.kind]}</p>
      ) : null}
      {view.kind === "decoding" || view.kind === "encoding" ? (
        <p>{text[view.kind]}</p>
      ) : null}
      {view.kind === "ready" ||
      view.kind === "encoding" ||
      view.kind === "decoding" ? (
        <div className="react-aria-ImageCropper-actions">
          {bitmap && (
            <Button
              type="button"
              variant="accent"
              onPress={apply}
              isDisabled={working}
            >
              {text.apply}
            </Button>
          )}
          <Button type="button" variant="secondary" onPress={cancel}>
            {text.cancel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
