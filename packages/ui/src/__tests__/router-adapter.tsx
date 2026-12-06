import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
} from "react";

import {
  type AdapterImageProps,
  type AdapterLinkProps,
  type UIAdapter,
  UIProvider,
} from "../lib/ui-adapter";

/** The path the router reports, set by `routerAt`. */
const RouterPathContext = createContext("/");

/**
 * A router link that marks its anchor, so a test can spot it. It keeps the
 * click from navigating jsdom, as a client router does.
 */
function RouterLink({
  children,
  href,
  onClick,
  prefetch,
  ...props
}: AdapterLinkProps): ReactElement {
  return (
    <a
      data-prefetch={prefetch === undefined ? undefined : String(prefetch)}
      data-router-link=""
      {...props}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
    >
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

function useRouterPathname(): string {
  return useContext(RouterPathContext);
}

const ROUTER_ADAPTER: UIAdapter = {
  Image: RouterImage,
  Link: RouterLink,
  usePathname: useRouterPathname,
};

/**
 * Wraps `children` in a `UIProvider` whose links and images carry
 * `data-router-link` and `data-router-image`, at the path `/`. Pass it as the
 * `wrapper` of a render to prove a component reaches links and images through
 * the adapter.
 */
export function WithRouterAdapter({
  children,
}: {
  children?: ReactNode;
}): ReactElement {
  return <UIProvider adapter={ROUTER_ADAPTER}>{children}</UIProvider>;
}

/**
 * A `wrapper` like `WithRouterAdapter` whose `usePathname` returns `pathname`.
 *
 * @param pathname - The path the router reports.
 * @returns A wrapper component for a render.
 * @example
 * render(<Sidebar sections={sections} />, { wrapper: routerAt("/docs") });
 */
export function routerAt(
  pathname: string,
): (props: { children?: ReactNode }) => ReactElement {
  return function RouterAt({ children }) {
    return (
      <RouterPathContext.Provider value={pathname}>
        <WithRouterAdapter>{children}</WithRouterAdapter>
      </RouterPathContext.Provider>
    );
  };
}
