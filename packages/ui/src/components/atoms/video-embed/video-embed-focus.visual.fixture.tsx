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
 * A same-origin iframe that hosts its own document, with a page button on each
 * side. React portals a player into that document, behind a host button unless
 * `withHostButton` is false. With `withPagePlayer`, a second player also sits
 * in the page itself.
 */
export function PortalledPlayer({
  src,
  withHostButton = true,
  withPagePlayer = false,
}: {
  src: string;
  withHostButton?: boolean;
  withPagePlayer?: boolean;
}) {
  const [host, setHost] = useState<Document | null>(null);

  return (
    <>
      {withPagePlayer ? (
        <VideoEmbed src={src} title="Page video" type="custom" />
      ) : null}
      <button type="button">Before host document</button>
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
      <button type="button">After host document</button>
      {host
        ? createPortal(
            <>
              {withHostButton ? (
                <button type="button">Before portalled player</button>
              ) : null}
              <VideoEmbed src={src} title="Portalled video" type="custom" />
            </>,
            host.body,
          )
        : null}
    </>
  );
}
