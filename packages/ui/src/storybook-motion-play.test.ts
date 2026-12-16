import { playWithMotionPreferences } from "../.storybook/motion-play";

const play = () => Promise.resolve();

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Storybook motion play", () => {
  it.each(["development", "production", "test"])(
    "keeps the preview in charge of rendering in %s mode",
    (mode) => {
      vi.stubEnv("MODE", mode);

      expect(playWithMotionPreferences(play)).toBe(play);
    },
  );
});
