/**
 * ADR-343 Decision 4 — a collection's periods (the Data panel's table settings): two of its fields
 * read as one half-open span `[start, end)`, declared once so a list can ask 「valid now」 and a
 * request can carry it. One edit = one `update_collection` (a data change — one undo): the periods
 * are written whole. `asOfServer` marks the period the server's as-of parameter is filled from (at
 * most one — the document refuses a second).
 */
import { useCallback } from "react";
import { Button } from "react-aria-components/Button";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { useDataStore } from "../../../stores/data";
import type { CollectionPeriod } from "../../../../../../../packages/shared/src/catalog/document/types";
import type { DataTable } from "../../../../types/builder/data.types";
import { translateKey, useOptionalI18n } from "../../../../i18n";

/** The types a period's start · end can be read from (dates; text holding a date). */
const PERIOD_FIELD_TYPES = new Set(["date", "string"]);

export function CollectionPeriodsSection({ table }: { table: DataTable }) {
  const i18n = useOptionalI18n();
  const t = (key: string, fallback: string) =>
    i18n
      ? translateKey(i18n.t, `datatable.periods.${key}`, fallback)
      : fallback;
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  const periods = table.periods ?? [];
  const fields = (table.schema ?? []).filter(
    (field) => field.id && PERIOD_FIELD_TYPES.has(field.type ?? "string"),
  );

  const write = useCallback(
    async (next: CollectionPeriod[]) => {
      try {
        await applyDataChange({
          ops: [
            {
              op: "update_collection",
              collectionId: table.id,
              patch: { periods: next.length ? next : null },
            },
          ],
          origin: "user",
        });
      } catch (error) {
        console.error("기간 변경 실패:", error);
      }
    },
    [table.id, applyDataChange],
  );
  const patch = (index: number, change: Partial<CollectionPeriod>) =>
    write(
      periods.map((period, at) => {
        if (at !== index) return period;
        const next = { ...period, ...change } as Record<string, unknown>;
        // (A flag turned off is absent — the document keeps only `true`.)
        for (const key of ["endIncluded", "dateOnly", "asOfServer"])
          if (next[key] !== true) delete next[key];
        return next as unknown as CollectionPeriod;
      }),
    );
  const add = () => {
    if (fields.length < 2) return;
    const used = new Set(periods.map((period) => period.id));
    let n = periods.length + 1;
    while (used.has(`period-${n}`)) n += 1;
    void write([
      ...periods,
      { id: `period-${n}`, start: fields[0]!.id!, end: fields[1]!.id! },
    ]);
  };
  const fieldOptions = fields.map((field) => ({
    value: field.id!,
    label: field.key,
  }));
  // (The first period asked for the server takes the flag away from another one.)
  const asOf = (index: number, on: boolean) =>
    write(
      periods.map((period, at) => {
        const { asOfServer: _was, ...rest } = period;
        return at === index && on ? { ...rest, asOfServer: true } : rest;
      }),
    );

  if (fields.length < 2 && periods.length === 0) return null;
  return (
    <Section
      id="datatable-table-periods"
      title={t("title", "Periods")}
      collapsible={false}
      className="datatable-settings-section"
    >
      {periods.map((period, index) => (
        <div
          key={period.id}
          className="datatable-period"
          data-period={period.id}
        >
          <div className="fieldset-row" data-wide>
            <PropertyInput
              label={t("name", "Name")}
              value={period.label ?? period.id}
              onChange={(label) =>
                patch(index, { label: label.trim() || undefined })
              }
            />
          </div>
          <div className="fieldset-row">
            <PropertySelect
              label={t("start", "Start field")}
              value={period.start}
              optionValueMode="literal"
              options={fieldOptions}
              translateOptions={false}
              onChange={(start) => patch(index, { start })}
            />
            <PropertySelect
              label={t("end", "End field")}
              value={period.end}
              optionValueMode="literal"
              options={fieldOptions}
              translateOptions={false}
              onChange={(end) => patch(index, { end })}
            />
          </div>
          <div className="fieldset-row" data-wide>
            <PropertySwitch
              label={t("endIncluded", "End date included")}
              isSelected={!!period.endIncluded}
              onChange={(on) => patch(index, { endIncluded: on || undefined })}
            />
          </div>
          <div className="fieldset-row" data-wide>
            <PropertySwitch
              label={t("dateOnly", "Start · end are dates only")}
              isSelected={!!period.dateOnly}
              onChange={(on) => patch(index, { dateOnly: on || undefined })}
            />
          </div>
          {!table.useMockData && (
            <div className="fieldset-row" data-wide>
              <PropertySwitch
                label={t("asOfServer", "Send as the server's as-of date")}
                isSelected={!!period.asOfServer}
                onChange={(on) => asOf(index, on)}
              />
            </div>
          )}
          <div className="fieldset-row" data-wide>
            <Button
              className="control-button"
              onPress={() => write(periods.filter((_item, at) => at !== index))}
            >
              {t("remove", "Remove period")}
            </Button>
          </div>
        </div>
      ))}
      <div className="fieldset-row" data-wide>
        <Button
          className="control-button"
          data-variant="add"
          isDisabled={fields.length < 2}
          onPress={add}
        >
          {t("add", "Add period")}
        </Button>
      </div>
    </Section>
  );
}
