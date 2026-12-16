import uiPreset from "@vllnt/ui/tailwind-preset";
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", ...uiPreset.content],
  presets: [uiPreset],
};

export default config;
