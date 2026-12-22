import { describe, expect, it } from "vitest";
import { localizedStrings } from "./translations";

/**
 * `useI18n().t(key, params)` formats through RAC's `LocalizedStringFormatter`, which returns a
 * string message as is: a `{name}` placeholder is replaced only by a formatted-message function
 * (`formattedMessages`). A string message with a placeholder shows the braces — allowed only where
 * they are literal text (a `{{variable}}` in a hint is: it is what the author types) or the value is
 * filled later from document data. The Data panel's `t` is this same `t`, it fills nothing.
 */
const LITERAL_OR_LATER = new Set([
  "propertiesPanel.fieldTemplatePlaceholder",
  "aiToolDef.batchArgs",
  "aiRunCommand.argsParam",
  // (ADR-284 「결과 수 표시」 — the Text it makes holds `{count}` for the row to fill.)
  "dataView.countText",
  // (「적용 조건 수 표시」 — `{applied}` likewise.)
  "dataView.appliedText",
]);

describe("i18n placeholder messages", () => {
  it("a message with a {placeholder} is a formatted function in every locale", () => {
    for (const [locale, messages] of Object.entries(localizedStrings)) {
      const raw = Object.entries(messages)
        .filter(
          ([key, value]) =>
            typeof value === "string" &&
            /\{[a-zA-Z]+\}/.test(value.replace(/\{\{[^{}]*\}\}/g, "")) &&
            !LITERAL_OR_LATER.has(key),
        )
        .map(([key]) => `${locale}:${key}`);
      expect(raw).toEqual([]);
    }
  });
});
