/**
 * ADR-353 Phase 3 — a rule row of the build-time table as a stored form (JSON), for the row groups a
 * Publish document installs. Build-time only (the generator · the tests): the runtime side is
 * `scopedRuleTableSource.ts` `installStoredRuleRows`.
 *
 * The evaluated table holds its device-dependent lengths as getters and the values another value says
 * as derived copies — a plain JSON round trip would fix a getter to one number (a Button's M
 * `paddingX` would stay 16). So: the derived copies are stripped (`stripRuleCopies`), a length getter
 * is stored as the form it was written with (`{ $length }` — one of the four authoring forms), and a
 * key whose value is `undefined` is stored as a sentinel (JSON drops the key). Anything this cannot
 * say — a function, a getter without a length ref, a ref no form writes — throws: the build fails
 * rather than ship a row that reads differently.
 */
import {
  isFilledSizeKey,
  parseRuleLengthTerms,
  ruleSizeLengthRef,
  type RuleLengthForm,
} from "@composition/rendering";
import { STORED_UNDEFINED } from "../designSystem/storedRule";
import { stripRuleCopies } from "../rule/ruleCopies";

/** The authoring form that writes `ref` (`ofHeight` · `scaled` · `em` · `centerPadding`). */
function lengthFormOf(ref: string): RuleLengthForm | undefined {
  const parsed = parseRuleLengthTerms(ref);
  if (!parsed || parsed.add !== 0) return undefined;
  const pair = (text: string) =>
    text.split("/").map(Number) as unknown as [number, number];
  const base = (term: { base: unknown }) =>
    String(term.base).replace(/^\{|\}$/g, "");
  if (parsed.terms.length === 1) {
    const term = parsed.terms[0]!;
    const ratio = pair(term.ratioText);
    if (base(term) === "size.unit" && ratio[1] === 1 && !term.touch)
      return { scaled: ratio[0] };
    if (/^size\.height\./.test(base(term)) && !term.touch)
      return { ofHeight: ratio };
    if (/^typography\.text-/.test(base(term)))
      return {
        em: ratio,
        ...(term.touch ? { touch: { em: pair(term.touch.ratioText) } } : {}),
      };
    return undefined;
  }
  if (parsed.terms.length === 2) {
    const [first, second] = parsed.terms as [
      (typeof parsed.terms)[number],
      (typeof parsed.terms)[number],
    ];
    const height = /^size\.height\.([A-Z]+)$/.exec(base(first));
    const font = /^typography\.(text-[a-z0-9-]+?)--line-height$/.exec(
      base(second),
    );
    if (
      height &&
      font &&
      first.ratio === 0.5 &&
      second.ratio === -0.5 &&
      !first.touch &&
      !second.touch
    )
      return { center: { height: height[1], font: font[1] } };
  }
  return undefined;
}

function store(value: unknown, path: string): unknown {
  if (typeof value === "function")
    throw new Error(`[ADR-353] a function in a rule row: ${path}`);
  if (Array.isArray(value))
    return value.map((item, index) => store(item, `${path}.${index}`));
  if (typeof value !== "object" || value === null) return value;
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null)
    throw new Error(`[ADR-353] not a plain object in a rule row: ${path}`);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    const at = `${path}.${key}`;
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    if (descriptor.get) {
      // (a key the size left out — given from the default size when the row is installed again)
      if (isFilledSizeKey(value, key)) continue;
      const ref = ruleSizeLengthRef(value, key);
      const form = ref ? lengthFormOf(ref) : undefined;
      if (!form)
        throw new Error(
          `[ADR-353] a getter no length form writes: ${at}${ref ? ` = ${ref}` : ""}`,
        );
      out[key] = { $length: form };
      continue;
    }
    out[key] =
      descriptor.value === undefined
        ? { [STORED_UNDEFINED]: true }
        : store(descriptor.value, at);
  }
  return out;
}

/** The stored form of one row of the evaluated table. */
export function storeRuleRow(type: string, row: unknown): unknown {
  return store(stripRuleCopies(type, row), type);
}
