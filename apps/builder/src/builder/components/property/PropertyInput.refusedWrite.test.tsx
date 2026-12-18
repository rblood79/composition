// @vitest-environment jsdom
/**
 * A write the document refuses puts the field back to the value it kept — the refused text must not
 * stay shown (a shared definition's name cleared while a field still reads it, 2026-12-18).
 */
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PropertyInput } from "./PropertyInput";

afterEach(cleanup);

const typeAndBlur = (input: HTMLInputElement, text: string) => {
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
};

describe("PropertyInput — refused write", () => {
  it("false → the shown text returns to the kept value", async () => {
    const { container } = render(
      <PropertyInput
        label="Name"
        value="Weight"
        onChange={() => Promise.resolve(false)}
      />,
    );
    const input = container.querySelector("input")!;
    typeAndBlur(input, "");
    await waitFor(() => expect(input.value).toBe("Weight"));
  });
  it("true · no answer → the typed text stays until the value follows", async () => {
    for (const answer of [Promise.resolve(true), undefined]) {
      const { container, unmount } = render(
        <PropertyInput label="Name" value="Weight" onChange={() => answer} />,
      );
      const input = container.querySelector("input")!;
      typeAndBlur(input, "Mass");
      await Promise.resolve();
      expect(input.value).toBe("Mass");
      unmount();
    }
  });
});
