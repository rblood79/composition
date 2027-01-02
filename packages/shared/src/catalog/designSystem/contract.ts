/**
 * ADR-359 §8.4 — what a stored design system set is judged against: the types and their rules, which
 * types may be replaced, which share a DOM root, the condition vocabulary and the token names.
 *
 * Two of them, read by the same checks (`validate.ts`):
 * - the **stored** contract (`storedDesignSystemContract`) — those facts as they were when the
 *   document contract version was set (`generated/storedRuleContract.ts`, never rewritten for the
 *   same version). It says whether a file is sound. What the running code calls its parts has no
 *   say: a new RAC class or a moved element does not turn a sound project into a broken one.
 * - the **running** contract (`runningDesignSystemContract`) — the same facts of this build. It says
 *   whether this build can draw the set. A set it cannot draw stays in the document as it is.
 */
import { connectSelector } from "../connection/webSelectors";
import {
  borderWidth,
  lightColors,
  lightShadows,
  radius,
  size,
  spacing,
  typography,
} from "@composition/rendering";
import { LIBRARY_CONTRACT_VERSION } from "../document/types";
import {
  CONDITIONS,
  DOM_CONDITIONS,
  VALUE_CONDITIONS,
} from "../rule/conditionTree";
import {
  CATALOG_OUTLINE_CONDITION_INPUTS,
  CATALOG_SHADOW_CONDITION_INPUTS,
  catalogToggleIndicatorSelector,
} from "../runtime/rulePaint";
import {
  CATALOG_PAINT_CONDITION_INPUTS,
  DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES,
} from "./conditionInputs";
import { defaultRuleTableEpoch } from "./defaultRuleTableSource";
import { replacementRefusal, type ReplacementRefusal } from "./replacement";
import { catalogSharedRootOwner } from "./sharedRoot";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import { STORED_CONTRACT } from "./storedContractSource";
import { restoreStoredRule, STORED_UNDEFINED } from "./storedRule";

/** The condition vocabulary and its consumers (`conditionConsumers.ts` · `stateConsumers.ts`). */
export interface ConditionContract {
  readonly conditions: readonly string[];
  readonly valueConditions: readonly string[];
  readonly paintInputs: readonly string[];
  readonly shadowInputs: readonly string[];
  readonly outlineInputs: readonly string[];
  /** `<type>.<property>:<condition>` — the default set's paint branches only the DOM reads. */
  readonly domOnlyPaintBranches: readonly string[];
  /** A toggle's indicator box selector, and its glyph's. */
  readonly toggleIndicators: Readonly<
    Record<string, { readonly box: string; readonly glyph: string }>
  >;
}

export interface DesignSystemContract extends ConditionContract {
  /** The document contract version it belongs to. */
  readonly version: number;
  readonly table: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  /** The types a set may not replace (V1). */
  readonly refusals: Readonly<Record<string, ReplacementRefusal>>;
  /** The types drawn on another type's DOM root (V9). */
  readonly rootOwners: Readonly<Record<string, string>>;
  /** Token names by reference category (V2). */
  readonly tokenNames: Readonly<Record<string, readonly string[]>>;
  /** The names each of a set's token tables holds (`checkTokens`). */
  readonly setTokens: Readonly<Record<string, readonly string[]>>;
}

const byType = <T>(read: (type: string) => T | undefined) =>
  Object.fromEntries(
    Object.keys(SPECTRUM2_DESIGN_SYSTEM.table).flatMap((type) => {
      const value = read(type);
      return value === undefined ? [] : [[type, value]];
    }),
  ) as Record<string, T>;

function readRunning(): DesignSystemContract {
  const { tokens } = SPECTRUM2_DESIGN_SYSTEM;
  const { typography: text, shadows, devices: _devices, ...tables } = tokens;
  return {
    version: LIBRARY_CONTRACT_VERSION,
    table:
      SPECTRUM2_DESIGN_SYSTEM.table as unknown as DesignSystemContract["table"],
    refusals: byType(replacementRefusal),
    rootOwners: byType(catalogSharedRootOwner),
    conditions: [...CONDITIONS, ...DOM_CONDITIONS],
    valueConditions: [...VALUE_CONDITIONS],
    paintInputs: CATALOG_PAINT_CONDITION_INPUTS,
    shadowInputs: CATALOG_SHADOW_CONDITION_INPUTS,
    outlineInputs: CATALOG_OUTLINE_CONDITION_INPUTS,
    domOnlyPaintBranches: DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES,
    toggleIndicators: Object.fromEntries(
      ["Checkbox", "Radio", "Switch"].map((type) => [
        type,
        {
          box: connectSelector(catalogToggleIndicatorSelector(type)),
          glyph: connectSelector(
            catalogToggleIndicatorSelector(type, { beforeGlyph: true }),
          ),
        },
      ]),
    ),
    tokenNames: {
      color: ["container", ...Object.keys(lightColors)],
      spacing: Object.keys(spacing),
      typography: Object.keys(typography),
      radius: Object.keys(radius),
      size: Object.keys(size),
      shadow: Object.keys(lightShadows),
      border: Object.keys(borderWidth).map((name) => `width.${name}`),
    },
    setTokens: {
      ...Object.fromEntries(
        Object.entries(tables).map(([name, table]) => [
          name,
          Object.keys(table ?? {}),
        ]),
      ),
      "typography.steps": Object.keys(text.steps),
      "shadows.light": Object.keys(shadows.light),
      "shadows.dark": Object.keys(shadows.dark),
    },
  };
}

let running: DesignSystemContract | undefined;
let runningEpoch = -1;
/** This build's contract (ADR-353 — a Publish tab installs rows: read again when they change). */
export function runningDesignSystemContract(): DesignSystemContract {
  if (running && runningEpoch === defaultRuleTableEpoch()) return running;
  runningEpoch = defaultRuleTableEpoch();
  return (running = readRunning());
}

let stored: DesignSystemContract | undefined;
/** The contract of the document version this build reads and writes. */
export function storedDesignSystemContract(): DesignSystemContract {
  // (a published site — `scope/publishedContractSource.ts`)
  if (STORED_CONTRACT === undefined) return runningDesignSystemContract();
  return (stored ??= restoreStoredRule(
    JSON.parse(STORED_CONTRACT),
    true,
  ) as DesignSystemContract);
}

/** The running contract as the generated file holds it (`adr359StoredContract.test.ts` writes it). */
export function serializedRunningContract(): string {
  return JSON.stringify(readRunning(), (_key, value: unknown) =>
    value === undefined ? { [STORED_UNDEFINED]: true } : value,
  );
}
