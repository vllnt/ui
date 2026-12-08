import type { HeadingTag } from "../../../lib/types";
import { AdapterImage, AdapterLink } from "../../../lib/ui-adapter";
import { buttonVariants } from "../../atoms/button/button";

export type ProfileDict = {
  profile: {
    name: string;
    tagline: string;
  };
};

export type SocialLink = {
  href: string;
  label: string;
};

export type ProfileSectionProps = {
  /** Heading tag for the profile name. Defaults to `h3`. */
  as?: HeadingTag;
  compact?: boolean;
  dict: ProfileDict;
  imageAlt?: string;
  imageSource?: string;
  socialLinks?: SocialLink[];
};

export function ProfileSection({
  as: Heading = "h3",
  compact = false,
  dict,
  imageAlt,
  imageSource = "/profile.png",
  socialLinks,
}: ProfileSectionProps) {
  const displayImageAlt = imageAlt ?? `${dict.profile.name} Profile`;
  const showImage = !compact && Boolean(imageSource);
  const showSocialLinks =
    !compact && Boolean(socialLinks && socialLinks.length > 0);

  return (
    <div className="text-center space-y-4">
      {showImage ? (
        <div className="relative size-24 mx-auto overflow-hidden rounded-md">
          <AdapterImage
            alt={displayImageAlt}
            className="w-full h-full object-cover rounded-md"
            height={96}
            priority={true}
            src={imageSource}
            width={96}
          />
        </div>
      ) : null}

      <div className="space-y-2">
        <Heading className={`font-semibold ${compact ? "text-lg" : "text-xl"}`}>
          {dict.profile.name}
        </Heading>
        <p className="text-sm text-muted-foreground">
          {compact ? dict.profile.tagline : `> ${dict.profile.tagline}`}
        </p>
      </div>

      {showSocialLinks ? (
        <div className="flex flex-wrap justify-center items-center gap-2">
          {socialLinks?.map((link) => (
            <AdapterLink
              className={buttonVariants({
                className: "w-32",
                size: "sm",
                variant: "outline",
              })}
              href={link.href}
              key={link.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              {link.label}
            </AdapterLink>
          ))}
        </div>
      ) : null}
    </div>
  );
}
