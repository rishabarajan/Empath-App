import { flagsFor } from "@/data/flags";
import { ORDER_HISTORY } from "@/data/content";

const STATUS_COLOR: Record<string, string> = {
  Delivered: "#3ddba4",
  Dispatched: "#41c7f5",
  Processing: "#ffcc33",
};

export default async function AccountPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Your account</h1>

      <section className="mb-8 rounded-xl border border-[#e7e5e4] bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Profile</h2>
          {/* DEFECT: tiny-target edit control when tinyTargets is on */}
          <button
            type="button"
            className={`rounded-md border border-[#d6d3d1] text-[#57534e] hover:bg-[#f5f5f4] ${
              f.tinyTargets ? "h-5 px-1.5 text-[10px]" : "h-8 px-3 text-xs"
            }`}
          >
            Edit
          </button>
        </div>
        <p className="text-sm text-[#44403c]">Taylor Morgan</p>
        <p className="text-sm text-[#78716c]">taylor.morgan@example.com</p>
      </section>

      <section className="mb-8 rounded-xl border border-[#e7e5e4] bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold">Order history</h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-[#a8a29e]">
              <th className="pb-2 font-medium">Order</th>
              <th className="pb-2 font-medium">Date</th>
              <th className="pb-2 font-medium">Item</th>
              <th className="pb-2 font-medium">Total</th>
              <th className="pb-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {ORDER_HISTORY.map((o) => (
              <tr key={o.id} className="border-t border-[#f0efed]">
                <td className="num py-2 text-[#78716c]">{o.id}</td>
                <td className="num py-2 text-[#78716c]">{o.date}</td>
                <td className="py-2">{o.item}</td>
                <td className="num py-2">{o.total}</td>
                <td className="py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_COLOR[o.status] }} />
                    {o.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border border-[#e7e5e4] bg-white p-5">
        <h2 className="mb-3 text-sm font-semibold">Saved address</h2>
        <p className="text-sm text-[#44403c]">12 Example Street</p>
        <p className="text-sm text-[#44403c]">London, E1 6AN</p>
      </section>
    </div>
  );
}
