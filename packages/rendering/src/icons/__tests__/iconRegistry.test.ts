import { beforeEach, describe, expect, it, vi } from "vitest";

type Registry = typeof import("../iconRegistry");

const X = { paths: ["M18 6 6 18", "m6 6 12 12"] };
const STAR = {
  paths: ["M12 2 15 9 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 9z"],
};

/** 등록부는 모듈 상태다 — 테스트마다 새 모듈로 읽는다. */
async function freshRegistry(): Promise<Registry> {
  vi.resetModules();
  return import("../iconRegistry");
}

describe("아이콘 등록부", () => {
  let registry: Registry;
  beforeEach(async () => {
    registry = await freshRegistry();
    vi.restoreAllMocks();
  });

  it("설치한 이름만 조회된다", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    registry.installIconData({ x: X });
    expect(registry.getIconData("x")).toBe(X);
    expect(registry.getIconData("star")).toBeNull();
  });

  it("S2 글리프는 설치와 무관하게 있다", () => {
    expect(registry.getIconData("s2-search")?.viewBoxSize).toBe(20);
    expect(registry.iconDataPending("s2-search")).toBe(false);
  });

  it("전체를 설치하면 alias 도 조회되고 없는 이름은 기다리지 않는다", () => {
    registry.installAllIconData({ x: X }, { close: "x" });
    expect(registry.getIconData("close")).toBe(X);
    expect(registry.getIconData("nope")).toBeNull();
    expect(registry.iconDataPending("nope")).toBe(false);
  });

  it("Object 의 내장 이름을 아이콘으로 읽지 않는다", () => {
    registry.installAllIconData({ x: X }, {});
    expect(registry.getIconData("constructor")).toBeNull();
    expect(registry.getIconData("toString")).toBeNull();
  });

  it("없는 이름을 조회하면 전체를 한 번만 불러오고, 도착하면 구독자에게 알린다", async () => {
    const load = vi.fn(async () => ({
      data: { x: X, star: STAR },
      aliases: { favorite: "star" },
    }));
    registry.installIconData({ x: X });
    registry.setIconDataLoader(load);
    const changed = vi.fn();
    const stop = registry.subscribeIconData(changed);
    const before = registry.iconDataVersion();

    expect(registry.iconDataPending("star")).toBe(true);
    expect(registry.getIconData("star")).toBeNull();
    expect(registry.getIconData("favorite")).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);

    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(registry.iconDataVersion()).toBeGreaterThan(before);
    expect(registry.getIconData("star")).toBe(STAR);
    expect(registry.getIconData("favorite")).toBe(STAR);
    expect(registry.iconDataPending("nope")).toBe(false);
    stop();
  });

  it("설치된 이름 · 아이콘 이름 꼴이 아닌 값은 전체를 부르지 않는다", () => {
    const load = vi.fn(async () => ({ data: {}, aliases: {} }));
    registry.installIconData({ x: X });
    registry.setIconDataLoader(load);
    for (const name of ["x", "", "{icon}", "{alertErrorIcon}", "Star", "a b"]) {
      registry.getIconData(name);
      if (name !== "x") expect(registry.iconDataPending(name)).toBe(false);
    }
    expect(load).not.toHaveBeenCalled();
  });

  it("전체를 못 불러오면 기다림을 끝내고 알린다", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    registry.setIconDataLoader(async () => {
      throw new Error("chunk");
    });
    const changed = vi.fn();
    registry.subscribeIconData(changed);
    expect(registry.getIconData("star")).toBeNull();
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    expect(registry.iconDataPending("star")).toBe(false);
    expect(error).toHaveBeenCalled();
  });

  it("기다리게 한 이름이 전체에도 없을 때만 「없는 이름이었다」 를 알린다", async () => {
    let release: (set: {
      data: Record<string, typeof X>;
      aliases: Record<string, string>;
    }) => void = () => {};
    registry.setIconDataLoader(
      () => new Promise((resolve) => (release = resolve)),
    );
    const refuted = vi.fn();
    registry.onIconDataRefuted(refuted);
    // 있는 이름만 기다린 경우 — 도착해도 표시 여부는 그대로다 (다시 읽을 것이 없다).
    expect(registry.iconDataPending("star")).toBe(true);
    registry.getIconData("star");
    release({ data: { star: STAR }, aliases: {} });
    await vi.waitFor(() => expect(registry.getIconData("star")).toBe(STAR));
    expect(refuted).not.toHaveBeenCalled();

    // 없는 이름을 기다린 경우
    registry = await freshRegistry();
    registry.setIconDataLoader(
      () => new Promise((resolve) => (release = resolve)),
    );
    registry.onIconDataRefuted(refuted);
    expect(registry.iconDataPending("nope")).toBe(true);
    registry.getIconData("nope");
    release({ data: { star: STAR }, aliases: {} });
    await vi.waitFor(() => expect(refuted).toHaveBeenCalledTimes(1));
    expect(registry.iconDataPending("nope")).toBe(false);
  });

  it("전체를 못 불러왔을 때도 기다리게 한 이름이 있으면 알린다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    registry.setIconDataLoader(async () => {
      throw new Error("chunk");
    });
    const refuted = vi.fn();
    registry.onIconDataRefuted(refuted);
    expect(registry.iconDataPending("star")).toBe(true);
    registry.getIconData("star");
    await vi.waitFor(() => expect(refuted).toHaveBeenCalledTimes(1));
  });

  it("전체 로드가 실패한 뒤 새로 설치하면 (다른 프로젝트를 열면) 다시 부를 수 있다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = true;
    const load = vi.fn(async () => {
      if (fail) throw new Error("chunk");
      return { data: { star: STAR }, aliases: {} };
    });
    registry.setIconDataLoader(load);
    const changed = vi.fn();
    registry.subscribeIconData(changed);
    registry.getIconData("star");
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
    // 같은 문서 안에서는 다시 부르지 않는다 (그릴 때마다 실패를 되풀이하지 않는다).
    registry.getIconData("star");
    expect(load).toHaveBeenCalledTimes(1);

    fail = false;
    registry.installIconData({ x: X });
    expect(registry.iconDataPending("star")).toBe(true);
    registry.getIconData("star");
    await vi.waitFor(() => expect(registry.getIconData("star")).toBe(STAR));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("추가 설치는 구독자에게 알린다 (프로젝트 파일이 싣고 온 아이콘)", () => {
    const changed = vi.fn();
    registry.subscribeIconData(changed);
    registry.installIconData({ star: STAR });
    expect(changed).toHaveBeenCalledTimes(1);
    expect(registry.installedIconData("star")).toBe(STAR);
    expect(registry.installedIconData("s2-search")).toBeNull();
  });

  it("아무것도 설치하지 않고 조회하면 한 번 알린다 (Builder 쪽 진입이 전체를 import 하지 않은 경우)", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(registry.getIconData("star")).toBeNull();
    expect(registry.getIconData("x")).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("전체 아이콘 모듈", () => {
  it("import 하면 전체가 설치된다", async () => {
    vi.resetModules();
    const registry = await import("../iconRegistry");
    expect(registry.installedIconData("chevron-down")).toBeNull();
    const all = await import("../lucideIcons");
    expect(all.getIconData("chevron-down")?.paths.length).toBeGreaterThan(0);
    expect(registry.installedIconData("chevron-down")).not.toBeNull();
    expect(registry.iconDataPending("definitely-not-an-icon")).toBe(false);
  });
});
