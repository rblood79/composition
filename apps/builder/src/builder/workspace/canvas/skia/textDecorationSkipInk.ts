import type { Canvas, CanvasKit, Paragraph } from "canvaskit-wasm";

/**
 * CSS `text-decoration-skip-ink: auto` (the initial value — the Preview's): an underline or overline
 * leaves a gap where a glyph crosses it (the tails of g · y · p). Blink's rule
 * (`TextPainter::ClipDecorationsStripe`): the glyphs' crossings of the line's stripe, each wider by the
 * line's thickness (13px at most) on both sides. Ideographs, kana, Hangul, "/", "\" and "_" do not
 * make a gap (`Character::CanTextDecorationSkipInk`). A line-through crosses the text whole.
 */
const NO_GAP =
  /[/\\_\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}\p{Script=Hangul}\p{Emoji_Presentation}\u3000-\u303f\uff00-\uffef]/u;
const MAX_GAP_SIDE = 13;

/** Whether an underline leaves a gap around this character's ink. */
export const underlineSkipsInk = (character: string): boolean =>
  !NO_GAP.test(character);

/** The characters of `text` by UTF-8 byte offset (SkParagraph's glyph offsets), with their index. */
function charactersByByte(
  text: string,
): Map<number, { index: number; character: string }> {
  const out = new Map<number, { index: number; character: string }>();
  let byte = 0;
  let index = 0;
  for (const character of text) {
    out.set(byte, { index, character });
    const code = character.codePointAt(0)!;
    byte += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    index += character.length;
  }
  return out;
}

/** A stripe from the baseline (down is positive). */
export interface DecorationStripe {
  readonly top: number;
  readonly bottom: number;
}
type Crossing = readonly [start: number, end: number];

/** Of a drawn paragraph: its crossings by stripe and text range (a re-recorded draw reads them). */
const crossingsOf = new WeakMap<Paragraph, Map<string, Crossing[][]>>();

/** Where glyphs cross `stripe` on each line (paragraph x), of the text in `[start, end)`. */
export function decorationInkCrossings(
  ck: CanvasKit,
  paragraph: Paragraph,
  /** The paragraph's own text (a chip is one placeholder character). */
  text: string,
  stripe: DecorationStripe,
  start = 0,
  end = Infinity,
): Crossing[][] {
  const key = `${stripe.top.toFixed(3)}:${stripe.bottom.toFixed(3)}:${start}:${end}:${paragraph.getHeight()}:${paragraph.getLongestLine()}`;
  let held = crossingsOf.get(paragraph);
  const hit = held?.get(key);
  if (hit) return hit;
  const characters = charactersByByte(text);
  const lines = paragraph.getShapedLines().map((line) => {
    const crossings: Crossing[] = [];
    for (const run of line.runs) {
      const { typeface } = run;
      if (!typeface) continue;
      const glyphs: number[] = [];
      const positions: number[] = [];
      run.glyphs.forEach((glyph, at) => {
        const found = characters.get(run.offsets[at]!);
        if (
          !found ||
          found.index < start ||
          found.index >= end ||
          !underlineSkipsInk(found.character)
        )
          return;
        glyphs.push(glyph);
        positions.push(run.positions[at * 2]!, 0);
      });
      if (glyphs.length) {
        const font = new ck.Font(typeface, run.size);
        font.setSubpixel(true);
        const crossed = font.getGlyphIntercepts(
          glyphs,
          positions,
          stripe.top,
          stripe.bottom,
        );
        for (let at = 0; at + 1 < crossed.length; at += 2)
          crossings.push([crossed[at]!, crossed[at + 1]!]);
        font.delete();
      }
      typeface.delete();
    }
    return crossings;
  });
  if (!held) crossingsOf.set(paragraph, (held = new Map()));
  held.set(key, lines);
  return lines;
}

/** Draw a decoration line with its gaps cut out (`crossings` from `x`, the paragraph's origin). */
export function drawWithInkGaps(
  ck: CanvasKit,
  canvas: Canvas,
  crossings: readonly Crossing[],
  x: number,
  stripe: DecorationStripe,
  thickness: number,
  draw: () => void,
): void {
  if (!crossings.length) return draw();
  const side = Math.min(thickness, MAX_GAP_SIDE);
  canvas.save();
  for (const [start, end] of crossings)
    canvas.clipRect(
      ck.LTRBRect(
        x + start - side,
        stripe.top - 1,
        x + end + side,
        stripe.bottom + 1,
      ),
      ck.ClipOp.Difference,
      true,
    );
  draw();
  canvas.restore();
}
