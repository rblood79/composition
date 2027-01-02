/**
 * Why a structural edit did nothing — the old `notifyOperationRejected` / `notifyIfRelocated`
 * toasts (`domain/canOperate.ts` · `canvasActions.ts`) over the catalog commands' refusals. A
 * shortcut, a menu or a palette insert whose command is refused tells the user the reason instead
 * of staying silent; an insert that landed in another ancestor says where (with undo).
 */
import { CatalogValidationError } from "../../../../../packages/shared/src/catalog/document/validation";
import { designSystemAvailability } from "../../../../../packages/shared/src/catalog/designSystem/registry";
import {
  resolveNestingViolation,
  type NestingViolation,
} from "../../../../../packages/shared/src/catalog/nesting/nestingRules";
import {
  CatalogStepAbortedError,
  CatalogSubscriberError,
} from "../../../../../packages/shared/src/catalog/runtime/controller";
import { translateStored } from "../../i18n/loadMessages";
import { useToastStore } from "../stores/toast";
import { DataChangeError } from "../stores/utils/dataChange";
import { CatalogStyleValueError } from "./styleFields";
import { CatalogOriginEditError } from "./originView";
import {
  notifyNestingRejected,
  showNestingRelocatedToast,
} from "../workspace/canvas/interaction/nestingToast";

const REASON_KEY: Record<string, string> = {
  UNGROUP_INSTANCE: "operation.ungroupInstance",
  // ADR-359: a value outside a closed list (the panel offers the listed ones).
  VALUE_NOT_LISTED: "operation.valueNotListed",
  // An origin's own root (Local page · Layout page · an unlocked Library ◆ — ADR-282).
  TEMPLATE_ROOT_FIXED: "operation.originRootFixed",
  REPLACEMENT_NOT_MOVABLE: "operation.templateAnchorLocked",
  // ADR-256 Decision 5: a part RAC needs for its owner (a Select's trigger Button …).
  REQUIRED_PART_NOT_REMOVABLE: "operation.requiredPartKept",
  // ADR-256 Phase 5i-3: a Table row keeps one cell per column (RAC).
  TABLE_CELLS_NOT_ALIGNED: "operation.tableCellsAligned",
  // ADR-288: a variable's new name is taken where it is visible, or would capture a `{{ name }}`.
  VARIABLE_NAME_CONFLICT: "operation.variableNameConflict",
  VARIABLE_NAME_SHADOWS: "operation.variableNameShadows",
  // ADR-310 Phase 1: an item's key (`id` · a group Radio's `value`) is one per collection.
  ITEM_KEY_TAKEN: "operation.itemKeyTaken",
  // ADR-343: a limit (Phase 5) and the derived fields that read each other (Phase 4 · 5).
  LIMIT_NOT_ABOVE_FLOOR: "operation.limitNotAboveFloor",
  LIMIT_PATH_INVALID: "operation.limitPathInvalid",
  LIMIT_VALUE: "operation.limitInvalid",
  LIMIT_MAX_REQUIRED: "operation.limitInvalid",
  LIMIT_STEP_AS: "operation.limitInvalid",
  LIMIT_STEP_PERCENT: "operation.limitInvalid",
  LIMIT_DIRECTION: "operation.limitInvalid",
  ROLLUP_LIMIT_FN: "operation.rollupLimitFn",
  // ADR-347: a limit compared in another fixed unit · a reference's key field that is not a plain field.
  LIMIT_UNIT_MISMATCH: "operation.limitUnitMismatch",
  REFERENCE_KEY_FIELD: "operation.referenceKeyField",
  // ADR-351: a hierarchy — the reference a collection holds to its own rows — and what names it.
  HIERARCHY_REQUIRED: "operation.hierarchyRequired",
  HIERARCHY_NOT_SELF: "operation.hierarchyNotSelf",
  HIERARCHY_KEY: "operation.hierarchyKey",
  HIERARCHY_CHILD_FLAG: "operation.hierarchyChildFlag",
  HIERARCHY_BINDING: "operation.hierarchyBinding",
  DERIVED_ENGINE_NOT_READY: "operation.derivedEngineNotReady",
  // A shared field definition (a collection's field reads another's): the rules its link met.
  SHARED_DEFINITION_CYCLE: "operation.sharedDefinitionCycle",
  SHARED_DEFINITION_MISSING: "operation.sharedDefinitionMissing",
  SHARED_DEFINITION_TYPE: "operation.sharedDefinitionType",
  SHARED_DEFINITION_SHAPE: "operation.sharedDefinitionShape",
  SHARED_DEFINITION_ROW_UNIT: "operation.sharedDefinitionRowUnit",
  BUSINESS_ACTION_FIELD_MISSING: "operation.businessActionField",
  RELATION_CONSTRAINT: "operation.relationConstraint",
  DERIVED_CYCLE: "operation.derivedCycle",
  ROLLUP_OF_ROLLUP: "operation.rollupOfRollup",
  // ADR-324: 「모아서 저장」 and the rules · connections it cannot have.
  IMMEDIATE_SAVE_RULE: "operation.immediateSaveRule",
  SAVE_NOT_ENABLED: "operation.saveNotEnabled",
  SAVE_KEY_FIELD_REQUIRED: "operation.saveKeyFieldRequired",
  SAVE_BATCH_IF_MATCH: "operation.saveBatchIfMatch",
  SAVE_ENDPOINT_METHOD: "operation.saveEndpointMethod",
  // (Rows' sending with every connection 「None」 · a version field the schema lost.)
  SAVE_CONNECTION_REQUIRED: "operation.saveConnectionRequired",
  SAVE_VERSION_FIELD_MISSING: "operation.saveVersionFieldMissing",
  // ADR-320: a filter bar's lists (a paste · an AI edit can name them).
  FILTER_TARGETS_HOST: "operation.filterTargetsHost",
  FILTER_TARGET_SELF: "operation.filterTargetSelf",
  FILTER_TARGET_TAKEN: "operation.filterTargetTaken",
  FILTER_TARGET_COLLECTION: "operation.filterTargetCollection",
  // ADR-337: the Pages system collection's rules (Decision 3) and the page command's own checks
  // (a Pages cell edits its page — Data 패널, Phase 4).
  PAGES_ROW_ADD: "operation.pagesRows",
  PAGES_ROW_REMOVE: "operation.pagesRows",
  PAGES_ROW_ORDER: "operation.pagesRows",
  PAGES_SYSTEM_CELL: "operation.pagesSystemCell",
  PAGES_COLUMN_RESERVED: "operation.pagesColumnReserved",
  PAGES_SYSTEM_COLLECTION: "operation.pagesSystemCollection",
  ROUTE_TAKEN: "operation.routeTaken",
  ROUTE_HOME: "operation.homePageFixed",
  HOME_PAGE_FIXED: "operation.homePageFixed",
  ROUTE_EMPTY: "operation.routeEmpty",
  ROUTE_CHARACTERS: "operation.routeCharacters",
  ROUTE_SLASHES: "operation.routeSlashes",
  PAGE_FIELD_REQUIRED: "operation.pageNameEmpty",
  PAGE_PARENT_NOT_ALLOWED: "operation.pageParentNotAllowed",
  // ADR-345 2d: a theme names a design system set this Builder does not have · has not prepared.
  UNKNOWN_DESIGN_SYSTEM: "operation.designSystemUnknown",
  DESIGN_SYSTEM_NOT_PREPARED: "operation.designSystemNotPrepared",
};

/**
 * The nesting violation behind a refusal (`fail("NESTING_NOT_ALLOWED", "Parent>Child")`),
 * re-resolved so the notice can tell a leaf parent from an owner rule.
 */
function nestingViolationOf(
  error: CatalogValidationError,
): NestingViolation | undefined {
  const at = error.message.split(":").at(-1)?.trim() ?? "";
  const [parentType, childType] = at.split(">");
  if (!parentType || !childType) return undefined;
  return (
    resolveNestingViolation({
      parentType,
      childType,
      ancestorTypes: [parentType],
    }) ?? {
      layer: "rac-composition",
      parentType,
      childType,
      reason: error.message,
    }
  );
}

/** The answer to the user's own action: asked again, it answers again (no cooldown). */
function notifyAnswer(tone: "info" | "error", key: string): void {
  useToastStore
    .getState()
    .showToast(tone, key, { messageKey: key, bypassCooldown: true });
}

/** A connected item's text typed on the Canvas: the data (a page's name, a row's field) holds it. */
export function notifyRowText(): void {
  notifyAnswer("info", "operation.rowTextFromData");
}

const ORIGIN_EDIT_KEY: Record<CatalogOriginEditError["code"], string> = {
  ORIGIN_ROOT_ONLY: "operation.originRootOnly",
  // ADR-282: the Library page's lock is on.
  LIBRARY_LOCKED: "operation.libraryLocked",
};

/**
 * An edit the Components page refuses (a locked Library, a sample's structure) is the user's
 * action meeting a rule, not a failure: tell why and return true; other errors return false.
 */
export function notifyEditRefusal(error: unknown): boolean {
  if (!(error instanceof CatalogOriginEditError)) return false;
  const key = ORIGIN_EDIT_KEY[error.code];
  notifyAnswer("info", key);
  return true;
}

/** What a failed edit tells the user — a message key, or words already in the user's language. */
interface EditErrorWords {
  readonly tone: "info" | "error";
  readonly key?: string;
  readonly params?: Readonly<Record<string, string>>;
  readonly text?: string;
}

/**
 * A failed edit in the user's words. A command's own message is a code and an entry id
 * (`NODE_REQUIRED: project:node:…`) — it goes to the console, never to the screen.
 */
function editErrorWords(error: unknown): EditErrorWords {
  // (A step no consumer could take: the reason is its cause.)
  if (error instanceof CatalogStepAbortedError)
    return editErrorWords(error.cause);
  if (error instanceof CatalogOriginEditError)
    return { tone: "info", key: ORIGIN_EDIT_KEY[error.code] };
  if (error instanceof CatalogValidationError) {
    const key = REASON_KEY[error.code];
    // (ADR-347 — a refusal that names its field · units carries them as params.)
    if (key) return { tone: "info", key, params: error.params };
  }
  if (error instanceof DataChangeError)
    return { tone: "error", text: error.message };
  if (error instanceof CatalogStyleValueError)
    return {
      tone: "error",
      key: "operation.styleValueInvalid",
      params: { value: String(error.value) },
    };
  console.error("[edit]", error);
  return {
    tone: "error",
    key:
      error instanceof CatalogValidationError
        ? "operation.changeRefused"
        : error instanceof CatalogSubscriberError
          ? "operation.viewNotUpdated"
          : "operation.failed",
  };
}

/** A failed edit's words for a place that shows them itself (a form's own error line). */
export function editErrorText(error: unknown): string {
  const words = editErrorWords(error);
  return words.text ?? translateStored(words.key!, words.params);
}

/** Tell the user why an edit failed (a toast): its reason, or that it could not be applied. */
export function notifyEditError(error: unknown): void {
  const reason = error instanceof CatalogStepAbortedError ? error.cause : error;
  if (
    reason instanceof CatalogValidationError &&
    reason.code === "NESTING_NOT_ALLOWED"
  ) {
    const violation = nestingViolationOf(reason);
    if (violation) return notifyNestingRejected(violation);
  }
  const { tone, key, params, text } = editErrorWords(reason);
  // (The answer to the user's own action: asked again, it answers again — not a repeated alert.)
  useToastStore.getState().showToast(tone, text ?? key!, {
    bypassCooldown: true,
    ...(key ? { messageKey: key } : {}),
    ...(params ? { messageParams: params } : {}),
  });
}

/** Tell the user why a refused structural edit did nothing. */
export function notifyOperationRefused(error: unknown): void {
  if (notifyEditRefusal(error)) return;
  if (error instanceof CatalogValidationError) {
    if (error.code === "NESTING_NOT_ALLOWED") {
      const violation = nestingViolationOf(error);
      if (violation) return notifyNestingRejected(violation);
    }
    const key = REASON_KEY[error.code];
    if (key) {
      notifyAnswer("info", key);
      return;
    }
  }
  notifyAnswer("info", "operation.notAllowed");
}

/**
 * ADR-345 2d — the opened project's theme names a design system set this Builder does not have (not
 * registered · its checks refused it): the project is drawn with the default set. Nothing when the
 * set is the default or prepared.
 */
export function notifyThemeDesignSystemMissing(id: string | undefined): void {
  const availability = designSystemAvailability(id);
  if (availability !== "missing" && availability !== "refused") return;
  useToastStore.getState().showToast("info", "theme.designSystemMissing", {
    messageKey: "theme.designSystemMissing",
    messageParams: { id: id! },
  });
}

/**
 * ADR-345 Phase 4 — a design system set stored in the project was refused (its form · the checks ·
 * its library): it is not used, and a theme naming it is drawn with the default set.
 */
export function notifyStoredDesignSystemFailed(
  id: string,
  reason: string,
): void {
  useToastStore.getState().showToast("error", "designSystem.storedRefused", {
    messageKey: "designSystem.storedRefused",
    messageParams: { id, reason },
  });
}

/** ADR-306 — a Chart family's chunk did not load, so the new chart was not inserted. */
export function notifyChartFamilyLoadFailed(error: unknown): void {
  if (process.env.NODE_ENV === "development") console.warn(error);
  notifyAnswer("error", "chart.familyLoadFailed");
}

/** The selection is page bodies only: the old `operation.bodyLocked` notice. */
export function notifyBodyLocked(): void {
  notifyAnswer("info", "operation.bodyLocked");
}

/**
 * An insert that could not go where the user aimed went to the nearest ancestor that takes it:
 * say so, with undo (the insert is one step).
 */
export function notifyInsertRelocated(
  refusal: unknown,
  targetType: string,
  onUndo: () => void,
): void {
  const violation =
    refusal instanceof CatalogValidationError &&
    refusal.code === "NESTING_NOT_ALLOWED"
      ? nestingViolationOf(refusal)
      : undefined;
  if (violation) showNestingRelocatedToast(violation, targetType, onUndo);
}
