/**
 * 「기준선 · 주석」 구획 머리줄의 「+」 — 이 차트가 받는 것만 고른다. 더하면 구획을 편다.
 */
import { PropertyRowMenu } from "../../components/property/PropertyRowMenu";
import { useSectionCollapse } from "../../components/panel/useSectionCollapse";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useI18n } from "@/i18n";

export interface ChartAddItem {
  id: "reference" | "annotation" | "layer";
  /** 상한이면 고를 수 없다. */
  full: boolean;
  add: () => void;
}

const LABEL_KEYS = {
  reference: "chart.addReferenceLine",
  annotation: "chart.addAnnotation",
  layer: "chart.addLayer",
} as const;

export function ChartAddMenu({ items }: { items: readonly ChartAddItem[] }) {
  const { t } = useI18n();
  return (
    <PropertyRowMenu
      quiet
      label={t("chart.addToChart")}
      icon={ACTION_ICONS.add}
      items={items.map((item) => ({
        id: item.id,
        label: t(LABEL_KEYS[item.id]),
        isDisabled: item.full,
      }))}
      onAction={(id) => {
        useSectionCollapse.getState().expandSections(["chartReference"]);
        items.find((item) => item.id === id)?.add();
      }}
    />
  );
}
