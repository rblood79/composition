// @vitest-environment jsdom
/** 부품 파일을 받지 못하면 그 자리만 바뀐다 — 옆자리는 남고, 다른 렌더 오류는 위로 올라가고, 다시 받으면 내용이 나온다. */
import { Activity, Component, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChunkBoundary } from "../../../../../../packages/shared/src/chunk/ChunkBoundary";
import { chunkFailure } from "../../../../../../packages/shared/src/chunk/ChunkFailure";
import {
  chunkLazy,
  ChunkLoadError,
} from "../../../../../../packages/shared/src/chunk/chunkLazy";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
const Content = ({ label = "content" }: { label?: string }) => <p>{label}</p>;

/** `fails` 번 실패한 뒤 받는다. */
function flaky(fails: number) {
  const loader = vi.fn(async () => {
    if (loader.mock.calls.length <= fails) throw new Error("offline");
    return { default: Content };
  });
  return { loader, Part: chunkLazy(loader) };
}
class Outer extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <output>{this.state.error.name}</output>
    ) : (
      this.props.children
    );
  }
}

describe("chunkLazy · ChunkBoundary", () => {
  it("실패는 그 자리에서 끝난다 — 옆자리는 남고 다시 시도가 내용을 그린다", async () => {
    const { Part, loader } = flaky(2);
    render(
      <>
        <p>sibling</p>
        <ChunkBoundary fallback={<i>loading</i>} failed={chunkFailure}>
          <Part />
        </ChunkBoundary>
      </>,
    );
    expect(screen.getByText("loading")).toBeTruthy();
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("Couldn't load");
    expect(screen.queryByText("loading")).toBeNull();
    // 또 실패 — 알림이 남는다
    fireEvent.click(screen.getByRole("button"));
    await flush();
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    await flush();
    expect(screen.getByText("content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("sibling")).toBeTruthy();
    expect(loader).toHaveBeenCalledTimes(3);
  });

  it('`failed="fallback"` 은 받는 동안의 그림을 유지한다 — 스스로 다시 받지 않는다', async () => {
    const { Part, loader } = flaky(1);
    render(
      <ChunkBoundary fallback={<i>plain list</i>} failed="fallback">
        <Part />
      </ChunkBoundary>,
    );
    await flush();
    await flush();
    expect(screen.getByText("plain list")).toBeTruthy();
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("닫았다 다시 연 자리는 새로 받는다", async () => {
    const { Part } = flaky(1);
    const place = (
      <ChunkBoundary fallback={null} failed={chunkFailure}>
        <Part />
      </ChunkBoundary>
    );
    const first = render(place);
    await flush();
    expect(screen.getByRole("alert")).toBeTruthy();
    first.unmount();
    render(place);
    await flush();
    expect(screen.getByText("content")).toBeTruthy();
  });

  it("다른 렌더 오류는 그대로 위 경계로 간다", async () => {
    class CatalogRuleNotInstalledError extends Error {
      name = "CatalogRuleNotInstalledError";
    }
    const Broken = chunkLazy(async () => ({
      default: (): ReactNode => {
        throw new CatalogRuleNotInstalledError();
      },
    }));
    render(
      <Outer>
        <ChunkBoundary fallback={null} failed="fallback">
          <Broken />
        </ChunkBoundary>
      </Outer>,
    );
    await flush();
    expect(screen.getByRole("status").textContent).toBe(
      "CatalogRuleNotInstalledError",
    );
  });

  it("같은 부품의 자리가 여럿이면 한 번의 다시 시도로 모두 낫는다", async () => {
    const { Part, loader } = flaky(1);
    const place = (label: string) => (
      <ChunkBoundary fallback={null} failed={chunkFailure}>
        <Part label={label} />
      </ChunkBoundary>
    );
    render(
      <>
        {place("first")}
        {place("second")}
      </>,
    );
    await flush();
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button")[0]!);
    await flush();
    expect(screen.queryAllByRole("alert")).toHaveLength(0);
    expect(screen.getByText("first")).toBeTruthy();
    expect(screen.getByText("second")).toBeTruthy();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("받은 뒤 다시 그려도 다시 mount 하지 않는다", async () => {
    let mounts = 0;
    const Counted = ({ label }: { label: string }) => {
      useState(() => mounts++);
      return <input aria-label={label} />;
    };
    const Part = chunkLazy(async () => ({ default: Counted }));
    const at = (label: string) => (
      <ChunkBoundary fallback={null} failed="fallback">
        <Part label={label} />
      </ChunkBoundary>
    );
    const view = render(at("a"));
    await flush();
    const input = screen.getByRole("textbox");
    view.rerender(at("b"));
    expect(screen.getByRole("textbox")).toBe(input);
    expect(mounts).toBe(1);
  });

  it("한 자리가 다시 받으면 알림 없이 남은 다른 부품도 함께 낫는다", async () => {
    const said = flaky(1);
    const silent = flaky(1);
    render(
      <>
        <ChunkBoundary fallback={null} failed={chunkFailure}>
          <said.Part label="said" />
        </ChunkBoundary>
        <ChunkBoundary fallback={<i>plain list</i>} failed="fallback">
          <silent.Part label="silent" />
        </ChunkBoundary>
      </>,
    );
    await flush();
    expect(screen.getByText("plain list")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    await flush();
    expect(screen.getByText("said")).toBeTruthy();
    expect(screen.getByText("silent")).toBeTruthy();
  });

  // (act 안에서는 드러나지 않는다 — 이미 받은 모듈의 lazy 를 React 가 이어 그리는 경로다. EventCalendar · FilterBar ·
  //  Cascader 의 모양: 바깥 부품과 안쪽 부품이 같은 파일에서 온다.)
  it("같은 파일의 부품을 겹쳐도 첫 재렌더에서 다시 mount 하지 않는다", async () => {
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    const before = env.IS_REACT_ACT_ENVIRONMENT;
    env.IS_REACT_ACT_ENVIRONMENT = false;
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      const file = Promise.resolve({
        Outside: ({ children }: { children: ReactNode }) => (
          <section>{children}</section>
        ),
        Inside: ({ label }: { label: string }) => <b>{label}</b>,
      });
      const Outside = chunkLazy(() =>
        file.then((m) => ({ default: m.Outside })),
      );
      const Inside = chunkLazy(() => file.then((m) => ({ default: m.Inside })));
      const at = (label: string) => (
        <ChunkBoundary fallback={null} failed="fallback">
          <Outside>
            <ChunkBoundary fallback={null} failed="fallback">
              <Inside label={label} />
            </ChunkBoundary>
          </Outside>
        </ChunkBoundary>
      );
      root.render(at("one"));
      await vi.waitFor(() => expect(host.textContent).toBe("one"));
      const first = host.querySelector("b");
      root.render(at("two"));
      await vi.waitFor(() => expect(host.textContent).toBe("two"));
      expect(host.querySelector("b")).toBe(first);
    } finally {
      root.unmount();
      env.IS_REACT_ACT_ENVIRONMENT = before;
    }
  });

  it("숨겼다 다시 보인 자리 (Activity) 도 새로 받는다", async () => {
    const { Part } = flaky(1);
    const at = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ChunkBoundary fallback={null} failed={chunkFailure}>
          <Part />
        </ChunkBoundary>
      </Activity>
    );
    const view = render(at("visible"));
    await flush();
    expect(screen.getByRole("alert")).toBeTruthy();
    view.rerender(at("hidden"));
    await flush();
    view.rerender(at("visible"));
    await flush();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("content")).toBeTruthy();
  });

  it("미리 받은 부품은 받는 동안의 그림 없이 바로 그린다 — 미리 받기 실패는 다음 호출이 다시 받는다", async () => {
    const { Part, loader } = flaky(1);
    await expect(Part.preload()).rejects.toThrow("offline");
    await Part.preload();
    expect(loader).toHaveBeenCalledTimes(2);
    render(
      <ChunkBoundary fallback={<i>loading</i>} failed="fallback">
        <Part label="ready" />
      </ChunkBoundary>,
    );
    expect(screen.queryByText("loading")).toBeNull();
    expect(screen.getByText("ready")).toBeTruthy();
  });
});
