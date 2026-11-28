import Link from "next/link";
import { PRODUCTS, flagsFor } from "@/data/flags";
import { Cta, Thumb } from "../ui";

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ v: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { v } = await params;
  const { q } = await searchParams;
  const f = flagsFor(v);
  const query = (q ?? "").trim();

  const results = query
    ? PRODUCTS.filter((p) =>
        `${p.name} ${p.blurb}`.toLowerCase().includes(query.toLowerCase()),
      )
    : [];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Search</h1>

      <form method="get" className="mb-8 flex max-w-md gap-2">
        {/* DEFECT: placeholder used instead of a persistent label (v1) */}
        {!f.placeholderAsLabel && (
          <label htmlFor="q" className="sr-only">Search products</label>
        )}
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Search products"
          className="h-11 flex-1 rounded-lg border border-[#d6d3d1] bg-white px-3 text-sm outline-none focus:border-[#1c1917] focus:ring-2 focus:ring-[#1c1917]/15"
        />
        <Cta type="submit" lowContrast={f.lowContrastCta}>Search</Cta>
      </form>

      {query === "" ? (
        <p className="text-sm text-[#78716c]">Try "lamp", "cushion", or "mug".</p>
      ) : results.length > 0 ? (
        <>
          <p className="mb-4 text-sm text-[#78716c]">
            {results.length} result{results.length === 1 ? "" : "s"} for &ldquo;{query}&rdquo;
          </p>
          <ul className="grid gap-6 sm:grid-cols-3">
            {results.map((p) => (
              <li key={p.id} className="group">
                <Link href={`/demo/${v}/product/${p.id}`} className="block">
                  <Thumb hue={p.hue} className="mb-3 aspect-[4/5] w-full" />
                  <h2 className="text-sm font-medium">{p.name}</h2>
                  <p className="mt-0.5 text-sm text-[#78716c]">&pound;{p.price.toFixed(2)}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div>
          <p className="mb-3 text-sm text-[#78716c]">
            No results for &ldquo;{query}&rdquo;.
          </p>
          {/* DEFECT (v1): dead end — no suggested next action at all.
              Fixed in v2 with a way to keep going. */}
          {!f.searchDeadEnd && (
            <Link href={`/demo/${v}`} className="text-sm font-medium text-[#1c1917] underline">
              Browse all products
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
