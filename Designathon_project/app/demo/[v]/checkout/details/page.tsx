"use client";

import { use, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { flagsFor } from "@/data/flags";
import { Cta, ErrorSummary, Field, Steps } from "../../ui";

export default function DetailsPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<{ id: string; message: string }[]>([]);

  const labels = f.longCheckout
    ? ["Details", "Shipping", "Payment", "Review"]
    : ["Details", "Payment"];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: { id: string; message: string }[] = [];
    if (!name.trim()) errs.push({ id: "name", message: "Enter your full name" });
    if (!email.includes("@")) errs.push({ id: "email", message: "Enter an email address, like name@example.com" });
    if (!f.longCheckout && !address.trim())
      errs.push({ id: "address", message: "Enter your delivery address" });

    if (errs.length) {
      setErrors(errs);
      // Correct behaviour: move focus to the summary so it is announced.
      if (!f.noErrorSummary) requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    router.push(f.longCheckout ? `/demo/${v}/checkout/shipping` : `/demo/${v}/checkout/payment`);
  }

  return (
    <div className="mx-auto max-w-md">
      <Steps current={1} total={labels.length} labels={labels} />
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Your details</h1>

      {/* DEFECT: when noErrorSummary is on, errors appear only beside each
          field and focus is never moved — invisible to screen-reader users. */}
      {!f.noErrorSummary && (
        <div ref={summaryRef} tabIndex={-1} className="outline-none">
          <ErrorSummary errors={errors} />
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field
          id="name"
          label="Full name"
          required
          markRequired={!f.unmarkedRequired}
          placeholderOnly={f.placeholderAsLabel}
          value={name}
          onChange={setName}
          error={errors.find((e) => e.id === "name")?.message ?? null}
        />
        <Field
          id="email"
          label="Email address"
          type="email"
          required
          markRequired={!f.unmarkedRequired}
          placeholderOnly={f.placeholderAsLabel}
          value={email}
          onChange={setEmail}
          error={errors.find((e) => e.id === "email")?.message ?? null}
          hint={f.placeholderAsLabel ? undefined : "We send your order confirmation here."}
        />

        {/* v2 merges shipping into this screen — 2 screens instead of 4. */}
        {!f.longCheckout && (
          <Field
            id="address"
            label="Delivery address"
            required
            markRequired
            value={address}
            onChange={setAddress}
            error={errors.find((e) => e.id === "address")?.message ?? null}
            hint="Estimated delivery: 3–5 working days"
          />
        )}

        <Cta type="submit" lowContrast={f.lowContrastCta}>
          {f.longCheckout ? "Continue" : "Continue to payment"}
        </Cta>
      </form>
    </div>
  );
}
