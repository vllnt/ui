"use client";

import { memo } from "react";

import { Check, ChevronRight, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { CARD_LINK_FOCUS_RING } from "../../../lib/card-link-focus-ring";
import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import type { HeadingTag } from "../../../lib/types";
import { Button } from "../../atoms/button/button";
import { ShareSection } from "../../atoms/share-section/share-section";
import { ProfileSection } from "../../molecules/profile-section/profile-section";

export type TutorialCompleteSection = {
  id: string;
  title: string;
};

export type TutorialCompleteRelatedContent = {
  href: string;
  title: string;
  type: string;
};

export type TutorialCompleteLabels = {
  backToTutorials: string;
  profileName: string;
  profileTagline: string;
  relatedContent: string;
  reviewSections: string;
  shareOn: string;
  shareTitle: string;
  startOver: string;
  tutorialComplete: string;
  tutorialFinished: string;
  youveCompletedAll: string;
  youveFinishedWith: string;
};

export type TutorialCompleteProps = {
  backHref: string;
  completedSections: Set<string>;
  completionPercent: number;
  labels: TutorialCompleteLabels;
  /** Link component (e.g., Next.js Link) */
  linkComponent?: React.ComponentType<{
    children: ReactNode;
    className?: string;
    href: string;
  }>;
  onGoToSection: (index: number) => void;
  onRestart: () => void;
  /** Profile config */
  profile?: {
    imageSource: string;
    socialLinks: { href: string; label: string }[];
  };
  relatedContent: TutorialCompleteRelatedContent[];
  /** Heading tag for review/related-content section labels. Defaults to `h3`. */
  sectionLabelAs?: HeadingTag;
  sections: TutorialCompleteSection[];
  shareUrl: string;
  title: string;
  /** Heading tag for the main completion title. Defaults to `h2`. */
  titleAs?: HeadingTag;
};

function DefaultLink({
  children,
  className,
  href,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}): React.ReactNode {
  return (
    <a className={className} href={href}>
      {children}
    </a>
  );
}

type LinkComponentType = NonNullable<TutorialCompleteProps["linkComponent"]>;

type CompletionStatusProps = Pick<
  TutorialCompleteProps,
  "completionPercent" | "labels" | "onRestart" | "title"
> & {
  TitleHeading: HeadingTag;
};

function CompletionStatus({
  completionPercent,
  labels,
  onRestart,
  title,
  TitleHeading,
}: CompletionStatusProps): React.ReactNode {
  const isFullyComplete = completionPercent === 100;

  return (
    <div className="text-center py-12">
      <div
        className={`inline-flex items-center justify-center size-20 rounded-full mb-6 ${
          isFullyComplete ? "bg-green-100 dark:bg-green-900/30" : "bg-muted"
        }`}
      >
        <Check
          className={`size-10 ${isFullyComplete ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}
        />
      </div>

      <TitleHeading className="text-3xl font-semibold mb-2">
        {isFullyComplete ? labels.tutorialComplete : labels.tutorialFinished}
      </TitleHeading>

      <p className="text-muted-foreground mb-6">
        {isFullyComplete
          ? `${labels.youveCompletedAll} "${title}"`
          : `${labels.youveFinishedWith} "${title}" (${completionPercent}%)`}
      </p>

      <Button className="gap-2" onClick={onRestart} variant="outline">
        <RotateCcw className="size-4" />
        {labels.startOver}
      </Button>
    </div>
  );
}

type ReviewSectionsProps = Pick<
  TutorialCompleteProps,
  "completedSections" | "onGoToSection" | "sections"
> & {
  label: string;
  SectionHeading: HeadingTag;
};

function ReviewSections({
  completedSections,
  label,
  onGoToSection,
  SectionHeading,
  sections,
}: ReviewSectionsProps): React.ReactNode {
  return (
    <div className="max-w-2xl mx-auto mt-8">
      <SectionHeading className="text-lg font-semibold mb-4">
        {label}
      </SectionHeading>
      <div className="space-y-2">
        {sections.map((section, index) => {
          const isCompleted = completedSections.has(section.id);
          return (
            <button
              className={`w-full flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-secondary/50 transition-colors text-left ${FOCUS_RING}`}
              key={section.id}
              onClick={() => {
                onGoToSection(index);
              }}
              type="button"
            >
              <div
                className={`flex-shrink-0 size-5 rounded-full border-2 flex items-center justify-center ${
                  isCompleted
                    ? "bg-foreground border-foreground"
                    : "border-muted-foreground"
                }`}
              >
                {isCompleted ? (
                  <Check className="size-3 text-background" />
                ) : null}
              </div>
              <span className="flex-1 truncate">{section.title}</span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

type RelatedContentListProps = {
  label: string;
  LinkComponent: LinkComponentType;
  relatedContent: TutorialCompleteRelatedContent[];
  SectionHeading: HeadingTag;
};

function RelatedContentList({
  label,
  LinkComponent,
  relatedContent,
  SectionHeading,
}: RelatedContentListProps): React.ReactNode {
  return (
    <div className="max-w-2xl mx-auto mt-12">
      <SectionHeading className="text-lg font-semibold mb-4">
        {label}
      </SectionHeading>
      <div className="space-y-2">
        {relatedContent.map((item) => (
          <LinkComponent
            className={`flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-secondary/50 transition-colors ${CARD_LINK_FOCUS_RING}`}
            href={item.href}
            key={item.href}
          >
            <span className="text-xs uppercase text-muted-foreground font-medium">
              {item.type}
            </span>{" "}
            <span className="flex-1 truncate">{item.title}</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </LinkComponent>
        ))}
      </div>
    </div>
  );
}

type ProfileBlockProps = Pick<TutorialCompleteProps, "labels"> & {
  profile: NonNullable<TutorialCompleteProps["profile"]>;
};

function ProfileBlock({ labels, profile }: ProfileBlockProps): React.ReactNode {
  return (
    <div className="border-t border-border pt-8 mt-12">
      <div className="max-w-4xl mx-auto">
        <ProfileSection
          dict={{
            profile: {
              name: labels.profileName,
              tagline: labels.profileTagline,
            },
          }}
          imageSource={profile.imageSource}
          socialLinks={profile.socialLinks}
        />
      </div>
    </div>
  );
}

type BackLinkProps = {
  backHref: string;
  label: string;
  LinkComponent: LinkComponentType;
};

function BackLink({
  backHref,
  label,
  LinkComponent,
}: BackLinkProps): React.ReactNode {
  return (
    <div className="text-center pt-8">
      <LinkComponent
        className={`inline-flex items-center gap-x-2 text-muted-foreground hover:text-foreground transition-colors ${FOCUS_RING}`}
        href={backHref}
      >
        <span>← {label}</span>
      </LinkComponent>
    </div>
  );
}

function TutorialCompleteImpl({
  backHref,
  completedSections,
  completionPercent,
  labels,
  linkComponent: LinkComponent = DefaultLink,
  onGoToSection,
  onRestart,
  profile,
  relatedContent,
  sectionLabelAs: SectionHeading = "h3",
  sections,
  shareUrl,
  title,
  titleAs: TitleHeading = "h2",
}: TutorialCompleteProps): React.ReactNode {
  return (
    <div>
      {/* Completion Status */}
      <CompletionStatus
        completionPercent={completionPercent}
        labels={labels}
        onRestart={onRestart}
        title={title}
        TitleHeading={TitleHeading}
      />

      {/* Review Sections */}
      <ReviewSections
        completedSections={completedSections}
        label={labels.reviewSections}
        onGoToSection={onGoToSection}
        SectionHeading={SectionHeading}
        sections={sections}
      />

      {/* Related Content */}
      {relatedContent.length > 0 ? (
        <RelatedContentList
          label={labels.relatedContent}
          LinkComponent={LinkComponent}
          relatedContent={relatedContent}
          SectionHeading={SectionHeading}
        />
      ) : null}

      {/* Share Section */}
      <div className="max-w-4xl mx-auto mt-12">
        <ShareSection
          shareOn={labels.shareOn}
          shareTitle={labels.shareTitle}
          title={title}
          url={shareUrl}
        />
      </div>

      {/* Profile Section */}
      {profile ? <ProfileBlock labels={labels} profile={profile} /> : null}

      {/* Back Link */}
      <BackLink
        backHref={backHref}
        label={labels.backToTutorials}
        LinkComponent={LinkComponent}
      />
    </div>
  );
}

export const TutorialComplete = /* @__PURE__ */ named(
  "TutorialComplete",
  /* @__PURE__ */ memo(TutorialCompleteImpl),
);
