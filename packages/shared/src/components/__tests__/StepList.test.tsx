// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "react-aria-components/I18nProvider";

import {
  Step,
  StepList,
  StepListContext,
  StepPanel,
  Stepper,
  Text,
  type StepListProps,
} from "../StepList";
import { StepPanel as StepPanelModule } from "../StepPanel";

/**
 * ADR-335 Phase 1 — the public StepList family (Code view's `@composition/components/StepList`)
 * used without the catalog runtime: its state is its own (uncontrolled) or the caller's, a press goes
 * where the rule lets it, the keys move focus only (the D1 exception — `useStepList`), the names and
 * state words follow the locale, a Stepper's panels follow the current step.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const steps = (props: Partial<StepListProps> = {}) =>
  createElement(
    StepList,
    props,
    ...["a", "b", "c", "d"].map((id) =>
      createElement(
        Step,
        { key: id, id },
        createElement(Text, null, `Step ${id}`),
      ),
    ),
  );

function mount(element: ReactNode, locale = "en-US") {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const render = (next: ReactNode) =>
    act(() =>
      root.render(createElement(I18nProvider, { locale, children: next })),
    );
  render(element);
  const links = () => [...host.querySelectorAll<HTMLElement>(".step-link")];
  return {
    host,
    render,
    links,
    states: () =>
      [...host.querySelectorAll("li")].map((li) =>
        li.getAttribute("data-step-state"),
      ),
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

const key = (target: HTMLElement, name: string, shiftKey = false) =>
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, shiftKey, bubbles: true }),
    );
  });
/** A keyboard press — RAC Link's Enter. */
const press = (target: HTMLElement) =>
  act(() => {
    target.focus();
    for (const type of ["keydown", "keyup"] as const)
      target.dispatchEvent(
        new KeyboardEvent(type, { key: "Enter", bubbles: true }),
      );
  });

describe("ADR-335 — StepList without the catalog runtime", () => {
  it("함수형 children의 단계 상태와 키보드 이동을 controlled/uncontrolled 양쪽에서 잇는다", () => {
    const onSelectionChange = vi.fn();
    const children: StepListProps["children"] = ({ selectedKey }) => (
      <>
        <Step id="a">
          <Text>A {selectedKey}</Text>
        </Step>
        <Step id="b">
          <Text>B</Text>
        </Step>
        <Step id="c" isDisabled>
          <Text>C</Text>
        </Step>
      </>
    );
    const view = mount(
      <StepList allowsFreeNavigation onSelectionChange={onSelectionChange}>
        {children}
      </StepList>,
    );
    expect(view.states()).toEqual(["current", "incomplete", "incomplete"]);
    expect(view.links()[0]!.textContent).toContain("A a");
    press(view.links()[1]!);
    expect(onSelectionChange).toHaveBeenLastCalledWith("b");
    expect(view.states()).toEqual(["completed", "current", "incomplete"]);
    expect(view.links()[0]!.textContent).toContain("A b");
    press(view.links()[2]!);
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    view.unmount();
    const controlled = mount(
      <StepList
        selectedKey="a"
        allowsFreeNavigation
        onSelectionChange={onSelectionChange}
      >
        {children}
      </StepList>,
    );
    press(controlled.links()[1]!);
    expect(controlled.states()).toEqual([
      "current",
      "incomplete",
      "incomplete",
    ]);
    controlled.render(
      <StepList
        selectedKey="b"
        allowsFreeNavigation
        onSelectionChange={onSelectionChange}
      >
        {children}
      </StepList>,
    );
    expect(controlled.states()).toEqual(["completed", "current", "incomplete"]);
    controlled.unmount();
  });

  it("Group named by the locale's default · the steps' states · the state words (en · ko)", () => {
    const en = mount(steps({ defaultSelectedKey: "b" }));
    const group = en.host.querySelector('[role="group"]')!;
    expect(group.getAttribute("aria-label")).toBe("Steps");
    expect(group.className).toBe("react-aria-StepList");
    expect(group.getAttribute("data-orientation")).toBe("horizontal");
    // (v3: going to b completes a.)
    expect(en.states()).toEqual([
      "completed",
      "current",
      "incomplete",
      "incomplete",
    ]);
    expect(en.links()[1]!.getAttribute("aria-current")).toBe("step");
    expect(en.links()[1]!.textContent).toContain("Current");
    // (Only a completed step · the one after it can be gone to — RAC Link `isDisabled`.)
    expect(en.links().map((link) => link.tabIndex)).toEqual([0, 0, -1, -1]);
    en.unmount();
    const ko = mount(steps({ defaultSelectedKey: "b" }), "ko-KR");
    expect(
      ko.host.querySelector('[role="group"]')!.getAttribute("aria-label"),
    ).toBe("단계 목록");
    expect(ko.links()[0]!.textContent).toContain("완료");
    ko.unmount();
  });

  it("uncontrolled: a press moves the step, completes the ones before, tells the caller; a step it cannot go to takes none", () => {
    const onSelectionChange = vi.fn();
    const onLastCompletedStepChange = vi.fn();
    const free = mount(
      steps({
        allowsFreeNavigation: true,
        onSelectionChange,
        onLastCompletedStepChange,
      }),
    );
    expect(free.states()[0]).toBe("current");
    press(free.links()[2]!);
    expect(onLastCompletedStepChange).toHaveBeenLastCalledWith("b");
    expect(onSelectionChange).toHaveBeenLastCalledWith("c");
    expect(free.states()).toEqual([
      "completed",
      "completed",
      "current",
      "incomplete",
    ]);
    free.unmount();
    // (v3's order: the next step only after the current one is completed.)
    const ordered = mount(
      steps({ defaultSelectedKey: "b", onSelectionChange }),
    );
    onSelectionChange.mockClear();
    press(ordered.links()[3]!);
    expect(onSelectionChange).not.toHaveBeenCalled();
    press(ordered.links()[0]!);
    expect(onSelectionChange).toHaveBeenLastCalledWith("a");
    ordered.unmount();
  });

  it("controlled: the state is the caller's until it changes it", () => {
    const onSelectionChange = vi.fn();
    const view = mount(
      steps({
        selectedKey: "b",
        lastCompletedStep: "a",
        onSelectionChange,
      }),
    );
    press(view.links()[0]!);
    expect(onSelectionChange).toHaveBeenLastCalledWith("a");
    expect(view.states()[1]).toBe("current");
    view.render(
      steps({ selectedKey: "a", lastCompletedStep: "a", onSelectionChange }),
    );
    expect(view.states()[0]).toBe("current");
    view.unmount();
  });

  it("keys (D1 exception): the axis arrows · Home · End move focus among the steps that take it, wrapping — no press", () => {
    const onSelectionChange = vi.fn();
    const view = mount(
      steps({ allowsFreeNavigation: true, onSelectionChange }),
    );
    const [a, b, c, d] = view.links();
    act(() => a!.focus());
    key(a!, "ArrowRight");
    expect(document.activeElement).toBe(b);
    key(b!, "End");
    expect(document.activeElement).toBe(d);
    key(d!, "ArrowRight");
    expect(document.activeElement).toBe(a);
    key(a!, "ArrowLeft");
    expect(document.activeElement).toBe(d);
    key(d!, "Home");
    expect(document.activeElement).toBe(a);
    // (The other axis' arrows go on.)
    key(a!, "ArrowDown");
    expect(document.activeElement).toBe(a);
    // (Focus only — the state did not move.)
    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(view.states()[0]).toBe("current");
    void c;
    view.unmount();
    // (Vertical: up · down; a step it cannot go to (c · d) is skipped.)
    const vertical = mount(
      steps({ orientation: "vertical", defaultSelectedKey: "b" }),
    );
    const [first, second] = vertical.links();
    act(() => first!.focus());
    key(first!, "ArrowDown");
    expect(document.activeElement).toBe(second);
    key(second!, "ArrowDown");
    expect(document.activeElement).toBe(first);
    key(first!, "ArrowUp");
    expect(document.activeElement).toBe(second);
    vertical.unmount();
  });

  it("Tab leaves the list in one stop — focus goes to its last (Shift: first) step first", () => {
    const view = mount(steps({ allowsFreeNavigation: true }));
    const [a, b, , d] = view.links();
    act(() => b!.focus());
    key(b!, "Tab");
    expect(document.activeElement).toBe(d);
    act(() => b!.focus());
    key(b!, "Tab", true);
    expect(document.activeElement).toBe(a);
    view.unmount();
  });

  it("the Context gives props · render values · a Stepper's panels follow the current step", () => {
    const view = mount(
      createElement(
        StepListContext.Provider,
        { value: { className: "from-context", isEmphasized: true } },
        createElement(
          Stepper,
          null,
          steps({ defaultSelectedKey: "a", allowsFreeNavigation: true }),
          createElement(StepPanel, { itemId: "a" }, "Panel A"),
          createElement(StepPanelModule, { itemId: "b" }, "Panel B"),
        ),
      ),
    );
    expect(view.host.querySelector(".from-context")).not.toBeNull();
    expect(view.host.textContent).toContain("Panel A");
    expect(view.host.textContent).not.toContain("Panel B");
    press(view.links()[1]!);
    expect(view.host.textContent).toContain("Panel B");
    expect(view.host.textContent).not.toContain("Panel A");
    view.unmount();
  });

  it("the Code view's JSX for a placed StepList · Stepper compiles and draws (type-checked file)", () => {
    // (The Code view's output, verbatim — live 2026-12-07: the palette StepList, one with its
    //  orientation · free navigation set, and the palette Stepper with its list on free navigation.
    //  `pnpm type-check` reads this file.)
    const html = renderToStaticMarkup(
      <>
        <StepList>
          <Step id="step-1" label="Step 1" />
          <Step id="step-2" label="Step 2" />
          <Step id="step-3" label="Step 3" />
        </StepList>
        <StepList orientation="vertical" allowsFreeNavigation={true}>
          <Step id="step-1" label="Step 1" />
          <Step id="step-2" label="Step 2" />
          <Step id="step-3" label="Step 3" />
        </StepList>
        <Stepper>
          <StepList
            orientation="horizontal"
            size="M"
            defaultSelectedKey="step-1"
            allowsFreeNavigation={true}
          >
            <Step id="step-1" label="Step 1" />
            <Step id="step-2" label="Step 2" />
            <Step id="step-3" label="Step 3" />
          </StepList>
          <StepPanel itemId="step-1">
            <Text>Step 1 content</Text>
          </StepPanel>
          <StepPanel itemId="step-2">
            <Text>Step 2 content</Text>
          </StepPanel>
          <StepPanel itemId="step-3">
            <Text>Step 3 content</Text>
          </StepPanel>
        </Stepper>
      </>,
    );
    expect(html.match(/class="react-aria-StepList"/g)).toHaveLength(3);
    expect(html.match(/aria-current="step"/g)).toHaveLength(3);
    // (The label reaches its Text; the step's place from its list — its padding room for the visual.)
    expect(html).toContain('<span class="react-aria-Text">Step 2</span>');
    expect(html).toMatch(/class="react-aria-Step"[^>]*style="[^"]*padding/);
  });

  it("a Step's description is a `description` Text, only while it has text", () => {
    const html = renderToStaticMarkup(
      <StepList>
        <Step id="a" label="A" description="First" />
        <Step id="b" label="B" description="" />
      </StepList>,
    );
    expect(html).toContain('slot="description"');
    expect(html.match(/slot="description"/g)).toHaveLength(1);
  });
});
