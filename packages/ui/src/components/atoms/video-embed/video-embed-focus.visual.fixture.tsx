import { useState } from "react";

import { createPortal } from "react-dom";

import { VideoEmbed } from "./video-embed";

/** Copies the page stylesheets and theme class into `host`, so Tailwind classes apply there. */
function copyPageStyles(host: Document) {
  document.querySelectorAll("link[rel=stylesheet], style").forEach((node) => {
    host.head.append(node.cloneNode(true));
  });
  host.documentElement.className = document.documentElement.className;
}

/**
 * A same-origin iframe that hosts its own document. React portals a page
 * button and a player into that document. With `withPagePlayer`, a second
 * player also sits in the page itself.
 */
export function PortalledPlayer({
  src,
  withPagePlayer = false,
}: {
  src: string;
  withPagePlayer?: boolean;
}) {
  const [host, setHost] = useState<Document | null>(null);

  return (
    <>
      {withPagePlayer ? (
        <VideoEmbed src={src} title="Page video" type="custom" />
      ) : null}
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
