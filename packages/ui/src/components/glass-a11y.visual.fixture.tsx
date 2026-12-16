import { named } from "../lib/named";

import { GlassCard } from "./atoms/glass-card/glass-card";
import { GlassPanel } from "./atoms/glass-panel/glass-panel";
import { LiquidGlass } from "./atoms/liquid-glass/liquid-glass";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./atoms/popover/popover";

/** Shipped surfaces, including local opt-in, a solid subtree and a body portal. */
export const GlassA11yFixture = /* @__PURE__ */ named(
  "GlassA11yFixture",
  ({
    broken = false,
    missingBackground = false,
  }: {
    broken?: boolean;
    missingBackground?: boolean;
  }) => (
    <main className="space-y-6 p-8" data-testid="glass-fixture">
      <h1>Glass accessibility</h1>
      <GlassPanel
        className="p-6"
        data-glass={undefined}
        data-testid="inherited"
        style={
          broken
            ? {
                backdropFilter: "blur(var(--blur-glass-default))",
                backgroundImage:
                  "linear-gradient(oklch(var(--card) / 0.5), oklch(var(--card) / 0.5))",
              }
            : undefined
        }
      >
        <p>Inherited material</p>
        <GlassCard
          data-testid="local"
          style={missingBackground ? { backgroundImage: "none" } : undefined}
        >
          <p>Local glass scope</p>
        </GlassCard>
      </GlassPanel>
      <GlassPanel className="p-6" data-testid="solid" material="solid">
        <GlassCard data-testid="nested-solid">
          <p>A solid scope contains a local glass scope</p>
        </GlassCard>
      </GlassPanel>
      <LiquidGlass className="p-6" data-testid="liquid">
        <p>Animated glass</p>
      </LiquidGlass>
      <Popover defaultOpen>
        <PopoverTrigger>Surface details</PopoverTrigger>
        {createPortal(
          <PopoverContent aria-label="Surface details" data-testid="overlay">
            <p>Portalled glass surface</p>
          </PopoverContent>,
          document.body,
        )}
      </Popover>
    </main>
  ),
);
import { createPortal } from "react-dom";
