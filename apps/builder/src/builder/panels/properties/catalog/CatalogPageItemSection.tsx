import { memo } from "react";
import { useI18n } from "@/i18n";
import {
  catalogDataEntries,
  updatePage,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { catalogPageItemChoices } from "../../../../../../../packages/shared/src/catalog/document/pageRecord";
import { isPagesSystemCollection } from "../../../../../../../packages/shared/src/catalog/document/pagesSystem";
import type {
  CatalogPageRecord,
  DataCollectionId,
  DataFieldId,
  EntryId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";
import { Section as PropertySection } from "../../../components/panel/Section";
import { PropertySelect } from "../../../components/property/PropertySelect";

/**
 * ADR-339 Decision 1 — the item a detail page (`/blog/:id`) shows: its table and the field that
 * names an item (the crumb · the tab title). An empty control is the automatic answer, named in its
 * first option. Shown only on a page whose route has a `:name`.
 */
export const CatalogPageItemSection = memo(function CatalogPageItemSection({
  pageId,
}: {
  pageId: EntryId<"page">;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const graph = workspace.runtime.graph;
  const reading = useCatalogStepReading(workspace, () => {
    const choices = catalogPageItemChoices(graph, pageId);
    if (!choices) return null;
    const collections = catalogDataEntries(graph, "collection")
      .filter((entry) => !isPagesSystemCollection(entry))
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        fields: entry.schema.flatMap((field) =>
          field.id
            ? [{ id: `data:field:${field.id}` as const, key: field.key }]
            : [],
        ),
      }));
    return { choices, collections };
  });
  if (!reading) return null;
  const { choices, collections } = reading;
  const { stored } = choices;
  const shown = collections.find((item) => item.id === choices.collectionId);
  const auto = (name: string | undefined) =>
    name
      ? t("settings.pageItemAuto", { name })
      : t("settings.pageItemAutoNone");
  const write = (next: CatalogPageRecord) =>
    run(
      updatePage({
        id: pageId,
        fields: { record: Object.keys(next).length ? next : undefined },
        label: "Page item",
      }),
    );

  return (
    <PropertySection title={t("settings.pageItem")}>
      <PropertySelect
        label={t("settings.pageItemSource")}
        value={stored.collectionId ?? ""}
        optionValueMode="literal"
        translateOptions={false}
        options={[
          {
            value: "",
            label: auto(
              collections.find((item) => item.id === choices.autoCollectionId)
                ?.name,
            ),
          },
          ...collections.map((item) => ({ value: item.id, label: item.name })),
        ]}
        onChange={(value) => {
          if (value === (stored.collectionId ?? "")) return;
          // (Another table: the fields chosen for the old one go.)
          const {
            collectionId: _collection,
            titleFieldId: _title,
            keyFieldId: _key,
            ...rest
          } = stored;
          write(
            value ? { ...rest, collectionId: value as DataCollectionId } : rest,
          );
        }}
      />
      {shown && (
        <PropertySelect
          label={t("settings.pageItemTitleField")}
          value={stored.titleFieldId ?? ""}
          optionValueMode="literal"
          translateOptions={false}
          options={[
            {
              value: "",
              label: auto(
                shown.fields.find(
                  (field) => field.id === choices.autoTitleFieldId,
                )?.key,
              ),
            },
            ...shown.fields.map((field) => ({
              value: field.id,
              label: field.key,
            })),
          ]}
          onChange={(value) => {
            if (value === (stored.titleFieldId ?? "")) return;
            const { titleFieldId: _title, ...rest } = stored;
            // (A field of the automatic table names that table too.)
            write(
              value
                ? {
                    ...rest,
                    collectionId: shown.id,
                    titleFieldId: value as DataFieldId,
                  }
                : rest,
            );
          }}
        />
      )}
    </PropertySection>
  );
});
