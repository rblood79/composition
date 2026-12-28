import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const showToast = vi.fn();
vi.mock("../../stores/toast", () => ({
  useToastStore: { getState: () => ({ showToast }) },
}));

import { CatalogValidationError } from "../../../../../../packages/shared/src/catalog/document/validation";
import {
  CatalogStepAbortedError,
  CatalogSubscriberError,
} from "../../../../../../packages/shared/src/catalog/runtime/controller";
import enUS from "../../../i18n/messages/en-US";
import koKR from "../../../i18n/messages/ko-KR";
import { DataChangeError } from "../../stores/utils/dataChange";
import { runBuiltCatalogCommand, runCatalogCommand } from "../commandRunner";
import { editErrorText } from "../operationNotice";
import { CatalogOriginEditError } from "../originView";
import { CatalogStyleValueError } from "../styleFields";
import type { CatalogWorkspace } from "../workspace";
import type { CatalogCommand } from "../../../../../../packages/shared/src/catalog/commands/compose";

const command = (() => {
  throw new Error("not planned in this test");
}) as unknown as CatalogCommand;

function workspaceThat(execute: (command: CatalogCommand) => void) {
  return { execute: vi.fn(execute) } as unknown as CatalogWorkspace & {
    execute: ReturnType<typeof vi.fn>;
  };
}

/**
 * The one way a panel runs a command (`catalogRuntime/commandRunner.ts`): a failed edit tells its
 * reason in the user's language (`notifyEditError`) — a command's own message is a code and an
 * entry id (`NODE_REQUIRED: project:node:…`), which goes to the console only.
 */
describe("runCatalogCommand", () => {
  const logged = vi.spyOn(console, "error");
  beforeEach(() => {
    showToast.mockReset();
    logged.mockReset().mockImplementation(() => {});
  });
  afterEach(() => logged.mockReset());

  const failed = (error: unknown) => {
    const workspace = workspaceThat(() => {
      throw error;
    });
    expect(runCatalogCommand(workspace, command)).toBe(false);
    expect(showToast).toHaveBeenCalledTimes(1);
    return showToast.mock.calls[0]!;
  };

  it("runs the command and reports success", () => {
    const workspace = workspaceThat(() => {});
    expect(runCatalogCommand(workspace, command)).toBe(true);
    expect(workspace.execute).toHaveBeenCalledWith(command);
    expect(showToast).not.toHaveBeenCalled();
  });

  it.each<[string, unknown, string, string]>([
    [
      "a locked Library",
      new CatalogOriginEditError("LIBRARY_LOCKED"),
      "info",
      "operation.libraryLocked",
    ],
    [
      "a rule with its own words (ADR-288 variable names)",
      new CatalogValidationError("VARIABLE_NAME_SHADOWS", "a"),
      "info",
      "operation.variableNameShadows",
    ],
    [
      "that rule met inside an aborted step",
      new CatalogStepAbortedError(
        "Edit",
        1,
        new CatalogValidationError("VARIABLE_NAME_SHADOWS", "a"),
      ),
      "info",
      "operation.variableNameShadows",
    ],
    [
      "a rule without words",
      new CatalogValidationError("NODE_REQUIRED", "project:node:x"),
      "error",
      "operation.changeRefused",
    ],
    [
      "a style value the field cannot hold",
      new CatalogStyleValueError("width", "wide"),
      "error",
      "operation.styleValueInvalid",
    ],
    [
      "a committed edit one part of the screen missed",
      new CatalogSubscriberError({ revision: 2 } as never, [new Error("x")]),
      "error",
      "operation.viewNotUpdated",
    ],
    ["an unknown failure", new Error("boom"), "error", "operation.failed"],
    ["a thrown string", "boom", "error", "operation.failed"],
  ])("%s", (_name, error, tone, key) => {
    const [shownTone, message, options] = failed(error);
    expect([shownTone, message]).toEqual([tone, key]);
    // (Shown again when the user tries again — the store holds a repeated message back.)
    expect(options).toMatchObject({ messageKey: key, bypassCooldown: true });
    for (const messages of [enUS, koKR])
      expect(
        (messages as unknown as { strings: Record<string, unknown> }).strings[
          key
        ],
      ).toBeTruthy();
  });

  it("a nesting refusal names the parent and the child", () => {
    const [tone, key, options] = failed(
      new CatalogValidationError("NESTING_NOT_ALLOWED", "Text>Button"),
    );
    expect(tone).toBe("error");
    expect(key).toMatch(/^errors\.nesting/);
    expect(options.messageParams).toMatchObject({
      parent: "Text",
      child: "Button",
    });
  });

  it("the original of an unexplained failure is in the console", () => {
    const error = new CatalogValidationError("NODE_REQUIRED", "project:node:x");
    failed(error);
    expect(logged).toHaveBeenCalledWith(expect.any(String), error);
  });

  it("a data edit's error keeps its own words", () => {
    const error = new DataChangeError("dataError.fieldName");
    expect(failed(error)[1]).toBe(error.message);
    expect(editErrorText(error)).toBe(error.message);
  });

  it("a form's own error line has no code or id either", () => {
    const text = editErrorText(
      new CatalogValidationError("NODE_REQUIRED", "project:node:x"),
    );
    expect(text).not.toBe("");
    expect(text).not.toMatch(/NODE_REQUIRED|project:node|operation\./);
  });

  it("a command that fails while being built reports the same way", () => {
    const workspace = workspaceThat(() => {});
    const ran = runBuiltCatalogCommand(workspace, () => {
      throw new Error("bad value");
    });
    expect(ran).toBe(false);
    expect(workspace.execute).not.toHaveBeenCalled();
    expect(showToast.mock.calls[0]![1]).toBe("operation.failed");
  });

  it("nothing to write runs nothing", () => {
    const workspace = workspaceThat(() => {});
    expect(runBuiltCatalogCommand(workspace, () => undefined)).toBe(false);
    expect(workspace.execute).not.toHaveBeenCalled();
  });
});
