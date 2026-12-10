import type { ReactNode } from "react";

import { Breadcrumb } from "@vllnt/ui";

import { Showcase } from "./showcase";

export default function HomePage(): ReactNode {
  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6" id="main">
      <header className="space-y-2">
        <Breadcrumb
          items={[
            { href: "/", label: "Home" },
            { href: "/about", label: "About" },
            { label: "Showcase" },
          ]}
        />
        <h1 className="text-xl font-medium tracking-tight">
          Next.js 16 Consumer Showcase
        </h1>
      </header>
      <Showcase />
    </main>
  );
}
