import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import registryData from "@/registry.json";

import componentSlugs from "./component-slugs.json";
import { registry } from "./registry";
import {
  renamedComponentPathname,
  renamedComponentRedirect,
} from "./renamed-components";

describe("renamedComponentPathname", () => {
  it.each([
    ["/components/jarvis-dock", "/components/command-dock"],
    ["/fr/components/jarvis-dock", "/fr/components/command-dock"],
    ["/en/components/jarvis-dock", "/en/components/command-dock"],
  ])("maps %s to %s", (pathname, expected) => {
    expect(renamedComponentPathname(pathname)).toBe(expected);
  });

  it.each([
    "/components/command-dock",
    "/components/button",
    "/components/constructor",
    "/components/Jarvis-Dock",
    "/components/jarvis-dock/playground",
    "/components",
    "/docs/jarvis-dock",
    "/",
  ])("leaves %s alone", (pathname) => {
    expect(renamedComponentPathname(pathname)).toBeUndefined();
  });
});

describe("renamedComponentRedirect", () => {
  it.each([
    [
      "http://localhost:3000/components/jarvis-dock",
      "http://localhost:3000/components/command-dock",
    ],
    [
      "http://localhost:3000/fr/components/jarvis-dock",
      "http://localhost:3000/fr/components/command-dock",
    ],
    [
      "http://localhost:3000/components/jarvis-dock?platform=web",
      "http://localhost:3000/components/command-dock?platform=web",
    ],
  ])("answers %s with a permanent redirect to %s", (from, to) => {
    const response = renamedComponentRedirect(new NextRequest(from));

    expect(response?.status).toBe(308);
    expect(response?.headers.get("location")).toBe(to);
  });

  it("does not answer a request for any other page", () => {
    expect(
      renamedComponentRedirect(
        new NextRequest("http://localhost:3000/components/command-dock"),
      ),
    ).toBeUndefined();
  });
});

describe("CommandDock registry listing", () => {
  const items = new Map(registryData.items.map((item) => [item.name, item]));
  const listed = registry.items.map((item) => item.name);

  it("installs, lists and indexes only the current slug", () => {
    expect(items.has("jarvis-dock")).toBe(false);
    expect(items.get("command-dock")?.stability).toBe("stable");
    expect(listed).not.toContain("jarvis-dock");
    expect(listed).toContain("command-dock");
    expect(componentSlugs).not.toContain("jarvis-dock");
    expect(componentSlugs).toContain("command-dock");
  });
});
