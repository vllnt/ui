import { ShareDialog } from "./share-dialog";

export function ShareDialogPreview() {
  return (
    <ShareDialog
      open
      platforms={[
        {
          buildUrl: (pageUrl) => `/share?url=${encodeURIComponent(pageUrl)}`,
          key: "example",
          label: "Example",
        },
      ]}
    />
  );
}
