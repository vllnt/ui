import "@vllnt/ui/styles.css";
import "@vllnt/ui/flow-diagram.css";

import type { ReactNode } from "react";

import { ThemeProvider } from "@vllnt/ui";
import { NextAdapter } from "@vllnt/ui/adapters/next";

export const metadata = {
  description: "Real Next.js 16 consumer fixture for @vllnt/ui anti-regression checks.",
  title: "VLLNT UI Next.js 16 Consumer",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): ReactNode {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          disableTransitionOnChange
          enableSystem={false}
        >
          <NextAdapter>{children}</NextAdapter>
        </ThemeProvider>
      </body>
    </html>
  );
}
