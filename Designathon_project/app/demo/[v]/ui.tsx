"use client";

import { useState } from "react";

/* Shared storefront primitives. Defect behaviour is driven by props so that
   v1 and v2 share one implementation and differ only by flags. */

export function Cta({
  children,
  onClick,
  lowContrast = false,
  looksDisabled = false,
  tiny = false,
  type = "button",
  className = "",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  lowContrast?: boolean;
  looksDisabled?: boolean;
  tiny?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  // DEFECT: 1.47:1 contrast — WCAG 1.4.3 requires 4.5:1
  const bad = "bg-[#d4d4d4] text-[#a3a3a3] border border-[#cbcbcb]";
  // DEFECT: enabled control styled exactly like a disabled one
  const fauxDisabled = "bg-[#e7e5e4] text-[#a8a29e] border border-[#e7e5e4]";
  const good = "bg-[#1c1917] text-white hover:bg-[#292524] border border-[#1c1917]";

  const skin = lowContrast ? bad : looksDisabled ? fauxDisabled : good;
  const size = tiny ? "h-6 px-2 text-[11px]" : "h-11 px-5 text-sm";

  return (
    <button
      type={type}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition ${skin} ${size} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  id,
  label,
  type = "text",
  required = false,
  markRequired = true,
  placeholderOnly = false,
  value,
  onChange,
  error,
  hint,
}: {
  id: string;
  label: string;
  type?: string;
  required?: boolean;
  markRequired?: boolean;
  placeholderOnly?: boolean;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: string;
}) {
  return (
    <div className="mb-4">
      {/* DEFECT: placeholder used instead of a persistent label */}
      {!placeholderOnly && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-[#44403c]">
          {label}
          {required && markRequired && <span className="ml-1 text-[#b91c1c]">*</span>}
        </label>
      )}
      <input
        id={id}
        name={id}
        type={type}
        required={required}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        placeholder={placeholderOnly ? label : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-lg border border-[#d6d3d1] bg-white px-3 text-sm outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#1c1917]/15"
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-[#78716c]">{hint}</p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-xs text-[#b91c1c]">{error}</p>
      )}
    </div>
  );
}

export function ErrorSummary({ errors }: { errors: { id: string; message: string }[] }) {
  if (errors.length === 0) return null;
  return (
    <div
      role="alert"
      tabIndex={-1}
      id="error-summary"
      className="mb-5 rounded-lg border border-[#fca5a5] bg-[#fef2f2] p-4"
    >
      <h2 className="mb-2 text-sm font-semibold text-[#991b1b]">
        There {errors.length === 1 ? "is 1 problem" : `are ${errors.length} problems`} with this form
      </h2>
      <ul className="list-inside list-disc space-y-1 text-sm text-[#b91c1c]">
        {errors.map((e) => (
          <li key={e.id}>
            <a href={`#${e.id}`} className="underline">{e.message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Promo modal. With `trap`, Tab cycles only inside and Escape does nothing. */
export function PromoModal({ trap, onClose }: { trap: boolean; onClose: () => void }) {
  const [code, setCode] = useState("");
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Discount code"
        onKeyDown={(e) => {
          if (trap && e.key === "Escape") e.preventDefault();
        }}
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
      >
        <h2 className="mb-1 text-base font-semibold">Have a discount code?</h2>
        <p className="mb-4 text-sm text-[#78716c]">Enter it below to apply it to your order.</p>
        <label htmlFor="promo" className="mb-1.5 block text-sm font-medium text-[#44403c]">
          Discount code
        </label>
        <input
          id="promo"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="mb-4 h-11 w-full rounded-lg border border-[#d6d3d1] px-3 text-sm"
        />
        <div className="flex gap-2">
          <Cta onClick={onClose}>Apply code</Cta>
          {/* DEFECT: with trap on, the close control is removed from tab order */}
          <button
            type="button"
            onClick={onClose}
            tabIndex={trap ? -1 : 0}
            aria-label={trap ? undefined : "Close discount code dialog"}
            className="h-11 rounded-lg border border-[#d6d3d1] px-4 text-sm text-[#57534e] hover:bg-[#fafaf9]"
          >
            {trap ? "×" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Thumb({ hue, className = "" }: { hue: number; className?: string }) {
  return (
    <div
      aria-hidden
      className={`rounded-lg ${className}`}
      style={{
        background: `linear-gradient(145deg, hsl(${hue} 42% 88%), hsl(${hue + 18} 34% 74%))`,
      }}
    />
  );
}

export function Steps({ current, total, labels }: { current: number; total: number; labels: string[] }) {
  return (
    <ol className="mb-8 flex items-center gap-2 text-xs">
      {labels.slice(0, total).map((l, i) => (
        <li key={l} className="flex items-center gap-2">
          <span
            className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-medium ${
              i + 1 <= current ? "bg-[#1c1917] text-white" : "bg-[#e7e5e4] text-[#a8a29e]"
            }`}
          >
            {i + 1}
          </span>
          <span className={i + 1 === current ? "font-medium text-[#1c1917]" : "text-[#a8a29e]"}>{l}</span>
          {i < total - 1 && <span className="mx-1 h-px w-5 bg-[#e7e5e4]" />}
        </li>
      ))}
    </ol>
  );
}
