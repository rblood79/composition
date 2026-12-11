import { memo, useMemo, useReducer, useEffect } from "react";
import { useI18n } from "@/i18n";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { catalogItemInsertChoices } from "../../../catalogRuntime/itemInsert";
import { useCatalogWorkspace } from "../../../catalogRuntime/react";
import { CatalogPropertyGroup } from "./CatalogPropertyGroup";
import { PropertyRowMenu } from "../../../components/property/PropertyRowMenu";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { Button } from "react-aria-components/Button";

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
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const position = useMemo(
    () => workspace.positionOfRecord(identity),
    [identity, workspace],
  );
  // The choices follow the host's rows (a Table's row alignment, a sibling's shape).
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);
  useEffect(
    () =>
      position
        ? workspace.readModel.subscribeRows({ position }, refresh)
        : undefined,
    [position, workspace],
  );
  const choices = useMemo(
    () =>
      position
        ? catalogItemInsertChoices(
            {
              graph: workspace.runtime.graph,
              readModel: workspace.readModel,
              newId: workspace.newId,
            },
            position,
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `revision` re-reads the rows
    [position, revision, workspace],
  );
  if (!choices.length) return null;
  if (choices.length > 1) {
    if (!inHeader) return null;
    const label = (type: string) => {
      const known = INSERT_LABELS[type];
      return known ? t(known) : type;
    };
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
      <div aria-label="Items" className="frame-slot-list">
        {choices.map((choice) => (
          <div className="list-row frame-slot-item" key={choice.type}>
            <div className="list-row__body">
              <span className="list-row__label frame-slot-item-label">
                {choice.type}
              </span>
            </div>
            <div className="list-row__actions">
              <Button
                aria-label={`Insert ${choice.type}`}
                className="list-row__action frame-slot-insert"
                onPress={() => run(choice.build())}
              >
                <AddIcon aria-hidden="true" size={12} />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </CatalogPropertyGroup>
  );
});
