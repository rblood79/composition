/**
 * ADR-359 §8.4 — the contract a stored design system set is read by is a file of its own, written once
 * per document contract version.
 *
 * When this fails:
 * - `LIBRARY_CONTRACT_VERSION` went up → `pnpm update:stored-rule-contract` writes the new version's
 *   file (and its digest below changes with it).
 * - a built-in set is refused → a copy of it could not be stored: the default rules gained a place
 *   the version does not know. That is a new document contract version, not an edit of this file.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LIBRARY_CONTRACT_VERSION } from "../../document/types";
import {
  serializedRunningContract,
  storedDesignSystemContract,
} from "../contract";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { STORED_RULE_CONTRACT_JSON } from "../generated/storedRuleContract";
import { SHADCN_DESIGN_SYSTEM } from "../shadcn";
import {
  designSystemConnectionIssues,
  validateDesignSystem,
} from "../validate";

/** The file's content by version — the same version never gets another. */
const DIGESTS: Readonly<Record<number, string>> = {
  121: "a82905b7b7fe7cbb4a9a81d1063c9511dd88e98106779aa9dda857505d167aaa",
};
const FILE = fileURLToPath(
  new URL("../generated/storedRuleContract.ts", import.meta.url),
);
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");

if (process.env.ADR359_WRITE_STORED_CONTRACT === "1")
  it("writes the contract of a version that has none", () => {
    const held = (JSON.parse(STORED_RULE_CONTRACT_JSON) as { version?: number })
      .version;
    if (held === LIBRARY_CONTRACT_VERSION)
      throw new Error(
        `contract ${held} is already recorded — the same version is never written again`,
      );
    const json = serializedRunningContract();
    const literal = json.replace(/[\\']/g, "\\$&");
    writeFileSync(
      FILE,
      `/**\n * ADR-359 §8.4 — the stored contract of one document version (\`contract.ts\`). Written by\n * \`pnpm update:stored-rule-contract\` when the version goes up; never edited, never written twice.\n */\nexport const STORED_RULE_CONTRACT_JSON =\n  '${literal}';\n`,
    );
    console.info(`contract ${LIBRARY_CONTRACT_VERSION}: ${digest(json)}`);
  });
else
  describe("the stored contract", () => {
    it("is this document version's, as it was written", () => {
      expect(storedDesignSystemContract().version).toBe(
        LIBRARY_CONTRACT_VERSION,
      );
      expect(digest(STORED_RULE_CONTRACT_JSON)).toBe(
        DIGESTS[LIBRARY_CONTRACT_VERSION],
      );
      expect(readFileSync(FILE, "utf8")).toContain("never written twice");
    });

    it.each([
      ["shadcn", SHADCN_DESIGN_SYSTEM],
      ["formula", FORMULA_DESIGN_SYSTEM],
    ] as const)("a copy of %s can be stored, and drawn", (_id, set) => {
      const copy = { ...JSON.parse(JSON.stringify(set)), id: "mine" } as object;
      expect(validateDesignSystem(copy)).toEqual([]);
      expect(designSystemConnectionIssues(copy)).toEqual([]);
    });
  });
