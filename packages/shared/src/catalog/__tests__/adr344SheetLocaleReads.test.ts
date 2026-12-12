import { describe, expect, it, vi } from "vitest";
import type { CatalogConsumerNode } from "../runtime/compositionRoot";
import { catalogSheetPartLayout } from "../runtime/sheetLayout";

function record(
  type: string,
  parentId = "root",
  props: CatalogConsumerNode["props"] = {},
): CatalogConsumerNode {
  return {
    id: type,
    sourceId: type,
    definitionId: type,
    ruleId: type,
    parentId,
    children: [],
    props,
    visual: {},
    layout: {},
    sizing: {},
    instancePath: [],
  } as unknown as CatalogConsumerNode;
}
function fixture(position: string = "start") {
  const overlay = {
    ...record("SheetOverlay", "trigger", { position }),
    derivedProps: { _sheetViewport: true },
  };
  const sheet = record("Sheet", overlay.id);
  const backdrop = record("SheetBackdrop", overlay.id);
  const content = record("SheetContent", sheet.id);
  const all = new Map(
    [overlay, sheet, backdrop, content].map((node) => [node.id, node]),
  );
  return {
    overlay,
    sheet,
    backdrop,
    content,
    get: (id: string) => all.get(id),
    typeOf: (node: CatalogConsumerNode) => node.ruleId!,
  };
}

describe("ADR-344 Sheet의 필요한 locale만 읽기", () => {
  it("Text/Frame와 viewport가 아닌 Sheet·hidden node는 locale를 읽지 않는다", () => {
    const f = fixture();
    const locale = vi.fn(() => "ar-AE");
    for (const type of [
      "Text",
      "frame",
      "Group",
      "SheetOverlay",
      "Sheet",
      "SheetBackdrop",
      "SheetContent",
    ])
      expect(
        catalogSheetPartLayout(record(type), f.get, f.typeOf, locale),
      ).toBeUndefined();
    expect(
      catalogSheetPartLayout(
        { ...f.overlay, hidden: true },
        f.get,
        f.typeOf,
        locale,
      ),
    ).toBeUndefined();
    expect(locale).not.toHaveBeenCalled();
  });

  it.each([
    ["en-US", "start", "flex-start"],
    ["en-US", "end", "flex-end"],
    ["ar-AE", "start", "flex-end"],
    ["ar-AE", "end", "flex-start"],
    ["he-IL", "start", "flex-end"],
    ["ja-JP", "start", "flex-start"],
  ])(
    "%s %s는 원래 string API와 동일하고 현재 locale를 한 번 읽는다",
    (lang, position, align) => {
      const f = fixture(position),
        locale = vi.fn(() => lang);
      const original = catalogSheetPartLayout(f.overlay, f.get, f.typeOf, lang);
      const lazy = catalogSheetPartLayout(f.overlay, f.get, f.typeOf, locale);
      expect(lazy).toEqual(original);
      expect(lazy).toMatchObject({
        position: "fixed",
        width: "100vw",
        height: "100vh",
        alignItems: align,
        justifyContent: "center",
      });
      expect(locale).toHaveBeenCalledTimes(1);
    },
  );

  it("같은 callback도 다음 호출의 locale 변경과 en-US fallback을 현재 값으로 읽는다", () => {
    const f = fixture();
    let lang: string | undefined;
    const locale = vi.fn(() => lang ?? "en-US");
    expect(
      catalogSheetPartLayout(f.overlay, f.get, f.typeOf, locale)?.alignItems,
    ).toBe("flex-start");
    lang = "ar-AE";
    expect(
      catalogSheetPartLayout(f.overlay, f.get, f.typeOf, locale)?.alignItems,
    ).toBe("flex-end");
    lang = undefined;
    expect(
      catalogSheetPartLayout(f.overlay, f.get, f.typeOf, locale)?.alignItems,
    ).toBe("flex-start");
    expect(locale).toHaveBeenCalledTimes(3);
  });

  it.each(["top", "bottom", "left", "right", ""])(
    "물리 위치 %s의 string/lazy 값도 동일하다",
    (position) => {
      const f = fixture(position);
      expect(
        catalogSheetPartLayout(f.overlay, f.get, f.typeOf, () => "ar-AE"),
      ).toEqual(catalogSheetPartLayout(f.overlay, f.get, f.typeOf, "ar-AE"));
    },
  );

  it("Sheet/Backdrop/Content의 viewport 기본 layout은 locale에 의존하지 않는다", () => {
    const f = fixture(),
      locale = vi.fn(() => "ar-AE");
    expect(catalogSheetPartLayout(f.sheet, f.get, f.typeOf, locale)).toEqual({
      flexShrink: 0,
    });
    expect(catalogSheetPartLayout(f.backdrop, f.get, f.typeOf, locale)).toEqual(
      {
        position: "absolute",
        insetLeft: "0px",
        insetTop: "0px",
        insetRight: "0px",
        insetBottom: "0px",
      },
    );
    expect(catalogSheetPartLayout(f.content, f.get, f.typeOf, locale)).toEqual({
      width: "100%",
      height: "100%",
    });
    expect(locale).not.toHaveBeenCalled();
  });
});
