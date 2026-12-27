/**
 * ADR-352 Phase 5 (G5) — 그려 둔 장면 (`<svg>` 하나) → 혼자 서는 SVG · PNG 파일.
 *
 * 새 문서에 허용한 요소 · 속성만 옮긴다 (그 밖은 이름을 몰라도 빠진다): 스크립트 · 이벤트 속성 · style · foreignObject · 링크 ·
 * 바깥 주소가 들어갈 자리가 없다. 색 · 글꼴 · 굵기는 화면이 계산한 값으로 적고, 정의의 id 는 새로 매긴다.
 */
import type { ChartExportKit } from "../source/chartSource";

export type ChartExportFailure = "empty" | "size" | "font" | "image";

const SHAPE = ["fill", "stroke", "fill-opacity", "stroke-opacity"];
const LINE = [
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "fill-rule",
];
const LINKS = ["mask", "filter", "clip-path"];
const PAINT = [...SHAPE, ...LINE, "opacity", ...LINKS];
const FONT = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "letter-spacing",
  "text-anchor",
  "dominant-baseline",
];
const BOX = ["x", "y", "width", "height"];
const LINE_ENDS = ["x1", "y1", "x2", "y2"];

/** 요소 → [그대로 옮길 속성, 계산값으로 적을 속성]. */
const ALLOWED: Record<string, readonly [string[], string[]]> = {
  svg: [[...BOX, "viewBox", "overflow"], []],
  g: [["transform"], ["opacity", ...LINKS]],
  defs: [[], []],
  path: [["d", "transform"], PAINT],
  rect: [[...BOX, "rx", "ry", "transform"], PAINT],
  circle: [["cx", "cy", "r"], PAINT],
  ellipse: [["cx", "cy", "rx", "ry"], PAINT],
  line: [LINE_ENDS, PAINT],
  polyline: [["points"], PAINT],
  polygon: [["points"], PAINT],
  text: [
    ["x", "y", "dx", "dy", "transform"],
    [...SHAPE, "opacity", ...FONT],
  ],
  tspan: [
    ["x", "y", "dx", "dy"],
    [...SHAPE, ...FONT],
  ],
  linearGradient: [["gradientUnits", ...LINE_ENDS], []],
  radialGradient: [["gradientUnits", "cx", "cy", "r", "fx", "fy"], []],
  stop: [["offset"], ["stop-color", "stop-opacity"]],
  pattern: [["patternUnits", "patternTransform", ...BOX], []],
  mask: [["maskUnits", ...BOX], []],
  clipPath: [["clipPathUnits"], []],
  filter: [["filterUnits", "color-interpolation-filters", ...BOX], []],
  feDropShadow: [
    ["dx", "dy", "stdDeviation"],
    ["flood-color", "flood-opacity"],
  ],
  feOffset: [["dx", "dy"], []],
};

/** 적지 않아도 같은 값. */
const PLAIN: Record<string, string> = {
  opacity: "1",
  "fill-opacity": "1",
  "stroke-opacity": "1",
  "stop-opacity": "1",
  "flood-opacity": "1",
  "stroke-dasharray": "none",
  "stroke-linecap": "butt",
  "stroke-linejoin": "miter",
  "fill-rule": "nonzero",
  "font-style": "normal",
  "letter-spacing": "normal",
  "text-anchor": "start",
  "dominant-baseline": "auto",
  mask: "none",
  filter: "none",
  "clip-path": "none",
};
const COLORS = new Set(["fill", "stroke", "stop-color", "flood-color"]);
const NS = "http://www.w3.org/2000/svg";
/** XML 에 적을 수 없는 글자 — 있으면 파일이 열리지 않는다. */
// eslint-disable-next-line no-control-regex
const UNWRITABLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

const hex = (v: number) =>
  Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, "0");

/** 화면의 장면을 새 SVG 문서로 옮긴다. */
export function chartSvgDocument(
  stage: SVGSVGElement,
  box: { x: number; y: number; w: number; h: number },
  label: string,
  { rgbaOf, backdropOf }: Pick<ChartExportKit, "rgbaOf" | "backdropOf">,
): XMLDocument {
  const doc = document.implementation.createDocument(NS, "svg");
  const root = doc.documentElement;
  const put = (el: Element, own: Record<string, string | number>) => {
    for (const [name, value] of Object.entries(own))
      el.setAttribute(name, String(value).replace(UNWRITABLE, ""));
  };
  put(root, {
    width: box.w,
    height: box.h,
    viewBox: `${box.x} ${box.y} ${box.w} ${box.h}`,
    role: "img",
    "aria-label": label,
  });
  // (어두운 테마의 밝은 글자가 흰 종이에서 사라지지 않게 — 차트가 놓인 바탕을 같이 적는다.)
  const [r, g, b] = backdropOf(stage);
  const back = doc.createElementNS(NS, "rect");
  put(back, {
    x: box.x,
    y: box.y,
    width: box.w,
    height: box.h,
    fill: `#${hex(r)}${hex(g)}${hex(b)}`,
  });
  root.append(back);

  const ids = new Map<string, string>();
  for (const el of stage.querySelectorAll("[id]"))
    ids.set(el.id, `c${ids.size + 1}`);
  /** `url("#a")` → 새 id — 이 그림 안의 정의가 아니면 없는 것이다. */
  const link = (value: string) => {
    const own = ids.get(/^url\(["']?#([^"')]+)["']?\)$/.exec(value)?.[1] ?? "");
    return own ? `url(#${own})` : null;
  };

  const copy = (from: Element, into: Element) => {
    const allowed = ALLOWED[from.localName];
    if (!allowed || from.namespaceURI !== NS) return;
    const el = doc.createElementNS(NS, from.localName);
    const id = ids.get(from.id);
    if (id) el.setAttribute("id", id);
    for (const name of allowed[0]) {
      const value = from.getAttribute(name);
      if (value !== null && !/url\(/i.test(value)) put(el, { [name]: value });
    }
    const style = allowed[1].length ? getComputedStyle(from) : null;
    for (const name of allowed[1]) {
      const value = style!.getPropertyValue(name).trim();
      if (!value || value === PLAIN[name]) continue;
      if (value.startsWith("url(")) {
        const own = link(value);
        if (own) put(el, { [name]: own });
        else if (COLORS.has(name)) put(el, { [name]: "none" });
        continue;
      }
      if (!COLORS.has(name)) {
        // (색의 알파를 이미 곱해 적은 불투명도는 그대로.)
        if (!LINKS.includes(name) && !el.hasAttribute(name))
          put(el, { [name]: value });
        continue;
      }
      const color = value === "none" ? null : rgbaOf(value);
      if (!color) {
        put(el, { [name]: "none" });
        continue;
      }
      put(el, { [name]: `#${color.slice(0, 3).map(hex).join("")}` });
      // (반투명 색 — 색 표기는 어디서나 읽히는 여섯 자리로 두고 알파는 불투명도에 곱한다.)
      if (color[3] < 1) {
        const alpha = name.replace(/-color$/, "") + "-opacity";
        put(el, {
          [alpha]: Number(style!.getPropertyValue(alpha) || 1) * color[3],
        });
      }
    }
    into.append(el);
    for (const child of from.childNodes)
      if (child instanceof Element) copy(child, el);
      else if (child.nodeType === 3 && /^(text|tspan)$/.test(from.localName))
        el.append((child.nodeValue ?? "").replace(UNWRITABLE, ""));
  };
  for (const child of stage.children) copy(child, root);
  // (선이 없는 요소의 선 설정 · 비어 버린 자리는 적지 않는다.)
  for (const el of root.querySelectorAll('[stroke="none"]'))
    for (const name of ["stroke", ...LINE.slice(0, 4)])
      el.removeAttribute(name);
  return doc;
}

const write = (doc: XMLDocument) =>
  new Blob([new XMLSerializer().serializeToString(doc)], {
    type: "image/svg+xml",
  });

/** 캔버스가 받는 가장 큰 넓이 (Safari — 16,777,216 px). */
const MOST = 4096 * 4096;
/** 그림의 글자 정렬 → 캔버스 글자. */
const ALIGN: Record<string, CanvasTextAlign> = {
  middle: "center",
  end: "end",
};

/**
 * 같은 문서를 배율만큼 크게 칠한다. 그림으로 연 SVG 는 페이지의 웹 글꼴을 읽지 못해 다른 글꼴로 그려진다 — 도형만 그림으로
 * 칠하고 글자는 준비된 글꼴로 그 위에 적는다.
 */
async function paint(
  doc: XMLDocument,
  box: { x: number; y: number; w: number; h: number },
  scale: number,
  signal: AbortSignal,
): Promise<Blob | ChartExportFailure> {
  const texts = [...doc.querySelectorAll("text")];
  const fontOf = (el: Element) =>
    [
      el.getAttribute("font-style") ?? "normal",
      el.getAttribute("font-weight") ?? "400",
      el.getAttribute("font-size"),
      el.getAttribute("font-family"),
    ].join(" ");
  try {
    await Promise.all(
      texts.map((el) => document.fonts.load(fontOf(el), el.textContent ?? "")),
    );
  } catch {
    return "font";
  }
  const root = doc.documentElement;
  const width = Math.round(box.w * scale);
  const height = Math.round(box.h * scale);
  root.setAttribute("width", String(width));
  root.setAttribute("height", String(height));
  for (const el of texts) el.remove();
  const url = URL.createObjectURL(write(doc));
  const canvas = document.createElement("canvas");
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (signal.aborted) return "image";
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "image";
    ctx.drawImage(image, 0, 0, width, height);
    for (const el of texts) {
      const at = (name: string) => Number(el.getAttribute(name) ?? 0);
      const turn = /rotate\(([-\d.]+)/.exec(el.getAttribute("transform") ?? "");
      ctx.setTransform(scale, 0, 0, scale, -box.x * scale, -box.y * scale);
      ctx.translate(at("x"), at("y"));
      if (turn) ctx.rotate((Number(turn[1]) * Math.PI) / 180);
      ctx.font = fontOf(el);
      ctx.textAlign = ALIGN[el.getAttribute("text-anchor") ?? ""] ?? "start";
      const line = el.getAttribute("dominant-baseline");
      ctx.textBaseline = line === "hanging" ? "hanging" : "alphabetic";
      const text = el.textContent ?? "";
      // (SVG 의 가운데 줄 = 글꼴 위 · 아래 끝의 가운데. 캔버스의 `middle` 은 다른 자리라 큰 글자가 어긋난다.)
      const rise = ctx.measureText(text);
      const drop =
        line === "central"
          ? (rise.fontBoundingBoxAscent - rise.fontBoundingBoxDescent) / 2
          : 0;
      ctx.globalAlpha =
        Number(el.getAttribute("opacity") ?? 1) *
        Number(el.getAttribute("fill-opacity") ?? 1);
      ctx.fillStyle = el.getAttribute("fill") ?? "#000";
      ctx.fillText(text, 0, drop);
    }
    return (
      (await new Promise<Blob | null>((ready) =>
        canvas.toBlob(ready, "image/png"),
      )) ?? "image"
    );
  } catch {
    return "image";
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
  }
}

/** 파일 이름에 쓸 수 없는 글자를 뺀다. */
const fileName = (label: string, format: string) =>
  `${
    label
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
      .trim()
      .slice(0, 80) || "chart"
  }.${format}`;

/** 저장한다 — 못 하면 까닭을 돌려준다 (빈 파일을 내지 않는다). */
export async function saveChartFile({
  stage,
  empty,
  box,
  format,
  scale: asked,
  label,
  kit,
  signal,
}: {
  stage: SVGSVGElement;
  /** 그릴 것이 없는 장면이다. */
  empty: boolean;
  box: { x: number; y: number; w: number; h: number };
  format: "svg" | "png";
  scale: number;
  label: string;
  kit: Pick<ChartExportKit, "rgbaOf" | "backdropOf">;
  signal: AbortSignal;
}): Promise<ChartExportFailure | null> {
  if (empty || !(box.w > 0 && box.h > 0)) return "empty";
  const scale = Math.min(4, Math.max(1, Number(asked) || 2));
  if (format === "png" && box.w * box.h * scale * scale > MOST) return "size";
  // (칠 위 글자의 색은 그려진 뒤에 정해진다 (`useChartInks`) — 그 그림까지 기다린다. 개발 모드의 두 번 실행에서 첫 번째는
  //  여기서 그만둔다.)
  await new Promise((ready) => setTimeout(ready, 0));
  if (signal.aborted) return null;
  const doc = chartSvgDocument(stage, box, label, kit);
  const file =
    format === "svg" ? write(doc) : await paint(doc, box, scale, signal);
  if (signal.aborted) return null;
  if (typeof file === "string") return file;
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName(label, format);
  anchor.click();
  // (누르는 순간 읽기 시작한다 — 바로 놓으면 큰 파일이 끊기는 브라우저가 있다.)
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return null;
}
