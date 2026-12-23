import { afterEach, expect, it } from "vitest";
import { injectPublishBaseStyles } from "../../../publish/src/publishBaseStyles";
import { injectPreviewBaseStyles } from "../../src/preview/baseStyles";

const frames: HTMLIFrameElement[] = [];

afterEach(() => {
  for (const frame of frames.splice(0)) frame.remove();
});

function textWithStyles(
  injectStyles: (doc: Document) => void,
): CSSStyleDeclaration {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  frames.push(frame);
  const doc = frame.contentDocument!;
  injectStyles(doc);
  const label = doc.createElement("span");
  label.textContent = "Label 본문";
  doc.body.appendChild(label);
  return frame.contentWindow!.getComputedStyle(label);
}

it("Preview Label은 실제 Publish stylesheet와 같은 font smoothing을 상속한다", () => {
  const preview = textWithStyles(injectPreviewBaseStyles);
  const publish = textWithStyles(injectPublishBaseStyles);
  expect(publish.getPropertyValue("-webkit-font-smoothing")).toBe(
    "antialiased",
  );
  expect(preview.getPropertyValue("-webkit-font-smoothing")).toBe(
    publish.getPropertyValue("-webkit-font-smoothing"),
  );
});
