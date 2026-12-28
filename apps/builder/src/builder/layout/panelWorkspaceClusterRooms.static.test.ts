import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PANEL_MIN_WIDTH } from "./panelWidth";
import { REGISTERED_PANEL_SIZES } from "./panelWorkspaceClusterRooms.testFixtures";
import { PANEL_WORKSPACE_GAP } from "./panelWorkspaceLayoutV2";

/**
 * ADR-354 (measurement Q1) — the sizes the cluster-room tests run on are the registered panels'
 * own. `panelConfigs.ts` imports the panels themselves, so the tests keep a copy: this holds the
 * copy to the source.
 */
describe("ADR-354 — 등록 패널 크기 fixture", () => {
  const source = readFileSync(
    resolve(__dirname, "../panels/core/panelConfigs.ts"),
    "utf8",
  );
  const configs = source.slice(source.indexOf("export const PANEL_CONFIGS"));
  const FIELDS = [
    "defaultPosition",
    "minWidth",
    "maxWidth",
    "defaultWidth",
    "minHeight",
    "defaultHeight",
    "hiddenFromRail",
  ] as const;

  const registered = [...configs.matchAll(/\n {4}id: "([^"]+)",/g)].map(
    (match, index, all) => {
      const block = configs.slice(match.index, all[index + 1]?.index);
      const sizes: Record<string, unknown> = { id: match[1] };
      for (const field of FIELDS) {
        const value = new RegExp(`\\n {4}${field}: ([^,\\n]+),`).exec(block);
        if (!value) continue;
        sizes[field] =
          value[1] === "PANEL_MIN_WIDTH"
            ? PANEL_MIN_WIDTH
            : JSON.parse(value[1]!);
      }
      return sizes;
    },
  );

  it("panelConfigs.ts 의 패널 · 크기 · rail 표시와 같다", () => {
    expect(registered.length).toBeGreaterThan(0);
    expect(registered).toEqual(REGISTERED_PANEL_SIZES);
  });
});

/**
 * ADR-354 (독립 확인 F2) — 묶음이 간격 4 로 맞닿아 서므로, 마주 보는 두 묶음의 바깥 변 손잡이가
 * 겹치면 보이는 변을 잡아도 옆 묶음이 조절된다. 손잡이는 frame 밖으로 간격의 절반까지만 나간다.
 */
describe("ADR-354 — 맞닿은 묶음의 바깥 변 손잡이는 겹치지 않는다", () => {
  const styles = readFileSync(
    resolve(__dirname, "./PanelWorkspace.css"),
    "utf8",
  );
  const px = (name: string, scope = styles): number => {
    const value = new RegExp(`${name}:\\s*(-?[\\d.]+)px`).exec(scope);
    if (!value) throw new Error(`${name} is not a px length`);
    return Number(value[1]);
  };

  it("밖으로 나가는 폭은 묶음 사이 간격의 절반 이하다", () => {
    const app = /\n {2}\.app \{[\s\S]*?\n {2}\}/.exec(styles)?.[0] ?? "";
    expect(px("--panel-resize-handle-out", app)).toBeGreaterThan(0);
    expect(px("--panel-resize-handle-out", app)).toBeLessThanOrEqual(
      PANEL_WORKSPACE_GAP / 2,
    );
    expect(px("--panel-resize-handle-in", app)).toBeGreaterThan(0);
  });

  it("네 변의 자리 · 크기가 그 두 값에서 나온다 — 직접 쓴 길이가 없다", () => {
    for (const edge of ["left", "right", "top", "bottom"]) {
      const rule = new RegExp(
        `(?<!,\\n {2})\\.panel-resize-handle\\[data-edge="${edge}"\\] \\{([^}]*)\\}`,
      ).exec(styles)?.[1];
      expect(rule, edge).toContain(
        `${edge}: calc(-1 * var(--panel-resize-handle-out));`,
      );
    }
    const sizes = [
      ...styles.matchAll(
        /\.panel-resize-handle\[data-edge="(?:left|top)"\],\s*\.panel-resize-handle\[data-edge="(?:right|bottom)"\] \{([^}]*)\}/g,
      ),
    ].map((match) => match[1]!.replace(/\s+/g, " "));
    expect(sizes).toHaveLength(2);
    for (const rule of sizes)
      expect(rule).toMatch(
        /(?:width|height): calc\( ?var\(--panel-resize-handle-out\) \+ var\(--panel-resize-handle-in\) ?\);/,
      );
    // 묶음 안의 splitter 는 간격 가운데의 영역이라 반대쪽 절반도 제 것이다.
    expect(styles).toMatch(
      /\.panel-cluster-splitter \{\s*--panel-resize-handle-out: 5px;/,
    );
  });
});
