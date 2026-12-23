import { describe, expect, it } from "vitest";

import type { SkiaNodeData } from "./nodeRendererTypes";
import {
  createShaderPrewarm,
  prewarmSignature,
  prewarmSpecimens,
  prewarmZoomsOf,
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
  clipped: boolean;
}

function harness(nodes: SkiaNodeData[]) {
  const draws: Draw[] = [];
  const state = { version: 1, generation: 1, ready: true, chrome: 0, now: 0 };
  const host: ShaderPrewarmHost = {
    version: () => state.version,
    generation: () => state.generation,
    ready: () => state.ready,
    forEachNode: (visit) => nodes.forEach(visit),
    draw: (node, zoom, clipped) => {
      draws.push({ node, zoom, clipped });
    },
    drawChrome: () => {
      state.chrome += 1;
    },
    now: () => state.now,
  };
  const prewarm = createShaderPrewarm(host);
  /** Runs idle slices until the prewarm reports nothing left. */
  const drain = () => {
    let slices = 0;
    while (prewarm.pump(() => 50) && slices < 10_000) slices += 1;
    return slices;
  };
  return { draws, state, prewarm, drain, nodes };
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
  it("draws one node of each kind at every zoom, with and without a clip", () => {
    const first = box();
    const twin = box({ elementId: "b", x: 500 });
    const h = harness([first, twin, shadowBox()]);
    h.drain();
    const plainDraws = h.draws.filter((d) => d.node === first);
    expect(h.draws.some((d) => d.node === twin)).toBe(false);
    expect(plainDraws).toHaveLength(prewarmZoomsOf(first).length * 2);
    expect(new Set(plainDraws.map((d) => `${d.zoom}:${d.clipped}`)).size).toBe(
      plainDraws.length,
    );
    expect(h.state.chrome).toBe(1);
    expect(h.prewarm.pending()).toBe(false);
  });

  it("draws a node with several effects one effect at a time", () => {
    const [card] = prewarmSpecimens();
    expect(card.effects).toHaveLength(3);
    const h = harness([card]);
    h.drain();
    expect(h.draws).toHaveLength(prewarmZoomsOf(card).length * 2 * 3);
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
    expect(after.length).toBe(prewarmZoomsOf(added).length * 2);
    expect(after.every((d) => d.node === added)).toBe(true);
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
    expect(afterFirst).toBeLessThan(prewarmZoomsOf(box()).length * 2);
    h.drain();
    expect(h.draws.length).toBeGreaterThan(afterFirst);
    expect(h.prewarm.pending()).toBe(false);
  });

  it("ends a slice after the time budget even if the browser still reports idle time", () => {
    const h = harness([box(), shadowBox()]);
    // Each draw takes 5 ms of the clock.
    const slow = createShaderPrewarm({
      version: () => 1,
      generation: () => 1,
      ready: () => true,
      forEachNode: (visit) => h.nodes.forEach(visit),
      draw: () => {
        h.state.now += 5;
        h.draws.push({ node: h.nodes[0], zoom: 1, clipped: false });
      },
      now: () => h.state.now,
    });
    expect(slow.pump(() => 50)).toBe(true);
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
    const prewarm = createShaderPrewarm({
      version: () => 1,
      generation: () => 1,
      ready: () => true,
      forEachNode: (visit) => visit(box()),
      draw: () => {
        calls += 1;
        throw new Error("lost");
      },
      now: () => 0,
    });
    expect(prewarm.pump(() => 50)).toBe(false);
    expect(prewarm.pump(() => 50)).toBe(false);
    expect(prewarm.pending()).toBe(false);
    expect(calls).toBe(1);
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
    expect(h.draws.some((d) => d.node === sameKind)).toBe(false);
  });
});
