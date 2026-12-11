import { resolveTestEditContract as resolveEditContract } from "../../../catalogRuntime/__tests__/support/editContractFixture";
/**
 * 필드 → 에디터 매핑 정적 가드 — catalog 전수 (`componentCatalog` × `resolveEditContract`) 에 대해
 * 사용자 판정 (2026-09-15) 대로 컨트롤이 정해지는지. 스위치 0 · 같은 키 = 같은 컨트롤.
 */
import { describe, expect, it } from "vitest";
import { componentCatalog, type ResolvedField } from "@composition/shared";

import {
  resolveFieldEditor,
  SIZE_MAX_STEPS,
  sizeSegOptions,
} from "./fieldEditor";

function allSemanticFields(
  includeHidden = false,
): Array<{ type: string; field: ResolvedField }> {
  const out: Array<{ type: string; field: ResolvedField }> = [];
  for (const entry of componentCatalog) {
    // ADR-228: 동명 reusable entry (Button · Badge …) 는 primitive 와 같은 accepts 를 같은 type
    //   으로 다시 세게 한다 — type 당 한 번 (primitive 쪽) 만.
    if (entry.kind !== "primitive") continue;
    const props = {};
    const contract = resolveEditContract(
      { id: "x", type: entry.type, props } as never,
      null,
    );
    for (const field of contract.fields) {
      if (field.origin === "semantic" && (includeHidden || !field.editorHidden))
        out.push({ type: entry.type, field });
    }
  }
  return out;
}

const fields = allSemanticFields();
// (The mapping is the contract's, shown or not — 2026-11-11 hid the developer attributes
// (`autoCorrect` · `inputMode` · `encType` …) whose contracts are still the On/Off · long-list cases.)
const contractFields = allSemanticFields(true);
const byKey = (key: string) => fields.filter((f) => f.field.key === key);
const editorOf = (type: string, key: string) => {
  const hit = contractFields.find(
    (f) => f.type === type && f.field.key === key,
  );
  if (!hit) throw new Error(`${type}.${key} 없음`);
  return resolveFieldEditor(hit.field);
};

describe("fieldEditor — 사용자 판정 매핑", () => {
  it("boolean 은 전부 칩 (스위치 0)", () => {
    for (const { field } of fields) {
      if (field.kind !== "boolean") continue;
      expect(resolveFieldEditor(field).type).toBe("chip");
    }
  });

  it("칩 그룹·라벨 — show*/fill* 접두 제거, hideTimeZone 은 Show 그룹 긍정형", () => {
    expect(editorOf("Chart", "showAxis")).toMatchObject({
      type: "chip",
      group: "Show",
      label: "Axis",
    });
    expect(editorOf("Chart", "fillArea")).toMatchObject({
      type: "chip",
      group: "Fill",
    });
    expect(editorOf("DateField", "hideTimeZone")).toMatchObject({
      type: "chip",
      group: "Show",
      label: "Time zone",
      negate: true,
    });
    expect(editorOf("TextField", "isDisabled")).toMatchObject({
      type: "chip",
      group: "Options",
      label: "Disabled",
    });
    // ADR-317 — 「Fill」 접두는 fill* key 만: Table 「Fill handle」 (allowsFilling) 은 fill 스타일이 아니다.
    expect(editorOf("Table", "allowsFilling")).toMatchObject({
      type: "chip",
      group: "Options",
      label: "Fill handle",
    });
  });

  it("On/Off enum (autoCorrect · spellCheck) 은 칩", () => {
    expect(editorOf("TextField", "autoCorrect")).toMatchObject({
      type: "chip",
      onValue: "on",
      offValue: "off",
    });
    expect(editorOf("TextArea", "spellCheck")).toMatchObject({ type: "chip" });
  });

  it("방향·정렬·모양은 아이콘 seg, placement 는 9-위치 피커, staticColor 는 스와치 seg", () => {
    for (const key of [
      "orientation",
      "labelAlign",
      "legendPosition",
      "stackType",
      "curve",
      "gridType",
    ]) {
      for (const { field } of byKey(key)) {
        const editor = resolveFieldEditor(field);
        expect(editor.type, key).toBe("seg");
        expect(editor.type === "seg" && editor.icons != null, key).toBe(true);
      }
    }
    // labelPosition (Top · Side) 은 글자 seg — 아이콘은 가독성이 떨어진다 (2026-09-16 사용자 판정)
    for (const { field } of byKey("labelPosition")) {
      expect(resolveFieldEditor(field)).toMatchObject({
        type: "seg",
        span: "half",
      });
      expect(resolveFieldEditor(field)).not.toHaveProperty("icons");
    }
    expect(editorOf("Popover", "placement").type).toBe("placement");
    expect(editorOf("Button", "staticColor").type).toBe("swatch-seg");
  });

  it("배타 2~4 짧은 값은 텍스트 seg — selectionMode · necessityIndicator · density · fillStyle · Button type", () => {
    expect(editorOf("ListBox", "selectionMode")).toMatchObject({
      type: "seg",
      span: "wide",
    });
    // 필수 표시는 아이콘 seg (별표 · 글자) — 2026-12-12 시안
    expect(editorOf("TextField", "necessityIndicator")).toMatchObject({
      type: "seg",
      span: "half",
    });
    expect(editorOf("TextField", "necessityIndicator")).toHaveProperty("icons");
    expect(editorOf("ToggleButtonGroup", "density")).toMatchObject({
      type: "seg",
    });
    expect(editorOf("Button", "fillStyle")).toMatchObject({ type: "seg" });
    expect(editorOf("Button", "type")).toMatchObject({
      type: "seg",
      span: "wide",
    });
    expect(editorOf("DateField", "hourCycle")).toMatchObject({
      type: "seg",
      span: "half",
    });
  });

  it("size 는 seg — 2~3 반폭 · 4~5 전폭, 옵션은 5단까지", () => {
    expect(editorOf("Nav", "size")).toMatchObject({
      type: "seg",
      span: "half",
    }); // S M L (Toolbar 는 2026-11-14 부터 S2 action group 5 단)
    expect(editorOf("Button", "size")).toMatchObject({
      type: "seg",
      span: "wide",
    }); // XS~XL
    expect(editorOf("TextField", "size")).toMatchObject({
      type: "seg",
      span: "wide",
    }); // S~XL
    // (A seven-step size list — the Text · Heading rule's XS ~ XXXL; their Size editors are hidden
    //  since 2026-11-24, S2 `Text` · `Heading` have no `size`, so the list is built here.)
    const text = {
      options: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"].map((step) => ({
        value: step,
        label: step,
      })),
    };
    expect(sizeSegOptions(text.options ?? []).map((o) => o.label)).toEqual([
      "XS",
      "S",
      "M",
      "L",
      "XL",
    ]);
    expect(SIZE_MAX_STEPS).toBe(5);
  });

  it("variant — 이진은 seg, 의미색 ≤4 는 seg+점, 5+ 는 셀렉트+점, 그 밖 5+ 는 셀렉트", () => {
    expect(editorOf("Link", "variant")).toMatchObject({ type: "seg" }); // Primary/Secondary
    expect(editorOf("Meter", "variant")).toMatchObject({
      type: "seg",
      span: "wide",
      swatch: true,
    }); // 4 의미색
    expect(editorOf("Button", "variant")).toMatchObject({
      type: "select",
      swatch: true,
    }); // 6
    // (그 밖 5+ — 예였던 Separator 7 비색은 2026-10-12 variant 축 삭제로 없어졌다.)
  });

  // 2026-09-16 「A 팝오버 grid」 — 색 이름이 절반 이상인 variant 만 격자. 의미 variant 는 목록.
  it("variant — 색 이름 ≥ 절반 (Badge 25 · StatusLight 19) 만 격자 셀렉트, 나머지는 grid 없음", () => {
    expect(editorOf("Badge", "variant")).toMatchObject({
      type: "select",
      swatch: true,
      grid: true,
    });
    expect(editorOf("StatusLight", "variant")).toMatchObject({
      type: "select",
      grid: true,
    });
    const gridTypes = byKey("variant")
      .filter((f) => {
        const e = resolveFieldEditor(f.field);
        return e.type === "select" && e.grid === true;
      })
      .map((f) => f.type)
      .sort();
    expect(gridTypes).toEqual(["Badge", "StatusLight"]);
  });

  it("5+ · 긴 라벨 · 도메인 enum 은 셀렉트 유지", () => {
    for (const [type, key] of [
      ["TextField", "inputMode"],
      ["TextField", "enterKeyHint"],
      ["TextField", "type"],
      ["ColorField", "channel"],
      ["Chart", "animationEasing"],
      ["Link", "target"],
      ["Form", "encType"],
    ] as const) {
      expect(editorOf(type, key).type, `${type}.${key}`).toBe("select");
    }
  });

  it("number — 상한 있는 키는 슬라이더, 나머지는 스텝퍼", () => {
    expect(editorOf("Icon", "strokeWidth")).toMatchObject({
      type: "slider",
      min: 0.5,
      max: 4,
    });
    expect(editorOf("Chart", "innerRadius")).toMatchObject({
      type: "slider",
      max: 100,
      unit: "%",
    });
    expect(editorOf("Chart", "endAngle")).toMatchObject({
      type: "slider",
      max: 360,
    });
    expect(editorOf("TextField", "maxLength").type).toBe("stepper");
    // px 길이는 단위를 단 숫자 칸 (2026-12-12 시안)
    expect(editorOf("Popover", "offset")).toMatchObject({
      type: "number",
      suffix: "px",
    });
    // RAC `weeksInMonth` 는 기본값이 없다 (없음 = locale 의 그 달 주 수) — 슬라이더는 빈 값을
    //   그리지 못해 min 1 을 값처럼 보였다. 빈 칸이 되는 스텝퍼.
    expect(editorOf("Calendar", "weeksInMonth").type).toBe("stepper");
    expect(editorOf("RangeCalendar", "weeksInMonth").type).toBe("stepper");
    expect(editorOf("Slider", "minValue").type).toBe("stepper");
    // value 는 형제 min/max 에 묶인 슬라이더 (Slider · Meter · ProgressBar · ProgressCircle)
    expect(editorOf("Slider", "value")).toMatchObject({
      type: "slider-bound",
      minKey: "minValue",
      maxKey: "maxValue",
    });
    expect(editorOf("Meter", "value").type).toBe("slider-bound");
  });

  // 사용자 결정 2026-12-12 「속성 재분류 시안」 조작 방식 변경.
  it("일정 달력의 수는 입력칸 · Badge 값은 숫자 칸 · 동시 업로드는 1·2·3 · 채움 시작점은 슬라이더", () => {
    for (const key of [
      "daysInView",
      "dayStartHour",
      "dayEndHour",
      "slotDuration",
      "snapDuration",
    ])
      expect(editorOf("EventCalendar", key)).toMatchObject({ type: "number" });
    expect(editorOf("Badge", "value")).toMatchObject({ type: "number" });
    expect(editorOf("FileUpload", "parallelUploads")).toMatchObject({
      type: "seg",
      numbers: [1, 2, 3],
    });
    expect(editorOf("Slider", "fillOffset").type).toBe("slider-bound");
  });

  it("방향 · 선택 날짜 위치 · 위치 · 격자선 · 모서리 · 밀도 · 오버플로는 아이콘 seg", () => {
    for (const [type, key] of [
      ["Select", "direction"],
      ["Calendar", "selectionAlignment"],
      ["Timeline", "position"],
      ["Gantt", "timelineLines"],
      ["ColorSwatch", "rounding"],
      ["Table", "density"],
      ["Table", "overflowMode"],
    ] as const) {
      const editor = editorOf(type, key);
      expect(editor.type, `${type}.${key}`).toBe("seg");
      expect(editor.type === "seg" && editor.icons != null).toBe(true);
    }
    // 격자선은 눌린 단추를 다시 눌러 끈다 (없음 단추 없음)
    expect(editorOf("Gantt", "timelineLines")).toMatchObject({
      offValue: "none",
    });
    // 6방향 MenuTrigger 는 아이콘이 없는 값이 있어 글자 그대로
    expect(editorOf("MenuTrigger", "direction")).not.toHaveProperty("icons");
  });

  it("같은 키는 어느 컴포넌트에서든 같은 컨트롤 종류", () => {
    const seen = new Map<string, string>();
    for (const { type, field } of fields) {
      // 옵션 집합이 다르면 다른 필드 (Button.type 3 ↔ Input.type 7) — 키 + 옵션 서명으로 본다
      //   kind 가 다르면 (RadioGroup.value enum ↔ Slider.value number) 다른 필드
      // Badge 의 값은 개수 (min 1 · 형제 범위 없음) — 숫자 칸 (2026-12-12 시안)
      if (type === "Badge" && field.key === "value") continue;
      const sig = `${field.kind}:${field.key}|${(field.options ?? []).map((o) => o.value).join(",")}`;
      const editor = resolveFieldEditor(field);
      const prev = seen.get(sig);
      if (prev && prev !== editor.type) {
        throw new Error(`${sig}: ${prev} vs ${editor.type} (${type})`);
      }
      seen.set(sig, editor.type);
    }
  });
});
