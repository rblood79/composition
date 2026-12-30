/**
 * ADR-355 — the 「Business world」 part of the samples (breakdown §12): an industry, a size, a date and
 * the business models → the tables to be made, shown before they are. In a document that holds a
 * world the models join it, or make a second one. Loaded on its own: the definitions are large.
 */
import { useEffect, useMemo, useState } from "react";
import { SelectValue } from "react-aria-components/Select";
import { ToggleButton } from "react-aria-components/ToggleButton";
import { Section } from "../../../components/panel/Section";
import { PanelDatePicker } from "../../../components/property/PanelDatePicker";
import {
  PanelSelect,
  PanelSelectItem,
} from "../../../components/property/PanelSelect";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { useDataStore } from "../../../stores/data";
import {
  type BuiltSampleChange,
  buildSampleChange,
  SampleAppendError,
  type SampleMismatch,
} from "../presets/world/build";
import { SAMPLE_CONCEPT_TABLES } from "../presets/world/concepts";
import { SAMPLE_READY_INDUSTRIES } from "../presets/world/industries";
import { findSampleWorlds } from "../presets/world/mark";
import { SAMPLE_MODELS } from "../presets/world/models";
import {
  SAMPLE_SIZES,
  type SampleIndustryId,
  type SampleSizeId,
} from "../presets/world/types";
import { useDataTableI18n } from "../useDataTableI18n";

/** What the creator runs: the change from the document as it is when called. */
export interface SampleWorldDraft {
  readonly build: () => BuiltSampleChange;
  /** The first chosen model's first table — opened when it is made. */
  readonly firstTable: string;
  /** A refusal in the reader's words; undefined = not one of ours. */
  readonly explain: (error: unknown) => string | undefined;
}

const NEW_WORLD = "new";
/** Today where the person is (an ISO date is UTC's: yesterday, in the morning in Seoul). */
const localToday = () => {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

export default function SampleWorldSection({
  cleared,
  onDraft,
}: {
  /** Another number = the chosen models are let go (a preset was picked instead). */
  cleared: number;
  onDraft: (draft: SampleWorldDraft | null) => void;
}) {
  const { localize, t, i18n } = useDataTableI18n();
  const locale = i18n?.locale.startsWith("ko") ? "ko" : "en";
  const say = (value: readonly [string, string]) =>
    value[locale === "ko" ? 1 : 0];
  const collections = useDataStore((state) => state.collections);
  const worlds = useMemo(
    () =>
      findSampleWorlds(
        [...collections.values()].filter((table) => !table.system),
        SAMPLE_CONCEPT_TABLES,
      ),
    [collections],
  );
  const [target, setTarget] = useState<string>();
  const [industry, setIndustry] = useState<SampleIndustryId>(
    SAMPLE_READY_INDUSTRIES[0]!,
  );
  const [size, setSize] = useState<SampleSizeId>("medium");
  const [refDate, setRefDate] = useState(localToday);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [clearedAt, setClearedAt] = useState(cleared);
  if (clearedAt !== cleared) {
    setClearedAt(cleared);
    setChosen(new Set());
  }
  // (One seed and one id for this visit: what is shown is what is made.)
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [newId] = useState(() => crypto.randomUUID());

  const world =
    target === NEW_WORLD
      ? undefined
      : (worlds.find((item) => item.world === target) ?? worlds[0]);
  const shownIndustry = world?.input.industry ?? industry;
  const shownSize = world?.input.size ?? size;
  const nameOf = (id: string | undefined) =>
    id === undefined ? "" : (collections.get(id)?.name ?? "");
  const models = SAMPLE_MODELS.filter((model) =>
    model.industries.includes(shownIndustry),
  );
  const isThere = (model: (typeof SAMPLE_MODELS)[number]) =>
    !!world &&
    Object.keys(model.tables).some((name) => Object.hasOwn(world.tables, name));
  const picked = models
    .filter((model) => chosen.has(model.id) && !isThere(model))
    .map((model) => model.id)
    .join(" ");
  const worldId = world?.world;

  const draft = useMemo((): SampleWorldDraft | null => {
    const wanted = SAMPLE_MODELS.filter((model) =>
      picked.split(" ").includes(model.id),
    );
    if (!wanted.length || !/^\d{4}-\d{2}-\d{2}$/.test(refDate)) return null;
    const line = (item: SampleMismatch) =>
      item.kind === "key" && !item.rows
        ? t("worldMismatch.keyMissing", { table: item.table, key: item.key! })
        : t(`worldMismatch.${item.kind}`, {
            table: item.table,
            field: item.field ?? "",
            key: item.key ?? "",
            rows: item.rows ?? 0,
          });
    return {
      firstTable: Object.keys(wanted[0]!.tables)[0]!,
      explain: (error) =>
        error instanceof SampleAppendError
          ? error.mismatches.map(line).join("\n")
          : undefined,
      build: () => {
        const all = [...useDataStore.getState().collections.values()].filter(
          (table) => !table.system,
        );
        const found =
          worldId === undefined
            ? undefined
            : findSampleWorlds(all, SAMPLE_CONCEPT_TABLES).find(
                (item) => item.world === worldId,
              );
        if (worldId !== undefined && !found) throw new Error(t("worldGone"));
        return buildSampleChange(
          { industry, size, seed, refDate, locale },
          wanted,
          {
            newId: () => newId,
            takenNames: new Set(all.map((table) => table.name)),
            ...(found ? { existing: { found, tables: all } } : {}),
          },
        );
      },
    };
  }, [picked, worldId, industry, size, seed, refDate, locale, newId, t]);

  const shown = useMemo(() => {
    void collections; // (Built again when the document's tables change.)
    if (!draft) return undefined;
    try {
      return { made: draft.build() };
    } catch (error) {
      const refused = draft.explain(error) ?? (error as Error).message;
      return { refused };
    }
  }, [draft, collections]);
  const ready = shown?.made ? draft : null;
  useEffect(() => onDraft(ready), [ready, onDraft]);

  const made = shown?.made ? Object.values(shown.made.tables) : [];
  const created = made.filter((table) => table.created);
  const groups = [
    ["worldSharedTables", created.filter((table) => table.shared)],
    ["worldModelTables", created.filter((table) => !table.shared)],
    ["worldReusedTables", made.filter((table) => !table.created)],
  ] as const;

  return (
    <>
      <Section
        id="creator-world"
        title={localize("world", "Business world")}
        className="creator-preset-section"
        collapsible={false}
      >
        <p className="creator-form-hint">
          {localize(
            "worldHint",
            "Connected tables of one made-up organization. None of it is real data.",
          )}
        </p>
        {worlds.length > 0 && (
          <PropertyFieldset legend={localize("worldTarget", "Add to")}>
            <PanelSelect
              aria-label={localize("worldTarget", "Add to")}
              trigger={<SelectValue />}
              selectedKey={worldId ?? NEW_WORLD}
              onSelectionChange={(key) => setTarget(String(key))}
            >
              {[
                ...worlds.map((item) => (
                  <PanelSelectItem
                    key={item.world}
                    id={item.world}
                    label={t("worldNamed", {
                      industry: t(`worldIndustries.${item.input.industry}`),
                      table: nameOf(item.tables.assets),
                    })}
                  />
                )),
                <PanelSelectItem
                  key={NEW_WORLD}
                  id={NEW_WORLD}
                  label={localize("worldNew", "A new world")}
                />,
              ]}
            </PanelSelect>
          </PropertyFieldset>
        )}
        <div className="fieldset-row creator-generate-options">
          <PropertyFieldset legend={localize("worldIndustry", "Industry")}>
            <PanelSelect
              aria-label={localize("worldIndustry", "Industry")}
              trigger={<SelectValue />}
              isDisabled={!!world}
              selectedKey={shownIndustry}
              onSelectionChange={(key) => setIndustry(key as SampleIndustryId)}
            >
              {SAMPLE_READY_INDUSTRIES.map((id) => (
                <PanelSelectItem
                  key={id}
                  id={id}
                  label={t(`worldIndustries.${id}`)}
                />
              ))}
            </PanelSelect>
          </PropertyFieldset>
          <PropertyFieldset legend={localize("worldSize", "Size")}>
            <PanelSelect
              aria-label={localize("worldSize", "Size")}
              trigger={<SelectValue />}
              isDisabled={!!world}
              selectedKey={shownSize}
              onSelectionChange={(key) => setSize(key as SampleSizeId)}
            >
              {SAMPLE_SIZES.map((id) => (
                <PanelSelectItem
                  key={id}
                  id={id}
                  label={t(`worldSizes.${id}`)}
                />
              ))}
            </PanelSelect>
          </PropertyFieldset>
        </div>
        <PropertyFieldset legend={localize("worldDate", "Today in the data")}>
          {world ? (
            <span className="creator-world-date">{world.input.refDate}</span>
          ) : (
            <PanelDatePicker
              aria-label={localize("worldDate", "Today in the data")}
              value={refDate}
              onValueChange={setRefDate}
            />
          )}
        </PropertyFieldset>
        <div
          className="list-group"
          role="group"
          aria-label={localize("worldModels", "Business models")}
        >
          {models.map((model) => {
            const there = isThere(model);
            const isChosen = !there && chosen.has(model.id);
            return (
              <ToggleButton
                key={model.id}
                className={`list-item preset-card ${isChosen ? "selected" : ""}`}
                data-world-model={model.id}
                isDisabled={there}
                isSelected={isChosen}
                onChange={(selected) =>
                  setChosen((current) => {
                    const next = new Set(current);
                    if (selected) next.add(model.id);
                    else next.delete(model.id);
                    return next;
                  })
                }
              >
                <div className="list-item-meta">
                  {there
                    ? localize("worldModelAdded", "Added")
                    : t("worldTableCount", {
                        count: Object.keys(model.tables).length,
                      })}
                </div>
                <div className="list-item-name">{say(model.name)}</div>
                <div className="list-item-desc">{say(model.description)}</div>
              </ToggleButton>
            );
          })}
        </div>
      </Section>
      {shown?.refused && (
        <Section
          id="creator-world-refused"
          title={localize("worldRefused", "Cannot join this world")}
          collapsible={false}
        >
          <ul className="creator-schema-report" role="alert">
            {shown.refused.split("\n").map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="creator-form-hint">
            {localize(
              "worldRefusedHint",
              "Your tables are left as they are. Choose “A new world” to make a separate set.",
            )}
          </p>
        </Section>
      )}
      {shown?.made && (
        <Section
          id="creator-world-summary"
          title={t("worldSummary", {
            tables: created.length,
            rows: created.reduce((sum, table) => sum + table.rowCount, 0),
          })}
          collapsible={false}
        >
          {groups.map(([key, tables]) =>
            tables.length ? (
              <div key={key} className="list-subgroup" data-world-group={key}>
                <div className="list-subgroup-header">
                  <span className="list-subgroup-title">{t(key)}</span>
                  <span className="list-subgroup-count">{tables.length}</span>
                </div>
                {tables.map((table) => (
                  <div
                    key={table.collectionId}
                    className="creator-schema-field"
                  >
                    <span className="schema-field-name">{table.name}</span>
                    <span className="schema-field-type">
                      {t("worldRows", { count: table.rowCount })}
                    </span>
                    {!table.created && table.added.length > 0 && (
                      <span className="schema-field-label">
                        {`+ ${table.added.join(", ")}`}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : null,
          )}
        </Section>
      )}
    </>
  );
}
