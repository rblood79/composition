import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { RESIZABLE_HANDLE_RULE as RESIZABLE_HANDLE_RULE_NEUTRAL } from "../resizable";
import { connectRules } from "../../connection/webSelectors";

const RESIZABLE_HANDLE_RULE = connectRules(RESIZABLE_HANDLE_RULE_NEUTRAL);

/**
 * ADR-335 Phase 1 (user answer 7(b) — forced colors close the family; the completeness table's
 * 「손잡이가 경계 없이 사라짐」): the Handle's line and pill are backgrounds, which forced colors turn
 * into the page's Canvas — the line between the Panels vanished. The Handle rule gives them system
 * colors there (`rootSelectors.*.forcedColors`): the line and the resting pill the text color, a
 * disabled line GrayText, a pressed pill the selection color.
 */
describe("ADR-335 — Resizable Handle in forced colors", () => {
  const selectors: Readonly<
    Record<string, { forcedColors?: Record<string, string> } | undefined>
  > =
    (
      RESIZABLE_HANDLE_RULE.structure?.composition as
        | {
            rootSelectors?: Record<
              string,
              { forcedColors?: Record<string, string> }
            >;
          }
        | undefined
    )?.rootSelectors ?? {};
  it("the rule: line · pill in the text color, disabled GrayText, pressed pill Highlight", () => {
    expect(selectors["&"]?.forcedColors).toEqual({
      "forced-color-adjust": "none",
      background: "CanvasText !important",
    });
    expect(selectors['&[aria-disabled="true"]']?.forcedColors).toEqual({
      background: "GrayText !important",
    });
    expect(
      selectors['&[data-variant="pill"]::before']?.forcedColors,
    ).toMatchObject({ background: "CanvasText !important" });
    expect(
      selectors[
        '&[data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before'
      ]?.forcedColors,
    ).toEqual({ background: "Highlight !important" });
  });
  it("the generated sheet carries them (`pnpm generate:css`)", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "../../../components/styles/generated/ResizableHandle.css",
      ),
      "utf8",
    );
    const forced = css
      .split("@media (forced-colors: active)")
      .slice(1)
      .join("\n");
    expect(forced).toContain("background: CanvasText !important");
    expect(forced).toContain("background: GrayText !important");
    expect(forced).toContain("background: Highlight !important");
    expect(forced).toContain(
      '.react-aria-ResizableHandle[data-variant="pill"]::before',
    );
  });
});
