import { cleanup, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(cleanup);

/**
 * A ColorField editing a channel in a running Preview: its runtime value keeps the channel's space and
 * alpha (`catalogColorFieldValue`) — as hex, a gray's hue went back to 0 and the alpha was dropped.
 */
describe("ColorField channel edit in the Preview", () => {
  it.each([
    ["hue", "#808080", "200", "200°"],
    ["alpha", "#336699", "50", "50%"],
    ["saturation", "hsb(210, 40%, 60%)", "70", "70%"],
  ])("%s of %s", async (channel, value, typed, shown) => {
    const h = await openAdr280Preview(["ColorField"]);
    h.declare(h.ids[0]!, { channel, value });
    const input = () =>
      h.view.container.querySelector<HTMLInputElement>(
        ".react-aria-ColorField input",
      )!;
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: typed } });
    fireEvent.blur(input());
    expect(input().value).toBe(shown);
    h.view.unmount();
  });
});
