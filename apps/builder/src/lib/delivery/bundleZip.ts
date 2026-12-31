import { packFilesZip } from "@composition/shared/assets";
import type { Bundle } from "./buildBundle";
import { BUNDLE_CONFIG, BUNDLE_RECORD, encodeJson } from "./bundleRecord";

/** Files a compressor does not make smaller. */
const PACKED = /\.(?:woff2?|png|jpe?g|gif|webp|avif)$/i;

export const bundleZip = (bundle: Bundle): Promise<Blob> =>
  packFilesZip(
    [
      ...bundle.files,
      [BUNDLE_CONFIG, bundle.config],
      [BUNDLE_RECORD, encodeJson(bundle.record)],
    ],
    {
      stored: (path) => PACKED.test(path),
      date: new Date(bundle.record.exportedAt),
    },
  );
