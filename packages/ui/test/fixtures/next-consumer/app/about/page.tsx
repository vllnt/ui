import type { ReactNode } from "react";

import { Breadcrumb } from "@vllnt/ui";

export default function AboutPage(): ReactNode {
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-6" id="main">
      <Breadcrumb items={[{ href: "/", label: "Home" }, { label: "About" }]} />
      <h1 className="text-xl font-medium tracking-tight">
        About Next.js Consumer
      </h1>
      <p className="text-sm text-foreground">
        Client-side SPA navigation verified via NextAdapter.
      </p>
    </main>
  );
}
