import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  faces: new Set<string>(),
  load: vi.fn(),
  warm: vi.fn(),
}));
vi.mock("../../workspace/canvas/skia/fontManager", () => ({
  skiaFontManager: {
    hasFont: (family: string, weight: string, style: string) =>
      state.faces.has(`${family}:${weight}:${style}`),
    loadFont: state.load,
    warmFontMgr: state.warm,
  },
}));
import { loadCodeFontToSkia } from "../loadCustomFontsToSkia";

const fonts = { load: vi.fn(async () => []), add: vi.fn(), check: vi.fn() };

beforeEach(() => {
  state.faces.clear();
  state.warm.mockReset();
  fonts.load.mockClear();
  fonts.add.mockClear();
  vi.stubGlobal("document", { fonts });
  state.load
    .mockReset()
    .mockImplementation(async (family, _url, weight, style) => {
      state.faces.add(`${family}:${weight}:${style}`);
    });
});

afterEach(() => vi.unstubAllGlobals());

it("코드 서체는 저장소의 파일 하나다 — 목록이 몇이든 같은 face 를 한 번 받는다", async () => {
  expect(
    await loadCodeFontToSkia(["monospace", '"Monoplex KR", monospace']),
  ).toBe(true);
  expect(state.load).toHaveBeenCalledTimes(1);
  const [family, url, weight, style] = state.load.mock.calls[0];
  expect([family, weight, style]).toEqual(["Monoplex KR", "400", "normal"]);
  // (the Canvas reads the uncompressed file — every font change parses each buffer again)
  expect(url).toBe(`${import.meta.env.BASE_URL}fonts/MonoplexKR-Regular.ttf`);
  expect(state.warm).toHaveBeenCalledTimes(1);
  expect(await loadCodeFontToSkia(["ui-monospace"])).toBe(false);
  expect(state.load).toHaveBeenCalledTimes(1);
});

it("DOM 은 문서의 시트가 선언한 face 를 받는다 — 같은 family 를 다시 등록하지 않는다", async () => {
  await loadCodeFontToSkia(["monospace"]);
  expect(fonts.load).toHaveBeenCalledWith('400 12px "Monoplex KR"');
  expect(fonts.add).not.toHaveBeenCalled();
});

it("동시 요청은 한 번 받는다", async () => {
  let release!: () => void;
  state.load.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  const first = loadCodeFontToSkia(["monospace"]);
  const second = loadCodeFontToSkia(["monospace"]);
  expect(state.load).toHaveBeenCalledTimes(1);
  release();
  expect(await first).toBe(true);
  expect(await second).toBe(false);
});

it("코드 서체를 쓰지 않는 문서는 받지 않고, 실패하면 다음에 다시 받는다", async () => {
  // (a font of Adobe's server a document still names draws the default — nothing is asked for)
  expect(
    await loadCodeFontToSkia(["Inter", "adobe-clean-spectrum-vf, sans-serif"]),
  ).toBe(false);
  expect(state.load).not.toHaveBeenCalled();
  state.load.mockRejectedValueOnce(new Error("offline"));
  await expect(loadCodeFontToSkia(["monospace"])).rejects.toThrow("offline");
  expect(await loadCodeFontToSkia(["monospace"])).toBe(true);
});
