// @vitest-environment jsdom
import { act, cleanup, render as renderBare } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  clearUnreadablePictures,
  noteUnreadablePicture,
} from "../../workspace/canvas/skia/unreadablePictures";
import { I18nProvider } from "@/i18n";
import { UnreadablePictureNotice } from "./UnreadablePictureNotice";

const render = (ui: ReactElement) => renderBare(ui, { wrapper: I18nProvider });
const URL = "https://photos.example/a.png";
afterEach(() => {
  cleanup();
  act(clearUnreadablePictures);
});

it("says why once the Canvas could not read the address — another address says nothing", () => {
  const { queryByRole, rerender } = render(
    <UnreadablePictureNotice url={URL} onFile={vi.fn()} />,
  );
  expect(queryByRole("status")).toBeNull();
  act(() => noteUnreadablePicture(URL));
  expect(queryByRole("status")).not.toBeNull();
  expect(queryByRole("button")).not.toBeNull();
  rerender(<UnreadablePictureNotice url="asset:sha256-0" onFile={vi.fn()} />);
  expect(queryByRole("status")).toBeNull();
});

it("an address from data has the words alone", () => {
  noteUnreadablePicture(URL);
  const { queryByRole } = render(<UnreadablePictureNotice url={URL} />);
  expect(queryByRole("status")).not.toBeNull();
  expect(queryByRole("button")).toBeNull();
});
