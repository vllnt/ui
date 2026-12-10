import uiPreset from "@vllnt/ui/tailwind-preset";
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./node_modules/@vllnt/ui/dist/**/*.js"],
  presets: [uiPreset],
};

export default config;
