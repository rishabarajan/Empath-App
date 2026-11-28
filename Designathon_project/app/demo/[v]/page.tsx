import Link from "next/link";
import { CATEGORIES, PRODUCTS, flagsFor } from "@/data/flags";
import { Thumb } from "./ui";

export default async function Storefront({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div>
      <section className="mb-10">
        <h1 className="mb-2 text-3xl font-semibold tracking-tight">Objects for everyday use</h1>
        <p className="max-w-xl text-[#57534e]">
          {f.jargonCopy
            ? "Curated homeware. Orders are provisioned same-day; remit at checkout to finalise settlement."
            : "Curated homeware, made to last. Free delivery on orders over £50."}
        </p>
      </section>

      <div className="mb-8 flex flex-wrap gap-2">
        <span className="rounded-full bg-[#1c1917] px-3 py-1.5 text-xs font-medium text-white">
          All products
        </span>
        {CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            href={`/demo/${v}/category/${c.slug}`}
            className="rounded-full border border-[#d6d3d1] px-3 py-1.5 text-xs text-[#57534e] hover:border-[#1c1917] hover:text-[#1c1917]"
          >
            {c.name}
          </Link>
        ))}
      </div>

      <ul className="grid gap-6 sm:grid-cols-3">
        {PRODUCTS.map((p) => (
          <li key={p.id} className="group">
            <Link href={`/demo/${v}/product/${p.id}`} className="block">
              <Thumb hue={p.hue} className="mb-3 aspect-[4/5] w-full" />
              <h2 className="text-sm font-medium">{p.name}</h2>
              <p className="mt-0.5 text-sm text-[#78716c]">&pound;{p.price.toFixed(2)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
