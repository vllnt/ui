import { useState } from "react";

import { createPortal } from "react-dom";

import { VideoEmbed } from "./video-embed";

/**
 * A same-origin iframe that hosts its own document. Its head copies the page
 * stylesheets and theme class so Tailwind classes apply inside it.
 */
function copyPageStyles(host: Document) {
  document.querySelectorAll("link[rel=stylesheet], style").forEach((node) => {
    host.head.append(node.cloneNode(true));
  });
  host.documentElement.className = document.documentElement.className;
}

/** A page button and a player, both portalled into the document of an iframe. */
export function PortalledPlayer({ src }: { src: string }) {
  const [host, setHost] = useState<Document | null>(null);

  return (
    <>
      <iframe
        className="h-[480px] w-[400px]"
        onLoad={(event) => {
          const document_ = event.currentTarget.contentDocument;
          if (!document_) return;
          copyPageStyles(document_);
          setHost(document_);
        }}
        srcDoc="<!doctype html><title>Host document</title>"
        title="Host document"
      />
      {host
        ? createPortal(
            <>
              <button type="button">Before portalled player</button>
              <VideoEmbed src={src} title="Portalled video" type="custom" />
            </>,
            host.body,
          )
        : null}
    </>
  );
}
