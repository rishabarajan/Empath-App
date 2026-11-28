import Link from "next/link";
import { flagsFor } from "@/data/flags";

export default async function ConfirmationPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div className="mx-auto max-w-md text-center">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-[#dcfce7]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2.5" aria-hidden>
          <path d="m4 12 5.5 5.5L20 7" />
        </svg>
      </div>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">
        {f.jargonCopy ? "Remittance settled" : "Order confirmed"}
      </h1>
      <p className="mb-6 text-sm text-[#57534e]">
        {f.jargonCopy
          ? "Disbursement reconciled. Fulfilment has been provisioned."
          : "Thanks — we have emailed your receipt. Your order arrives in 3–5 working days."}
      </p>
      <p className="text-sm">
        <Link href={`/demo/${v}`} className="underline underline-offset-2">
          Back to the shop
        </Link>
      </p>
    </div>
  );
}
