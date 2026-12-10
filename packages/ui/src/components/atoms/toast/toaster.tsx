"use client";

import * as React from "react";

import { useTheme } from "next-themes";

import { named } from "../../../lib/named";

import { setDefaultToastDuration } from "./toast-options";
import { setToasterPosition } from "./toast-routing";
import { type ToasterProps, ToasterRegion } from "./toaster-region";

const noop = (): void => undefined;

function subscribeToNothing(): () => void {
  return noop;
}

const Toaster = /* @__PURE__ */ named(
  "Toaster",
  ({ duration, position, theme: themeProperty, ...props }: ToasterProps) => {
    const { theme = "system" } = useTheme();
    const mounted = React.useSyncExternalStore(
      subscribeToNothing,
      () => true,
      () => false,
    );
    const toastDuration = duration ?? props.toastOptions?.duration;

    React.useEffect(() => {
      setDefaultToastDuration(toastDuration);
      return () => {
        setDefaultToastDuration(undefined);
      };
    }, [toastDuration]);

    React.useEffect(() => {
      setToasterPosition(position);
      return () => {
        setToasterPosition(undefined);
      };
    }, [position]);

    if (!mounted) {
      return null;
    }

    // A placed SDK region owns the queue as soon as the Toaster mounts.
    return (
      <ToasterRegion
        position={position}
        theme={themeProperty ?? (theme as ToasterProps["theme"])}
        {...props}
      />
    );
  },
);

export { Toaster };

export { type ToasterProps } from "./toaster-region";
