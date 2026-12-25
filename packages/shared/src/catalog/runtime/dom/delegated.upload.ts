// ADR-353 Phase 2 — delegated DOM bindings of the `upload` family (filetrigger · imagecropper · fileupload).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import {
  IMAGE_CROPPER_ORIGIN_ID,
  IMAGE_CROPPER_ORIGIN_PROPS,
} from "../../document/imageCropperOrigin";
import {
  FILE_UPLOAD_INPUT_CHILD_TYPES,
  FileUpload,
} from "../../../components/FileUpload";
import { FileTriggerIntake } from "../../../upload/intakeAdapters";
import { type CatalogConsumerNode } from "../compositionRoot";
import {
  bool,
  catalogTypeName,
  children,
  marker,
  renderAll,
} from "../delegatedDom.base";
import { CatalogImageCropper } from "../imageCropper.components";
import { chrome, type DelegatedDomBinding } from "../delegatedDom.runtime";
import { markerWrap } from "./delegated.shared.markerWrap";

/** RAC `acceptedFileTypes` from the panel's comma-separated text (`image/png, .pdf`). */
const fileTypes = (value: unknown) => {
  const types = String(value ?? "")
    .split(",")
    .map((type) => type.trim())
    .filter(Boolean);
  return types.length ? types : undefined;
};

export const DELEGATED_UPLOAD: Record<string, DelegatedDomBinding> = {
  // S2 체크리스트 §4.1 (2026-11-22): RAC FileTrigger around its own children — the origin's S2
  //   Button (`FileTrigger > Button`); it draws nothing of its own.
  filetrigger: {
    render: (input) => {
      const props = input.node.props;
      return markerWrap(
        input,
        createElement(
          FileTriggerIntake as ElementType,
          {
            allowsMultiple: bool(props.allowsMultiple),
            acceptDirectory: bool(props.acceptDirectory),
            defaultCamera: props.defaultCamera,
            acceptedFileTypes: fileTypes(props.acceptedFileTypes),
          },
          ...renderAll(input),
        ),
      );
    },
  },
  imagecropper: {
    render: (input) => {
      const host = marker(input);
      const graph = input.root.runtime.graph;
      const owner = input.root.domInputs.get(input.node.parentId);
      const ownerSource = owner && graph.getEntry(owner.sourceId);
      const childSource = graph.getEntry(input.node.sourceId);
      const cropOptions = { ...input.node.props };
      if (
        ownerSource?.kind === "node" &&
        ownerSource.definitionId === IMAGE_CROPPER_ORIGIN_ID
      ) {
        // A placed palette origin owns a materialized Cropper, including in
        // documents saved before the origin exposed these authoring fields.
        for (const key of Object.keys(IMAGE_CROPPER_ORIGIN_PROPS)) {
          if (
            childSource?.kind === "node" &&
            childSource.props[key]?.kind === "set"
          )
            continue;
          const written = ownerSource.props[key];
          const value =
            owner?.props[key] ??
            (written?.kind === "set" ? written.value : undefined);
          const type =
            IMAGE_CROPPER_ORIGIN_PROPS[
              key as keyof typeof IMAGE_CROPPER_ORIGIN_PROPS
            ];
          if (
            (typeof value === "string" && type === "string") ||
            (typeof value === "number" && type === "number")
          ) {
            cropOptions[key] = value;
          }
        }
      }
      return createElement(
        CatalogImageCropper,
        {
          ...host,
          slot: host.slot ?? undefined,
          ...chrome(input, "ImageCropper"),
          style: input.style,
          cropOptions,
        },
        ...renderAll(input),
      );
    },
  },
  fileupload: {
    render: (input) => {
      const props = input.node.props;
      const list = children(input);
      const isInput = (child: CatalogConsumerNode) =>
        FILE_UPLOAD_INPUT_CHILD_TYPES.has(catalogTypeName(input.root, child));
      return createElement(FileUpload as ElementType, {
        ...marker(input),
        style: input.style,
        endpoint: props.endpoint,
        chunkSize: props.chunkSize,
        parallelUploads: props.parallelUploads,
        maxFileSize: props.maxFileSize,
        autoProceed: props.autoProceed,
        retryDelays: Array.isArray(props.retryDelays)
          ? props.retryDelays
          : undefined,
        showPreview: props.showPreview,
        isDisabled: bool(props.isDisabled),
        variant: props.variant,
        size: props.size,
        inputSurface: renderAll(input, list.filter(isInput)),
        sampleRows: renderAll(
          input,
          list.filter((child) => !isInput(child)),
        ),
      });
    },
  },
};
