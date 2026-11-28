"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { flagsFor } from "@/data/flags";
import { Cta, Steps } from "../../ui";

export default function ShippingPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const [method, setMethod] = useState("standard");

  return (
    <div className="mx-auto max-w-md">
      <Steps current={2} total={4} labels={["Details", "Shipping", "Payment", "Review"]} />
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Delivery method</h1>

      <fieldset className="mb-6">
        <legend className="sr-only">Choose a delivery method</legend>
        {[
          { id: "standard", label: "Standard", price: "Free", eta: "3-5 working days" },
          { id: "express", label: "Express", price: "£5.95", eta: "1-2 working days" },
          { id: "collect", label: "Collect in store", price: "Free", eta: "Ready tomorrow" },
        ].map((o) => (
          <label
            key={o.id}
            htmlFor={`ship-${o.id}`}
            className="mb-2 flex cursor-pointer items-center gap-3 rounded-lg border border-[#e7e5e4] bg-white p-3"
          >
            <input
              id={`ship-${o.id}`}
              type="radio"
              name="shipping"
              value={o.id}
              checked={method === o.id}
              onChange={() => setMethod(o.id)}
            />
            <span className="flex-1 text-sm font-medium">{o.label}</span>
            {/* DEFECT: the delivery estimate — the thing people actually choose
                on — is only in a title attribute when hoverOnlyShipping is on. */}
            {f.hoverOnlyShipping ? (
              <span title={o.eta} className="text-xs text-[#a8a29e] underline decoration-dotted">
                timing
              </span>
            ) : (
              <span className="text-xs text-[#78716c]">{o.eta}</span>
            )}
            <span className="text-sm tabular-nums">{o.price}</span>
          </label>
        ))}
      </fieldset>

      <Cta lowContrast={f.lowContrastCta} onClick={() => router.push(`/demo/${v}/checkout/payment`)}>
        Continue
      </Cta>
    </div>
  );
}
