/**
 * ADR-359 §8.4 — where the stored contract comes from: the recorded file. The Publish build swaps this
 * module for `scope/publishedContractSource.ts` (`publishDefinitionSeams`).
 */
import { STORED_RULE_CONTRACT_JSON } from "./generated/storedRuleContract";

export const STORED_CONTRACT: string | undefined = STORED_RULE_CONTRACT_JSON;
