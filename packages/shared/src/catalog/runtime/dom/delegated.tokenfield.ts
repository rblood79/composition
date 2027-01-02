// ADR-353 Phase 2 — delegated DOM bindings of the `tokenfield` family (tokenfield · tokeninput · token).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  CatalogToken,
  CatalogTokenField,
  CatalogTokenInput,
} from "../tokenField.components";
import { catalogFieldBoxInputDomStyle } from "../fieldPrefix";
import { createElement, Fragment } from "react";
import { catalogStateFrame } from "../stateFrames";
import {
  bool,
  catalogTypeName,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  chrome,
  inheritedForm,
  opt,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

export const DELEGATED_TOKENFIELD: Record<string, DelegatedDomBinding> = {
  tokenfield: {
    render: (input) =>
      createElement(CatalogTokenField, {
        ...marker(input),
        ...chrome(input, "TokenField"),
        // (Phase 2: the side label column — the rule's `[data-label-position]` · `[data-label-align]`
        //  blocks; a Form's values when the field set none, as the other fields' `fieldBase`.)
        ...((form) => ({
          "data-label-position":
            str(input.node.props.labelPosition ?? form.labelPosition) || "top",
          "data-label-align":
            str(input.node.props.labelAlign ?? form.labelAlign) || "start",
        }))(inheritedForm(input)),
        style: input.style,
        value: str(input.node.props.value),
        mentionSuggestions: input.node.props.mentionSuggestions as
          readonly string[] | undefined,
        tagSuggestions: input.node.props.tagSuggestions as
          readonly string[] | undefined,
        isDisabled: bool(input.node.props.isDisabled),
        isReadOnly: bool(input.node.props.isReadOnly),
        // (Phase 4 — the D1 exception's inputs: `CatalogTokenField`)
        isRequired: bool(input.node.props.isRequired),
        isInvalid: bool(input.node.props.isInvalid),
        hasErrorMessage:
          bool(input.node.props.isInvalid) &&
          !!str(input.node.props.errorMessage),
        autoFocus: bool(input.node.props.autoFocus),
        allowsNewlines: bool(input.node.props.allowsNewlines),
        "aria-label": opt(input.node.props["aria-label"]),
        onChange: (value: string) =>
          input.setRuntimeProps?.(input.node.id, { value }),
        children: renderAll(input),
      }),
  },
  tokeninput: {
    ownsChild: () => true,
    render: (input) =>
      createElement(CatalogTokenInput, {
        ...marker(input),
        ...chrome(input, "TokenInput"),
        // (S2 체크리스트 §4.1: the box Group draws the box — the TokenInput lays its own down; what the
        //  author wrote on it wins.)
        style: {
          ...catalogFieldBoxInputDomStyle(
            input.node,
            (id) => input.root.domInputs.get(id),
            (entry) => catalogTypeName(input.root, entry),
          ),
          ...input.style,
        },
        "data-placeholder": str(input.node.props.placeholder),
        renderToken: (text: string) =>
          catalogStateFrame(
            text,
            input.node.id,
            { tokenText: text },
            createElement(
              Fragment,
              null,
              ...input.node.children.map((id) => input.renderChild(id)),
            ),
          ),
      }),
  },
  // S2 체크리스트 §4.1 TokenField Phase 3: the Token chip's paint tree is the rule's `[data-variant]`
  // blocks (the selected · disabled branches) — RAC's Token with the rule's `data-variant` · `data-size`.
  token: {
    render: (input) =>
      createElement(CatalogToken, {
        ...marker(input),
        ...chrome(input, "Token"),
        style: input.style,
        children: str(input.node.props.children),
      } satisfies Forwarded<"Token">),
  },
};
