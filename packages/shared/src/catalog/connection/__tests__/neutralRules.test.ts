import { expect, it } from "vitest";
import {
  COMPONENT_RULES_TABLE,
  NEUTRAL_RULES_TABLE,
} from "../../generated/componentRulesTable";
import { neutralRules } from "../webSelectors";

const text = (value: unknown) => JSON.stringify(value);

it("the stored spelling of the rules reads back as the neutral rules", () => {
  expect(text(neutralRules(COMPONENT_RULES_TABLE))).toBe(
    text(NEUTRAL_RULES_TABLE),
  );
});

it("no rule names a part, a state or a slot in the implementation's spelling", () => {
  expect(text(NEUTRAL_RULES_TABLE).match(/react-aria-|\[data-|\[slot/g)).toBe(
    null,
  );
});
