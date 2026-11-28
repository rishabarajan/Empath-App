"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const PRIMARY_LINKS = [
  { href: "/", label: "Test" },
  { href: "/results", label: "Results" },
  { href: "/findings", label: "Findings" },
  { href: "/triage", label: "Review" },
];

const STUDIO_LINKS = [
  { href: "/live", label: "Live Studio", desc: "Stream a single persona run step-by-step" },
  { href: "/personas", label: "Persona Library", desc: "Ability scores, cognitive & motor models" },
  { href: "/external", label: "External Site", desc: "Test live external target (demoblaze.com)" },
];

export function NavLinks() {
  const pathname = usePathname();
  const [studioOpen, setStudioOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const studioActive = STUDIO_LINKS.some((s) => isActive(s.href)) || pathname.startsWith("/replay");

  useEffect(() => {
    setStudioOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setStudioOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <>
      {/* Desktop navigation */}
      <nav className="hidden items-center gap-1.5 md:flex" aria-label="Primary navigation">
        {PRIMARY_LINKS.map((l) => {
          const active = isActive(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-150 ${
                active
                  ? "gradient-fill gradient-glow text-white"
                  : "text-ink-dim hover:bg-raised/80 hover:text-ink"
              }`}
            >
              {l.label}
            </Link>
          );
        })}

        {/* Secondary workspace dropdown (preserves all existing routes cleanly) */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setStudioOpen((o) => !o)}
            aria-expanded={studioOpen}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
              studioActive
                ? "bg-raised text-ink ring-1 ring-line-bright"
                : "text-ink-dim hover:bg-raised/80 hover:text-ink"
            }`}
          >
            Explore
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`transition-transform duration-150 ${studioOpen ? "rotate-180" : ""}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {studioOpen && (
            <div className="modal-in absolute left-0 top-full z-40 mt-2 w-72 rounded-2xl border border-line bg-panel/95 p-2 shadow-2xl backdrop-blur-xl">
              {STUDIO_LINKS.map((s) => {
                const active = isActive(s.href);
                return (
                  <Link
                    key={s.href}
                    href={s.href}
                    className={`block rounded-xl px-3.5 py-2.5 transition ${
                      active ? "bg-primary/15 text-ink ring-1 ring-primary/40" : "hover:bg-raised/80"
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink">{s.label}</p>
                    <p className="mt-0.5 text-xs text-ink-dim">{s.desc}</p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Mobile menu button */}
      <div className="flex items-center md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="ui-btn ui-btn-outline px-2.5 py-2"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            {mobileOpen ? (
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="modal-in basis-full border-t border-line pt-3 md:hidden">
          <div className="grid gap-1.5">
            {PRIMARY_LINKS.map((l) => {
              const active = isActive(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active ? "gradient-fill text-white" : "text-ink-dim hover:bg-raised hover:text-ink"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
            <div className="my-1 border-t border-line/70 pt-2">
              <p className="px-3.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-ink-faint">
                Studio &amp; Reference
              </p>
              {STUDIO_LINKS.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className={`block rounded-xl px-3.5 py-2 text-sm transition ${
                    isActive(s.href) ? "bg-raised text-ink font-semibold" : "text-ink-dim hover:bg-raised hover:text-ink"
                  }`}
                >
                  {s.label}
                </Link>
              ))}
            </div>
            <Link
              href="/demo/v1"
              target="_blank"
              className="ui-btn ui-btn-outline mt-1 w-full justify-between"
            >
              <span>Open demo app</span>
              <span>↗</span>
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
