import type { SampleWorldInput } from "./types";
export interface SampleWorld {
  readonly input: SampleWorldInput;
}
export const createSampleWorld = (input: SampleWorldInput): SampleWorld => ({
  input,
});
