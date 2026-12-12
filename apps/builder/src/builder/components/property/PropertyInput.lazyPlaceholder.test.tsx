import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PropertyInput } from "./PropertyInput";

afterEach(cleanup);

describe("PropertyInput lazy placeholder", () => {
  it("keeps string placeholders and draft typing/blur behavior", () => {
    const save = vi.fn();
    const { container, rerender } = render(
      <PropertyInput value="Stored" onChange={save} placeholder="Hint" />,
    );
    const input = container.querySelector("input")!;
    expect(input.placeholder).toBe("Hint");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Typed" } });
    expect(save).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(save).toHaveBeenCalledWith("Typed");
    rerender(
      <PropertyInput value="External" onChange={save} placeholder="Hint" />,
    );
    expect(input.value).toBe("External");
    expect(input.placeholder).toBe("Hint");
  });

  it.each([false, true])(
    "reads a lazy hint only for an empty local draft (multiline=%s)",
    (multiline) => {
      const hint = vi.fn(() => "Automatic");
      const save = vi.fn();
      const { getByRole, rerender } = render(
        <PropertyInput
          value="Stored"
          onChange={save}
          placeholder={hint}
          multiline={multiline}
        />,
      );
      const input = getByRole("textbox") as HTMLInputElement;
      expect(hint).not.toHaveBeenCalled();
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: "" } });
      expect(input.placeholder).toBe("Automatic");
      expect(hint).toHaveBeenCalled();
      fireEvent.keyDown(input, { key: "Escape" });
      expect(input.value).toBe("");
      expect(save).not.toHaveBeenCalled();
      fireEvent.blur(input);
      expect(save).toHaveBeenCalledWith("");
      hint.mockClear();
      rerender(
        <PropertyInput
          value="External"
          onChange={save}
          placeholder={hint}
          multiline={multiline}
        />,
      );
      expect(input.value).toBe("External");
      expect(hint).not.toHaveBeenCalled();
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: "Next" } });
      expect(hint).not.toHaveBeenCalled();
      fireEvent.blur(input);
      expect(save).toHaveBeenLastCalledWith("Next");
    },
  );

  it("subscribes only while the lazy hint is visible and follows hint changes without losing the draft", () => {
    let text = "First hint";
    const listeners = new Set<() => void>();
    const stops = vi.fn();
    const subscribe = vi.fn((notify: () => void) => {
      listeners.add(notify);
      return () => {
        stops();
        listeners.delete(notify);
      };
    });
    const read = vi.fn(() => text);
    const { getByRole } = render(
      <PropertyInput
        value="Stored"
        onChange={vi.fn()}
        placeholder={read}
        subscribePlaceholder={subscribe}
      />,
    );
    const input = getByRole("textbox") as HTMLInputElement;
    expect(subscribe).not.toHaveBeenCalled();
    expect(read).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "" } });
    expect(input.placeholder).toBe("First hint");
    expect(listeners.size).toBe(1);
    act(() => {
      text = "New hint";
      for (const notify of listeners) notify();
    });
    expect(input.value).toBe("");
    expect(input.placeholder).toBe("New hint");
    fireEvent.change(input, { target: { value: "Draft" } });
    expect(listeners.size).toBe(0);
    expect(stops).toHaveBeenCalledTimes(1);
  });
});
