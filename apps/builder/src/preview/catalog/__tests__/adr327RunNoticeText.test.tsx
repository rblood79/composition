/**
 * ADR-327 Phase 6 (G6) — the run screen's Chart notice (사용자 결정 2 — rows short of the query's
 * whole) is said in the viewer's language: the shared component strings (`componentStrings.ts`),
 * en · ko, through RAC's ambient locale (Publish = the visitor's, Preview = the author's).
 */
import { render } from "@testing-library/react";
import { I18nProvider } from "react-aria-components";
import { describe, expect, it } from "vitest";
import { Chart } from "../../../../../../packages/shared/src/components/Chart.components";

const NOTICES = {
  refused: ["Too many rows to chart", "행이 너무 많아 그릴 수 없습니다"],
  failed: ["Could not load every row", "모든 행을 불러오지 못했습니다"],
  loading: ["Loading every row…", "모든 행을 불러오는 중…"],
  incomplete: [
    "May show part of the data",
    "데이터의 일부만 표시될 수 있습니다",
  ],
} as const;

describe("ADR-327 Phase 6 — the run screen's Chart notice text", () => {
  for (const [notice, [en, ko]] of Object.entries(NOTICES))
    it(`${notice}: en · ko`, () => {
      for (const [locale, text] of [
        ["en-US", en],
        ["ko-KR", ko],
      ] as const) {
        const view = render(
          <I18nProvider locale={locale}>
            <Chart
              chartType="bar"
              data={[{ category: "a", value: 1 }]}
              dataNotice={notice as keyof typeof NOTICES}
              style={{ width: 300, height: 200 }}
            />
          </I18nProvider>,
        );
        const status = view.container.querySelector(".react-aria-ChartNotice");
        expect(status?.getAttribute("role")).toBe("status");
        expect(status?.textContent).toBe(text);
        view.unmount();
      }
    });
});
