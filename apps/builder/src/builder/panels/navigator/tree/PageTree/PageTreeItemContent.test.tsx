// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, useI18n } from "../../../../../i18n";
import {
  cleanup,
  fireEvent,
  render as mount,
  screen,
} from "@testing-library/react";
import type { Page } from "../../../../../types/builder/unified.types";
import { PageTreeItemContent as Row } from "./PageTreeItemContent";
import type { PageTreeNode } from "./types";

function PageTreeItemContent(
  props: Omit<React.ComponentProps<typeof Row<Page>>, "t">,
) {
  const { t } = useI18n();
  return <Row {...props} t={t} />;
}

function render(element: React.ReactElement) {
  return mount(element, { wrapper: I18nProvider });
}

function makePage(): Page {
  return {
    id: "page-1",
    title: "Home",
    slug: "home",
    project_id: "project-1",
    parent_id: null,
  } as Page;
}

function makeNode(page = makePage()): PageTreeNode {
  return {
    id: page.id,
    name: page.title || "Untitled",
    slug: page.slug ?? null,
    parentId: page.parent_id ?? null,
    depth: 0,
    hasChildren: false,
    isLeaf: true,
    children: [],
    page,
    isRoot: true,
    isSystemPage: false,
    isDraggable: false,
    isDroppable: true,
  };
}

describe("PageTreeItemContent", () => {
  afterEach(() => {
    cleanup();
  });

  it("한국어 접근성 이름에서도 사용자가 작성한 페이지 이름을 유지한다", () => {
    mount(
      <I18nProvider initialLocale="ko-KR">
        <PageTreeItemContent
          node={{ ...makeNode(), isRoot: false, hasChildren: true }}
          state={{
            isSelected: false,
            isExpanded: false,
            isDisabled: false,
            isFocusVisible: false,
          }}
          onDelete={vi.fn()}
          onSettings={vi.fn()}
        />
      </I18nProvider>,
    );
    for (const name of [
      "Home 펼치기",
      "Home 드래그",
      "Home 설정",
      "Home 삭제",
    ]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });

  it("텍스트 앞의 page 아이콘과 depth guide를 유지한다", () => {
    const node = { ...makeNode(), depth: 2 };
    const { container } = render(
      <PageTreeItemContent
        node={node}
        state={{
          isSelected: false,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
      />,
    );

    const row = container.querySelector(".elementItem");
    const indent = row?.querySelector<HTMLElement>(".elementItemIndent");
    const icon = row?.querySelector(".elementItemIcon svg");
    const label = row?.querySelector(".elementItemLabel");

    expect(indent?.style.width).toBe("16px");
    expect(icon).toBeTruthy();
    expect(label?.textContent).toBe("Home");
    expect(icon?.parentElement?.nextElementSibling).toBe(label);
  });

  it("선택된 page 행을 다시 클릭하면 reselect callback을 호출한다", () => {
    const page = makePage();
    const onReselect = vi.fn();

    render(
      <PageTreeItemContent
        node={makeNode(page)}
        state={{
          isSelected: true,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
        onReselect={onReselect}
      />,
    );

    fireEvent.click(screen.getByText("Home"));

    expect(onReselect).toHaveBeenCalledWith(page);
  });

  it("page 행을 더블클릭하면 inline rename을 Enter로 확정한다", () => {
    const page = makePage();
    const onRename = vi.fn();

    render(
      <PageTreeItemContent
        node={makeNode(page)}
        state={{
          isSelected: true,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
        onRename={onRename}
      />,
    );

    fireEvent.doubleClick(screen.getByText("Home"));
    const input = screen.getByRole("textbox", { name: "Rename page Home" });
    fireEvent.change(input, { target: { value: "Landing" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onRename).toHaveBeenCalledWith(page, "Landing");
  });

  it("page inline rename은 Escape로 취소한다", () => {
    const page = makePage();
    const onRename = vi.fn();

    render(
      <PageTreeItemContent
        node={makeNode(page)}
        state={{
          isSelected: true,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
        onRename={onRename}
      />,
    );

    fireEvent.doubleClick(screen.getByText("Home"));
    const input = screen.getByRole("textbox", { name: "Rename page Home" });
    fireEvent.change(input, { target: { value: "Cancelled" } });
    fireEvent.keyDown(input, { key: "Escape" });

    expect(onRename).not.toHaveBeenCalled();
    expect(screen.getByText("Home")).toBeTruthy();
  });

  it("행 안의 action button 클릭은 reselect로 처리하지 않는다", () => {
    const onReselect = vi.fn();

    render(
      <PageTreeItemContent
        node={makeNode()}
        state={{
          isSelected: true,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
        onReselect={onReselect}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Settings for Home" }));

    expect(onReselect).not.toHaveBeenCalled();
  });

  it("drag slot button does not override React Aria pointer events", () => {
    const page = makePage();
    const node = {
      ...makeNode(page),
      isRoot: false,
      isDraggable: true,
    };

    render(
      <PageTreeItemContent
        node={node}
        state={{
          isSelected: false,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Drag Home" }).style.pointerEvents,
    ).not.toBe("auto");
  });

  it("Components system page hides delete and drag actions", () => {
    const page = {
      ...makePage(),
      id: "page-components",
      title: "Components",
      slug: "/__components",
    };
    const node = {
      ...makeNode(page),
      isRoot: false,
      isSystemPage: true,
      isDraggable: false,
    };

    render(
      <PageTreeItemContent
        node={node}
        state={{
          isSelected: false,
          isExpanded: false,
          isDisabled: false,
          isFocusVisible: false,
        }}
        onDelete={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Delete Components" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Drag Components" }),
    ).toBeNull();
  });
});
