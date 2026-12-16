import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubMatchMedia } from "../../../__tests__/stub-match-media";

import {
  AnimatedTestimonials,
  type Testimonial,
} from "./animated-testimonials";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const testimonials: Testimonial[] = [
  { name: "Ada", quote: "First quote", title: "Engineer" },
  { name: "Grace", quote: "Second quote", title: "Admiral" },
];

describe("AnimatedTestimonials", () => {
  beforeEach(() => {
    stubMatchMedia();
  });

  it("renders the first testimonial, merges className, and advances to the next", () => {
    const { container } = render(
      <AnimatedTestimonials
        className="custom-class"
        testimonials={testimonials}
      />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
    expect(screen.getByText("First quote")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Next"));
    expect(screen.getByText("Second quote")).toBeInTheDocument();
  });
});

describe("AnimatedTestimonials autoplay", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("advances to the next entry every 5 s", () => {
    stubMatchMedia(false);
    vi.useFakeTimers();
    render(<AnimatedTestimonials autoplay testimonials={testimonials} />);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText("Second quote")).toBeInTheDocument();
  });

  it("holds on the current entry under prefers-reduced-motion", () => {
    stubMatchMedia(true);
    vi.useFakeTimers();
    render(<AnimatedTestimonials autoplay testimonials={testimonials} />);
    act(() => {
      vi.advanceTimersByTime(15_000);
    });
    expect(screen.getByText("First quote")).toBeInTheDocument();
  });
});

it("AnimatedTestimonials shows the --ring focus ring on Previous and Next", () => {
  stubMatchMedia();
  render(<AnimatedTestimonials testimonials={testimonials} />);
  ["Previous", "Next"].forEach((name) => {
    expect(screen.getByRole("button", { name })).toHaveClass(
      ...FOCUS_RING_CLASSES,
    );
  });
});
