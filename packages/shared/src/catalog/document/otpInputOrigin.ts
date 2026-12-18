import { OTP_DEFAULT_CONTROL_WIDTH } from "./otpInput";
import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-otpinput";
const ID = "lib:definition:origin-component-otpinput";

export const OTP_INPUT_DEFINITION: LibraryDefinition = {
  id: ID,
  name: "OtpInput",
  mode: "composite",
  accepts: {
    label: "string",
    description: "string",
    errorMessage: "string",
    name: "string",
    value: "string",
  },
  defaults: {
    label: "One-time code",
    description: "",
    errorMessage: "",
    value: "",
  },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

export const OTP_INPUT_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-OtpInput",
    children: [
      `${ROOT}__label`,
      `${ROOT}__control`,
      `${ROOT}__description`,
      `${ROOT}__error`,
    ],
    props: { label: "One-time code" },
    localizedProps: { label: { ko: "일회용 코드" } },
    visual: {},
  },
  {
    id: `${ROOT}__label`,
    definitionId: "lib:definition:origin-component-label",
    children: [],
    props: { children: "{label}" },
    visual: {},
  },
  {
    id: `${ROOT}__control`,
    definitionId: "lib:definition:origin-component-input",
    children: [],
    props: {},
    // (no height: the control's is the OtpInput rule's — `[data-otp-control]` · `runtime/otpCell.ts`)
    visual: {
      width: OTP_DEFAULT_CONTROL_WIDTH,
    },
  },
  {
    id: `${ROOT}__description`,
    definitionId: "lib:definition:origin-component-description",
    children: [],
    props: { children: "{description}" },
    presentWhen: "nonEmptyText",
    visual: {},
  },
  {
    id: `${ROOT}__error`,
    definitionId: "lib:definition:origin-component-fielderror",
    children: [],
    props: { children: "{errorMessage}" },
    visual: {},
  },
];
