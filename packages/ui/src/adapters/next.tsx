"use client";

/**
 * The Next.js adapter, imported as `@vllnt/ui/adapters/next`: components get
 * `next/link`, `next/image` and the App Router's navigation hooks.
 *
 * @example
 * // app/layout.tsx
 * import { NextAdapter } from "@vllnt/ui/adapters/next";
 *
 * <body><NextAdapter>{children}</NextAdapter></body>
 */

import { type ReactElement, type ReactNode, useCallback } from "react";

import NextImage from "next/image";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { type Navigate, type UIAdapter, UIProvider } from "../lib/ui-adapter";

function useNextNavigate(): Navigate {
  const router = useRouter();
  return useCallback<Navigate>(
    (href, { replace = false, scroll = true } = {}) => {
      if (replace) {
        router.replace(href, { scroll });
      } else {
        router.push(href, { scroll });
      }
    },
    [router],
  );
}

const nextAdapter: UIAdapter = {
  Image: NextImage,
  Link: NextLink,
  useNavigate: useNextNavigate,
  usePathname,
  useSearchParams,
};

export type NextAdapterProps = {
  children?: ReactNode;
};

/**
 * Gives every component below it Next.js links, images and navigation. Put it
 * in the root layout, around the app.
 *
 * @param props - `children`: the app.
 * @returns The app inside a `UIProvider` with the Next.js adapter.
 */
export function NextAdapter({ children }: NextAdapterProps): ReactElement {
  return <UIProvider adapter={nextAdapter}>{children}</UIProvider>;
}
