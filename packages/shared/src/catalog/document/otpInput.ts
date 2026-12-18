export const OTP_CODE_LENGTH = 6;
export const OTP_MAX_CODE_LENGTH = 16;
export const OTP_DEFAULT_CONTROL_WIDTH = 212;

const characterSets = {
  digits: "[0-9]",
  letters: "[A-Za-z]",
  alphanumeric: "[A-Za-z0-9]",
} as const;

interface OtpCodeProps {
  maxLength?: unknown;
  pattern?: unknown;
  customPattern?: unknown;
}

function safeCharacterClass(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 100) return undefined;
  if (!/^\[(?:[A-Za-z0-9_ .-]|\\[\-_.])+\]$/.test(value)) return undefined;
  // The class is repeated in a native HTML pattern. Validate its syntax with
  // the same Unicode Sets flag browsers use for pattern.
  try {
    new RegExp(value, "v");
    return value;
  } catch {
    return undefined;
  }
}

export function catalogOtpConfig(props: OtpCodeProps) {
  const length =
    typeof props.maxLength === "number" && Number.isFinite(props.maxLength)
      ? Math.min(OTP_MAX_CODE_LENGTH, Math.max(1, Math.trunc(props.maxLength)))
      : OTP_CODE_LENGTH;
  const pattern =
    props.pattern === "letters" ||
    props.pattern === "alphanumeric" ||
    props.pattern === "custom"
      ? props.pattern
      : "digits";
  const characterClass =
    pattern === "custom"
      ? (safeCharacterClass(props.customPattern) ?? characterSets.digits)
      : characterSets[pattern];
  return { length, pattern, characterClass };
}

export function catalogOtpCode(
  value: unknown,
  props: OtpCodeProps = {},
): string {
  if (typeof value !== "string") return "";
  const { length, characterClass } = catalogOtpConfig(props);
  const characters = new RegExp(characterClass, "gu");
  let code = "";
  for (
    let match = characters.exec(value);
    match;
    match = characters.exec(value)
  ) {
    code += match[0];
    if (code.length === length) break;
  }
  return code;
}

export function catalogOtpDigits(
  value: unknown,
  props: OtpCodeProps = {},
): string[] {
  const code = catalogOtpCode(value, props);
  return catalogOtpCells(code, catalogOtpConfig(props).length);
}

export function catalogOtpCells(code: string, length: number): string[] {
  return Array.from({ length }, (_, index) => code[index] ?? "");
}
