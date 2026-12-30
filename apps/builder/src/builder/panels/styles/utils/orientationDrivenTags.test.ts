import { describe, expect, it } from "vitest";
import {
  ORIENTATION_DRIVEN_TAGS,
  LABEL_POSITION_DRIVEN_TAGS,
  isOrientationDerivedTag,
  resolveDirectionDrivenProp,
  isDirectionDrivenTag,
  flexDirectionToDrivenValue,
  drivenValueToFlexDirection,
  resolveDrivenFlexDirection,
} from "./orientationDrivenTags";

describe("orientationDrivenTags", () => {
  describe("대상 집합", () => {
    // (2026-10-09: + IllustratedMessage — S2 `orientation` places its picture beside or above the
    //   text; the Direction toggle writes it.)
    // (ADR-258 Phase 2: + ColorSlider — its rule's `orientation` blocks lay the track out across or
    //   along; the Direction toggle writes the S2 `orientation`.)
    // (2026-11-05 `8586c64bd` + ActionButtonGroup · 2026-11-07 `8ac17dc12` + SegmentedControl ·
    //   SelectBoxGroup — S2 `orientation` 을 받는 새 컴포넌트, rule 의 `orientation` 블록에서 유도.)
    // (2026-11-23: Tabs · TabList · Tab 은 식에 걸리지만 뺀다 — Tabs 의 vertical = row, 둘은 Tabs 상속.)
    // (ADR-321: + StepList — its `orientation` is its direction: vertical = a column of steps.)
    it("ORIENTATION_DRIVEN_TAGS = ActionButtonGroup / ColorSlider / IllustratedMessage / SegmentedControl / SelectBoxGroup / StepList / ToggleButtonGroup / Toolbar (소문자 정규화)", () => {
      expect([...ORIENTATION_DRIVEN_TAGS].sort()).toEqual([
        "actionbuttongroup",
        "colorslider",
        "illustratedmessage",
        "resizablepanelgroup",
        "segmentedcontrol",
        "selectboxgroup",
        "steplist",
        "timeline",
        "togglebuttongroup",
        "toolbar",
      ]);
    });

    // (2026-11-07 `8ac17dc12`: + LabeledValue · RangeSlider — S2 `labelPosition`.)
    it("LABEL_POSITION_DRIVEN_TAGS = RadioGroup / CheckboxGroup / field 8종 / TagGroup / ComboBox·Select·DateRangePicker / Meter·ProgressBar·Slider·RangeSlider / LabeledValue", () => {
      expect([...LABEL_POSITION_DRIVEN_TAGS].sort()).toEqual([
        // (ADR-322: Cascader — Select's field layout.)
        "cascader",
        "checkboxgroup",
        "colorfield",
        "combobox",
        "datefield",
        "datepicker",
        "daterangepicker",
        "labeledvalue",
        "meter",
        "numberfield",
        "progressbar",
        "radiogroup",
        "rangeslider",
        "searchfield",
        "select",
        "slider",
        "taggroup",
        "textarea",
        "textfield",
        "timefield",
        // (S2 체크리스트 §4.1 TokenField Phase 2 — S2 TextArea's label layout, 2026-11-23)
        "tokenfield",
      ]);
    });

    it("ButtonGroup 은 어느 집합에도 없다 (SSOT 정반대 — 새 drift 방지)", () => {
      expect(ORIENTATION_DRIVEN_TAGS.has("buttongroup")).toBe(false);
      expect(LABEL_POSITION_DRIVEN_TAGS.has("buttongroup")).toBe(false);
    });

    it("ComboBox / Select / DateRangePicker 포함 (binding accepts 추가됨, catalog side variant 는 structure 경유로 이미 존재)", () => {
      expect(LABEL_POSITION_DRIVEN_TAGS.has("combobox")).toBe(true);
      expect(LABEL_POSITION_DRIVEN_TAGS.has("select")).toBe(true);
      expect(LABEL_POSITION_DRIVEN_TAGS.has("daterangepicker")).toBe(true);
    });

    it("Form 은 미포함 (labelPosition 은 자식 상속 hint — 그룹 root derive 아님)", () => {
      expect(LABEL_POSITION_DRIVEN_TAGS.has("form")).toBe(false);
    });
  });

  describe("resolveDirectionDrivenProp — PascalCase 입력 정규화", () => {
    it("orientation-driven → 'orientation'", () => {
      expect(resolveDirectionDrivenProp("ToggleButtonGroup")).toBe(
        "orientation",
      );
      expect(resolveDirectionDrivenProp("Toolbar")).toBe("orientation");
    });

    it("labelPosition-driven (group) → 'labelPosition'", () => {
      expect(resolveDirectionDrivenProp("RadioGroup")).toBe("labelPosition");
      expect(resolveDirectionDrivenProp("CheckboxGroup")).toBe("labelPosition");
    });

    it("labelPosition-driven (field 8종) → 'labelPosition'", () => {
      for (const t of [
        "TextField",
        "TextArea",
        "NumberField",
        "SearchField",
        "ColorField",
        "DateField",
        "TimeField",
        "DatePicker",
      ]) {
        expect(resolveDirectionDrivenProp(t)).toBe("labelPosition");
      }
    });

    it("labelPosition-driven (TagGroup) → 'labelPosition'", () => {
      expect(resolveDirectionDrivenProp("TagGroup")).toBe("labelPosition");
    });

    it("labelPosition-driven (ComboBox/Select/DateRangePicker) → 'labelPosition'", () => {
      expect(resolveDirectionDrivenProp("ComboBox")).toBe("labelPosition");
      expect(resolveDirectionDrivenProp("Select")).toBe("labelPosition");
      expect(resolveDirectionDrivenProp("DateRangePicker")).toBe(
        "labelPosition",
      );
    });

    it("소문자 표기도 인식한다", () => {
      expect(resolveDirectionDrivenProp("radiogroup")).toBe("labelPosition");
      expect(resolveDirectionDrivenProp("textfield")).toBe("labelPosition");
      expect(resolveDirectionDrivenProp("select")).toBe("labelPosition");
    });

    it("비대상 / undefined → undefined (일반 style 경로)", () => {
      expect(resolveDirectionDrivenProp("ButtonGroup")).toBeUndefined();
      expect(resolveDirectionDrivenProp("Form")).toBeUndefined();
      expect(resolveDirectionDrivenProp("frame")).toBeUndefined();
      expect(resolveDirectionDrivenProp(undefined)).toBeUndefined();
    });
  });

  describe("isDirectionDrivenTag — block disable 대상", () => {
    it("두 집합 모두 true (orientation + labelPosition)", () => {
      expect(isDirectionDrivenTag("ToggleButtonGroup")).toBe(true);
      expect(isDirectionDrivenTag("Toolbar")).toBe(true);
      expect(isDirectionDrivenTag("RadioGroup")).toBe(true);
      expect(isDirectionDrivenTag("CheckboxGroup")).toBe(true);
    });

    it("field 8종 + TagGroup + ComboBox/Select/DateRangePicker 도 true (block disable 대상)", () => {
      for (const t of [
        "TextField",
        "TextArea",
        "NumberField",
        "SearchField",
        "ColorField",
        "DateField",
        "TimeField",
        "DatePicker",
        "TagGroup",
        "ComboBox",
        "Select",
        "DateRangePicker",
      ]) {
        expect(isDirectionDrivenTag(t)).toBe(true);
      }
    });

    it("비대상은 false", () => {
      expect(isDirectionDrivenTag("ButtonGroup")).toBe(false);
      expect(isDirectionDrivenTag("Form")).toBe(false);
      expect(isDirectionDrivenTag("frame")).toBe(false);
      expect(isDirectionDrivenTag(undefined)).toBe(false);
    });
  });

  describe("flexDirectionToDrivenValue — prop 별 매핑", () => {
    it("orientation: column→vertical / row→horizontal", () => {
      expect(flexDirectionToDrivenValue("orientation", "column")).toBe(
        "vertical",
      );
      expect(flexDirectionToDrivenValue("orientation", "row")).toBe(
        "horizontal",
      );
    });

    it("labelPosition: column→top / row→side", () => {
      expect(flexDirectionToDrivenValue("labelPosition", "column")).toBe("top");
      expect(flexDirectionToDrivenValue("labelPosition", "row")).toBe("side");
    });

    it("block → row 쪽 흡수 (orientation=horizontal, labelPosition=side)", () => {
      expect(flexDirectionToDrivenValue("orientation", "block")).toBe(
        "horizontal",
      );
      expect(flexDirectionToDrivenValue("labelPosition", "block")).toBe("side");
    });
  });

  describe("drivenValueToFlexDirection — 역방향 (패널 표시 SSOT read)", () => {
    it("orientation: vertical→column / horizontal→row", () => {
      expect(drivenValueToFlexDirection("orientation", "vertical")).toBe(
        "column",
      );
      expect(drivenValueToFlexDirection("orientation", "horizontal")).toBe(
        "row",
      );
    });

    it("labelPosition: top→column / side→row", () => {
      expect(drivenValueToFlexDirection("labelPosition", "top")).toBe("column");
      expect(drivenValueToFlexDirection("labelPosition", "side")).toBe("row");
    });

    it("labelPosition 미설정(default top)→column", () => {
      expect(drivenValueToFlexDirection("labelPosition", undefined)).toBe(
        "column",
      );
    });

    it("orientation 미설정→row (default horizontal)", () => {
      expect(drivenValueToFlexDirection("orientation", undefined)).toBe("row");
    });
  });

  describe("resolveDrivenFlexDirection — 패널 표시: stale inline 무시하고 SSOT 우선", () => {
    it("RadioGroup labelPosition:top → column (inline row 가 있어도 무시)", () => {
      expect(
        resolveDrivenFlexDirection("RadioGroup", {
          labelPosition: "top",
          style: { flexDirection: "row" },
        }),
      ).toBe("column");
    });

    it("RadioGroup labelPosition:side → row", () => {
      expect(
        resolveDrivenFlexDirection("RadioGroup", { labelPosition: "side" }),
      ).toBe("row");
    });

    it("ToggleButtonGroup orientation:vertical → column", () => {
      expect(
        resolveDrivenFlexDirection("ToggleButtonGroup", {
          orientation: "vertical",
        }),
      ).toBe("column");
    });

    it("TextField labelPosition:side → row (inline column 무시)", () => {
      expect(
        resolveDrivenFlexDirection("TextField", {
          labelPosition: "side",
          style: { flexDirection: "column" },
        }),
      ).toBe("row");
    });

    it("TextField labelPosition 미설정(default top) → column", () => {
      expect(resolveDrivenFlexDirection("TextField", {})).toBe("column");
    });

    it("TagGroup labelPosition:side → row", () => {
      expect(
        resolveDrivenFlexDirection("TagGroup", { labelPosition: "side" }),
      ).toBe("row");
    });

    it("Select labelPosition:side → row / 미설정 → column", () => {
      expect(
        resolveDrivenFlexDirection("Select", { labelPosition: "side" }),
      ).toBe("row");
      expect(resolveDrivenFlexDirection("Select", {})).toBe("column");
    });

    it("ComboBox labelPosition:side → row", () => {
      expect(
        resolveDrivenFlexDirection("ComboBox", { labelPosition: "side" }),
      ).toBe("row");
    });

    it("비대상(ButtonGroup/Form/frame)은 undefined (일반 inline 경로 fallback)", () => {
      expect(
        resolveDrivenFlexDirection("ButtonGroup", {
          style: { flexDirection: "row" },
        }),
      ).toBeUndefined();
      expect(
        resolveDrivenFlexDirection("Form", { labelPosition: "side" }),
      ).toBeUndefined();
      expect(resolveDrivenFlexDirection("frame", {})).toBeUndefined();
    });
  });

  it("방향이 orientation 의 파생값인 타입은 그 prop 만 읽는다 — 없으면 binding 기본값", () => {
    for (const type of ["ResizablePanelGroup", "StepList", "Timeline"])
      expect(isOrientationDerivedTag(type)).toBe(true);
    expect(isOrientationDerivedTag("ToggleButtonGroup")).toBe(false);
    expect(resolveDrivenFlexDirection("Timeline", {})).toBe("column");
    expect(resolveDrivenFlexDirection("ResizablePanelGroup", {})).toBe("row");
    expect(
      resolveDrivenFlexDirection("ResizablePanelGroup", {
        orientation: "vertical",
      }),
    ).toBe("column");
  });
});
