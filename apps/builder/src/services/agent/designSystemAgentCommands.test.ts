/**
 * ADR-345 Phase 4 — `designSystem.import`: the ADR-196 gate on its own id axis. The meta table and the
 * adapter agree (rules 1 · 2 · 3 · 5), the precondition names what is missing, and the executor asks
 * first: a declined call touches nothing, an approved one reaches the open Builder's host once.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DESIGN_SYSTEM_AGENT_COMMAND_IDS,
  DESIGN_SYSTEM_COMMAND_META,
  validateDesignSystemCommandMeta,
} from "../../builder/config/designSystemCommandMeta";
import { setAgentCommandHost } from "./agentCommandHost";
import { DESIGN_SYSTEM_AGENT_COMMANDS } from "./designSystemAgentCommands";
import { executeAgentCommand } from "./executeAgentCommand";

const meta = DESIGN_SYSTEM_COMMAND_META["designSystem.import"];
const ok = { projectOpen: true };

describe("designSystem.import — the static gate", () => {
  it("meta and adapter are one to one; a document change is confirmed and undoable", () => {
    expect([...DESIGN_SYSTEM_AGENT_COMMAND_IDS]).toEqual([
      "designSystem.import",
    ]);
    expect(
      validateDesignSystemCommandMeta(
        DESIGN_SYSTEM_COMMAND_META,
        new Set(Object.keys(DESIGN_SYSTEM_AGENT_COMMANDS)),
      ),
    ).toEqual([]);
    expect(meta).toMatchObject({
      mutation: "document",
      undo: "history",
      confirm: true,
    });
  });

  it("the rules react: no adapter · irreversible without confirm · external", () => {
    const rules = (broken: object) =>
      validateDesignSystemCommandMeta(
        { "designSystem.import": { ...meta, ...broken } },
        new Set(["designSystem.import"]),
      ).map((v) => v.rule);
    expect(
      validateDesignSystemCommandMeta(
        DESIGN_SYSTEM_COMMAND_META,
        new Set(),
      ).map((v) => v.rule),
    ).toEqual([1]);
    expect(rules({ confirm: false, undo: "irreversible" })).toEqual([2]);
    expect(rules({ mutation: "external" })).toEqual([3]);
  });

  it("the adapter file exports its table only and never writes the document itself", async () => {
    const source = await readFile(
      resolve(__dirname, "designSystemAgentCommands.ts"),
      "utf-8",
    );
    const values = [
      ...source.matchAll(
        /^export (?:const|function|let|class|async function) (\w+)/gm,
      ),
    ].map((m) => m[1]);
    expect(values).toEqual(["DESIGN_SYSTEM_AGENT_COMMANDS"]);
    expect(source).not.toMatch(/^export default/m);
    expect(source).not.toContain("workspace.execute");
  });
});

describe("designSystem.import — precondition", () => {
  it("names what is missing", () => {
    expect(meta.precondition({ projectOpen: false }, { text: "{}" })).toEqual({
      ok: false,
      reason: "no-project",
    });
    expect(meta.precondition(ok, {})).toEqual({
      ok: false,
      reason: "text-required",
    });
    expect(meta.precondition(ok, { text: "nope" })).toEqual({
      ok: false,
      reason: "not-json",
    });
    expect(meta.precondition(ok, { text: "[1]" })).toEqual({
      ok: false,
      reason: "not-a-design-system",
    });
    expect(meta.precondition(ok, { text: '{"id":"a"}' })).toEqual({ ok: true });
  });
});

describe("designSystem.import — the executor", () => {
  let uninstall: (() => void) | undefined;
  afterEach(() => uninstall?.());
  const context = (approve: boolean) => ({
    host: "chrome-mcp" as const,
    requestConfirm: vi.fn(async () => approve),
  });
  const installHost = (result: object) => {
    const importDesignSystem = vi.fn(async () => result as never);
    uninstall = setAgentCommandHost({
      plan: () => undefined,
      historyIndex: () => 0,
      importDesignSystem,
    });
    return importDesignSystem;
  };

  it("without an open Builder the call is refused before anything runs", async () => {
    const result = await executeAgentCommand(
      "designSystem.import",
      { text: "{}" },
      context(true),
    );
    expect(result).toMatchObject({
      status: "precondition-failed",
      reason: "no-project",
    });
  });

  it("a declined call reaches no host; an approved one runs once and is recorded as undoable", async () => {
    const importDesignSystem = installHost({ ok: true, historyIndex: 3 });
    const declined = await executeAgentCommand(
      "designSystem.import",
      { text: '{"id":"a"}' },
      context(false),
    );
    expect(declined).toMatchObject({ status: "declined" });
    expect(importDesignSystem).not.toHaveBeenCalled();

    const approved = await executeAgentCommand(
      "designSystem.import",
      { text: '{"id":"a"}' },
      context(true),
    );
    expect(approved).toMatchObject({
      status: "ok",
      undoable: true,
      historyIndex: 3,
    });
    expect(importDesignSystem).toHaveBeenCalledTimes(1);
    expect(importDesignSystem).toHaveBeenCalledWith('{"id":"a"}');
  });

  it("a set the Builder refused comes back as an error, not as ok", async () => {
    installHost({
      ok: false,
      status: "error",
      reason: "design-system-refused",
    });
    const result = await executeAgentCommand(
      "designSystem.import",
      { text: '{"id":"a"}' },
      context(true),
    );
    expect(result).toMatchObject({
      status: "error",
      reason: "design-system-refused",
    });
  });
});
