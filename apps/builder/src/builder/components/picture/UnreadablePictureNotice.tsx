import { useSyncExternalStore } from "react";
import { Button } from "react-aria-components/Button";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { useI18n } from "@/i18n";
import {
  isUnreadablePicture,
  subscribeUnreadablePictures,
} from "../../workspace/canvas/skia/unreadablePictures";
import "./UnreadablePictureNotice.css";

/**
 * Why the Canvas shows a placeholder for this address (`unreadablePictures.ts`), and the way out: the
 * picture as a file of the project. Nothing while the Canvas draws it. Without `onFile` (the address comes
 * from data) the words alone.
 */
export function UnreadablePictureNotice({
  url,
  onFile,
}: {
  url: unknown;
  onFile?: (file: File) => void;
}) {
  const unreadable = useSyncExternalStore(subscribeUnreadablePictures, () =>
    isUnreadablePicture(url),
  );
  return unreadable ? <Notice onFile={onFile} /> : null;
}

function Notice({ onFile }: { onFile?: (file: File) => void }) {
  const { t } = useI18n();
  return (
    <div className="unreadable-picture-notice">
      <p role="status">{t("pictureNotice.unreadable")}</p>
      {onFile && (
        <FileTrigger
          acceptedFileTypes={["image/*"]}
          onSelect={(files) => {
            const file = files?.[0];
            if (file?.type.startsWith("image/")) onFile(file);
          }}
        >
          <Button className="control-button">
            {t("pictureNotice.upload")}
          </Button>
        </FileTrigger>
      )}
    </div>
  );
}
