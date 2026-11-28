"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { flagsFor, PRODUCTS } from "@/data/flags";
import { Cta, PromoModal, Thumb } from "../ui";

export default function CartPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = use(params);
  const f = flagsFor(v);
  const router = useRouter();
  const [promoOpen, setPromoOpen] = useState(false);
  const item = PRODUCTS[0];
  const total = item.price;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Your basket</h1>

      <div className="mb-6 flex gap-4 rounded-xl border border-[#e7e5e4] bg-white p-4">
        <Thumb hue={item.hue} className="h-20 w-16 shrink-0" />
        <div className="flex-1">
          <h2 className="text-sm font-medium">{item.name}</h2>
          <p className="mt-0.5 text-sm text-[#78716c]">Quantity 1</p>
        </div>
        <p className="text-sm font-medium">&pound;{item.price.toFixed(2)}</p>
      </div>

      <button
        type="button"
        onClick={() => setPromoOpen(true)}
        className="mb-6 text-sm text-[#57534e] underline underline-offset-2 hover:text-[#1c1917]"
      >
        Have a discount code?
      </button>

      <div className="mb-6 rounded-xl border border-[#e7e5e4] bg-white p-4">
        <div className="flex justify-between text-sm">
          <span className="text-[#57534e]">Subtotal</span>
          <span className="tabular-nums">&pound;{total.toFixed(2)}</span>
        </div>
        <div className="mt-2 flex justify-between text-sm">
          <span className="text-[#57534e]">Delivery</span>
          <span className="tabular-nums">Free</span>
        </div>
        <div className="mt-3 flex justify-between border-t border-[#e7e5e4] pt-3 text-sm font-semibold">
          <span>Total</span>
          <span className="tabular-nums">&pound;{total.toFixed(2)}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Cta
          lowContrast={f.lowContrastCta}
          onClick={() => router.push(`/demo/${v}/checkout/details`)}
        >
          {f.jargonCopy ? "Remit to continue" : `Checkout — £${total.toFixed(2)}`}
        </Cta>

        {/* v2 REGRESSION: express checkout shipped as an icon with no
            accessible name. Screen readers announce only "button". */}
        {f.expressCheckoutNoLabel && (
          <button
            type="button"
            onClick={() => router.push(`/demo/${v}/checkout/payment`)}
            className="grid h-[22px] w-[22px] place-items-center rounded-lg border border-[#d6d3d1] hover:bg-[#fafaf9]"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m13 2-9 12h7l-1 8 9-12h-7z" />
            </svg>
          </button>
        )}
      </div>

      {promoOpen && <PromoModal trap={f.focusTrapModal} onClose={() => setPromoOpen(false)} />}
    </div>
  );
}
