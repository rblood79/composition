import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";
import {
  WEB_CONNECTION,
  connectSelector,
  neutralSelector,
} from "../webSelectors";

const PLACES = [
  "partStateStyles",
  "staticSelectors",
  "rootSelectors",
  "domOnly",
  "sizeSelectors",
];

/** Every selector a rule names (keys of the selector places, `selector` · `childSelector`). */
function selectors(rule: unknown): string[] {
  const out: string[] = [];
  const walk = (value: unknown, path: readonly string[]): void => {
    if (value === null || typeof value !== "object") return;
    const at = path.at(-1) ?? "";
    const held =
      PLACES.includes(at) ||
      PLACES.includes(path.at(-2) ?? "") ||
      (at === "states" && path.includes("delegation")) ||
      (at === "nested" && path.includes("rootSelectors"));
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string" && /^(child)?[sS]elector$/.test(key))
        out.push(item);
      else if (held && /[.[>:&]/.test(key)) out.push(key);
      walk(item, [...path, key]);
    }
  };
  walk(rule, []);
  return out;
}

describe("web selector connection (ADR-359 §3.1)", () => {
  const all = [
    ...new Set(Object.values(COMPONENT_RULES_TABLE).flatMap(selectors)),
  ];

  it("spells every selector of the rules neutrally and back, byte for byte", () => {
    expect(all.length).toBeGreaterThan(400);
    const lost = all.filter(
      (selector) => connectSelector(neutralSelector(selector)) !== selector,
    );
    expect(lost).toEqual([]);
  });

  it("leaves no web name in the neutral spelling", () => {
    const left = all
      .map(neutralSelector)
      .filter((neutral) =>
        /\.react-aria-|\[|\]|(?<!@)\.[a-z][\w-]*/.test(neutral),
      );
    expect(left).toEqual([]);
  });

  it("another implementation's spelling changes the DOM selector, not the rule", () => {
    const other = {
      ...WEB_CONNECTION,
      libraryPart: (role: string) => `.other-${role}`,
      condition: (name: string) => `data-x-${name}`,
      slot: "data-slot",
    };
    expect(connectSelector("& @Button{slot='trigger'}{pressed}", other)).toBe(
      "& .other-Button[data-slot='trigger'][data-x-pressed]",
    );
  });
});
