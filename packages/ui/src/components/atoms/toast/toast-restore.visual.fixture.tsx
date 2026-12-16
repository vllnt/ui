import { useEffect } from "react";

import { toast } from "./toast-api";
import type { ExternalToast } from "./toast-types";
import { Toaster } from "./toaster";
import type { ToasterProps } from "./toaster-region";

type ToastCall = {
  options?: ExternalToast;
  title: string;
};

type ToastRestorePreviewProps = {
  calls: ToastCall[];
  toaster?: ToasterProps;
};

/**
 * Shows each call's toast on mount and keeps it on screen. Playwright CT
 * passes props as plain data, so the `toast()` calls live in the browser here.
 */
export function ToastRestorePreview({
  calls,
  toaster,
}: ToastRestorePreviewProps) {
  useEffect(() => {
    calls.forEach(({ options, title }) => {
      toast(title, { duration: Number.POSITIVE_INFINITY, ...options });
    });
    return () => {
      toast.dismiss();
    };
  }, [calls]);

  return <Toaster theme="light" {...toaster} />;
}
