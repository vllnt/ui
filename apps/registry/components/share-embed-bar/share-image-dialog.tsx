"use client";

import * as React from "react";

import { track } from "@vercel/analytics";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  toast,
  Toaster,
} from "@vllnt/ui";
import { Check, Copy, Download, Image as ImageIcon, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { browserEnvironment, copyImage, downloadImage } from "./share-image";

/** The component's share card, as the page knows it. */
export type ShareImage = {
  /** Alt text of the card, e.g. "Button component, VLLNT UI v0.4.0". */
  readonly alt: string;
  /** Download name, e.g. `button-vllnt-ui-v0.4.0.png`. */
  readonly filename: string;
  /** Same-origin path of the PNG, for the preview, copy and download. */
  readonly src: string;
  /** Absolute URL of the PNG, for "Copy image link". */
  readonly url: string;
};

type ShareImageProps = {
  readonly image: ShareImage;
  readonly slug: string;
  readonly title: string;
};

/** Shows a check for two seconds after an action succeeds. */
function useFlag(): readonly [boolean, () => void] {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => {
      setOn(false);
    }, 2000);
    return () => {
      clearTimeout(timer);
    };
  }, [on]);
  const raise = React.useCallback(() => {
    setOn(true);
  }, []);
  return [on, raise];
}

/**
 * Copy image, Download PNG and Copy image link. A browser without an image
 * clipboard, or a rejected write, gets a toast and the download instead.
 *
 * @param props - the card and the component it shows
 * @returns the three actions
 */
function ShareImageActions({
  image,
  slug,
}: Omit<ShareImageProps, "title">): React.ReactElement {
  const t = useTranslations("shared.shareEmbed");
  const [imageCopied, flagImageCopied] = useFlag();
  const [linkCopied, flagLinkCopied] = useFlag();

  const handleDownload = React.useCallback(() => {
    track("og_image_download", { component: slug });
  }, [slug]);

  const handleCopyImage = React.useCallback(async () => {
    const result = await copyImage(image.src, browserEnvironment());
    if (result === "copied") {
      flagImageCopied();
      track("og_image_copy", { component: slug });
      return;
    }
    toast(t("copyImageUnsupported"));
    downloadImage(image.src, image.filename);
    handleDownload();
  }, [flagImageCopied, handleDownload, image, slug, t]);

  const handleCopyLink = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(image.url);
    } catch {
      toast.error(t("copyImageLinkFailed"));
      return;
    }
    flagLinkCopied();
    track("og_image_link_copy", { component: slug });
  }, [flagLinkCopied, image.url, slug, t]);

  return (
    <div className="flex flex-wrap gap-2">
      <Button className="gap-2" onClick={handleCopyImage} variant="default">
        {imageCopied ? (
          <Check className="size-3" />
        ) : (
          <Copy className="size-3" />
        )}
        {imageCopied ? t("imageCopied") : t("copyImage")}
      </Button>
      <Button asChild className="gap-2" variant="outline">
        <a download={image.filename} href={image.src} onClick={handleDownload}>
          <Download className="size-3" />
          {t("downloadImage")}
        </a>
      </Button>
      <Button className="gap-2" onClick={handleCopyLink} variant="outline">
        {linkCopied ? (
          <Check className="size-3" />
        ) : (
          <Link2 className="size-3" />
        )}
        {linkCopied ? t("linkCopied") : t("copyImageLink")}
      </Button>
    </div>
  );
}

/**
 * The "Image" button of a component page and its dialog: a preview of the
 * share card with Copy image, Download PNG and Copy image link.
 *
 * @param props - the card and the component it shows
 * @returns the button, the dialog and the toast region
 */
export function ShareImageButton({
  image,
  slug,
  title,
}: ShareImageProps): React.ReactElement {
  const t = useTranslations("shared.shareEmbed");

  return (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <Button className="gap-2" size="sm" variant="outline">
            <ImageIcon aria-hidden className="size-3" />
            {t("image")}
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("imageTitle", { title })}</DialogTitle>
            <DialogDescription>{t("imageDescription")}</DialogDescription>
          </DialogHeader>
          <img
            alt={image.alt}
            className="aspect-[40/21] w-full rounded-md border border-border bg-black object-cover"
            decoding="async"
            height={630}
            src={image.src}
            width={1200}
          />
          <ShareImageActions image={image} slug={slug} />
        </DialogContent>
      </Dialog>
      <Toaster />
    </>
  );
}
