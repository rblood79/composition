import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Modal } from "react-aria-components/Modal";
import { Tooltip, TooltipTrigger } from "react-aria-components/Tooltip";
import { useActiveScope } from "./useActiveScope";
import { BuilderModalOverlay } from "../components/overlay/BuilderModalOverlay";
import {
  bindHandlersToDefinitions,
  useKeyboardShortcutsRegistry,
} from "./useKeyboardShortcutsRegistry";

it("툴팁은 Canvas 단축키를 유지하고 실제 모달과 입력칸은 차단한다", async () => {
  const copy = vi.fn();
  const paste = vi.fn();
  const remove = vi.fn();
  function Host({ tooltip = false, modal = false }) {
    const scope = useActiveScope();
    useKeyboardShortcutsRegistry(
      bindHandlersToDefinitions(["copy", "paste", "delete", "deleteAlt"], {
        copy,
        paste,
        delete: remove,
        deleteAlt: remove,
      }),
      { target: "document", capture: true, activeScope: scope },
    );
    return (
      <>
        <div data-canvas-container="true" tabIndex={-1} data-testid="canvas">
          <input aria-label="Canvas text" />
        </div>
        <output data-testid="scope">{scope}</output>
        <TooltipTrigger isOpen={tooltip}>
          <Button>Tool</Button>
          <Tooltip>Action description</Tooltip>
        </TooltipTrigger>
        <BuilderModalOverlay isOpen={modal}>
          <Modal>
            <Dialog aria-label="Modal dialog">
              <Button>Confirm</Button>
            </Dialog>
          </Modal>
        </BuilderModalOverlay>
      </>
    );
  }
  const view = render(<Host />);
  const canvas = view.getByTestId("canvas");
  const cmd = navigator.platform.includes("Mac")
    ? { metaKey: true }
    : { ctrlKey: true };
  const pressShortcuts = (target: Element) => {
    fireEvent.keyDown(target, { key: "c", code: "KeyC", ...cmd });
    fireEvent.keyDown(target, { key: "v", code: "KeyV", ...cmd });
    fireEvent.keyDown(target, { key: "Backspace", code: "Backspace" });
    fireEvent.keyDown(target, { key: "Delete", code: "Delete" });
  };
  const expectCalls = (count: number) => {
    expect(copy).toHaveBeenCalledTimes(count);
    expect(paste).toHaveBeenCalledTimes(count);
    expect(remove).toHaveBeenCalledTimes(count * 2);
  };
  const expectScope = (scope: string) =>
    waitFor(() => expect(view.getByTestId("scope").textContent).toBe(scope));

  act(() => canvas.focus());
  await expectScope("canvas-focused");
  pressShortcuts(canvas);
  expectCalls(1);

  view.rerender(<Host tooltip />);
  await waitFor(() => expect(view.getByRole("tooltip")).toBeTruthy());
  expect(document.activeElement).toBe(canvas);
  expect(document.querySelector('[aria-modal="true"]')).toBeNull();
  expect(
    document.querySelector('[data-overlay-container="true"] [role="tooltip"]'),
  ).not.toBeNull();
  await expectScope("canvas-focused");
  pressShortcuts(canvas);
  expectCalls(2);

  view.rerender(<Host />);
  await waitFor(() => expect(view.queryByRole("tooltip")).toBeNull());
  await expectScope("canvas-focused");
  pressShortcuts(canvas);
  expectCalls(3);

  view.rerender(<Host modal />);
  await expectScope("modal");
  pressShortcuts(view.getByRole("button", { name: "Confirm" }));
  expectCalls(3);

  view.rerender(<Host />);
  await waitFor(() => expect(view.queryByRole("dialog")).toBeNull());
  const input = view.getByRole("textbox", { name: "Canvas text" });
  act(() => input.focus());
  await expectScope("text-editing");
  pressShortcuts(input);
  expectCalls(3);

  act(() => canvas.focus());
  await expectScope("canvas-focused");
  pressShortcuts(canvas);
  expectCalls(4);
});
