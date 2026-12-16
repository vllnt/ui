export type DocsPage = {
  readonly description: string;
  readonly slug: string;
  readonly title: string;
};

export const DOCS_PAGES: readonly DocsPage[] = [
  {
    description:
      "Install @vllnt/ui with pnpm and Tailwind CSS, or copy your first registry component with the shadcn CLI.",
    slug: "installation",
    title: "Installation",
  },
  {
    description:
      "Use the shadcn CLI with registry URLs, aliases, and repeatable team workflows.",
    slug: "cli",
    title: "CLI",
  },
  {
    description:
      "Customize design tokens, CSS variables, dark mode, and local themes for VLLNT UI.",
    slug: "theming",
    title: "Theming",
  },
  {
    description:
      "Build a site's header, footer, shared theme cookie and link events with SiteShell and SiteShellStatic.",
    slug: "site-shell",
    title: "Site shell",
  },
  {
    description:
      "One contract for voice, gesture, headset and agent input: four intents that run the same action as a key, through an IntentScope.",
    slug: "intents",
    title: "Input intents",
  },
  {
    description:
      "Place a SceneSpec in React Three Fiber with @vllnt/ui-3d: panels of real DOM, depth layers, an accessible mirror and headset intents.",
    slug: "ui-3d",
    title: "3D scenes",
  },
  {
    description:
      "Draw a SceneSpec on iOS and Android with SceneList, a list of glass panels with one button per intent.",
    slug: "scene-list",
    title: "Scene list on native",
  },
  {
    description:
      "Understand the /r/registry.json schema and how to build a compatible registry surface.",
    slug: "registry",
    title: "Registry",
  },
  {
    description:
      "Learn component anatomy, accessibility expectations, composition patterns, and test coverage.",
    slug: "components",
    title: "Components",
  },
  {
    description:
      "Use llms.txt, llms-full.txt, MCP, and registry JSON from AI coding agents.",
    slug: "agents",
    title: "Agents",
  },
  {
    description:
      "Set up the repository, run the dev loop, follow story conventions, and prepare PRs.",
    slug: "contributing",
    title: "Contributing",
  },
  {
    description:
      "Track release notes from CHANGELOG.md and the package changelog for each published version.",
    slug: "changelog",
    title: "Changelog",
  },
  {
    description:
      "Answers to common questions about licensing, peer dependencies, RSC, Tailwind, and support.",
    slug: "faq",
    title: "FAQ",
  },
];

export function getDocsPage(slug: string): DocsPage | undefined {
  return DOCS_PAGES.find((page) => page.slug === slug);
}

/**
 * Public URL of a docs page. `/docs/changelog` answers with a permanent
 * redirect to `/changelog`, so links point at the final URL.
 */
export function getDocsPath(page: DocsPage): string {
  return page.slug === "changelog" ? "/changelog" : `/docs/${page.slug}`;
}
