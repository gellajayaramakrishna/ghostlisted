import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import { COPY } from "./_lib/copy";
import "./globals.css";

// Fonts are downloaded at build time and served from this site. No request goes to a font host.
const heading = Fraunces({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const body = Inter({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${COPY.siteName}: which job postings show stale signals`, template: `%s · ${COPY.siteName}` },
  description: COPY.description,
};

export const viewport: Viewport = {
  themeColor: "#0b0e14",
  colorScheme: "dark",
};

function CandleMark() {
  return (
    <svg viewBox="0 0 24 32" className="h-7 w-5" aria-hidden="true" focusable="false">
      <path
        className="candle-flame"
        d="M12 1.5c1 3.6 5 5.9 5 10.1a5 5 0 0 1-10 0c0-1.9.9-3.1 1.9-4.1.2 1.4.8 2.1 1.8 2.3-.5-2.9 0-5 1.3-8.3z"
        fill="#f2b45e"
      />
      <rect x="9" y="17" width="6" height="12" rx="1.2" fill="#ebe7dc" opacity="0.92" />
      <rect x="7" y="29" width="10" height="2" rx="1" fill="#7a86a0" />
    </svg>
  );
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`}>
      <body>
        <div className="fog" aria-hidden="true" />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-raised focus:px-4 focus:py-2 focus:text-ink"
        >
          Skip to content
        </a>

        <header className="relative z-10 border-b border-line-soft/70">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5" aria-label={`${COPY.siteName} home`}>
              <CandleMark />
              <span className="font-display text-lg tracking-tight text-ink sm:text-xl">{COPY.siteName}</span>
            </Link>
            <nav aria-label="Main">
              <ul className="flex items-center gap-4 whitespace-nowrap text-sm sm:gap-5">
                <li>
                  <Link href="/" className="text-ink-muted transition-colors hover:text-ink">
                    Postings
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="text-ink-muted transition-colors hover:text-ink">
                    How it works
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-24 pt-8 sm:px-6">
          {children}
        </main>

        <footer className="relative z-10 border-t border-line-soft/70">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-ink-muted sm:px-6">
            <p>{COPY.footerEvidence}</p>
            <p className="mt-1">{COPY.footerPrivacy}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
