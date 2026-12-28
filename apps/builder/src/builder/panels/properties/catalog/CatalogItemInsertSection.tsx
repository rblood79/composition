import { memo } from "react";
import { useI18n, useLabelPhrase, useSemanticLabel } from "@/i18n";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { CatalogPropertyGroup } from "./CatalogPropertyGroup";
import { PropertyRowMenu } from "../../../components/property/PropertyRowMenu";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { Button } from "react-aria-components/Button";
import {
  CatalogItemInsertSnapshotProvider,
  useCatalogItemInsertSnapshot,
} from "./catalogItemInsertSnapshot";
import { iconSmall } from "../../../../utils/ui/uiConstants";

const AddIcon = ACTION_ICONS.add;

/** 메뉴 항목 이름 — 영어 부품 이름 대신 하는 일 (Select · Table 의 내용 추가). */
const INSERT_LABELS: Readonly<
  Record<
    string,
    | "propertiesPanel.insertItem"
    | "propertiesPanel.insertGroup"
    | "propertiesPanel.insertColumn"
    | "propertiesPanel.insertRow"
  >
> = {
  ListBoxItem: "propertiesPanel.insertItem",
  ListBoxSection: "propertiesPanel.insertGroup",
  Column: "propertiesPanel.insertColumn",
  Row: "propertiesPanel.insertRow",
};

/**
 * ADR-248 4e: the old slot section's item "+" (same rows and classes) — a list frame, a group, a
 * TableHeader or a Table's TableBody lists the item types it takes; "+" adds one (one history
 * step, the new item selected). Elements that hold no items show nothing. More than one type is
 * one select — picking a type adds it (user 2026-10-25 「추가 가능한 item 이 한 개 이상일 때 select
 * 방식」: a Card's Preview took four "+" rows).
 */
export const CatalogItemInsertSection = memo(function CatalogItemInsertSection({
  identity,
  inHeader = false,
}: {
  identity: string;
  /** 구획 머리줄의 + 메뉴 (사용자 결정 2026-12-12 — 종류가 둘 이상일 때) · 아니면 본문의 한 종류 행. */
  inHeader?: boolean;
}) {
  const snapshot = useCatalogItemInsertSnapshot(identity);
  const content = (
    <CatalogItemInsertContent identity={identity} inHeader={inHeader} />
  );
  // Standalone callers keep the same read boundary; the Properties tab supplies it once.
  return snapshot ? (
    content
  ) : (
    <CatalogItemInsertSnapshotProvider identity={identity}>
      {content}
    </CatalogItemInsertSnapshotProvider>
  );
});

function CatalogItemInsertContent({
  identity,
  inHeader,
}: {
  identity: string;
  inHeader: boolean;
}) {
  const { t } = useI18n();
  const textLabel = useSemanticLabel();
  const phrase = useLabelPhrase();
  const run = useCatalogCommandRunner();
  const { choices } = useCatalogItemInsertSnapshot(identity)!;
  if (!choices.length) return null;
  const label = (type: string) => {
    const known = INSERT_LABELS[type];
    return known ? t(known) : type;
  };
  if (choices.length > 1) {
    if (!inHeader) return null;
    return (
      <span data-item-insert>
        <PropertyRowMenu
          quiet
          icon={AddIcon}
          label={t("propertiesPanel.slotAddContent")}
          items={choices.map((choice) => ({
            id: choice.type,
            label: label(choice.type),
          }))}
          onAction={(type) => {
            const choice = choices.find((item) => item.type === type);
            if (choice) run(choice.build());
          }}
        />
      </span>
    );
  }
  if (inHeader) return null;
  return (
    <CatalogPropertyGroup
      group="item-insert"
      title={t("propertiesPanel.slotAddContent")}
    >
      <div aria-label={textLabel("Items")} className="frame-slot-list">
        {choices.map((choice) => (
          <div className="list-row frame-slot-item" key={choice.type}>
            <div className="list-row__body">
              <span className="list-row__label frame-slot-item-label">
                {label(choice.type)}
              </span>
            </div>
            <div className="list-row__actions">
              <Button
                aria-label={phrase("insertItem", label(choice.type), true)}
                className="list-row__action frame-slot-insert"
                onPress={() => run(choice.build())}
              >
                <AddIcon aria-hidden="true" size={iconSmall.size} />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </CatalogPropertyGroup>
  );
}
