/**
 * ADR-311 — a resolved drawing as plain numbers, colors and paths: what the illustration SVG is
 * written from. Made from the Canvas' own final node data (the Builder's `canvasIllustrationScene`)
 * and derived again each time; never stored in a document. CSS px, y down.
 */
import type { ChartMarkPattern } from "../chart/types";

export type SceneColor = readonly [r: number, g: number, b: number, a: number];
export type ScenePoint = readonly [x: number, y: number];
/** left · top · right · bottom */
export type SceneBounds = readonly [number, number, number, number];
/** top-left · top-right · bottom-right · bottom-left */
export type SceneRadii = readonly [number, number, number, number];
/** SVG `matrix(a b c d e f)`. */
export type SceneMatrix = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface SceneStop {
  readonly at: number;
  readonly color: SceneColor;
}

export type ScenePaint =
  | { readonly kind: "solid"; readonly color: SceneColor }
  | {
      readonly kind: "linear";
      readonly from: ScenePoint;
      readonly to: ScenePoint;
      readonly stops: readonly SceneStop[];
      readonly repeat?: boolean;
      /** Its stops mix with their alpha multiplied in (CSS gradients; a chart's do not). */
      readonly premultiplied?: boolean;
    }
  | {
      readonly kind: "radial";
      readonly center: ScenePoint;
      readonly radius: number;
      readonly innerRadius?: number;
      readonly stops: readonly SceneStop[];
      readonly repeat?: boolean;
      readonly premultiplied?: boolean;
      readonly matrix?: SceneMatrix;
    }
  | {
      /** Around `center`, clockwise from 12 o'clock turned by `turn` degrees. SVG has none: wedges. */
      readonly kind: "conic";
      readonly center: ScenePoint;
      readonly turn: number;
      readonly stops: readonly SceneStop[];
      readonly premultiplied?: boolean;
    };

export type SceneGeometry =
  | {
      readonly kind: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly radii?: SceneRadii;
    }
  | {
      readonly kind: "circle";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
    }
  | {
      readonly kind: "line";
      readonly from: ScenePoint;
      readonly to: ScenePoint;
    }
  | {
      readonly kind: "path";
      readonly d: string;
      readonly evenOdd?: boolean;
      /** The outline's tight box, without its stroke. */
      readonly bounds: SceneBounds;
    };

export interface SceneStroke {
  readonly paint: ScenePaint;
  readonly width: number;
  readonly cap?: "butt" | "round" | "square";
  readonly join?: "miter" | "round" | "bevel";
  readonly dash?: readonly number[];
}

/** Alpha multiplied in along a line (a chart's edge fade). */
export interface SceneFade {
  readonly from: ScenePoint;
  readonly to: ScenePoint;
  readonly stops: readonly { readonly at: number; readonly alpha: number }[];
}

/**
 * What a shape is of its node, from the slot its value came from:
 * - `surface` a box's fill · `edge` its border and outline · `shadow`
 * - `mark` a path, line or arc a rule or chart draws
 * - `content` an icon · `media` an image's place
 */
export type SceneRole =
  "surface" | "edge" | "shadow" | "mark" | "content" | "media";

export interface SceneShape {
  readonly kind: "shape";
  readonly role: SceneRole;
  readonly geometry: SceneGeometry;
  readonly fill?: ScenePaint;
  readonly stroke?: SceneStroke;
  readonly fade?: SceneFade;
  readonly pattern?: ChartMarkPattern;
  /** Drawn blurred, moved and thinned under itself (a chart's glow). */
  readonly glow?: {
    readonly sigma: number;
    readonly dx: number;
    readonly dy: number;
    readonly opacity: number;
  };
  /** The shape itself blurred (a box shadow). */
  readonly blur?: ScenePoint;
  /** The part of the node it draws (`ShapeBase.part`). */
  readonly part?: string;
}

/** One laid-out line of words. The words themselves are not kept. */
export interface SceneTextLine {
  readonly x: number;
  readonly width: number;
  /** The line box. */
  readonly top: number;
  readonly height: number;
  readonly baseline: number;
}

export interface SceneText {
  readonly kind: "text";
  readonly lines: readonly SceneTextLine[];
  readonly fontSize: number;
  readonly color: SceneColor;
  readonly part?: string;
}

export type SceneEffect =
  | { readonly kind: "opacity"; readonly value: number }
  | { readonly kind: "blur"; readonly sigma: number }
  | {
      readonly kind: "drop-shadow";
      readonly dx: number;
      readonly dy: number;
      readonly sigma: ScenePoint;
      readonly spread: number;
      readonly color: SceneColor;
    }
  | { readonly kind: "color-matrix"; readonly matrix: readonly number[] };

export interface SceneMask {
  readonly paint: ScenePaint;
  readonly width: number;
  readonly height: number;
  readonly luminance: boolean;
}

export interface SceneGroup {
  readonly kind: "group";
  /** The record it draws; a node's own drawn children have none. */
  readonly id?: string;
  readonly part?: string;
  /** Its layout box, at its own origin. */
  readonly box?: {
    readonly width: number;
    readonly height: number;
    readonly radii?: SceneRadii;
  };
  /** Applied from the outside in: matrix, clip, blend, effects (first outermost), mask. */
  readonly matrix?: SceneMatrix;
  readonly clip?: SceneGeometry;
  readonly blend?: string;
  readonly effects?: readonly SceneEffect[];
  readonly mask?: SceneMask;
  readonly children: readonly SceneItem[];
}

export type SceneItem = SceneGroup | SceneShape | SceneText;

/** The backdrop of an open modal: as large as the page, so no measure of the drawing. */
export const SCRIM_PART = "scrim";
