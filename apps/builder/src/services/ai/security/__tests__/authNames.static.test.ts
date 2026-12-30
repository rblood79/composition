/**
 * ADR-356 §6.4 — what one part of the product knows as a credential, the public-value gate knows
 * too: the names the Auth tab reads as an API key and the ones hidden from the AI are in its list.
 */
import { expect, it } from "vitest";
import { AUTH_NAMES } from "../../../../../../../packages/shared/src/upload/plaintextTokenGate";
import {
  API_KEY_HEADERS,
  API_KEY_QUERIES,
  AUTH_HEADER,
} from "../../../../builder/panels/datatable/editors/authPreset";
import {
  AUTH_BODY_KEYS,
  AUTH_HEADER_KEYS,
  AUTH_QUERY_KEYS,
} from "../redactEndpointAuth";

it("the gate's names hold every name the Auth tab and the redactor know", () => {
  const known = [
    AUTH_HEADER,
    ...API_KEY_HEADERS,
    ...API_KEY_QUERIES,
    ...AUTH_HEADER_KEYS,
    ...AUTH_QUERY_KEYS,
    ...AUTH_BODY_KEYS,
  ].map((name) => name.toLowerCase());
  expect(known.filter((name) => !AUTH_NAMES.has(name))).toEqual([]);
  expect(AUTH_NAMES.size).toBe(28);
});
