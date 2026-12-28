// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { I18nProvider } from "../../../i18n";
import { PropertyInput } from "../property/PropertyInput";
import { PropertySelect } from "../property/PropertySelect";
import { PropertySwitch } from "../property/PropertySwitch";
import { PanelHeader } from "./PanelHeader";
import { Section } from "./Section";

afterEach(cleanup);

/**
 * 2026-12-28: 표 이름을 「Time」 으로 지으면 편집기 제목이 「시간」 이었다 — 제목 · 라벨을 번역 표에 자동으로
 * 거치는 자리에 사용자가 지은 이름이 들어왔다. 번역 표에 단어가 늘 때마다 넓어지는 문제다.
 */
it("사용자가 지은 이름은 번역 표에 있는 단어여도 그대로 보인다", async () => {
  render(
    <I18nProvider initialLocale="ko-KR">
      <PanelHeader title="Time" onTitleCommit={() => {}} />
      <Section title="List" translateTitle={false}>
        <PropertyInput
          label="Small"
          translateLabel={false}
          value=""
          onChange={() => {}}
        />
        <PropertySwitch
          label="Badge"
          translateLabel={false}
          isSelected={false}
          onChange={() => {}}
        />
        <PropertySelect
          label="Avatar"
          translateLabel={false}
          value=""
          options={[]}
          onChange={() => {}}
        />
        <PropertyInput label="Large" value="" onChange={() => {}} />
      </Section>
    </I18nProvider>,
  );
  // (번역 표를 실은 뒤에 잰다 — 빌더 라벨은 번역된다.)
  expect(await screen.findByText("크게")).toBeTruthy();
  for (const name of ["Time", "List", "Small", "Badge", "Avatar"])
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
});
