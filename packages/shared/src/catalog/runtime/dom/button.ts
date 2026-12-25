// ADR-353 Phase 2 — the `button` DOM family: Button · ActionButton · LinkButton · Link.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { CatalogNavLink } from "../navRoute.components";
import { catalogProviderRow } from "../providerContexts";
import { BINDINGS_BUTTON } from "./bindings.button";
import { Button, ButtonContext } from "react-aria-components/Button";
import { Link, LinkContext } from "react-aria-components/Link";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "button",
  bindings: BINDINGS_BUTTON,
  rac: {
    Button,
    Link,
  },
  slotContexts: {
    Button: ButtonContext,
    Link: LinkContext,
  },
  providerRows: [
    catalogProviderRow("Button", ButtonContext, ["isDisabled"]),
    catalogProviderRow("Link", LinkContext, ["isDisabled"]),
  ],
  parts: {
    CatalogNavLink,
  },
};
