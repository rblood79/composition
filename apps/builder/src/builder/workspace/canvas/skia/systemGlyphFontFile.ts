/**
 * A TrueType file of a few glyphs — what CanvasKit reads the browser's own fallback glyphs from
 * (`systemGlyphFonts.ts`). Outlines (`glyf`) for one-color glyphs, PNG strikes (`CBDT`) for color
 * ones; a glyph of several characters (a flag, a family emoji) is a `ccmp` ligature.
 */
export interface GlyphPoint {
  /** Em units (1 = the font size), y up from the baseline. */
  readonly x: number;
  readonly y: number;
}
export interface GlyphBitmap {
  readonly png: Uint8Array;
  /** The picture's px per em — one for every glyph of a file. */
  readonly ppem: number;
  readonly width: number;
  readonly height: number;
  /** From the origin to the picture's left · from the baseline up to its top, in strike px. */
  readonly left: number;
  readonly top: number;
}
export interface FileGlyph {
  /** The characters it draws (one grapheme cluster). */
  readonly text: string;
  /** Em units. */
  readonly advance: number;
  readonly contours?: readonly (readonly GlyphPoint[])[];
  readonly bitmap?: GlyphBitmap;
}
export interface FontFileFace {
  readonly family: string;
  readonly weight: number;
  readonly italic: boolean;
  /** Em units, both positive. */
  readonly ascent: number;
  readonly descent: number;
  /** The strike's px per em — a file of `bitmap` glyphs. */
  readonly ppem?: number;
}

const UNITS_PER_EM = 2000;

class Bytes {
  private readonly out: number[] = [];
  get length(): number {
    return this.out.length;
  }
  u8(value: number): this {
    this.out.push(value & 0xff);
    return this;
  }
  u16(value: number): this {
    return this.u8(value >> 8).u8(value);
  }
  u32(value: number): this {
    return this.u16(value >>> 16).u16(value & 0xffff);
  }
  u16s(...values: number[]): this {
    for (const value of values) this.u16(value);
    return this;
  }
  bytes(values: ArrayLike<number>): this {
    for (let i = 0; i < values.length; i++) this.out.push(values[i]!);
    return this;
  }
  zeros(count: number): this {
    for (let i = 0; i < count; i++) this.out.push(0);
    return this;
  }
  align(to: number): this {
    while (this.out.length % to) this.out.push(0);
    return this;
  }
  done(): Uint8Array {
    return Uint8Array.from(this.out);
  }
}

const units = (em: number) => Math.round(em * UNITS_PER_EM);

/** Characters a font has no glyph of its own for: they only choose how the others are drawn. */
const isSelector = (code: number) => code === 0xfe0e || code === 0xfe0f;

interface Laid {
  /** Glyph 0 (`.notdef`), the characters of ligatures, then the glyphs. */
  readonly glyphs: readonly (FileGlyph | undefined)[];
  readonly cmap: readonly (readonly [code: number, glyph: number])[];
  readonly ligatures: readonly {
    readonly parts: readonly number[];
    readonly glyph: number;
  }[];
}
function layGlyphs(source: readonly FileGlyph[]): Laid {
  const glyphs: (FileGlyph | undefined)[] = [undefined];
  const cmap = new Map<number, number>();
  const joined: { codes: number[]; glyph: FileGlyph }[] = [];
  for (const glyph of source) {
    const codes = Array.from(glyph.text, (char) => char.codePointAt(0)!);
    if (codes.length === 1) {
      cmap.set(codes[0]!, glyphs.length);
      glyphs.push(glyph);
    } else joined.push({ codes, glyph });
  }
  const ligatures = joined.flatMap(({ codes, glyph }) => {
    const parts = codes.map((code) => {
      const known = cmap.get(code);
      if (known !== undefined) return known;
      cmap.set(code, glyphs.length);
      glyphs.push(undefined);
      return glyphs.length - 1;
    });
    const at = glyphs.length;
    glyphs.push(glyph);
    // (HarfBuzz may take a variation selector out before the ligatures are looked up.)
    const bare = parts.filter((_, index) => !isSelector(codes[index]!));
    if (bare.length === 1) {
      cmap.set(
        codes.find((code) => !isSelector(code))!,
        at,
      );
      return [{ parts, glyph: at }];
    }
    return bare.length === parts.length
      ? [{ parts, glyph: at }]
      : [
          { parts, glyph: at },
          { parts: bare, glyph: at },
        ];
  });
  return {
    glyphs,
    cmap: [...cmap].sort((a, b) => a[0] - b[0]),
    ligatures,
  };
}

function cmapTable(cmap: Laid["cmap"]): Uint8Array {
  const out = new Bytes().u16s(0, 1, 3, 10).u32(12);
  out.u16s(12, 0).u32(16 + 12 * cmap.length);
  out.u32(0).u32(cmap.length);
  for (const [code, glyph] of cmap) out.u32(code).u32(code).u32(glyph);
  return out.done();
}

function gsubTable(ligatures: Laid["ligatures"]): Uint8Array {
  const sets = new Map<number, { parts: readonly number[]; glyph: number }[]>();
  for (const ligature of ligatures) {
    const first = ligature.parts[0]!;
    if (!sets.has(first)) sets.set(first, []);
    sets.get(first)!.push(ligature);
  }
  const firsts = [...sets.keys()].sort((a, b) => a - b);
  const out = new Bytes();
  out.u16s(1, 0, 10, 30, 44);
  // DFLT script, its default language: feature 0.
  out.u16s(1).bytes([0x44, 0x46, 0x4c, 0x54]).u16s(8, 4, 0, 0, 0xffff, 1, 0);
  // `ccmp` (on for every script): lookup 0.
  out.u16s(1).bytes([0x63, 0x63, 0x6d, 0x70]).u16s(8, 0, 1, 0);
  // One ligature lookup.
  out.u16s(1, 4, 4, 0, 1, 8);
  const body = new Bytes();
  const setOffsets: number[] = [];
  const head = 6 + 2 * firsts.length;
  const coverage = new Bytes().u16s(1, firsts.length, ...firsts).done();
  for (const first of firsts) {
    // (The longest first: a lookup takes the first that fits.)
    const list = sets
      .get(first)!
      .sort((a, b) => b.parts.length - a.parts.length);
    setOffsets.push(head + coverage.length + body.length);
    let at = 2 + 2 * list.length;
    body.u16(list.length);
    for (const { parts } of list) {
      body.u16(at);
      at += 4 + 2 * (parts.length - 1);
    }
    for (const { parts, glyph } of list)
      body.u16s(glyph, parts.length, ...parts.slice(1));
  }
  out.u16s(1, head, firsts.length, ...setOffsets);
  return out.bytes(coverage).bytes(body.done()).done();
}

function outlineTables(glyphs: Laid["glyphs"]) {
  const glyf = new Bytes();
  const loca = new Bytes();
  let maxPoints = 0;
  let maxContours = 0;
  for (const glyph of glyphs) {
    loca.u32(glyf.length);
    const contours = (glyph?.contours ?? []).filter((each) => each.length > 2);
    if (contours.length === 0) continue;
    const points = contours.flat().map(({ x, y }) => [units(x), units(y)]);
    const xs = points.map(([x]) => x!);
    const ys = points.map(([, y]) => y!);
    maxPoints = Math.max(maxPoints, points.length);
    maxContours = Math.max(maxContours, contours.length);
    glyf.u16s(
      contours.length,
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    );
    let end = -1;
    for (const contour of contours) glyf.u16((end += contour.length));
    glyf.u16(0);
    for (let i = 0; i < points.length; i++) glyf.u8(1);
    for (const axis of [xs, ys])
      axis.forEach((value, i) => glyf.u16(value - (axis[i - 1] ?? 0)));
    glyf.align(4);
  }
  loca.u32(glyf.length);
  return { glyf: glyf.done(), loca: loca.done(), maxPoints, maxContours };
}

function strikeTables(
  glyphs: Laid["glyphs"],
  ppem: number,
  face: FontFileFace,
) {
  const data = new Bytes().u16s(3, 0);
  const offsets: number[] = [];
  for (const glyph of glyphs) {
    offsets.push(data.length - 4);
    const bitmap = glyph?.bitmap;
    if (!bitmap) continue;
    data
      .u8(bitmap.height)
      .u8(bitmap.width)
      .u8(bitmap.left)
      .u8(bitmap.top)
      .u8(Math.round(glyph.advance * ppem))
      .u32(bitmap.png.length)
      .bytes(bitmap.png);
  }
  offsets.push(data.length - 4);
  const index = new Bytes().u16s(0, glyphs.length - 1).u32(8);
  index.u16s(1, 17).u32(4);
  for (const offset of offsets) index.u32(offset);
  const line = new Bytes()
    .u8(Math.round(face.ascent * ppem))
    .u8(-Math.round(face.descent * ppem))
    .u8(255)
    .zeros(9)
    .done();
  const location = new Bytes().u16s(3, 0).u32(1);
  location.u32(56).u32(index.length).u32(1).u32(0).bytes(line).bytes(line);
  location
    .u16s(0, glyphs.length - 1)
    .u8(ppem)
    .u8(ppem)
    .u8(32)
    .u8(1);
  return { CBDT: data.done(), CBLC: location.bytes(index.done()).done() };
}

function nameTable(family: string): Uint8Array {
  const entries = [
    [1, family],
    [2, "Regular"],
    [4, family],
    [6, family.replace(/[^\w-]/g, "")],
  ] as const;
  const text = new Bytes();
  const out = new Bytes().u16s(0, entries.length, 6 + 12 * entries.length);
  for (const [id, value] of entries) {
    out.u16s(3, 1, 0x409, id, value.length * 2, text.length);
    for (let i = 0; i < value.length; i++) text.u16(value.charCodeAt(i));
  }
  return out.bytes(text.done()).done();
}

/** The font file of `source` (each glyph with `contours`, or — with `face.ppem` — with a `bitmap`). */
export function glyphFontFile(
  source: readonly FileGlyph[],
  face: FontFileFace,
): ArrayBuffer {
  const { glyphs, cmap, ligatures } = layGlyphs(source);
  const ascent = units(face.ascent);
  const descent = units(face.descent);
  const strikes = face.ppem ? strikeTables(glyphs, face.ppem, face) : undefined;
  const outlines = strikes ? undefined : outlineTables(glyphs);
  const advances = glyphs.map((glyph) => units(glyph?.advance ?? 0));
  const hmtx = new Bytes();
  glyphs.forEach((glyph, i) => {
    const xs = glyph?.contours?.flat().map(({ x }) => units(x)) ?? [];
    hmtx.u16s(advances[i]!, xs.length ? Math.min(...xs) : 0);
  });
  const style = (face.weight >= 700 ? 1 : 0) | (face.italic ? 2 : 0);
  const tables: Record<string, Uint8Array> = {
    "OS/2": new Bytes()
      .u16s(4, UNITS_PER_EM / 2, face.weight, 5, 0)
      .zeros(20)
      .u16(0)
      .zeros(10 + 16)
      .zeros(4)
      .u16s(
        (face.italic ? 1 : 0) | (face.weight >= 700 ? 0x20 : 0) || 0x40,
        Math.min(0xffff, cmap[0]?.[0] ?? 0),
        Math.min(0xffff, cmap[cmap.length - 1]?.[0] ?? 0),
        ascent,
        -descent,
        0,
        ascent,
        descent,
      )
      .zeros(8 + 10)
      .done(),
    cmap: cmapTable(cmap),
    ...(ligatures.length ? { GSUB: gsubTable(ligatures) } : {}),
    ...(outlines ? { glyf: outlines.glyf, loca: outlines.loca } : {}),
    ...strikes,
    head: new Bytes()
      .u16s(1, 0, 1, 0)
      .u32(0)
      .u32(0x5f0f3cf5)
      .u16s(0x000b, UNITS_PER_EM)
      .zeros(16)
      .u16s(0, -descent, 2 * UNITS_PER_EM, ascent, style, 8, 2, 1, 0)
      .done(),
    hhea: new Bytes()
      .u16s(1, 0, ascent, -descent, 0, Math.max(...advances))
      .u16s(0, 0, 0, 1)
      .zeros(14)
      .u16(glyphs.length)
      .done(),
    hmtx: hmtx.done(),
    maxp: new Bytes()
      .u16s(1, 0, glyphs.length)
      .u16s(outlines?.maxPoints ?? 0, outlines?.maxContours ?? 0)
      .u16s(0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)
      .done(),
    name: nameTable(face.family),
    post: new Bytes().u16s(3, 0).zeros(28).done(),
  };
  const tags = Object.keys(tables).sort();
  const power = Math.floor(Math.log2(tags.length));
  const out = new Bytes()
    .u32(0x00010000)
    .u16s(tags.length, 16 << power, power, 16 * (tags.length - (1 << power)));
  let at = 12 + 16 * tags.length;
  for (const tag of tags) {
    const table = tables[tag]!;
    let sum = 0;
    for (let i = 0; i < table.length; i++)
      sum = (sum + (table[i]! << (8 * (3 - (i % 4))))) >>> 0;
    out.bytes(Array.from(tag, (char) => char.charCodeAt(0)));
    out.u32(sum).u32(at).u32(table.length);
    at += (table.length + 3) & ~3;
  }
  for (const tag of tags) out.bytes(tables[tag]!).align(4);
  return out.done().buffer as ArrayBuffer;
}
