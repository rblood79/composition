import { fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import type { AppliedThemePalette } from "@composition/shared";
import { ThemePaletteSuggestions } from "../ThemePaletteSuggestions";

it("체크로 한 세트를 적용하고 Tone 전환 뒤에도 저장한 견본을 표시한다", () => {
  const onChange = vi.fn<(palette: AppliedThemePalette | null) => void>();
  const props = { accent: "#3660f0", tone: "#8f8f8f", onChange };
  const view = render(<ThemePaletteSuggestions {...props} />);
  const checkbox = (name: string) =>
    view.getByRole("checkbox", { name }) as HTMLInputElement;
  expect(view.getAllByRole("checkbox")).toHaveLength(4);

  fireEvent.click(checkbox("Counterpoint"));
  const applied = onChange.mock.calls[0]![0]!;
  expect(applied.name).toBe("Counterpoint");
  expect(applied.colors[0]).toBe(props.accent);
  view.rerender(
    <ThemePaletteSuggestions {...props} tone="#948e89" applied={applied} />,
  );
  const selected = checkbox("Counterpoint");
  expect(selected.checked).toBe(true);
  expect(
    Array.from(
      selected
        .closest(".theme-palette-row")!
        .querySelectorAll(".theme-palette-strip [title]"),
      (chip) => chip.getAttribute("title"),
    ),
  ).toEqual(applied.colors);
  fireEvent.click(checkbox("Split Signal"));
  expect(onChange.mock.lastCall?.[0]?.name).toBe("Split Signal");
  fireEvent.click(selected);
  expect(onChange).toHaveBeenLastCalledWith(null);
});
