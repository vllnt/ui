import { CodeBlock } from "@vllnt/ui";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageShell } from "@/components/page-shell";
import { Link, type Locale, routing } from "@/i18n/routing";
import { resolveAiComponent } from "@/lib/ai-seo";
import { breadcrumbTrailLd, faqPageLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/og";
import { languageAlternates } from "@/lib/seo";
import { getSidebarSections } from "@/lib/sidebar-sections";
import {
  getUseCase,
  getUseCasePath,
  USE_CASE_LOCALES,
  USE_CASES,
} from "@/lib/use-cases";

type Props = {
  readonly params: Promise<{ locale: Locale; slug: string }>;
};

/** `generateStaticParams` covers every use case, so an unknown slug is a 404 that no cache stores. */
export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    USE_CASES.map((useCase) => ({ locale, slug: useCase.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const useCase = getUseCase(slug);
  if (!useCase) {
    return {};
  }

  const pathname = getUseCasePath(useCase);

  return pageMetadata({
    alternates: {
      languages: languageAlternates(pathname, USE_CASE_LOCALES),
    },
    locale,
    og: {
      description: useCase.description,
      title: useCase.title,
      type: "page",
    },
    pathname,
    title: `${useCase.title} | VLLNT UI`,
  });
}

export default async function UseCasePage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("pages.build");

  const useCase = getUseCase(slug);
  if (!useCase) {
    notFound();
  }

  const components = useCase.componentSlugs.flatMap((componentSlug) => {
    const resolved = resolveAiComponent(componentSlug);
    return resolved ? [resolved] : [];
  });

  const installCommand = components
    .map(
      (component) =>
        `pnpm dlx shadcn@latest add https://ui.vllnt.com/r/${component.name}.json`,
    )
    .join("\n");

  return (
    <PageShell
      jsonLd={[
        breadcrumbTrailLd(locale, [
          { name: "AI components", path: "/ai" },
          { name: useCase.title, path: `/build/${useCase.slug}` },
        ]),
        faqPageLd(useCase.faq),
      ]}
      sections={await getSidebarSections(undefined, locale)}
    >
      <div className="mx-auto max-w-4xl px-4 py-16 lg:px-8">
        <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Link className="hover:text-foreground" href="/families/ai">
            {t("breadcrumb")}
          </Link>
        </p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight md:text-5xl">
          {useCase.title}
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">{useCase.intro}</p>

        {/* Components used */}
        <h2 className="mt-14 text-2xl font-semibold">
          {t("componentsHeading")}
        </h2>
        <ul className="mt-6 space-y-3">
          {components.map((component) => (
            <li key={component.name}>
              <Link
                className="group flex flex-col rounded-lg border border-border p-5 hover:border-foreground/40"
                href={`/components/${component.name}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium">{component.title}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-2 text-sm text-muted-foreground">
                  {component.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Install */}
        <h2 className="mt-14 text-2xl font-semibold">{t("installHeading")}</h2>
        <p className="mt-2 text-muted-foreground">{t("installDescription")}</p>
        <div className="mt-4">
          <CodeBlock language="bash">{installCommand}</CodeBlock>
        </div>

        {/* FAQ */}
        <h2 className="mt-14 text-2xl font-semibold">{t("faqHeading")}</h2>
        <dl className="mt-6 space-y-6">
          {useCase.faq.map((item) => (
            <div key={item.question}>
              <dt className="font-medium">{item.question}</dt>
              <dd className="mt-2 text-muted-foreground">{item.answer}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-14 border-t border-border pt-8">
          <Link
            className="inline-flex items-center gap-1 font-medium text-foreground underline"
            href="/families/ai"
          >
            {t("browseAll")}
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
