"use client";

/**
 * The framework adapter: how components render links and images and read or
 * change the current URL, without importing a framework's router.
 *
 * An app passes its router once, through `UIProvider`. With no provider, links
 * are plain anchors, images are lazy `<img>` elements and the hooks read the
 * browser's History API. A Next.js app wraps its root layout in `NextAdapter`
 * from `@vllnt/ui/adapters/next`.
 */

import {
  type AnchorHTMLAttributes,
  type ComponentType,
  createContext,
  type ImgHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";

/** Options for a navigation made through `useNavigate`. */
export type NavigateOptions = {
  /** Replace the current history entry instead of adding one. */
  replace?: boolean;
  /** Scroll to the top of the page after the navigation. Defaults to `true`. */
  scroll?: boolean;
};

/** Goes to `href`, as `useNavigate` returns it. */
export type Navigate = (href: string, options?: NavigateOptions) => void;

/** The props of `AdapterLink`, and of an adapter's `Link`. */
export type AdapterLinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> & {
  href: string;
  /** Router prefetching; the plain anchor ignores it. */
  prefetch?: boolean | null;
  ref?: Ref<HTMLAnchorElement>;
};

/** The props of `AdapterImage`, and of an adapter's `Image`. */
export type AdapterImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "alt" | "height" | "src" | "width"
> & {
  alt: string;
  height?: number;
  /** Load the image first, for an image in the first screen. */
  priority?: boolean;
  ref?: Ref<HTMLImageElement>;
  src: string;
  width?: number;
};

/**
 * What an app's router supplies. Every part is optional; a missing part falls
 * back to the browser default.
 *
 * Pass a module constant, never an object made during render: the hooks pick
 * the adapter's hook or the default one by what the adapter holds, and that
 * choice must stay the same on every render.
 */
export type UIAdapter = {
  Image?: ComponentType<AdapterImageProps>;
  Link?: ComponentType<AdapterLinkProps>;
  useNavigate?: () => Navigate;
  usePathname?: () => string;
  useSearchParams?: () => URLSearchParams;
};

export type UIProviderProps = {
  /** The app's router adapter. A module constant (see `UIAdapter`). */
  adapter: UIAdapter;
  children?: ReactNode;
};

const NO_ADAPTER: UIAdapter = {};

const AdapterContext = /* @__PURE__ */ createContext<UIAdapter>(NO_ADAPTER);

/**
 * Gives every component below it the app's links, images and navigation.
 *
 * @example
 * const adapter = { Link: RouterLink, usePathname: useRouterPathname };
 * <UIProvider adapter={adapter}><App /></UIProvider>
 */
export function UIProvider({
  adapter,
  children,
}: UIProviderProps): ReactElement {
  return (
    <AdapterContext.Provider value={adapter}>
      {children}
    </AdapterContext.Provider>
  );
}

/** A link through the adapter's `Link`, or a plain anchor. */
export function AdapterLink(props: AdapterLinkProps): ReactElement {
  const { Link } = useContext(AdapterContext);
  if (Link) return <Link {...props} />;
  const { children, href, prefetch: _prefetch, ...anchor } = props;
  /* `href` last, as `next/link` writes it, so server markup keeps its order. */
  return (
    <a {...anchor} href={href}>
      {children}
    </a>
  );
}

/** An image through the adapter's `Image`, or a lazy `<img>`. */
export function AdapterImage(props: AdapterImageProps): ReactElement {
  const { Image } = useContext(AdapterContext);
  if (Image) return <Image {...props} />;
  const { alt, priority, ...image } = props;
  return (
    <img
      alt={alt}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      loading={priority ? "eager" : "lazy"}
      {...image}
    />
  );
}

/*
 * The default location store: the browser URL, read with useSyncExternalStore.
 * `navigateWithHistory` and the browser's back and forward buttons change it.
 * An app whose router calls the History API itself supplies adapter hooks.
 */

const LOCATION_CHANGE = "ui-adapter:locationchange";

function subscribeToLocation(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(LOCATION_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(LOCATION_CHANGE, onChange);
  };
}

const readPathname = (): string => window.location.pathname;
const readSearch = (): string => window.location.search;
const serverLocation = (): string => "";

function useLocationPathname(): string {
  return useSyncExternalStore(
    subscribeToLocation,
    readPathname,
    serverLocation,
  );
}

function useLocationQuery(): URLSearchParams {
  const search = useSyncExternalStore(
    subscribeToLocation,
    readSearch,
    serverLocation,
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}

function navigateWithHistory(
  href: string,
  { replace = false, scroll = true }: NavigateOptions = {},
): void {
  if (replace) {
    window.history.replaceState(null, "", href);
  } else {
    window.history.pushState(null, "", href);
  }
  if (scroll) window.scrollTo(0, 0);
  window.dispatchEvent(new Event(LOCATION_CHANGE));
}

const useHistoryNavigate = (): Navigate => navigateWithHistory;

/*
 * Rules of hooks: React needs the same hooks in the same order on every
 * render, so no hook call may sit behind a condition. Each hook below picks
 * the adapter's hook or the default one, then calls the one it picked. The
 * adapter is a module constant, so each render makes the same pick and calls
 * the same hooks.
 */

/** The current path, without the query: `""` on the server with no adapter. */
export function usePathname(): string {
  const usePath = useContext(AdapterContext).usePathname ?? useLocationPathname;
  return usePath();
}

/** The current query, to read: changing it does not navigate. */
function useSearchParameters(): URLSearchParams {
  const useQuery =
    useContext(AdapterContext).useSearchParams ?? useLocationQuery;
  return useQuery();
}

export { useSearchParameters as useSearchParams };

/** A function that goes to a URL, as `navigate(href, { replace, scroll })`. */
export function useNavigate(): Navigate {
  const useAdapterNavigate =
    useContext(AdapterContext).useNavigate ?? useHistoryNavigate;
  return useAdapterNavigate();
}
