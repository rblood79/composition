/**
 * ADR-330 Phase 0 — 패널 카운터가 세는 단위: Section 은 mount 만, Layers · 액션 바는 commit 마다.
 * 되돌리면 (hook 을 빼면) 카운트가 0 으로 남아 RED.
 */
import { act, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Section } from "../../components/panel/Section";
import { docCounters, resetDocCounters } from "../docCounters";
import { usePanelCommitCount } from "../panelCounters";

describe("ADR-330 panel counters", () => {
  it("Section counts its mounts, not its re-renders", () => {
    resetDocCounters();
    const { rerender, unmount } = render(
      <Section title="A" id="adr330-a">
        <span>one</span>
      </Section>,
    );
    expect(docCounters.panelSectionMounts).toBe(1);
    rerender(
      <Section title="A" id="adr330-a">
        <span>two</span>
      </Section>,
    );
    expect(docCounters.panelSectionMounts).toBe(1);
    // A different key is a new section — the cost a selection pays with id keys.
    rerender(
      <Section key="other" title="A" id="adr330-a">
        <span>two</span>
      </Section>,
    );
    expect(docCounters.panelSectionMounts).toBe(2);
    unmount();
  });

  it("a commit counter counts each commit of the component", () => {
    resetDocCounters();
    function Probe({ n }: { n: number }) {
      usePanelCommitCount("actionBarRenders");
      return <span>{n}</span>;
    }
    const { rerender } = render(<Probe n={1} />);
    act(() => rerender(<Probe n={2} />));
    act(() => rerender(<Probe n={3} />));
    expect(docCounters.actionBarRenders).toBe(3);
    expect(docCounters.layersPanelRenders).toBe(0);
  });
});
