import { describe, expect, it } from "vitest";
// @ts-expect-error — 생성 스크립트의 이름 고르기 (타입 선언 없는 .mjs) 를 그대로 다시 돌린다.
import { scanCoreIconNames } from "../../../scripts/coreIconNames.mjs";
import { LUCIDE_CORE_ICON_DATA } from "../lucideCoreIconData.generated";
import { LUCIDE_ALIASES, LUCIDE_ICON_DATA } from "../lucideIconData.generated";

const isIconName = (name: string) =>
  Object.hasOwn(LUCIDE_ICON_DATA, name) || Object.hasOwn(LUCIDE_ALIASES, name);

describe("Lucide 기본 묶음 (Publish 가 처음부터 싣는 아이콘)", () => {
  it("소스에 literal 로 적힌 아이콘 이름과 같다 — 다르면 `pnpm -F @composition/rendering generate:icons`", () => {
    // 빠진 이름은 그 화면에서 전체 (gzip 98 kB) 를 내려받게 한다. 그려지긴 하므로 이 대조가 유일한 신호다.
    expect(Object.keys(LUCIDE_CORE_ICON_DATA)).toEqual(
      scanCoreIconNames(isIconName),
    );
  });

  it("데이터는 전체의 것 그대로다 (alias 는 원래 이름의 데이터)", () => {
    for (const [name, data] of Object.entries(LUCIDE_CORE_ICON_DATA))
      expect(data, name).toEqual(
        LUCIDE_ICON_DATA[name] ?? LUCIDE_ICON_DATA[LUCIDE_ALIASES[name]],
      );
  });

  it("원본 template · runtime 이 고정으로 그리는 아이콘이 들어 있다", () => {
    for (const name of [
      "chevron-down",
      "check",
      "x",
      "triangle-alert",
      "circle-question-mark",
      "eye-off",
      "arrow-up",
      "external-link",
    ])
      expect(LUCIDE_CORE_ICON_DATA[name], name).toBeDefined();
  });
});
