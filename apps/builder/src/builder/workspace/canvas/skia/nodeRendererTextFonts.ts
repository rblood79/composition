/**
 * Texts drawn before the browser had their font, drawn again once it has.
 *
 * The glyphs are Skia's (its font files are loaded first), but a text's place is read from the DOM:
 * its line box (`measureCssLineBox`), its font box (`measureFontBox` — decorations · chips) and its
 * line hints (Canvas 2D). A weight used for the first time makes the browser load its face, and
 * until then the DOM answers with a fallback font's numbers. The measure caches forget those when
 * the face arrives; the recorded picture kept them — the text stood 1 ~ 2 device px low until
 * something else drew it again (2026-12-29).
 *
 * A paragraph remembers the faces that were missing when it was drawn. `watchTextFaces` is the one
 * listener of `composition:fonts-ready`: the arrivals of a task are taken together, and only the
 * nodes whose missing face is there now are recorded again — a face that never loads draws nothing
 * again (each draw asks for it anew: it would not end).
 */
import type { Paragraph } from "canvaskit-wasm";
import { cssFontFamilyList } from "../utils/textMeasure";
import { invalidateNodePicture } from "./nodePictureCache";
import type { SkiaNodeData } from "./nodeRendererTypes";
import {
  peekRetainedParagraph,
  releaseParagraphsIn,
} from "./retainedParagraph";
import { notifyLayoutChange, skiaNodes } from "./useSkiaNode";

/** A paragraph's missing faces: its own characters are asked for (a face may be one subset). */
interface MissingFaces {
  readonly faces: readonly string[];
  readonly text: string;
}
const missingOf = new WeakMap<Paragraph, MissingFaces>();
/** Whether a drawn text may wait for a face (an arrival with none reads no node). */
let waiting = false;

const faceReady = (face: string, text: string): boolean => {
  try {
    return document.fonts.check(face, text);
  } catch {
    // (A family name the font shorthand cannot hold: there is nothing to wait for.)
    return true;
  }
};

function facesOf(text: NonNullable<SkiaNodeData["text"]>): Set<string> {
  const faces = new Set<string>();
  for (const run of [undefined, ...(text.runs ?? [])]) {
    const slant = run?.fontStyle ?? text.fontStyle ?? 0;
    const weight = run?.fontWeight ?? text.fontWeight ?? 400;
    // (Each family on its own: a fallback family nobody needed is never loaded.)
    for (const family of text.fontFamilies)
      faces.add(
        `${slant ? "italic" : "normal"} ${weight} 16px ${cssFontFamilyList([family])}`,
      );
  }
  return faces;
}

/** `paragraph` was drawn (or measured to be drawn) for `text` now. */
export function noteTextFaces(
  paragraph: Paragraph,
  text: NonNullable<SkiaNodeData["text"]>,
): void {
  if (typeof document === "undefined" || !document.fonts) return;
  const faces = [...facesOf(text)].filter(
    (face) => !faceReady(face, text.content),
  );
  if (!faces.length) {
    missingOf.delete(paragraph);
    return;
  }
  missingOf.set(paragraph, { faces, text: text.content });
  waiting = true;
}

/** Record again the texts whose missing face has arrived. Returns how many. */
export function redrawArrivedTextFaces(): number {
  if (!waiting) return 0;
  waiting = false;
  let redrawn = 0;
  /** Release the texts under `node` whose face is there now; their element records again. */
  const visit = (node: SkiaNodeData): void => {
    const paragraph = node.text ? peekRetainedParagraph(node) : undefined;
    const missing = paragraph && missingOf.get(paragraph);
    if (missing?.faces.some((face) => faceReady(face, missing.text))) {
      // (Its line hints were the fallback font's too: the paragraph is built again.)
      releaseParagraphsIn(node);
      // (The text knows its element where the registered root does not — a rule's box; a line
      //  fragment of an inline text is named after it.)
      const elementId = node.elementId?.replace(/:inline:\d+$/, "");
      if (elementId) invalidateNodePicture(elementId);
      redrawn += 1;
    } else if (missing) waiting = true;
    node.children?.forEach(visit);
  };
  for (const node of skiaNodes()) visit(node);
  if (redrawn) notifyLayoutChange();
  return redrawn;
}

/** Redraw texts as their faces arrive, until the returned stop. */
export function watchTextFaces(): () => void {
  if (typeof window === "undefined") return () => {};
  let task: ReturnType<typeof setTimeout> | undefined;
  // (A task, not a microtask: the browser runs microtasks between the listeners of one
  //  `loadingdone`, before the later ones have dropped their measures.)
  const arrived = () => {
    if (!waiting) return;
    task ??= setTimeout(() => {
      task = undefined;
      redrawArrivedTextFaces();
    }, 0);
  };
  window.addEventListener("composition:fonts-ready", arrived);
  // (Drawn before this listened: its face may be here already.)
  arrived();
  return () => {
    window.removeEventListener("composition:fonts-ready", arrived);
    clearTimeout(task);
    waiting = false;
  };
}
