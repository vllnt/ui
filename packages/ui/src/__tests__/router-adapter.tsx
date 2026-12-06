import type { ReactElement, ReactNode } from "react";

import {
  type AdapterImageProps,
  type AdapterLinkProps,
  type UIAdapter,
  UIProvider,
} from "../lib/ui-adapter";

/** A router link that marks its anchor, so a test can spot it. */
function RouterLink({
  children,
  prefetch,
  ...props
}: AdapterLinkProps): ReactElement {
  return (
    <a data-prefetch={String(prefetch)} data-router-link="" {...props}>
      {children}
    </a>
  );
}

/** A router image that marks its `<img>`, so a test can spot it. */
function RouterImage({
  alt,
  priority,
  ...props
}: AdapterImageProps): ReactElement {
  return (
    <img
      alt={alt}
      data-priority={String(priority)}
      data-router-image=""
      {...props}
    />
  );
}

const ROUTER_ADAPTER: UIAdapter = { Image: RouterImage, Link: RouterLink };

/**
 * Wraps `children` in a `UIProvider` whose links and images carry
 * `data-router-link` and `data-router-image`. Pass it as the `wrapper` of a
 * render to prove a component reaches links and images through the adapter.
 */
export function WithRouterAdapter({
  children,
}: {
  children?: ReactNode;
}): ReactElement {
  return <UIProvider adapter={ROUTER_ADAPTER}>{children}</UIProvider>;
}
