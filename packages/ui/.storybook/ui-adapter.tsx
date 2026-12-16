/**
 * The framework adapter in Storybook: every story renders inside a
 * `UIProvider` whose parts are the same functional stubs main.ts aliases
 * `next/*` to (next-stubs.ts, next-image-stub.ts). Links render anchors, the
 * path comes from `setMockPathname`, and navigation logs to the console.
 */
import type { Decorator } from '@storybook/react-vite'

import { type Navigate, type UIAdapter, UIProvider } from '../src/lib/ui-adapter'
import Image from './next-image-stub'
import { Link, usePathname, useRouter, useSearchParams } from './next-stubs'

function useStoryNavigate(): Navigate {
  const router = useRouter()
  return (href, { replace = false } = {}) => {
    if (replace) {
      router.replace(href)
    } else {
      router.push(href)
    }
  }
}

const storyAdapter: UIAdapter = {
  Image,
  Link,
  useNavigate: useStoryNavigate,
  usePathname,
  useSearchParams,
}

/** Renders the story inside a `UIProvider` with the Storybook stub adapter. */
export const withUIAdapter: Decorator = (Story) => (
  <UIProvider adapter={storyAdapter}>
    <Story />
  </UIProvider>
)
