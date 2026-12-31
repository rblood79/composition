/** ADR-356 §9 — `bundle.json`: what a delivered folder holds, for a person or a tool that checks it. */
import { sha256Hex } from "@composition/shared/assets";
import { BUNDLE_CONFIG_SOURCE } from "../../../../../packages/shared/src/collections/bundleConfig";

export const BUNDLE_RECORD = "bundle.json";
export const BUNDLE_CONFIG = BUNDLE_CONFIG_SOURCE;
export const BUNDLE_CONFIG_EXAMPLE = "config.example.json";

export interface BundleFile {
  path: string;
  bytes: number;
  sha256: string;
}
export interface BundleRecord {
  formatVersion: 1;
  exportedAt: string;
  runtime: { buildId: string };
  project: { id: string; name: string; revision: number };
  /** Counts only — no names, no values. */
  checks: { blocked: number; notices: number };
  /** Every file of the bundle as it was finished; not this record, not `config.json` (the customer's). */
  files: BundleFile[];
  /** While a folder is being written: earlier files not cleared yet. A finished bundle has none. */
  pending?: BundleFile[];
  /** Only while creating config.json in a folder that had none. Never part of a finished record. */
  pendingConfig?: true;
}

/**
 * A path inside the bundle, as this product writes one: relative, no `.` · `..` step, no empty step, and
 * neither the record nor the customer's file.
 */
export function isBundlePath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    /^[\w@+~-][\w@+~.-]*(?:\/[\w@+~-][\w@+~.-]*)*$/.test(path) &&
    path !== BUNDLE_RECORD &&
    path !== BUNDLE_CONFIG
  );
}

const isFile = (value: unknown): value is BundleFile => {
  const file = value as Partial<BundleFile> | null;
  return (
    isBundlePath(file?.path) &&
    typeof file.bytes === "number" &&
    typeof file.sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(file.sha256)
  );
};

/** The record in a folder's `bundle.json`, or `null` when it is not one of this format. */
export function parseBundleRecord(bytes: Uint8Array): BundleRecord | null {
  try {
    const value = JSON.parse(
      new TextDecoder().decode(bytes),
    ) as Partial<BundleRecord> | null;
    return value?.formatVersion === 1 &&
      typeof value.project?.id === "string" &&
      Array.isArray(value.files) &&
      value.files.every(isFile) &&
      (value.pendingConfig === undefined || value.pendingConfig === true) &&
      (value.pending === undefined ||
        (Array.isArray(value.pending) && value.pending.every(isFile)))
      ? (value as BundleRecord)
      : null;
  } catch {
    return null;
  }
}

export const encodeJson = (value: unknown): Uint8Array =>
  new TextEncoder().encode(`${JSON.stringify(value, null, 2)}\n`);

export async function bundleFile(
  path: string,
  bytes: Uint8Array,
): Promise<BundleFile> {
  return { path, bytes: bytes.byteLength, sha256: await sha256Hex(bytes) };
}
