import { flagsFor } from "@/data/flags";

export default async function ShippingReturnsPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Shipping &amp; Returns</h1>

      <section className="mb-8">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#a8a29e]">Shipping</h2>
        {f.jargonCopy ? (
          <p className="text-sm text-[#44403c]">
            Fulfilment SLAs target a T+3 to T+5 dispatch-to-delivery window, contingent on carrier throughput.
          </p>
        ) : (
          <p className="text-sm text-[#44403c]">
            Most orders arrive within 3-5 working days. Free on orders over £50.
          </p>
        )}
        {/* DEFECT: delivery estimate exposed only via a title attribute (v1) */}
        <p className="mt-2 text-sm text-[#78716c]">
          Standard delivery{" "}
          <span title={f.hoverOnlyShipping ? "Usually 3-5 working days" : undefined}>
            {f.hoverOnlyShipping ? "— hover for timing" : "— usually 3-5 working days"}
          </span>
        </p>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-[#a8a29e]">Returns</h2>
        {f.jargonCopy ? (
          <p className="text-sm text-[#44403c]">
            A 30-day remittance-eligible return window applies, subject to the goods being in resaleable condition.
          </p>
        ) : (
          <p className="text-sm text-[#44403c]">
            Return any item within 30 days of delivery for a full refund. Items must be unused,
            in their original packaging.
          </p>
        )}
      </section>
    </div>
  );
}
