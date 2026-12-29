import { describe, expect, it } from "vitest";

import {
  canNest,
  collectSubtreeNestingViolations,
  findClosestNestableAncestorIndex,
  resolveNestingViolation,
} from "../nestingRules";

describe("nestingRules — 층 1 Pen 구조", () => {
  it("Text · Icon 은 자식을 가질 수 없다 (toPencilType 이 text/icon_font 로 낸다)", () => {
    expect(
      resolveNestingViolation({ parentType: "Text", childType: "Button" }),
    ).toMatchObject({ layer: "pen-structure", parentType: "Text" });
    expect(
      resolveNestingViolation({ parentType: "Icon", childType: "Text" }),
    ).toMatchObject({ layer: "pen-structure", parentType: "Icon" });
  });

  it("frame · group · body 는 무엇이든 담는다 (Pen frame 으로 export)", () => {
    expect(canNest("frame", "Button")).toBe(true);
    expect(canNest("group", "Text")).toBe(true);
    expect(canNest("body", "Card")).toBe(true);
    expect(canNest("Body", "Form")).toBe(true);
  });
});

describe("nestingRules — 층 2 RAC 합성", () => {
  it("컬렉션 컨테이너는 자기 item 만 읽는다", () => {
    expect(
      resolveNestingViolation({ parentType: "ListBox", childType: "Button" }),
    ).toMatchObject({ layer: "rac-composition", parentType: "ListBox" });
    expect(canNest("ListBox", "ListBoxItem")).toBe(true);
    expect(canNest("TabList", "Tab", ["TabList", "Tabs"])).toBe(true);
    expect(
      resolveNestingViolation({
        parentType: "TabList",
        childType: "TabPanel",
        ancestorTypes: ["TabList", "Tabs"],
      }),
    ).toMatchObject({ layer: "rac-composition" });
  });

  it("합성 부품은 소유자 조상이 있어야 한다 — 직계가 아니어도 된다", () => {
    expect(
      resolveNestingViolation({
        parentType: "frame",
        childType: "TabPanel",
        ancestorTypes: ["frame", "body"],
      }),
    ).toMatchObject({ layer: "rac-composition", childType: "TabPanel" });
    expect(
      canNest("TabPanels", "TabPanel", ["TabPanels", "Tabs", "body"]),
    ).toBe(true);
    expect(canNest("frame", "FieldError", ["frame", "TextField"])).toBe(true);
    expect(canNest("frame", "FieldError", ["frame", "body"])).toBe(false);
  });

  it("context 기반 합성 컨테이너는 레이아웃 래퍼를 사이에 둘 수 있다 — strict 컬렉션은 불가", () => {
    expect(canNest("RadioGroup", "frame")).toBe(true);
    expect(canNest("Tabs", "frame")).toBe(true);
    expect(canNest("ListBox", "frame")).toBe(false);
    expect(canNest("TabList", "frame")).toBe(false);
    // 래퍼 안의 부품도 소유자 조상 규칙은 그대로 본다
    expect(canNest("frame", "Radio", ["frame", "RadioGroup"])).toBe(true);
    expect(canNest("frame", "Radio", ["frame", "body"])).toBe(false);
  });

  it("self-compose 컨테이너는 인식하는 sub-part 만 — 자기 자신도 래퍼도 불가 (2026-09-08 재현)", () => {
    // ADR-256 Phase 10: S2 ButtonGroup · AvatarGroup take free content — never their own kind.
    expect(
      resolveNestingViolation({
        parentType: "ButtonGroup",
        childType: "ButtonGroup",
        ancestorTypes: ["ButtonGroup", "body"],
      }),
    ).toMatchObject({ layer: "rac-composition", parentType: "ButtonGroup" });
    expect(
      resolveNestingViolation({
        parentType: "Toast",
        childType: "Toast",
      }),
    ).toMatchObject({ layer: "rac-composition", parentType: "Toast" });
    // ADR-256 Phase 11: a Toast takes free content (its div draws its children in order).
    expect(canNest("Toast", "frame")).toBe(true);
    expect(canNest("TextField", "Label", ["TextField", "body"])).toBe(true);
    expect(canNest("TextField", "FieldError", ["TextField", "body"])).toBe(
      true,
    );
    expect(canNest("ButtonGroup", "Button")).toBe(true);
    expect(canNest("AvatarGroup", "Avatar")).toBe(true);
    expect(canNest("AvatarGroup", "Text")).toBe(true);
    expect(canNest("AvatarGroup", "AvatarGroup", ["AvatarGroup", "body"])).toBe(
      false,
    );
    expect(canNest("Toast", "Toast")).toBe(false);
    // ADR-256 Phase 3: a Checkbox is RAC `CheckboxField` (a `div` — free content, the reference's
    // Description); its pressable `CheckboxButton` is a `<label>` that holds no other control.
    expect(canNest("Checkbox", "Description")).toBe(true);
    expect(
      canNest("CheckboxButton", "Checkbox", ["CheckboxButton", "Checkbox"]),
    ).toBe(false);
    expect(
      canNest("CheckboxButton", "Label", ["CheckboxButton", "Checkbox"]),
    ).toBe(true);
    expect(canNest("Table", "Button")).toBe(false);
    expect(canNest("Row", "Cell", ["Row", "TableBody", "Table"])).toBe(true);
    // TreeItem 은 하위 항목 + 행 내용 TreeItemContent (ADR-256 Phase 5h — 레퍼런스), 내용은 자유
    expect(canNest("TreeItem", "TreeItem", ["TreeItem", "Tree"])).toBe(true);
    expect(canNest("TreeItem", "TreeItemContent", ["TreeItem", "Tree"])).toBe(
      true,
    );
    expect(canNest("TreeItem", "Text", ["TreeItem", "Tree"])).toBe(false);
    expect(canNest("TreeItem", "Button", ["TreeItem", "Tree"])).toBe(false);
    expect(
      canNest("TreeItemContent", "Button", [
        "TreeItemContent",
        "TreeItem",
        "Tree",
      ]),
    ).toBe(true);
  });

  it("ADR-256 Phase 6b — picker 의 control 상자는 RAC Group 이다", () => {
    for (const picker of ["ComboBox", "DatePicker", "DateRangePicker"])
      expect(canNest(picker, "Group", [picker, "body"])).toBe(true);
  });

  it.each([
    ["DatePicker", "Calendar"],
    ["DateRangePicker", "RangeCalendar"],
  ])(
    "ADR-256 Phase 6e — %s 는 노드 트리: Popover > %s 를 받는다",
    (picker, calendar) => {
      expect(canNest(picker, "Popover", [picker, "body"])).toBe(true);
      expect(canNest("Popover", calendar, ["Popover", picker, "body"])).toBe(
        true,
      );
      expect(
        canNest(calendar, "CalendarGrid", [calendar, "Popover", picker]),
      ).toBe(true);
    },
  );

  it.each(["Select", "ComboBox"])(
    "ADR-256 Phase 6c · 6d — %s 는 노드 트리: Popover > ListBox 를 받고, 항목은 ListBox 안에서만",
    (picker) => {
      expect(canNest(picker, "Popover", [picker, "body"])).toBe(true);
      expect(canNest("Popover", "ListBox", ["Popover", picker, "body"])).toBe(
        true,
      );
      expect(
        canNest("ListBox", "ListBoxItem", ["ListBox", "Popover", picker]),
      ).toBe(true);
      // RAC 의 항목은 ListBox 안에서만 collection 이다 — picker 바로 아래 항목은 그리지 않는다.
      expect(canNest(picker, "ListBoxItem", [picker, "body"])).toBe(false);
      expect(canNest("Popover", "ListBoxItem", ["Popover", picker])).toBe(
        false,
      );
    },
  );

  it("DOM void/self-contained 타입은 자식을 가질 수 없다", () => {
    expect(
      resolveNestingViolation({ parentType: "Badge", childType: "Text" }),
    ).toMatchObject({ layer: "html-content", leafParent: true });
    // (Image takes nodes — its error content, S2 `renderError` 2026-11-23.)
    expect(canNest("Image", "Text")).toBe(true);
    expect(canNest("Input", "Text")).toBe(false);
    expect(canNest("Chart", "frame")).toBe(false);
    expect(canNest("Avatar", "Icon")).toBe(false);
    // 열린 컨테이너는 그대로 — Card · Dialog · Disclosure 는 자유 자식
    // Card 루트는 부품 host (2026-11-09): Button 은 Content slot 으로.
    expect(canNest("Card", "Button")).toBe(false);
    expect(canNest("Content", "Button", ["Content", "Card"])).toBe(true);
    expect(canNest("Dialog", "TextField")).toBe(true);
    expect(
      canNest("DisclosureContent", "frame", [
        "DisclosureContent",
        "Disclosure",
      ]),
    ).toBe(true);
  });

  it("위반 결과는 문구용 구조 필드를 싣는다", () => {
    expect(
      resolveNestingViolation({ parentType: "ListBox", childType: "Button" })
        ?.allowedChildren,
    ).toContain("ListBoxItem");
    expect(
      resolveNestingViolation({ parentType: "frame", childType: "TabPanel" })
        ?.owners,
    ).toEqual(["Tabs"]);
  });

  it("ref 조상이 있으면 원본을 모르므로 통과시킨다 (Phase 1 한계)", () => {
    expect(canNest("frame", "TabPanel", ["frame", "ref"])).toBe(true);
    expect(canNest("ref", "Button")).toBe(true);
    expect(canNest("Text", "ref")).toBe(true);
  });
});

describe("nestingRules — 층 3 HTML 의미", () => {
  it("interactive 는 button/a 의 자손이 될 수 없다 — 조상 전체", () => {
    expect(
      resolveNestingViolation({ parentType: "Button", childType: "Button" }),
    ).toMatchObject({ layer: "html-content", parentType: "Button" });
    expect(
      resolveNestingViolation({
        parentType: "frame",
        childType: "Checkbox",
        ancestorTypes: ["frame", "Link", "body"],
      }),
    ).toMatchObject({ layer: "html-content", parentType: "Link" });
    expect(canNest("Button", "Text")).toBe(true);
    expect(canNest("Button", "Icon")).toBe(true);
  });

  it("form 은 form 의 자손이 될 수 없다", () => {
    expect(
      resolveNestingViolation({
        parentType: "frame",
        childType: "Form",
        ancestorTypes: ["frame", "Form"],
      }),
    ).toMatchObject({ layer: "html-content", parentType: "Form" });
    expect(canNest("Form", "TextField")).toBe(true);
  });

  it("phrasing 컨테이너 (p · h · label) 에는 블록을 넣을 수 없다", () => {
    expect(
      resolveNestingViolation({ parentType: "Paragraph", childType: "frame" }),
    ).toMatchObject({ layer: "html-content", parentType: "Paragraph" });
    expect(
      resolveNestingViolation({ parentType: "Heading", childType: "Card" }),
    ).toMatchObject({ layer: "html-content" });
    expect(canNest("Paragraph", "Link")).toBe(true);
    expect(canNest("Label", "Text")).toBe(true);
  });
});

describe("nestingRules — 소비처 헬퍼", () => {
  it("findClosestNestableAncestorIndex 는 가장 가까운 유효 조상을 돌려준다", () => {
    // 사슬 body > frame > Button 의 Button 위에 Button 을 떨어뜨림 → Button 자손 금지 →
    // 한 단계 위 frame (index 1) 은 body 아래라 유효
    expect(
      findClosestNestableAncestorIndex("Button", ["Button", "frame", "body"]),
    ).toBe(1);
    // 사슬 body > Link > frame > Button: frame 도 Link 자손이라 막힘 → body (index 3)
    expect(
      findClosestNestableAncestorIndex("Button", [
        "Button",
        "frame",
        "Link",
        "body",
      ]),
    ).toBe(3);
    // 직계가 유효하면 0
    expect(findClosestNestableAncestorIndex("Button", ["frame", "body"])).toBe(
      0,
    );
    // 어디에도 못 두면 -1
    expect(
      findClosestNestableAncestorIndex("TabPanel", ["frame", "body"]),
    ).toBe(-1);
  });

  it("collectSubtreeNestingViolations 는 트리 안 모든 쌍과 부착점을 같이 본다", () => {
    const tree = {
      type: "Button",
      children: [
        { type: "Text" },
        { type: "Button", children: [{ type: "Text" }] },
      ],
    };
    const violations = collectSubtreeNestingViolations(tree, ["frame", "body"]);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({
      layer: "html-content",
      childType: "Button",
      parentType: "Button",
    });

    // 부착점 자체가 위반이면 루트도 잡힌다
    const attached = collectSubtreeNestingViolations({ type: "Button" }, [
      "Link",
      "body",
    ]);
    expect(attached).toHaveLength(1);
    expect(attached[0]).toMatchObject({ parentType: "Link" });
  });
});

describe("nestingRules — 층 2 (d) field 는 자기 부품만 (2026-11-09)", () => {
  it("TextField 안 TextField · NumberField · Text 는 거부되고 위반은 허용 부품을 든다", () => {
    // (The render tests — adr256FieldNodeTree · adr256ProgressNodeTree — rely on this rule and
    //  assert only what a frame-wrapped child draws.)
    expect(canNest("ProgressBar", "Text")).toBe(false);
    expect(canNest("Slider", "Icon")).toBe(false);
    expect(canNest("TextField", "Slot")).toBe(false);
    for (const child of ["TextField", "NumberField", "Text", "Icon", "Button"])
      expect(
        resolveNestingViolation({ parentType: "TextField", childType: child }),
        child,
      ).toMatchObject({
        layer: "rac-composition",
        parentType: "TextField",
        childType: child,
        allowedChildren: expect.arrayContaining(["Label", "Input", "Group"]),
      });
  });

  it("field 의 부품과 부품 명령의 감싸개는 그대로 선다", () => {
    expect(canNest("TextField", "Label")).toBe(true);
    expect(canNest("TextField", "Input")).toBe(true);
    expect(canNest("TextField", "FieldLabel")).toBe(true);
    expect(canNest("TextField", "Group")).toBe(true);
    expect(canNest("TextField", "frame")).toBe(true);
    expect(canNest("NumberField", "Group")).toBe(true);
    expect(canNest("Select", "Popover")).toBe(true);
    expect(canNest("Select", "Button")).toBe(true);
    // (2026-11-13: S2 SearchField — its glyph sits in its control Group.)
    expect(canNest("SearchField", "Group")).toBe(true);
    expect(canNest("Group", "Icon", ["Group", "SearchField"])).toBe(true);
    expect(canNest("Slider", "SliderTrack")).toBe(true);
    // 부품 아래 (Group · Popover) 는 그 부품의 종류 — Group 은 자유 내용이라 앞 글자 Icon 이 선다.
    expect(canNest("Group", "Icon", ["Group", "TextField"])).toBe(true);
  });

  it("가까운 허용 조상 — 선택한 TextField 를 겨냥한 TextField 는 그 부모로 옮겨진다", () => {
    expect(
      findClosestNestableAncestorIndex("TextField", [
        "TextField",
        "frame",
        "body",
      ]),
    ).toBe(1);
    // Form 은 field 를 받는다 (RAC Form = 자유 내용) — 거기서 멈춘다.
    expect(
      findClosestNestableAncestorIndex("NumberField", ["TextField", "Form"]),
    ).toBe(1);
  });

  it("a collection's item is not an item of another of its kind — a selected item takes no paste of one", () => {
    for (const [item, host] of [
      ["Breadcrumb", "Breadcrumbs"],
      ["ListBoxItem", "ListBox"],
      ["MenuItem", "Menu"],
    ] as const) {
      expect(canNest(item, item, [item, host])).toBe(false);
      expect(canNest("Frame", item, ["Frame", item, host])).toBe(false);
      expect(canNest(host, item, [host])).toBe(true);
    }
    // (Its own collection between them holds it; items of items stay.)
    expect(
      canNest("Timeline", "TimelineItem", [
        "Timeline",
        "TimelineItem",
        "Timeline",
      ]),
    ).toBe(true);
    expect(canNest("TreeItem", "TreeItem", ["TreeItem", "Tree"])).toBe(true);
  });
});
