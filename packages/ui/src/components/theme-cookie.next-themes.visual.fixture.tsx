import { type ReactElement, useState } from "react";

import { renderToString } from "react-dom/server";

import { SiteShell } from "./templates/site-shell/site-shell";
import { SiteShellStatic } from "./templates/site-shell-static/site-shell-static";

/**
 * Which shell a visit renders: the full shell, the static shell, or the full
 * shell with no `themeCookie`, the control that shows the prop does the work.
 */
export type VisitKind = "full" | "none" | "static";

const OPTIONS = { dark: "Dark", light: "Light", system: "System" };

/**
 * Written into the head of a visit, before any script of the shell. It records
 * the `html` class on every change and at DOMContentLoaded.
 */
const HEAD_PROBE = `
window.__probe = { beforeContent: null, cookie: null, domContentLoaded: null, firstFrame: null, log: [], stored: null };
new MutationObserver(function () { window.__probe.log.push(document.documentElement.className); })
  .observe(document.documentElement, { attributeFilter: ["class"], attributes: true });
document.addEventListener("DOMContentLoaded", function () {
  window.__probe.domContentLoaded = document.documentElement.className;
});
`;

/**
 * Runs after the scripts of the shell and before the page content. It records
 * the class there and at the first frame that can show content. A frame the
 * browser paints before it parses the body shows nothing, so that frame is no
 * flash, and a busy machine paints one now and then.
 */
const BEFORE_CONTENT_PROBE = `
window.__probe.beforeContent = document.documentElement.className;
requestAnimationFrame(function () {
  window.__probe.firstFrame = document.documentElement.className;
  window.__probe.stored = localStorage.getItem("theme");
  window.__probe.cookie = document.cookie;
});
`;

function BeforeContent(): ReactElement {
  return <script dangerouslySetInnerHTML={{ __html: BEFORE_CONTENT_PROBE }} />;
}

function shellOf(kind: VisitKind, cookieName: string): ReactElement {
  const page = <p>Page text</p>;
  const footer = <footer>Footer</footer>;
  if (kind === "static") {
    return (
      <SiteShellStatic
        footer={footer}
        header={<BeforeContent />}
        skipLabel="Skip to content"
        themeCookie={{ name: cookieName }}
      >
        {page}
      </SiteShellStatic>
    );
  }
  return (
    <SiteShell
      footer={footer}
      header={<BeforeContent />}
      skipLabel="Skip to content"
      {...(kind === "full" ? { themeCookie: { name: cookieName } } : {})}
    >
      {page}
    </SiteShell>
  );
}

/**
 * The HTML a server sends for a visit: `renderToString` of the shell, in a
 * document the browser parses and runs like any page, scripts included.
 */
function visitDocument(kind: VisitKind, cookieName: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><script>${HEAD_PROBE}</script></head><body>${renderToString(shellOf(kind, cookieName))}</body></html>`;
}

type ThemeCookieVisitProps = {
  cookieName: string;
  kind: VisitKind;
};

/**
 * One visit to an app: a document that a browser parses, in a frame. A script
 * that React renders on the client never runs, so a visit has to come as HTML,
 * as it does from a server.
 */
export function ThemeCookieVisit({
  cookieName,
  kind,
}: ThemeCookieVisitProps): ReactElement {
  return (
    <iframe
      srcDoc={visitDocument(kind, cookieName)}
      style={{ border: 0, height: 160, width: 480 }}
      title="visit"
    />
  );
}

type ThemeCookieAppProps = {
  cookieName: string;
  maxAge: number;
};

/**
 * An app that hydrates the shell, with its theme control. A button opens a
 * visit to a second app of the same site, which shares the cookie name.
 */
export function ThemeCookieApp({
  cookieName,
  maxAge,
}: ThemeCookieAppProps): ReactElement {
  const [visiting, setVisiting] = useState(false);
  return (
    <>
      <SiteShell
        footer={<footer>Footer</footer>}
        header={<header>Header</header>}
        settings={{ theme: { label: "Theme", options: OPTIONS } }}
        skipLabel="Skip to content"
        themeCookie={{ maxAge, name: cookieName }}
      >
        <button
          onClick={() => {
            setVisiting(true);
          }}
          type="button"
        >
          Open a visit
        </button>
      </SiteShell>
      {visiting ? (
        <ThemeCookieVisit cookieName={cookieName} kind="full" />
      ) : null}
    </>
  );
}
