import * as React from "react";

import { Link, ProfileSection, SearchBar, SiteShell } from "@vllnt/ui";
import { AIToolCallDisplay } from "@vllnt/ui/ai-tool-call-display";
import { createRoot } from "react-dom/client";

function Fixture() {
  return (
    <SiteShell
      footer={<footer>Consumer footer</footer>}
      header={<header>Consumer header</header>}
      skipLabel="Skip to content"
    >
      <h1>Vite consumer without Next</h1>
      <Link href="#destination">Plain package link</Link>
      <ProfileSection
        dict={{
          profile: { name: "Vite profile", tagline: "No Next required" },
        }}
        imageAlt="Consumer portrait"
        imageSource="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
      />
      <AIToolCallDisplay status="complete" toolName="SDK-free tool" />
      <SearchBar placeholder="Search the consumer" />
      <h2 id="destination">Link destination</h2>
    </SiteShell>
  );
}

const root = document.querySelector("#root");
if (!root) throw new Error("Missing consumer root.");
createRoot(root).render(React.createElement(Fixture));
