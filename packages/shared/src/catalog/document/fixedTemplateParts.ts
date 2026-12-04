import type {
  LibraryTemplateId,
  LibraryTemplateNode,
  PropValues,
} from "./types";

/** A dialog's actions: the ButtonGroup origin's slot filled with the dialog's own buttons. */
export function buttonGroupFill(
  childIds: readonly LibraryTemplateId[],
): NonNullable<LibraryTemplateNode["slotFills"]> {
  return [
    {
      templatePath: ["lib:template:component-buttongroup"],
      childIds: [...childIds],
    },
  ];
}

/**
 * ADR-332 — the template nodes of an origin's fixed parts (dialogs · menus). `id` turns a part's
 * name into its template id; the children are named the same way.
 */
export function fixedTemplateParts(id: (name: string) => LibraryTemplateId) {
  const part = (
    name: string,
    definition: string,
    children: readonly string[] = [],
    props: PropValues = {},
  ): LibraryTemplateNode => ({
    id: id(name),
    definitionId: `lib:definition:${definition}`,
    children: children.map(id),
    props,
    visual: {},
    fixedPart: true,
  });
  /** A childless part whose `key` prop is a stored English text with its Korean translation. */
  const labeled = (
    name: string,
    definition: string,
    key: string,
    en: string,
    ko: string,
    props: PropValues = {},
  ): LibraryTemplateNode => ({
    ...part(name, definition, [], { ...props, [key]: en }),
    localizedProps: { [key]: { ko } },
  });
  return { part, labeled };
}
