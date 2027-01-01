/**
 * ADR-311 — a composed root as an illustration scene: the command stream the Canvas would draw it
 * with (`catalogStillScene` — order, clips, layers, composed parts), each draw written as shapes.
 * Nothing live is registered or read, and no picture or data file is loaded.
 */
import type { CanvasKit, FontMgr } from "canvaskit-wasm";
import type {
  SceneEffect,
  SceneGroup,
  SceneItem,
  SceneMatrix,
} from "@composition/rendering/illustrations/scene";
import { catalogStillScene } from "../catalogRuntime/canvasBinding";
import type { CatalogCompositionRoot } from "../catalogRuntime/compositionRoot";
import { effectOpensLayer } from "../workspace/canvas/skia/effects";
import {
  clearPaintGrid,
  gridEdgeX,
  gridEdgeY,
  LAYER_TEXT_SLACK,
  layerOrigin,
  setPaintGrid,
} from "../workspace/canvas/skia/paintGrid";
import {
  CMD_CHILDREN_BEGIN,
  CMD_CHILDREN_END,
  CMD_DRAW,
  CMD_ELEMENT_BEGIN,
  CMD_ELEMENT_END,
} from "../workspace/canvas/skia/renderCommandKinds";
import type { RenderCommand } from "../workspace/canvas/skia/renderCommands";
import type { EffectStyle } from "../workspace/canvas/skia/types";
import { childrenClipGeometry, clipGeometry, nodeItems } from "./nodeShapes";
import { sceneColor, sceneMatrix, scenePaint } from "./paints";
import { textItems } from "./textLines";

const sceneEffect = (effect: EffectStyle): SceneEffect[] => {
  // (Box shadows and inset ones are the box's own shapes.)
  if (!effectOpensLayer(effect)) return [];
  switch (effect.type) {
    case "opacity":
      return [{ kind: "opacity", value: effect.value }];
    case "layer-blur":
    case "background-blur":
      return [{ kind: "blur", sigma: effect.sigma }];
    case "backdrop-filter":
      return [
        ...(effect.sigma > 0
          ? [{ kind: "blur", sigma: effect.sigma } as const]
          : []),
        ...(effect.colorMatrix
          ? [
              {
                kind: "color-matrix",
                matrix: Array.from(effect.colorMatrix),
              } as const,
            ]
          : []),
      ];
    case "color-matrix":
      return [{ kind: "color-matrix", matrix: Array.from(effect.matrix) }];
    case "drop-shadow":
      return [
        {
          kind: "drop-shadow",
          dx: effect.dx,
          dy: effect.dy,
          sigma: [effect.sigmaX, effect.sigmaY],
          spread: effect.spread ?? 0,
          color: sceneColor(effect.color),
        },
      ];
    default:
      throw new Error(
        `ILLUSTRATION_EFFECT_UNSUPPORTED:${(effect as { type: string }).type}`,
      );
  }
};

type Begin = Extract<RenderCommand, { type: typeof CMD_ELEMENT_BEGIN }>;

function groupProps(
  begin: Begin,
  x: number,
  y: number,
): Omit<SceneGroup, "children"> | undefined {
  const own = begin.transform && sceneMatrix(begin.transform);
  const matrix: SceneMatrix = own
    ? [own[0], own[1], own[2], own[3], own[4] + x, own[5] + y]
    : [1, 0, 0, 1, x, y];
  let clip: SceneGroup["clip"];
  if (begin.clipPath) {
    const { width, height } = begin;
    const shape = begin.clipPath;
    // (An overflow clip's edges stand on the page's grid; one that keeps nothing cuts nothing.)
    if (shape.type === "inset" && shape.box) {
      if (
        width - shape.left - shape.right > 0 &&
        height - shape.top - shape.bottom > 0
      )
        clip = childrenClipGeometry(
          [
            gridEdgeX(shape.left),
            gridEdgeY(shape.top),
            gridEdgeX(width - shape.right),
            gridEdgeY(height - shape.bottom),
          ],
          undefined,
        );
    } else clip = clipGeometry(shape, begin);
  }
  const effects = (begin.effects ?? []).flatMap(sceneEffect);
  let mask: SceneGroup["mask"];
  if (begin.maskImage) {
    const { type, gradient, mode } = begin.maskImage;
    const paint = type === "gradient" && gradient && scenePaint(gradient);
    if (!paint) throw new Error(`ILLUSTRATION_MASK_UNSUPPORTED:${type}`);
    mask = {
      paint,
      width: begin.width,
      height: begin.height,
      luminance: mode === "luminance",
    };
  }
  return {
    kind: "group",
    ...(begin.elementId ? { id: begin.elementId } : {}),
    ...(begin.part ? { part: begin.part } : {}),
    matrix,
    ...(clip ? { clip } : {}),
    ...(begin.blendMode && begin.blendMode !== "normal"
      ? { blend: begin.blendMode }
      : {}),
    ...(effects.length ? { effects } : {}),
    ...(mask ? { mask } : {}),
  };
}

export interface CanvasIllustrationOptions {
  readonly ck: CanvasKit;
  readonly fontMgr: FontMgr;
  /** Records that only hold the drawing up (a page, a frame around the item): not drawn themselves. */
  readonly scaffold?: ReadonlySet<string>;
}

export function canvasIllustrationScene(
  root: CatalogCompositionRoot,
  rootIds: readonly string[],
  options: CanvasIllustrationOptions,
): SceneItem[] {
  return commandScene(
    catalogStillScene(root, rootIds).stream.commands,
    options,
  );
}

/** What the executor would draw of a list of commands (`executeRenderCommands`), as a scene. */
export function commandScene(
  commands: Iterable<RenderCommand>,
  { ck, fontMgr, scaffold }: CanvasIllustrationOptions,
): SceneItem[] {
  const out: SceneItem[] = [];
  const open: {
    props: Partial<SceneGroup>;
    children: SceneItem[];
    skip: boolean;
  }[] = [];
  const into = () => open[open.length - 1]?.children ?? out;
  // The page's device px grid, as the executor walks it (`renderCommands.ts` `executeCommandRange`).
  const grid: { x: number; y: number; on: boolean }[] = [
    { x: 0, y: 0, on: true },
  ];
  const followGrid = () => {
    const { x, y, on } = grid[grid.length - 1]!;
    if (on) setPaintGrid(x, y);
    else clearPaintGrid();
  };
  const close = () => {
    const { props, children } = open.pop()!;
    if (children.length)
      into().push({ kind: "group", ...props, children } as SceneGroup);
  };
  let hidden = 0;
  try {
    for (const command of commands) {
      if (hidden > 0) {
        if (command.type === CMD_ELEMENT_BEGIN) hidden += 1;
        else if (command.type === CMD_ELEMENT_END) hidden -= 1;
        continue;
      }
      switch (command.type) {
        case CMD_ELEMENT_BEGIN: {
          if (!command.visible) {
            hidden = 1;
            break;
          }
          const parent = grid[grid.length - 1]!;
          const place =
            command.grid === "root"
              ? { x: 0, y: 0 }
              : command.grid === "scene"
                ? { x: command.x, y: command.y }
                : {
                    x: parent.x + (command.layoutX ?? command.x),
                    y: parent.y + (command.layoutY ?? command.y),
                  };
          let [layerX, layerY] = [0, 0];
          if (command.ownLayer && parent.on) {
            layerX = layerOrigin(place.x, LAYER_TEXT_SLACK) - place.x;
            layerY = layerOrigin(place.y) - place.y;
          }
          grid.push({
            x: place.x + layerX,
            y: place.y + layerY,
            on: parent.on && !command.transform,
          });
          followGrid();
          open.push({
            props: groupProps(command, command.x + layerX, command.y + layerY)!,
            children: [],
            skip: scaffold?.has(command.elementId) ?? false,
          });
          break;
        }
        case CMD_DRAW: {
          if (open[open.length - 1]?.skip) break;
          followGrid();
          const { skiaData: node } = command;
          const items = nodeItems(ck, node);
          into().push(
            ...(node.part
              ? items.map((item) => ({ ...item, part: node.part }))
              : items),
          );
          if (node.type === "text")
            into().push(...textItems(ck, fontMgr, node));
          break;
        }
        case CMD_CHILDREN_BEGIN: {
          if (!command.clipChildren) {
            open.push({ props: {}, children: [], skip: false });
            break;
          }
          followGrid();
          const inset = command.clipBorderInset ?? 0;
          const [top, right, bottom, left] =
            typeof inset === "number" ? [inset, inset, inset, inset] : inset;
          const rrect = command.clipRRect;
          open.push({
            props: {
              clip: childrenClipGeometry(
                [
                  gridEdgeX(rrect ? rrect[0]! : left),
                  gridEdgeY(rrect ? rrect[1]! : top),
                  gridEdgeX(
                    rrect ? rrect[2]! : Math.max(left, command.width - right),
                  ),
                  gridEdgeY(
                    rrect ? rrect[3]! : Math.max(top, command.height - bottom),
                  ),
                ],
                rrect,
              ),
            },
            children: [],
            skip: false,
          });
          break;
        }
        case CMD_CHILDREN_END:
          close();
          break;
        case CMD_ELEMENT_END:
          close();
          grid.pop();
          break;
      }
    }
  } finally {
    clearPaintGrid();
  }
  if (open.length) throw new Error("ILLUSTRATION_SCENE_UNBALANCED");
  return out;
}
