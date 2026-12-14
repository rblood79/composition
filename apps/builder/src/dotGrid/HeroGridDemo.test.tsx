// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { HeroGridDemo } from "./HeroGridDemo";

afterEach(cleanup);

it("drives the actual grid from the demo and shares persisted settings across remounts", () => {
  const { container, unmount } = render(<HeroGridDemo />);
  const grid = container.querySelector<HTMLElement>("[data-grid-mode]")!;
  expect(grid.dataset.gridMode).toBe("dots");
  for (const name of ["Lines", "Mesh"]) {
    fireEvent.click(screen.getByRole("radio", { name }));
    expect(grid.dataset.gridMode).toBe(name.toLowerCase());
  }
  const slider = screen.getByRole("slider", { name: "Strength" });
  fireEvent.change(slider, { target: { value: "38" } });
  expect(screen.getByRole("status").textContent).toBe("38");
  expect(
    JSON.parse(localStorage.getItem("composition-ui")!).state,
  ).toMatchObject({ gridMode: "mesh", gridStrength: 38 });
  unmount();
  render(<HeroGridDemo />);
  expect(
    screen.getByRole("radio", { name: "Mesh" }).getAttribute("aria-checked"),
  ).toBe("true");
  expect(screen.getByRole("status").textContent).toBe("38");
});
