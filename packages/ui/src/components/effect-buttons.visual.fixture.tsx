import { Link } from "./atoms/link/link";
import { MagneticButton } from "./atoms/magnetic-button/magnetic-button";
import { ShimmerButton } from "./atoms/shimmer-button/shimmer-button";
import { ShinyButton } from "./atoms/shiny-button/shiny-button";

const buttons = [
  ["Shimmer", ShimmerButton],
  ["Shiny", ShinyButton],
  ["Magnetic", MagneticButton],
] as const;

export function EffectButtonsPreview() {
  return (
    <div className="flex flex-col items-start gap-16 p-16">
      {buttons.map(([name, Button]) => (
        <div className="flex items-center gap-16" key={name}>
          <Button aria-label={`${name} unpadded`} className="p-0">
            Go
          </Button>
          <Button aria-label={`${name} wide`} className="px-8">
            Go
          </Button>
          <Button aria-label={`${name} fixed`} className="size-8">
            Go
          </Button>
          <Button aria-label={`${name} square`} className="size-8 p-0">
            Go
          </Button>
        </div>
      ))}
    </div>
  );
}

export function LongEffectLabelsPreview() {
  return (
    <div className="flex items-center gap-40 p-16">
      <ShimmerButton className="w-16">
        <span>ShimmerLabelWithoutBreaks</span>
      </ShimmerButton>
      <ShinyButton className="w-16">
        <span>ShinyLabelWithoutBreaks</span>
      </ShinyButton>
    </div>
  );
}

export function MagneticRowPreview({ linkFirst }: { linkFirst: boolean }) {
  const link = (
    <Link className="w-full" href="#adjacent" size="lg">
      Adjacent
    </Link>
  );
  const magnetic = (
    <MagneticButton
      className="h-8 w-full rounded-md bg-primary text-primary-foreground"
      strength={1}
    >
      Magnetic
    </MagneticButton>
  );
  return (
    <div className="p-16">
      <div className="flex w-36 flex-wrap gap-1" data-hit-row="">
        {linkFirst ? link : magnetic}
        {linkFirst ? magnetic : link}
      </div>
    </div>
  );
}
