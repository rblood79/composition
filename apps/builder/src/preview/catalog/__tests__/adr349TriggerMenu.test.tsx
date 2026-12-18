import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { openAdr280Preview } from "./support/adr280Harness";

Range.prototype.getBoundingClientRect ??= () => new DOMRect();

function select(input: HTMLElement, anchor: number, caret: number = anchor) {
  const text = input.lastChild!;
  document.getSelection()!.setBaseAndExtent(text, anchor, text, caret);
  document.dispatchEvent(new Event("selectionchange"));
}

it("exposes TokenField trigger candidates only for the active selection and replaces its full query", async () => {
  const h = await openAdr280Preview(["TokenField"]);
  const [field] = h.ids;
  h.declare(field!, {
    value: "Keep @alz",
    mentionSuggestions: ["alex", "jane"],
    tagSuggestions: ["topic"],
  });
  const input = screen.getByRole("textbox", { name: "Message" });

  act(() => {
    input.focus();
    select(input, 8);
  });
  expect(await screen.findByRole("menuitem", { name: "@alex" })).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "@jane" })).toBeNull();
  fireEvent.blur(input);
  expect(screen.getByRole("menuitem", { name: "@alex" })).toBeTruthy();
  act(() => select(input, 6, 8));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

  act(() => select(input, 8));
  fireEvent.click(await screen.findByRole("menuitem", { name: "@alex" }));
  await waitFor(() =>
    expect(
      input.querySelector("[data-react-aria-token]")?.textContent,
    ).toContain("@alex"),
  );
  expect(input.textContent?.replace(/\u200B/g, "")).toBe("Keep @alex ");
  expect(document.activeElement).toBe(input);
});

it("suspends candidates during composition and dismisses them when the external value changes", async () => {
  const h = await openAdr280Preview(["TokenField"]);
  h.declare(h.ids[0]!, {
    value: "Keep #to",
    tagSuggestions: ["topic"],
  });
  const input = screen.getByRole("textbox", { name: "Message" });
  act(() => {
    input.focus();
    select(input, 8);
  });
  expect(await screen.findByRole("menuitem", { name: "#topic" })).toBeTruthy();
  act(() => fireEvent.compositionStart(input));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  act(() => fireEvent.compositionEnd(input));
  expect(await screen.findByRole("menuitem", { name: "#topic" })).toBeTruthy();
  fireEvent.keyDown(input, { key: "Escape" });
  fireEvent.keyUp(input, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(input.textContent).toBe("Keep #to");
  act(() => select(input, 7));
  expect(await screen.findByRole("menuitem", { name: "#topic" })).toBeTruthy();

  h.declare(h.ids[0]!, { value: "External" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(document.activeElement).toBe(input);
  expect(input.textContent).toBe("External");
});

it("refuses a candidate if the DOM selection moves before RAC publishes the next range", async () => {
  const h = await openAdr280Preview(["TokenField"]);
  h.declare(h.ids[0]!, {
    value: "Keep @al",
    mentionSuggestions: ["alex"],
  });
  const input = screen.getByRole("textbox", { name: "Message" });
  act(() => {
    input.focus();
    select(input, 8);
  });
  const item = await screen.findByRole("menuitem", { name: "@alex" });
  act(() => {
    const text = input.lastChild!;
    document.getSelection()!.setBaseAndExtent(text, 0, text, 0);
    fireEvent.click(item);
  });
  expect(input.textContent).toBe("Keep @al");
});
