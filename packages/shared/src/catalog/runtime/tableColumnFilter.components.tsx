/**
 * ADR-315 Phase 4 증분 4c — a Column's filter dialog (breakdown §5.2 「열 필터」, TanStack column
 * filter + faceting): the comparisons of the Column's field kind the Table takes, the value, and
 * the candidate values of the rows its other slices keep (`session.tables.tableFacet` — the count each
 * would give). 「Apply」 writes the Column's filter, 「Clear」 drops it — both the session's one
 * write (`catalogColumnFilterPatch`). Loads with the first dialog opened (a lazy chunk — HC5).
 *
 * RAC parts as they are (D1): `Dialog` · `Form` · `Select` · `TextField` · `ListBox`; their look is
 * the catalog's generated sheet for those classes (D3) — the fields, picker and actions are the
 * catalog dialogs' parts (`dialogParts`).
 */
import { type CSSProperties, type ReactNode } from "react";
import {
  useColumnFilterDraft,
  candidateText,
  SEARCHED_VALUES,
} from "./useColumnFilterDraft";
import { Button } from "react-aria-components/Button";
import { Dialog, Heading } from "react-aria-components/Dialog";
import { Form } from "react-aria-components/Form";
import { Input } from "react-aria-components/Input";
import { Collection } from "react-aria-components/Collection";
import {
  ListBox,
  ListBoxItem,
  ListBoxLoadMoreItem,
} from "react-aria-components/ListBox";
import { Text } from "react-aria-components/Text";
import { TextField } from "react-aria-components/TextField";
import type { CatalogColumnFilterAccess } from "./tableOperationsDom.runtime";
import {
  catalogColumnFilterCondition,
  catalogFilterValueless,
} from "./tableColumnFilterDraft";
import { catalogRelativeDateWord } from "./filterWording";
import {
  DIALOG_ACCENT,
  DIALOG_FIELD,
  DIALOG_INPUT,
  DIALOG_SECONDARY,
  DialogActions,
  DialogFieldLabel,
  DialogPicker,
} from "./dialogParts.components";
import {
  CATALOG_RELATIVE_DATES,
  catalogRelativeDateToken,
  type CatalogRelativeDate,
} from "./filterRelativeDates";

const FIELD_STYLE: CSSProperties = { width: "100%" };
const ROW_STYLE: CSSProperties = { display: "flex", gap: 8, width: "100%" };

function ValueField({
  label,
  type,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}): ReactNode {
  return (
    <TextField
      {...DIALOG_FIELD}
      value={value}
      onChange={onChange}
      type={type}
      style={FIELD_STYLE}
      {...(autoFocus ? { autoFocus } : {})}
    >
      <DialogFieldLabel>{label}</DialogFieldLabel>
      <Input {...DIALOG_INPUT} style={FIELD_STYLE} />
    </TextField>
  );
}

export default function CatalogColumnFilterDialog({
  access,
  onClose,
}: {
  access: CatalogColumnFilterAccess;
  onClose: () => void;
}): ReactNode {
  const model = useColumnFilterDraft(access);
  if (!model) return null;
  const {
    locale,
    strings,
    view,
    draft,
    op,
    inputType,
    search,
    setSearch,
    facet,
    served,
    candidates,
    shown,
    selectedKeys,
    set,
    many,
    relative,
    token,
    listed,
    range,
  } = model;
  return (
    <Dialog
      aria-label={strings.title}
      style={{ padding: 16, width: 280, maxWidth: "100%" }}
    >
      <Form
        onSubmit={(event) => {
          event.preventDefault();
          access.write(catalogColumnFilterCondition(view.kind, draft));
          onClose();
        }}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <Heading slot="title" style={{ margin: 0, fontSize: "1em" }}>
          {strings.title}
        </Heading>
        <DialogPicker
          label={strings.condition}
          value={op}
          options={view.ops.map((id) => ({ id, label: strings.ops[id] }))}
          onChange={(next) => set({ op: next })}
        />
        {catalogFilterValueless(op) ||
        many ||
        view.kind === "boolean" ? null : op === "between" ? (
          <div style={ROW_STYLE}>
            <ValueField
              label={strings.from}
              type={inputType}
              value={draft.text}
              onChange={(text) => set({ text })}
              autoFocus
            />
            <ValueField
              label={strings.to}
              type={inputType}
              value={draft.to}
              onChange={(to) => set({ to })}
            />
          </div>
        ) : op === "withinLast" ? (
          <div style={ROW_STYLE}>
            <ValueField
              label={strings.value}
              type="number"
              value={draft.text}
              onChange={(text) => set({ text })}
              autoFocus
            />
            <DialogPicker
              label={strings.unit}
              value={draft.unit}
              options={(["day", "week", "month", "year"] as const).map(
                (id) => ({ id, label: strings.units[id] }),
              )}
              onChange={(unit) => set({ unit })}
            />
          </div>
        ) : (
          <>
            {relative ? (
              <DialogPicker
                label={strings.date}
                value={token ?? "exact"}
                options={[
                  { id: "exact", label: strings.exactDate },
                  ...CATALOG_RELATIVE_DATES.map((id) => ({
                    id,
                    label: catalogRelativeDateWord(id, locale) ?? id,
                  })),
                ]}
                onChange={(next) =>
                  set({
                    text:
                      next === "exact"
                        ? ""
                        : catalogRelativeDateToken(next as CatalogRelativeDate),
                  })
                }
              />
            ) : null}
            {token ? null : (
              <ValueField
                label={strings.value}
                type={inputType}
                value={draft.text}
                onChange={(text) => set({ text })}
                autoFocus
              />
            )}
          </>
        )}
        {range && (view.kind === "number" || view.kind === "date") ? (
          <Text slot="description" style={{ fontSize: "0.85em" }}>
            {range}
          </Text>
        ) : null}
        {listed ? (
          <>
            {facet?.server || (facet?.values.length ?? 0) > SEARCHED_VALUES ? (
              <ValueField
                label={strings.searchValues}
                type="search"
                value={search}
                onChange={setSearch}
              />
            ) : null}
            <ListBox
              data-size="M"
              aria-label={strings.values}
              selectionMode={many ? "multiple" : "single"}
              selectedKeys={selectedKeys}
              onSelectionChange={(keys) => {
                const ids =
                  keys === "all" ? shown.map((item) => item.id) : [...keys];
                const values = shown
                  .filter((item) => ids.includes(item.id))
                  .map((item) => item.value);
                if (many) {
                  // (Picks outside the shown candidates — narrowed by the search — stay.)
                  const hidden = draft.picked.filter(
                    (picked) =>
                      !shown.some((item) => Object.is(item.value, picked)),
                  );
                  set({ picked: [...hidden, ...values] });
                } else set({ text: values.length ? String(values[0]) : "" });
              }}
              style={{ maxHeight: 200, overflow: "auto", width: "100%" }}
            >
              <Collection items={shown}>
                {(item) => (
                  <ListBoxItem
                    data-size="M"
                    data-variant="default"
                    id={item.id}
                    textValue={candidateText(item.value, strings)}
                  >
                    {/* (RAC's label · description slots: the value names the option, its row
                       count describes it — not one run-together name.) */}
                    <Text slot="label">
                      {view.kind === "boolean"
                        ? item.value
                          ? strings.yes
                          : strings.no
                        : candidateText(item.value, strings)}
                    </Text>
                    {Number.isFinite(item.count) ? (
                      <Text slot="description">{item.count}</Text>
                    ) : null}
                  </ListBoxItem>
                )}
              </Collection>
              {/* (ADR-320 사용자 결정 9 — the server's next page, when it has one.) */}
              {facet?.server ? (
                <ListBoxLoadMoreItem
                  isLoading={served.loading}
                  {...(served.more ? { onLoadMore: served.more } : {})}
                >
                  <Text style={{ fontSize: "0.85em" }}>
                    {strings.loadingValues}
                  </Text>
                </ListBoxLoadMoreItem>
              ) : null}
            </ListBox>
            {served.failed ? (
              <Text slot="description" style={{ fontSize: "0.85em" }}>
                {strings.valuesFailed}
              </Text>
            ) : null}
            {candidates.length > shown.length ? (
              <Text slot="description" style={{ fontSize: "0.85em" }}>
                {strings.more(candidates.length - shown.length)}
              </Text>
            ) : null}
            {facet?.partial && !facet.server ? (
              <Text slot="description" style={{ fontSize: "0.85em" }}>
                {strings.loaded(facet.loaded)}
              </Text>
            ) : null}
          </>
        ) : null}
        <DialogActions>
          <Button
            {...DIALOG_SECONDARY}
            onPress={() => {
              access.write(undefined);
              onClose();
            }}
          >
            {strings.clear}
          </Button>
          <Button {...DIALOG_ACCENT} type="submit">
            {strings.apply}
          </Button>
        </DialogActions>
      </Form>
    </Dialog>
  );
}
