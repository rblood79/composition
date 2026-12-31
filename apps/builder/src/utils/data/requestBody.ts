import { credentialGrade } from "../../../../../packages/shared/src/upload/plaintextTokenGate";

/** The same encoding when taking credentials out and filling them back in. A pasted
 * text body can be labelled as a form by the cURL parser, even for a padded Basic value. */
export function requestBodyFormat(body: string): "json" | "form" | "text" {
  if (/^\s*[{["]/.test(body)) return "json";
  if (
    body.includes("=") &&
    !/^\s*</.test(body) &&
    credentialGrade("", body) !== "credential"
  )
    return "form";
  return "text";
}
