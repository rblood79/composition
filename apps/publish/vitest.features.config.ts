/**
 * ADR-353 Phase 4 — the tests of a Publish tab's feature units run on the module graph the Publish
 * build makes: the manifest's modules behind their stand-ins (`apps/builder/vite.publishFeatures.ts`).
 * (`PUBLISH_FEATURES_MANIFEST` — another manifest: the generator's candidates, to make the table.)
 */
import { defineConfig } from "vitest/config";
import {
  publishFeatureSeams,
  readPublishFeatureManifest,
} from "../builder/vite.publishFeatures.ts";

export default defineConfig({
  plugins: [
    publishFeatureSeams(
      readPublishFeatureManifest(
        process.env.PUBLISH_FEATURES_MANIFEST || undefined,
      ),
    ),
  ],
  test: {
    // (no transform cache on disk: a cached module keeps the stand-in imports of the manifest it was
    //  made with — the key is the file's text, not the manifest's — so a later run with another
    //  manifest asked for a stand-in this one does not hold)
    fsModuleCache: false,
    // (no setup file: a test installs the units it measures before it draws)
    include: ["src/__features__/**/*.test.tsx"],
  },
});
