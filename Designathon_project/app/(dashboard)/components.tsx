import Link from "next/link";
import type { Persona, SeverityBucket } from "@/lib/types";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="fade-up flex flex-col gap-4 border-b border-line/70 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/35 bg-primary/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-soft">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[32px] sm:leading-[1.15]">
          {title}
        </h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-dim sm:text-[15px]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function VersionToggle({
  basePath,
  version,
}: {
  basePath: string;
  version: "v1" | "v2";
}) {
  return (
    <div className="ui-tabs" role="group" aria-label="Application build version">
      {(["v1", "v2"] as const).map((v) => (
        <Link
          key={v}
          href={`${basePath}?v=${v}`}
          className={`ui-tab ${version === v ? "ui-tab-active" : ""}`}
        >
          {v === "v1" ? "v1 · Baseline" : "v2 · Fixed"}
        </Link>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  ctaLabel = "Go run a test →",
  ctaHref = "/",
  codeHint,
}: {
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
  codeHint?: string;
}) {
  return (
    <div className="panel mx-auto max-w-lg p-8 text-center sm:p-10">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-primary/35 bg-primary/12 text-primary">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4l2.5 2.5" strokeLinecap="round" />
        </svg>
      </div>
      <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-dim">{description}</p>
      {codeHint && (
        <code className="num mt-4 block overflow-x-auto rounded-lg border border-line bg-void px-4 py-3 text-xs text-accent-soft">
          {codeHint}
        </code>
      )}
      {ctaHref && (
        <Link href={ctaHref} className="ui-btn ui-btn-primary mt-6">
          {ctaLabel}
        </Link>
      )}
    </div>
  );
}

export function SeverityChip({ s, className = "" }: { s: SeverityBucket; className?: string }) {
  return (
    <span
      className={`sev-${s} sev-chip inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--sev)" }} />
      {s}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  accent,
  className = "",
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={`panel panel-interactive p-5 ${className}`}>
      <p className="text-[11px] font-bold uppercase tracking-wider text-ink-faint">{label}</p>
      <p
        className="num font-display mt-2 text-3xl font-extrabold leading-none text-ink"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </p>
      {sub && <p className="mt-2 text-xs text-ink-dim">{sub}</p>}
    </div>
  );
}

export function Avatar({ p, size = 34 }: { p: Persona; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, Math.round(size * 0.36)),
        background: `color-mix(in oklab, ${p.accent} 20%, transparent)`,
        color: p.accent,
        border: `1px solid color-mix(in oklab, ${p.accent} 45%, transparent)`,
      }}
      title={`${p.name} — ${p.archetype}`}
    >
      {p.initials}
    </span>
  );
}

export function OutcomeBadge({ outcome }: { outcome: string }) {
  const map: Record<string, { bg: string; border: string; fg: string; label: string }> = {
    completed: {
      bg: "rgba(16, 185, 129, 0.14)",
      border: "rgba(16, 185, 129, 0.35)",
      fg: "var(--color-ok)",
      label: "Completed",
    },
    abandoned: {
      bg: "rgba(239, 68, 68, 0.14)",
      border: "rgba(239, 68, 68, 0.35)",
      fg: "var(--color-crit)",
      label: "Abandoned",
    },
    stuck: {
      bg: "rgba(249, 115, 22, 0.14)",
      border: "rgba(249, 115, 22, 0.35)",
      fg: "var(--color-high)",
      label: "Stuck",
    },
  };
  const m = map[outcome] ?? map.stuck;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
      style={{ background: m.bg, borderColor: m.border, color: m.fg }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {m.label}
    </span>
  );
}

export function Meter({
  value,
  max = 100,
  color = "var(--color-primary)",
  height = 6,
}: {
  value: number;
  max?: number;
  color?: string;
  height?: number;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="w-full overflow-hidden rounded-full bg-raised" style={{ height }}>
      <div
        className="h-full rounded-full transition-all duration-500 ease-out"
        style={{ width: `${pct}%`, background: color, boxShadow: `0 0 10px ${color}66` }}
      />
    </div>
  );
}

export function SectionTitle({
  children,
  hint,
}: {
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">{children}</h2>
      {hint && <span className="text-xs text-ink-faint">{hint}</span>}
    </div>
  );
}

export const CATEGORY_COLOR: Record<string, string> = {
  accessibility: "#38BDF8",
  friction: "#F97316",
  content: "#C4B5FD",
  flow: "#EF4444",
};
