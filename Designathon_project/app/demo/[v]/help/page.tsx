import { flagsFor } from "@/data/flags";
import { FAQ } from "@/data/content";

export default async function HelpPage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Help centre</h1>
      <div className="divide-y divide-[#e7e5e4] rounded-xl border border-[#e7e5e4] bg-white">
        {FAQ.map((entry) => (
          <details key={entry.id} className="group p-4">
            <summary className="cursor-pointer list-none text-sm font-medium">
              {entry.question}
            </summary>
            <p className="mt-2 text-sm text-[#57534e]">
              {f.jargonCopy ? entry.jargon : entry.plain}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
