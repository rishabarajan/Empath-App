"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { flagsFor, PRODUCTS } from "@/data/flags";
import { Cta, Steps } from "../../ui";

export default function ReviewPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const item = PRODUCTS[0];

  return (
    <div className="mx-auto max-w-md">
      <Steps current={4} total={4} labels={["Details", "Shipping", "Payment", "Review"]} />
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Review your order</h1>

      <div className="mb-6 rounded-xl border border-[#e7e5e4] bg-white p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-[#57534e]">{item.name}</span>
          <span className="tabular-nums">&pound;{item.price.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex justify-between">
          <span className="text-[#57534e]">Delivery</span>
          <span className="tabular-nums">Free</span>
        </div>
        <div className="mt-3 flex justify-between border-t border-[#e7e5e4] pt-3 font-semibold">
          <span>Total</span>
          <span className="tabular-nums">&pound;{item.price.toFixed(2)}</span>
        </div>
      </div>

      {/* DEFECT: this control is fully enabled but styled as a disabled one,
          so people stop here believing the flow is blocked. */}
      <Cta
        looksDisabled={f.disabledLookingSubmit}
        onClick={() => router.push(`/demo/${v}/confirmation`)}
      >
        {f.jargonCopy ? "Finalise remittance" : "Place order"}
      </Cta>
    </div>
  );
}
