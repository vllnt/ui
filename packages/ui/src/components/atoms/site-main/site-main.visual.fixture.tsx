import { SkipLink } from "../skip-link/skip-link";

import { SiteMain } from "./site-main";

export function SiteMainPage(): React.ReactElement {
  return (
    <>
      <SkipLink>Skip to main content</SkipLink>
      <header className="min-h-screen">
        <a href="#main">Header link</a>
      </header>
      <SiteMain className="min-h-screen">
        <h1>Page content</h1>
        <button type="button">Read more</button>
      </SiteMain>
    </>
  );
}
