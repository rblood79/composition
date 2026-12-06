// @vitest-environment jsdom
/**
 * (2026-11-14, 사용자 「ActionButton 에 Avatar · Badge 추가 — Badge 에 value」) S2
 * `<ActionButton><Avatar src/><Text/><NotificationBadge value/></ActionButton>`: the ActionButton origin's
 * `avatar` · `badge` fill an Avatar (one line tall) and a count Badge (its `value` — over 99 `99+`, one
 * digit a square, more a pill) placed over the icon's top-right corner (a words-only button's top-right
 * corner) — the same box in the Canvas and the DOM. Unfilled, neither is there.
 */
import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogActionBadgeHeight,
  catalogActionBadgeLayout,
  catalogActionBadgeLayoutCss,
} from "../../../../../../packages/shared/src/catalog/rule/actionBadge";
import { resolveToken } from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import { renderCatalogDom } from "../domBinding";
import { catalogAuthoredVisual } from "../libraryVisual";
import { catalogRulePaint } from "../rulePaint";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "@composition/shared";
import { resolveThemeSnapshot } from "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../fonts/customFonts";

const OWNER = "project:node:action" as NodeId;
const AVATAR = "https://example.com/avatar.png";

async function open(props: Record<string, unknown>) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:action-avatar-badge" as const,
        name: "ActionButton avatar badge",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `action-avatar-badge-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId: catalogPaletteDefinitionId(library, "ActionButton"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const button = () =>
    [...root.canvasInputs.values()].find(
      (item) => root.typeOf(item) === "ActionButton",
    )!;
  if (Object.keys(props).length)
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(button().id)!.target],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set", value },
          ]),
        ) as never,
      }),
    );
  const read = () => {
    const record = button();
    const child = (type: string) =>
      record.children
        .map((id) => root.canvasInputs.get(id)!)
        .find((item) => root.typeOf(item) === type)!;
    const avatar = child("Avatar");
    const badge = child("Badge");
    const icon = child("Icon");
    const geometry = root.getGeometry([record.id, avatar.id, badge.id]);
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, record.id));
    const paint = catalogRulePaint({
      node: badge,
      rule: COMPONENT_RULES_TABLE.Badge,
      type: "Badge",
      authoredVisual: catalogAuthoredVisual(root, badge),
    }).paint;
    return {
      record,
      avatar,
      badge,
      icon,
      badgePaint: {
        bg: resolveToken(paint.backgroundColor as never, "light"),
        color: resolveToken(paint.color as never, "light"),
      },
      box: geometry.get(record.id)!,
      avatarBox: geometry.get(avatar.id),
      badgeBox: geometry.get(badge.id),
      dom: host.querySelector(".react-aria-ActionButton") as HTMLElement,
    };
  };
  return { workspace, read };
}

describe("ActionButton Avatar · Badge (S2)", () => {
  it("draws neither until the origin's avatar · badge are filled", async () => {
    const { workspace, read } = await open({});
    try {
      const { avatar, badge, dom } = read();
      expect(avatar.hidden).toBe(true);
      expect(badge.hidden).toBe(true);
      expect(dom.querySelector(".react-aria-Avatar")).toBeNull();
      expect(dom.querySelector(".react-aria-Badge")).toBeNull();
    } finally {
      workspace.dispose();
    }
  });

  it("D3 3단계 (2026-12-06): the badge's pill corner goes inline over the device set — not the Canvas's desktop px", async () => {
    // (S2 `NotificationBadge` S 12 — a sizing number: touch × 1.25. The Canvas part's corner is 6; the DOM
    //  wrote that 6px inline over the sheet's formula, so a touch badge kept the desktop corner.)
    const { workspace, read } = await open({ badge: 12, size: "S" });
    try {
      const { badge, dom } = read();
      expect(badge.visual.radius).toBe(6);
      const el = dom.querySelector(".react-aria-Badge") as HTMLElement;
      expect(el.style.borderRadius).toBe(
        "calc(var(--catalog-token-size-unit) * 12 / 2)",
      );
    } finally {
      workspace.dispose();
    }
  });

  it.each(["S", "M", "L", "XL"])(
    "%s: the badge's line is its height over the device set — not a desktop ratio",
    async (size) => {
      // (2026-12-06: S2 `NotificationBadge` `lineHeight` = its height — `1lh` of `ui-xs` at M, the
      //  sizing number elsewhere; a desktop ratio inline put the touch line off the touch height.)
      const { workspace, read } = await open({ badge: 3, size });
      try {
        const el = read().dom.querySelector(".react-aria-Badge") as HTMLElement;
        // (No inline line = the sheet's `line-height: <height>`; an inline one is the height's formula.)
        const { lineHeight, height } = el.style;
        expect(lineHeight === "" || lineHeight.includes(height), lineHeight).toBe(true);
      } finally {
        workspace.dispose();
      }
    },
  );

  it("a line the Styles panel wrote stays — even one equal to the badge height (Codex 종료 리뷰)", async () => {
    // (The rule's line is replaced by the height's device formula; a written one is the author's — the
    //  same number as the rule's on the desktop must not turn into the touch formula.)
    const { workspace, read } = await open({ badge: 3, size: "S" });
    try {
      const badge = read().badge;
      const ratio = Number(badge.visual.lineHeight);
      expect(ratio * Number(badge.visual.fontSize)).toBeCloseTo(12, 3);
      workspace.execute(
        setFields({
          targets: [workspace.itemOfRecord(badge.id)!.target],
          visual: { lineHeight: { kind: "set", value: ratio } },
        }),
      );
      const el = read().dom.querySelector(".react-aria-Badge") as HTMLElement;
      expect(el.style.lineHeight).toBe(String(ratio));
    } finally {
      workspace.dispose();
    }
  });

  // (Codex 종료 리뷰 2026-12-06: `catalogDeviceTypographyCss` turned a written line ratio equal to the
  //  token's into the token's touch variable — every component, the M · XL badge among them. A line the
  //  document records is the author's: it stays the ratio; a rule's line still follows the touch set.)
  const writeVisual = (
    workspace: CatalogWorkspace,
    id: string,
    visual: Record<string, unknown>,
  ) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(id as never)!.target],
        visual: Object.fromEntries(
          Object.entries(visual).map(([key, value]) => [key, { kind: "set", value }]),
        ) as never,
      }),
    );
  it.each(["M", "XL"])(
    "%s badge: a written line ratio equal to the token's stays the ratio",
    async (size) => {
      const { workspace, read } = await open({ badge: 3, size });
      try {
        const badge = read().badge;
        const ratio = Number(badge.visual.lineHeight);
        writeVisual(workspace, badge.id, { lineHeight: ratio });
        const el = read().dom.querySelector(".react-aria-Badge") as HTMLElement;
        expect(el.style.lineHeight).toBe(String(ratio));
      } finally {
        workspace.dispose();
      }
    },
  );
  it("a button's words: a written line equal to the token's stays; the rule's follows the touch set; a written px size stays px", async () => {
    const { workspace, read } = await open({ size: "M" });
    try {
      const text = () => {
        const { record } = read();
        return record.children
          .map((id) => workspace.root.canvasInputs.get(id)!)
          .find((item) => workspace.root.typeOf(item) === "Text")!;
      };
      const words = () =>
        read().dom.querySelector(
          `[data-catalog-id="${text().id}"]`,
        ) as HTMLElement;
      // (The control: the rule's line — the token's touch variable.)
      expect(words().style.lineHeight).toMatch(/^var\(--catalog-token-text-sm--line-height\)$/);
      const ratio = Number(text().visual.lineHeight);
      writeVisual(workspace, text().id, { lineHeight: ratio });
      expect(words().style.lineHeight).toBe(String(ratio));
      // (A written literal size equal to a token's value is px — S2's fixed form.)
      writeVisual(workspace, text().id, { fontSize: Number(text().visual.fontSize) });
      expect(words().style.fontSize).toBe(`${text().visual.fontSize}px`);
    } finally {
      workspace.dispose();
    }
  });

  it("a line written on the mobile layer stays the ratio at mobile (Codex 종료 리뷰)", async () => {
    const { workspace } = await open({ size: "M" });
    try {
      // (The breakpoint switch builds a new root — read the current one.)
      const text = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        return button.children
          .map((id) => root.canvasInputs.get(id)!)
          .find((item) => root.typeOf(item) === "Text")!;
      };
      const words = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        const host = document.createElement("div");
        host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, button.id));
        return host.querySelector(`[data-catalog-id="${text().id}"]`) as HTMLElement;
      };
      const ratio = Number(text().visual.lineHeight);
      workspace.execute(
        setFields({
          targets: [workspace.itemOfRecord(text().id)!.target],
          breakpoint: "mobile",
          visual: { lineHeight: { kind: "set", value: ratio } },
        } as never),
      );
      workspace.setBreakpoint("mobile");
      expect(words().style.lineHeight).toBe(String(ratio));
      // (The desktop layer has no written line: the rule's touch variable.)
      workspace.setBreakpoint("desktop");
      expect(words().style.lineHeight).toMatch(/^var\(--catalog-token-text-sm--line-height\)$/);
    } finally {
      workspace.dispose();
    }
  });

  it("a written line-height token (or a number over it) — the token follows the touch set, the number stays (Codex 종료 리뷰)", async () => {
    const { workspace } = await open({ size: "M" });
    try {
      const text = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        return button.children
          .map((id) => root.canvasInputs.get(id)!)
          .find((item) => root.typeOf(item) === "Text")!;
      };
      const words = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        const host = document.createElement("div");
        host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, button.id));
        return host.querySelector(`[data-catalog-id="${text().id}"]`) as HTMLElement;
      };
      const write = (visual: Record<string, unknown>, breakpoint?: string) =>
        workspace.execute(
          setFields({
            targets: [workspace.itemOfRecord(text().id)!.target],
            ...(breakpoint ? { breakpoint } : {}),
            visual: Object.fromEntries(
              Object.entries(visual).map(([key, value]) => [key, { kind: "set", value }]),
            ),
          } as never),
        );
      const tokenLine = {
        kind: "token",
        tokenId: "lib:token:typography_text-sm--line-height",
      };
      const ratio = Number(text().visual.lineHeight);
      // (The token on the base layer: its touch variable, as the rule's line.)
      write({ lineHeight: tokenLine });
      expect(words().style.lineHeight).toMatch(/^var\(--catalog-token-text-sm--line-height\)$/);
      // (The token on the mobile layer over a base number: at mobile, the token.)
      write({ lineHeight: ratio });
      write({ lineHeight: tokenLine }, "mobile");
      workspace.setBreakpoint("mobile");
      expect(words().style.lineHeight).toMatch(/^var\(--catalog-token-text-sm--line-height\)$/);
      // (At desktop the base number stays.)
      workspace.setBreakpoint("desktop");
      expect(words().style.lineHeight).toBe(String(ratio));
    } finally {
      workspace.dispose();
    }
  });

  it("a written line-height token of another step than the size: the desktop ratio, at touch the token's touch line over the touch size (Codex 종료 리뷰 5회째 — 사용자 「진행」 2026-12-06)", async () => {
    const { workspace } = await open({ size: "M" });
    // (The workspace here has no theme option — install the default theme: its touch table.)
    installThemeMaps(
      resolveThemeSnapshot(
        createThemeDefinition("t", "T", DEFAULT_THEME_PRESET),
        { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
      ),
    );
    try {
      const text = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        return button.children
          .map((id) => root.canvasInputs.get(id)!)
          .find((item) => root.typeOf(item) === "Text")!;
      };
      const words = () => {
        const root = workspace.root;
        const button = [...root.canvasInputs.values()].find(
          (item) => root.typeOf(item) === "ActionButton",
        )!;
        const host = document.createElement("div");
        host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, button.id));
        return host.querySelector(`[data-catalog-id="${text().id}"]`) as HTMLElement;
      };
      workspace.execute(
        setFields({
          targets: [workspace.itemOfRecord(text().id)!.target],
          visual: {
            lineHeight: {
              kind: "set",
              value: { kind: "token", tokenId: "lib:token:typography_text-lg--line-height" },
            },
          },
        } as never),
      );
      // (M words = text-sm: desktop 14 · touch 17. The text-lg line: desktop 22 · touch 26.)
      expect(Number(text().visual.lineHeight)).toBeCloseTo(22 / 14, 6);
      expect(words().style.lineHeight).toBe(
        "calc(22 / 14 + (26 / 17 - 22 / 14) * var(--catalog-token-size-device-touch))",
      );
    } finally {
      installThemeMaps(null);
      workspace.dispose();
    }
  });

  it("a words-only button's count sits on its top-right corner — Canvas and DOM alike", async () => {
    const { workspace, read } = await open({ badge: 12 });
    try {
      const { record, badge, box, badgeBox, dom } = read();
      expect(badge.hidden).toBeFalsy();
      expect(record.derivedProps?._actionIconOnly).toBe(false);
      const place = catalogActionBadgeLayout("M", "textOnly");
      const cssPlace = catalogActionBadgeLayoutCss("M", "textOnly");
      const height = catalogActionBadgeHeight("M");
      expect(badgeBox!.height).toBeCloseTo(height, 1);
      // (A two-digit count is a pill: S2 `edge-to-text` on each side — the test env measures no text.)
      expect(badge.visual.paddingX).toBeCloseTo((height * 3) / 8, 2);
      expect(badgeBox!.x).toBeCloseTo(
        box.width + Number.parseFloat(place.marginLeft!),
        1,
      );
      expect(badgeBox!.y).toBeCloseTo(-height / 2, 1);
      const el = dom.querySelector(".react-aria-Badge") as HTMLElement;
      expect(el.textContent).toBe("12");

      expect(el.getAttribute("data-notification")).toBe("double");
      expect({
        position: el.style.position,
        top: el.style.top,
        left: el.style.left,
        marginTop: el.style.marginTop,
        marginLeft: el.style.marginLeft,
      }).toEqual({
        // (D3 3단계 2026-12-06: the DOM writes the place over the device variables — the Canvas engine's
        //  `place` is its desktop px; touch × 1.25 moves the badge with the button and the badge.)
        position: "absolute",
        top: cssPlace.insetTop,
        left: cssPlace.insetLeft,
        marginTop: cssPlace.marginTop,
        marginLeft: cssPlace.marginLeft,
      });
      expect(cssPlace.marginTop).toBe(
        "calc(calc(var(--catalog-token-text-2xs) * var(--catalog-token-text-2xs--line-height)) * -1 / 2)",
      );
    } finally {
      workspace.dispose();
    }
  });

  it("an avatar with words: one line tall, the one-digit count a square over its corner", async () => {
    const { workspace, read } = await open({ avatar: AVATAR, badge: 3 });
    try {
      const { avatar, avatarBox, badgeBox, dom } = read();
      expect(avatar.hidden).toBeFalsy();
      // (S2 `size: '1lh'` — the M label's 18px line.)
      expect(avatarBox!.height).toBeCloseTo(18, 0);
      expect(avatarBox!.width).toBeCloseTo(18, 0);
      const height = catalogActionBadgeHeight("M");
      // (One digit: a square — no side padding, its minimum width its height.)
      expect(badgeBox!.width).toBeCloseTo(height, 1);
      expect(read().badge.visual.paddingX).toBe(0);
      const place = catalogActionBadgeLayout("M", "default");
      expect(badgeBox!.x).toBeCloseTo(
        Number.parseFloat(place.insetLeft!) +
          Number.parseFloat(place.marginLeft!),
        1,
      );
      expect(badgeBox!.y).toBeCloseTo(
        Number.parseFloat(place.insetTop!) +
          Number.parseFloat(place.marginTop!),
        1,
      );
      expect(
        dom.querySelector('[data-catalog-id$="__avatar"] img')?.getAttribute("src"),
      ).toBe(AVATAR);
      const el = dom.querySelector(".react-aria-Badge") as HTMLElement;
      expect(el.textContent).toBe("3");
      expect(el.getAttribute("data-notification")).toBe("single");
    } finally {
      workspace.dispose();
    }
  });

  it("an avatar alone is an icon-only button; a count over 99 reads 99+", async () => {
    const { workspace, read } = await open({
      avatar: AVATAR,
      badge: 120,
      label: "",
    });
    try {
      const { record, dom } = read();
      expect(record.derivedProps?._actionIconOnly).toBe(true);
      expect(dom.getAttribute("data-icon-only")).toBe("true");
      expect(dom.querySelector(".react-aria-Badge")?.textContent).toBe("99+");
    } finally {
      workspace.dispose();
    }
  });

  // (2026-11-14, 사용자 「S2 와 같게」 — S2 ActionButton · NotificationBadge 소스 그대로.)
  it("an avatar takes the icon's place — S2 `<Icon /> or <Avatar />`", async () => {
    const { workspace, read } = await open({ avatar: AVATAR, icon: "copy" });
    try {
      const { icon, avatar, dom } = read();
      expect(avatar.hidden).toBeFalsy();
      expect(icon.hidden).toBe(true);
      expect(dom.querySelector('[data-catalog-id$="__icon"]')).toBeNull();
    } finally {
      workspace.dispose();
    }
  });

  it("a disabled button shows no count — S2 NotificationBadge `display: none`", async () => {
    const { workspace, read } = await open({ badge: 3, isDisabled: true });
    try {
      const { badge, dom } = read();
      expect(badge.hidden).toBe(true);
      expect(dom.querySelector(".react-aria-Badge")).toBeNull();
    } finally {
      workspace.dispose();
    }
  });

  it("a static-color button's count is that color with its contrast text — Canvas and DOM", async () => {
    const { workspace, read } = await open({ badge: 3, staticColor: "white" });
    try {
      const { badgePaint, dom } = read();
      expect(badgePaint).toEqual({ bg: "#ffffff", color: "#000000" });
      expect(
        dom.querySelector(".react-aria-Badge")?.getAttribute("data-static-color"),
      ).toBe("white");
    } finally {
      workspace.dispose();
    }
  });
});
