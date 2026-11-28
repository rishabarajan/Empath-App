"use client";

import { use, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { flagsFor } from "@/data/flags";
import { Cta, ErrorSummary, Field, Steps } from "../../ui";

export default function PaymentPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const summaryRef = useRef<HTMLDivElement>(null);

  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [errors, setErrors] = useState<{ id: string; message: string }[]>([]);

  const labels = f.longCheckout
    ? ["Details", "Shipping", "Payment", "Review"]
    : ["Details", "Payment"];
  const step = f.longCheckout ? 3 : 2;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = attempts + 1;
    setAttempts(next);

    // First attempt always fails, so the quality of the error message is
    // exercised. v1 returns a status code; v2 says what to do about it.
    if (next === 1) {
      setErrors([
        f.crypticError
          ? { id: "card", message: "Error 422: transaction could not be processed." }
          : { id: "card", message: "Your card number should be 16 digits. Check it and try again." },
      ]);
      if (!f.noErrorSummary) requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    setErrors([]);
    router.push(f.longCheckout ? `/demo/${v}/checkout/review` : `/demo/${v}/confirmation`);
  }

  return (
    <div className="mx-auto max-w-md">
      <Steps current={step} total={labels.length} labels={labels} />
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Payment</h1>
      <p className="mb-6 text-sm text-[#57534e]">
        {f.jargonCopy
          ? "Remit card credentials to authorise pre-settlement of this disbursement."
          : "Your card is charged £49.00 when you place the order."}
      </p>

      {!f.noErrorSummary && (
        <div ref={summaryRef} tabIndex={-1} className="outline-none">
          <ErrorSummary errors={errors} />
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <Field
          id="card"
          label={f.jargonCopy ? "PAN" : "Card number"}
          required
          markRequired={!f.unmarkedRequired}
          placeholderOnly={f.placeholderAsLabel}
          value={card}
          onChange={setCard}
          error={errors.find((e) => e.id === "card")?.message ?? null}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            id="expiry"
            label={f.jargonCopy ? "Exp." : "Expiry date"}
            required
            markRequired={!f.unmarkedRequired}
            placeholderOnly={f.placeholderAsLabel}
            value={expiry}
            onChange={setExpiry}
            hint={f.placeholderAsLabel ? undefined : "MM / YY"}
          />
          <Field
            id="cvv"
            label={f.jargonCopy ? "CVV" : "Security code"}
            required
            markRequired={!f.unmarkedRequired}
            placeholderOnly={f.placeholderAsLabel}
            value={cvv}
            onChange={setCvv}
            hint={f.placeholderAsLabel ? undefined : "3 digits on the back of the card"}
          />
        </div>

        <Cta
          type="submit"
          lowContrast={f.lowContrastCta}
          looksDisabled={!f.longCheckout && f.disabledLookingSubmit}
        >
          {f.longCheckout ? "Continue" : "Place order — £49.00"}
        </Cta>
      </form>
    </div>
  );
}
