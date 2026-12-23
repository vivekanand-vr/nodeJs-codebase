import type { Metadata, Viewport } from "next";
import { Star } from "lucide-react";
import { Geist, Geist_Mono } from "next/font/google";
import { EditorDock } from "@/components/editor/EditorDock";
import { CommandPalette } from "@/components/palette/CommandPalette";
import { Sidebar } from "@/components/layout/Sidebar";
import { FeedbackLayer } from "@/components/progress/FeedbackLayer";
import { WelcomeDialog } from "@/components/welcome/WelcomeDialog";
import { site } from "@/lib/site";
import { themeInitScript } from "@/lib/theme/theme-script";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.description,
  authors: [{ name: site.author.name, url: site.author.url }],
  creator: site.author.name,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0B" },
    { media: "(prefers-color-scheme: light)", color: "#FFFDF0" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme is replaced before first paint by themeInitScript → suppress the expected attribute diff
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only rounded bg-accent px-3 py-2 font-medium text-accent-contrast focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3 sm:px-6 lg:flex-row lg:gap-10">
          <Sidebar />
          <main id="main" tabIndex={-1} className="flex min-w-0 flex-1 flex-col px-1 py-8 lg:px-0 lg:py-10">
            {children}
          </main>
        </div>
        <footer className="flex flex-col items-center gap-3 border-t border-border px-4 py-6 text-center text-sm text-muted">
          <p>
            Built by{" "}
            <a
              href={site.author.url}
              target="_blank"
              rel="noopener"
              className="font-semibold text-text underline decoration-accent decoration-2 underline-offset-4 hover:text-accent-text"
            >
              {site.author.name}
            </a>
          </p>
          <a
            href={site.repo}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-4 py-1.5 font-medium text-text transition hover:border-accent focus-visible:outline-2 focus-visible:outline-accent-text"
          >
            <Star aria-hidden="true" className="size-4 text-accent-text" /> Star this project on GitHub
          </a>
          <p className="text-xs">Progress is stored only in this browser. No account, no tracking.</p>
        </footer>
        <EditorDock />
        <FeedbackLayer />
        <CommandPalette />
        <WelcomeDialog />
      </body>
    </html>
  );
}
