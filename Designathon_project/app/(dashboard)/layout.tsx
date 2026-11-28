import Link from "next/link";
import { NavLinks } from "./nav";
import { ToastProvider } from "./toast";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div className="relative min-h-screen bg-void text-ink">
        <div className="pointer-events-none fixed inset-0 aurora" />
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[520px] backdrop-grid" />

        <header className="sticky top-0 z-30 border-b border-line/80 bg-void/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-6">
            <Link href="/" className="group flex items-center gap-3">
              <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-[11px] gradient-fill gradient-glow transition-transform duration-150 group-hover:scale-105">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle cx="12" cy="12" r="3.2" fill="#fff" />
                  <path
                    d="M12 3.2c5 0 8.4 5.2 9.2 8.8-.8 3.6-4.2 8.8-9.2 8.8S3.6 15.6 2.8 12C3.6 8.4 7 3.2 12 3.2Z"
                    stroke="#fff"
                    strokeWidth="1.6"
                  />
                </svg>
              </span>
              <span className="whitespace-nowrap font-display text-lg font-bold tracking-tight text-ink">
                Empath
                <span className="ml-2 font-sans text-xs font-medium text-ink-faint">UX agent</span>
              </span>
            </Link>

            <NavLinks />

            <div className="hidden items-center gap-2.5 md:flex">
              <span
                className="hidden items-center gap-2 rounded-full border border-ok/35 bg-ok/10 px-3 py-1.5 text-xs font-semibold text-ok lg:inline-flex"
                title="Runs are reproducible: same input, same report. No network call is made during a run."
              >
                <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                Deterministic · offline
              </span>
              <Link
                href="/demo/v1"
                target="_blank"
                className="ui-btn ui-btn-outline px-3.5 py-2 text-xs"
              >
                Open demo app ↗
              </Link>
            </div>
          </div>
        </header>

        <main className="relative z-10 mx-auto max-w-[1400px] px-4 py-7 sm:px-6 sm:py-9">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
