import { describe, expect, it } from "vitest";

import type { SkiaNodeData } from "./nodeRendererTypes";
import { detachedNodeCommands } from "./renderCommands";
import {
  createShaderPrewarm,
  prewarmSignature,
  prewarmSpecimens,
  prewarmZoomsOf,
  type PrewarmClip,
  type ShaderPrewarmHost,
} from "./shaderPrewarm";

const color = (alpha = 1) => new Float32Array([0.1, 0.2, 0.3, alpha]);

function box(patch: Partial<SkiaNodeData> = {}): SkiaNodeData {
  return {
    type: "box",
    elementId: "a",
    x: 0,
    y: 0,
    width: 120,
    height: 40,
    visible: true,
    box: { fillColor: color(), borderRadius: 8 },
    ...patch,
  };
}

const shadowBox = (): SkiaNodeData =>
  box({
    effects: [
      {
        type: "drop-shadow",
        dx: 0,
        dy: 2,
        sigmaX: 4,
        sigmaY: 4,
        color: color(0.2),
        inner: false,
      },
    ],
  });

interface Draw {
  node: SkiaNodeData;
  zoom: number;
  clip: PrewarmClip;
}

/** Unclipped, under a square child clip, under a rounded one. */
const CLIPS = 3;
function harness(
  nodes: SkiaNodeData[],
  overrides: Partial<ShaderPrewarmHost> = {},
) {
  const draws: Draw[] = [];
  const released: SkiaNodeData[] = [];
  const state = { version: 1, generation: 1, ready: true, chrome: 0, now: 0 };
  const host: ShaderPrewarmHost = {
    version: () => state.version,
    generation: () => state.generation,
    nodes: () => nodes,
    begin: () =>
      state.ready
        ? {
            draw: (node, zoom, clip) => {
              draws.push({ node, zoom, clip });
            },
            drawChrome: () => {
              state.chrome += 1;
            },
          }
        : null,
    release: (node) => {
      released.push(node);
    },
    now: () => state.now,
    ...overrides,
  };
  const prewarm = createShaderPrewarm(host);
  /** Runs idle slices until the prewarm reports nothing left. */
  const drain = () => {
    let slices = 0;
    while (prewarm.pump(() => 50) && slices < 10_000) slices += 1;
    return slices;
  };
  /** The draws of one registered node — it is drawn as copies that share its draw data. */
  const drawsOf = (node: SkiaNodeData) =>
    draws.filter((d) => d.node.box === node.box && d.node.text === node.text);
  return { draws, released, state, prewarm, drain, drawsOf, nodes };
}

describe("prewarmSignature", () => {
  it("is the same for boxes that differ only in place, size and color", () => {
    const a = box();
    const b = box({
      elementId: "b",
      x: 300,
      y: 12,
      width: 64,
      height: 200,
      box: {
        fillColor: new Float32Array([0.9, 0.9, 0.9, 1]),
        borderRadius: 4,
      },
    });
    expect(prewarmSignature(b)).toBe(prewarmSignature(a));
  });

  it("differs when a draw feature differs", () => {
    const base = prewarmSignature(box());
    const stroked = box({
      box: {
        fillColor: color(),
        borderRadius: 8,
        strokeColor: color(),
        strokeWidth: 1,
      },
    });
    const dashed = box({
      box: {
        fillColor: color(),
        borderRadius: 8,
        strokeColor: color(),
        strokeWidth: 1,
        strokeStyle: "dashed",
      },
    });
    const square = box({ box: { fillColor: color(), borderRadius: 0 } });
    const translucent = box({
      box: { fillColor: color(0.5), borderRadius: 8 },
    });
    const all = [stroked, dashed, square, translucent, shadowBox()].map(
      prewarmSignature,
    );
    expect(new Set([base, ...all]).size).toBe(6);
  });

  it("ignores the text a node holds", () => {
    const text = (content: string): SkiaNodeData => ({
      type: "text",
      x: 0,
      y: 0,
      width: 80,
      height: 20,
      visible: true,
      text: {
        content,
        fontFamilies: ["Pretendard"],
        fontSize: 14,
        color: color(),
      } as SkiaNodeData["text"],
    });
    expect(prewarmSignature(text("One"))).toBe(
      prewarmSignature(text("Two words")),
    );
  });

  it("ignores what the node's own draw does not read", () => {
    const withChildren = box({
      children: [shadowBox()],
      clipChildren: true,
      zIndex: 3,
      isFixed: true,
    });
    expect(prewarmSignature(withChildren)).toBe(prewarmSignature(box()));
  });

  it("differs by every field the executor moves into an element's BEGIN", () => {
    // What the executor opens before the node's own draw: each is a different way to draw it.
    const opened: Partial<SkiaNodeData> = {
      transform: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]),
      clipPath: { type: "circle", radius: 10, cx: 20, cy: 20 },
      blendMode: "multiply",
      effects: shadowBox().effects,
      maskImage: {
        type: "gradient",
        mode: "alpha",
        gradient: {
          type: "linear-gradient",
          start: [0, 0],
          end: [0, 40],
          colors: [color(), color(0)],
          positions: [0, 1],
        },
      },
    };
    const [begin] = detachedNodeCommands(box({ ...opened, isFixed: true }));
    // (Place and identity do not change how the node is drawn.)
    // (`grid`: where the box stands on its page's device px grid — `paintGrid.ts`.)
    const placement = [
      "type",
      "x",
      "y",
      "width",
      "height",
      "elementId",
      "grid",
    ];
    const state = ["visible", "isFixed"];
    const keys = Object.keys(begin).filter(
      (key) => !placement.includes(key) && !state.includes(key),
    );
    expect(keys.sort()).toEqual(Object.keys(opened).sort());
    const base = prewarmSignature(box());
    for (const key of keys)
      expect(
        prewarmSignature(
          box({ [key]: opened[key as keyof SkiaNodeData] } as never),
        ),
        key,
      ).not.toBe(base);
  });
});

describe("prewarmZoomsOf", () => {
  it("sweeps a blurred node through more zoom steps than a plain one", () => {
    const plain = prewarmZoomsOf(box());
    const blurred = prewarmZoomsOf(shadowBox());
    expect(blurred.length).toBeGreaterThan(plain.length);
    // The whole zoom range of the Builder (0.1 – 5).
    for (const zooms of [plain, blurred]) {
      expect(Math.min(...zooms)).toBeCloseTo(0.1);
      expect(Math.max(...zooms)).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("createShaderPrewarm", () => {
  it("draws one node of each kind at every zoom, unclipped and under each child clip", () => {
    const first = box();
    const twin = box({ elementId: "b", x: 500 });
    const h = harness([first, twin, shadowBox()]);
    h.drain();
    // (`twin` shares no draw data with `first` — a different `box` object of the same kind.)
    const plainDraws = h.drawsOf(first);
    expect(h.drawsOf(twin)).toHaveLength(0);
    expect(plainDraws).toHaveLength(prewarmZoomsOf(first).length * CLIPS);
    expect(new Set(plainDraws.map((d) => `${d.zoom}:${d.clip}`)).size).toBe(
      plainDraws.length,
    );
    expect(new Set(plainDraws.map((d) => d.clip))).toEqual(
      new Set(["none", "rect", "rounded"]),
    );
    expect(h.state.chrome).toBe(1);
    expect(h.prewarm.pending()).toBe(false);
  });

  it("draws a blurred kind under every clip at each of its zooms", () => {
    // (A shadow clips to its box by itself, and that clip's program changes with the zoom.)
    const blurred = shadowBox();
    const h = harness([blurred]);
    h.drain();
    for (const zoom of prewarmZoomsOf(blurred))
      expect(
        new Set(h.draws.filter((d) => d.zoom === zoom).map((d) => d.clip)).size,
      ).toBe(CLIPS);
  });

  it("draws a node with several effects one effect at a time", () => {
    const [card] = prewarmSpecimens();
    expect(card.effects).toHaveLength(3);
    const h = harness([card]);
    h.drain();
    expect(h.draws).toHaveLength(prewarmZoomsOf(card).length * CLIPS * 3);
    expect(h.draws.every((d) => d.node.effects?.length === 1)).toBe(true);
    expect(new Set(h.draws.map((d) => d.node.effects?.[0])).size).toBe(3);
  });

  it("draws nothing for nodes that paint nothing", () => {
    const hidden = box({ visible: false });
    const container: SkiaNodeData = {
      type: "container",
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      visible: true,
    };
    const h = harness([hidden, container]);
    h.drain();
    expect(h.draws).toHaveLength(0);
  });

  it("picks up a new kind of node after the registry changes, and only that", () => {
    const h = harness([box()]);
    h.drain();
    const before = h.draws.length;
    const added = shadowBox();
    h.nodes.push(added, box({ elementId: "c" }));
    expect(h.prewarm.pending()).toBe(false);
    h.state.version += 1;
    expect(h.prewarm.pending()).toBe(true);
    h.drain();
    const after = h.draws.slice(before);
    expect(after.length).toBe(prewarmZoomsOf(added).length * CLIPS);
    expect(after.every((d) => d.node.effects === added.effects)).toBe(true);
  });

  it("starts over when the GPU context was made again", () => {
    const h = harness([box()]);
    h.drain();
    const once = h.draws.length;
    h.state.generation += 1;
    expect(h.prewarm.pending()).toBe(true);
    h.drain();
    expect(h.draws.length).toBe(once * 2);
    expect(h.state.chrome).toBe(2);
  });

  it("stops a slice when the idle time is used up and goes on in the next", () => {
    const h = harness([box(), shadowBox()]);
    let remaining = 3;
    // One draw per call of `timeRemaining` above the floor, then the slice ends.
    const more = h.prewarm.pump(() => (remaining-- > 0 ? 10 : 0));
    expect(more).toBe(true);
    const afterFirst = h.draws.length;
    expect(afterFirst).toBeLessThan(prewarmZoomsOf(box()).length * CLIPS);
    h.drain();
    expect(h.draws.length).toBeGreaterThan(afterFirst);
    expect(h.prewarm.pending()).toBe(false);
  });

  it("ends a slice after the time budget even if the browser still reports idle time", () => {
    // Each draw takes 5 ms of the clock.
    const h = harness([box(), shadowBox()], {
      begin: () => ({
        draw: (node, zoom, clip) => {
          h.state.now += 5;
          h.draws.push({ node, zoom, clip });
        },
        drawChrome: () => {},
      }),
    });
    expect(h.prewarm.pump(() => 50)).toBe(true);
    expect(h.draws.length).toBeLessThanOrEqual(3);
  });

  it("waits while the host is not ready and reports nothing to do", () => {
    const h = harness([box()]);
    h.state.ready = false;
    expect(h.prewarm.pump(() => 50)).toBe(false);
    expect(h.draws).toHaveLength(0);
    h.state.ready = true;
    expect(h.prewarm.pending()).toBe(true);
    h.drain();
    expect(h.draws.length).toBeGreaterThan(0);
  });

  it("gives up for good when a draw throws", () => {
    let calls = 0;
    const h = harness([box()], {
      begin: () => ({
        draw: () => {
          calls += 1;
          throw new Error("lost");
        },
        drawChrome: () => {},
      }),
    });
    expect(h.prewarm.pump(() => 50)).toBe(false);
    expect(h.prewarm.pump(() => 50)).toBe(false);
    expect(h.prewarm.pending()).toBe(false);
    expect(calls).toBe(1);
    // The copy it was drawing is let go.
    expect(h.released).toHaveLength(1);
  });

  it("draws copies, never the registered node, and lets each go after its last draw", () => {
    const child = shadowBox();
    const registered = box({ children: [child] });
    const [card] = prewarmSpecimens();
    const h = harness([registered, card]);
    h.drain();
    expect(
      h.draws.some((d) => [registered, child, card].includes(d.node)),
    ).toBe(false);
    // A copy carries neither the element id nor the children (their paragraphs are the registry's).
    expect(h.draws.every((d) => !d.node.elementId && !d.node.children)).toBe(
      true,
    );
    const drawn = new Set(h.draws.map((d) => d.node));
    expect(h.released).toHaveLength(drawn.size);
    expect(new Set(h.released)).toEqual(drawn);
  });

  it("lets go of the copies of a kind in progress when it is disposed", () => {
    const h = harness([shadowBox()]);
    // The chrome and one draw, then the slice ends.
    let remaining = 2;
    h.prewarm.pump(() => (remaining-- > 0 ? 10 : 0));
    expect(h.draws).toHaveLength(1);
    expect(h.released).toHaveLength(0);
    h.prewarm.dispose();
    expect(h.released).toEqual([h.draws[0].node]);
    expect(h.prewarm.pending()).toBe(false);
    expect(h.prewarm.pump(() => 50)).toBe(false);
  });

  it("draws the internal children of a node, each as a kind of its own", () => {
    const label: SkiaNodeData = {
      type: "text",
      x: 8,
      y: 4,
      width: 60,
      height: 18,
      visible: true,
      text: {
        content: "1",
        fontFamilies: ["Pretendard"],
        fontSize: 12,
        color: color(),
      } as SkiaNodeData["text"],
    };
    // (A line is a node of no size: it draws from its own two points.)
    const rule: SkiaNodeData = {
      type: "line",
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      visible: true,
      line: {
        x1: 0,
        y1: 39.5,
        x2: 120,
        y2: 39.5,
        strokeColor: color(),
        strokeWidth: 1,
      },
    };
    const group: SkiaNodeData = {
      type: "container",
      x: 0,
      y: 0,
      width: 120,
      height: 40,
      visible: true,
      children: [rule],
    };
    const unseen = shadowBox();
    const hidden = box({ visible: false, children: [unseen] });
    const picture: SkiaNodeData = {
      type: "image",
      x: 0,
      y: 0,
      width: 20,
      height: 20,
      visible: true,
    };
    const sameAsParent = box({ elementId: undefined, x: 30 });
    const parent = box({
      children: [label, group, hidden, picture, sameAsParent],
    });
    const h = harness([parent]);
    h.drain();
    const kinds = new Set(h.draws.map((d) => d.node.type));
    expect(kinds).toEqual(new Set(["box", "text", "line"]));
    // The parent's box, the label and the rule under the group — a hidden child takes what is
    // under it along, an image is left out, and a child of the parent's kind is not drawn again.
    expect(new Set(h.draws.map((d) => d.node)).size).toBe(3);
    expect(h.draws.some((d) => d.node.effects === unseen.effects)).toBe(false);
    expect(h.draws.some((d) => d.node.line === rule.line)).toBe(true);
    expect(h.draws.every((d) => !d.node.children)).toBe(true);
  });

  it("leaves the children of a hidden element out with it", () => {
    const h = harness([box({ visible: false, children: [shadowBox()] })]);
    h.drain();
    expect(h.draws).toHaveLength(0);
  });

  it("walks a large registry in steps that check the idle time", () => {
    const nodes = Array.from({ length: 2000 }, (_, i) =>
      box({ elementId: `n${i}` }),
    );
    const h = harness(nodes);
    h.drain();
    const drawn = h.draws.length;
    // A change of the registry: every node is seen again, none is new — no draw, several steps.
    h.state.version += 1;
    let checks = 0;
    const more = h.prewarm.pump(() => {
      checks += 1;
      return 50;
    });
    expect(more).toBe(false);
    expect(checks).toBeGreaterThan(4);
    expect(h.draws.length).toBe(drawn);
  });
});

describe("prewarmSpecimens", () => {
  it("are all drawn, each as its own kind", () => {
    const specimens = prewarmSpecimens();
    const h = harness(specimens);
    h.drain();
    // (The shadowed card is drawn as three one-effect parts.)
    expect(new Set(h.draws.map((d) => d.node)).size).toBe(specimens.length + 2);
    expect(new Set(specimens.map(prewarmSignature)).size).toBe(
      specimens.length,
    );
  });

  it("keep a document node of the same kind from being drawn again", () => {
    const [card] = prewarmSpecimens();
    const sameKind: SkiaNodeData = {
      ...card,
      elementId: "doc-card",
      x: 40,
      y: 900,
      width: 320,
      height: 200,
    };
    const h = harness([card, sameKind]);
    h.drain();
    expect(h.draws).toHaveLength(prewarmZoomsOf(card).length * CLIPS * 3);
  });
});
