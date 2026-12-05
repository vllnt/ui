"use client";

import * as React from "react";

import {
  Carousel as CarouselPrimitive,
  CarouselContent as CarouselContentPrimitive,
  CarouselItem as CarouselItemPrimitive,
  CarouselNext as CarouselNextPrimitive,
  CarouselPrevious as CarouselPreviousPrimitive,
  CarouselViewport,
} from "@ui-sdk/react/carousel";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { named } from "../../../lib/named";
import { cn } from "../../../lib/utils";
import { Button } from "../../atoms/button/button";

import {
  type CarouselApi,
  type CarouselApiHandle,
  type CarouselPlugin,
  createCarouselApi,
} from "./carousel-api";
import { useCarouselDom, useCarouselVerticalKeys } from "./carousel-dom";
import {
  type CarouselBaseOptions,
  type CarouselOptions,
  carouselPrimitiveOptions,
  type CarouselWatch,
  carouselWatch,
  useCarouselOptions,
} from "./carousel-options";

type CarouselOrientation = "horizontal" | "vertical";

export type CarouselProps = {
  /** The Embla options of 0.3.0. See `CarouselOptions` for what each one does. */
  opts?: CarouselOptions;
  orientation?: CarouselOrientation;
  /** Embla plugins; the ones that need Embla's engine cannot run. */
  plugins?: CarouselPlugin[];
  setApi?: (api: CarouselApi) => void;
};

type CarouselContextValue = {
  handle: CarouselApiHandle;
  orientation: CarouselOrientation;
  watch: CarouselWatch;
};

const CarouselContext = /* @__PURE__ */ React.createContext<
  CarouselContextValue | undefined
>(undefined);

type CarouselLifecycleProps = {
  handle: CarouselApiHandle;
  options: CarouselBaseOptions;
  opts?: CarouselOptions;
  pageCount: null | number;
  plugins?: CarouselPlugin[];
  setApi?: (api: CarouselApi) => void;
};

/**
 * Starts the carousel once ui-sdk has measured its slides, or on the next task
 * when there are none to measure: the plugins set up, `setApi` gets the api,
 * and `init` runs on the task after. It reports a later change of page count
 * or options as `reInit`, and tears the plugins down on unmount.
 */
function CarouselLifecycle({
  handle,
  options,
  opts,
  pageCount,
  plugins,
  setApi,
}: CarouselLifecycleProps) {
  const measured = pageCount !== null;

  React.useEffect(() => {
    handle.update(pageCount, options, opts ?? {});
  }, [handle, options, opts, pageCount]);

  React.useEffect(() => {
    if (measured) {
      handle.start(plugins, setApi);
    }
  }, [handle, measured, plugins, setApi]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (!measured) {
        handle.start(plugins, setApi);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
    };
  }, [handle, measured, plugins, setApi]);

  React.useEffect(
    () => () => {
      handle.deactivate();
    },
    [handle],
  );

  return null;
}

function useCarouselContext(
  handle: CarouselApiHandle,
  options: CarouselBaseOptions,
  orientation: CarouselOrientation,
): CarouselContextValue {
  const { focus, resize, slides, threshold } = carouselWatch(options);
  return React.useMemo(
    () => ({
      handle,
      orientation,
      watch: { focus, resize, slides, threshold },
    }),
    [handle, orientation, focus, resize, slides, threshold],
  );
}

const Carousel = /* @__PURE__ */ named(
  "Carousel",
  ({
    children,
    className,
    opts,
    orientation = "horizontal",
    plugins,
    ref,
    setApi,
    ...props
  }: CarouselProps &
    React.HTMLAttributes<HTMLDivElement> & {
      ref?: React.Ref<HTMLDivElement>;
    }) => {
    const [handle] = React.useState(createCarouselApi);
    const { applied, destroyed } = React.useSyncExternalStore(
      handle.subscribe,
      handle.getSnapshot,
      handle.getSnapshot,
    );
    const options = useCarouselOptions(opts, applied);
    const context = useCarouselContext(handle, options, orientation);

    return (
      <CarouselContext value={context}>
        <CarouselPrimitive
          {...carouselPrimitiveOptions(options, destroyed)}
          className={cn("relative", className)}
          controller={handle.controller}
          onPageChange={(page) => {
            handle.select(page);
          }}
          onPageChangeComplete={() => {
            handle.emit("settle");
          }}
          orientation={orientation}
          ref={ref}
          {...props}
        >
          {({ pageCount }) => (
            <>
              <CarouselLifecycle
                handle={handle}
                options={options}
                opts={opts}
                pageCount={pageCount}
                plugins={plugins}
                setApi={setApi}
              />
              {children}
            </>
          )}
        </CarouselPrimitive>
      </CarouselContext>
    );
  },
);

/**
 * Slides carry their gap as end padding, and the content takes it back with a
 * negative end margin: ui-sdk pages by slide boxes, so padding at the start
 * would offset every page after the first. The content stays on its own
 * layer, as embla's inline transform kept it, so text renders as it did.
 */
const CarouselContent = /* @__PURE__ */ named(
  "CarouselContent",
  ({
    className,
    ref,
    ...props
  }: React.HTMLAttributes<HTMLDivElement> & {
    ref?: React.Ref<HTMLDivElement>;
  }) => {
    const context = React.use(CarouselContext);
    if (!context) {
      throw new Error("CarouselContent has to be inside a Carousel");
    }
    const { handle, orientation, watch } = context;
    const viewportRef = useCarouselDom(handle, watch);
    const handleKeyDown = useCarouselVerticalKeys(
      handle,
      orientation === "vertical",
    );

    return (
      <CarouselViewport
        className="ring-offset-background [scrollbar-width:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-scrollbar]:hidden"
        onKeyDown={handleKeyDown}
        ref={viewportRef}
      >
        <CarouselContentPrimitive
          className={cn(
            "flex transform-gpu",
            orientation === "horizontal" ? "-me-4" : "-mb-4 flex-col",
            className,
          )}
          ref={ref}
          {...props}
        />
      </CarouselViewport>
    );
  },
);

const CarouselItem = /* @__PURE__ */ named(
  "CarouselItem",
  ({
    className,
    ref,
    ...props
  }: React.HTMLAttributes<HTMLDivElement> & {
    ref?: React.Ref<HTMLDivElement>;
  }) => {
    const orientation = React.use(CarouselContext)?.orientation ?? "horizontal";

    return (
      <CarouselItemPrimitive
        className={cn(
          "min-w-0 shrink-0 grow-0 basis-full",
          orientation === "horizontal" ? "pe-4" : "pb-4",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);

const CarouselPrevious = /* @__PURE__ */ named(
  "CarouselPrevious",
  ({
    className,
    ref,
    size = "icon",
    variant = "outline",
    ...props
  }: React.ComponentProps<typeof Button> & {
    ref?: React.Ref<HTMLButtonElement>;
  }) => {
    const orientation = React.use(CarouselContext)?.orientation ?? "horizontal";

    return (
      <CarouselPreviousPrimitive
        ref={ref}
        render={
          <Button
            className={cn(
              "absolute size-8 rounded-full aria-disabled:pointer-events-none aria-disabled:opacity-50",
              orientation === "horizontal"
                ? "-left-12 top-1/2 -translate-y-1/2"
                : "-top-12 left-1/2 -translate-x-1/2 rotate-90",
              className,
            )}
            size={size}
            variant={variant}
            {...props}
          >
            <ArrowLeft className="size-4" />
            <span className="sr-only">Previous slide</span>
          </Button>
        }
      />
    );
  },
);

const CarouselNext = /* @__PURE__ */ named(
  "CarouselNext",
  ({
    className,
    ref,
    size = "icon",
    variant = "outline",
    ...props
  }: React.ComponentProps<typeof Button> & {
    ref?: React.Ref<HTMLButtonElement>;
  }) => {
    const orientation = React.use(CarouselContext)?.orientation ?? "horizontal";

    return (
      <CarouselNextPrimitive
        ref={ref}
        render={
          <Button
            className={cn(
              "absolute size-8 rounded-full aria-disabled:pointer-events-none aria-disabled:opacity-50",
              orientation === "horizontal"
                ? "-right-12 top-1/2 -translate-y-1/2"
                : "-bottom-12 left-1/2 -translate-x-1/2 rotate-90",
              className,
            )}
            size={size}
            variant={variant}
            {...props}
          >
            <ArrowRight className="size-4" />
            <span className="sr-only">Next slide</span>
          </Button>
        }
      />
    );
  },
);

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
};
