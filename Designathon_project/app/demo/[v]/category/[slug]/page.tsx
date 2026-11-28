import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, productsByCategory } from "@/data/flags";
import { Thumb } from "../../ui";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ v: string; slug: string }>;
}) {
  const { v, slug } = await params;
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) notFound();

  const products = productsByCategory(slug);

  return (
    <div>
      <p className="mb-2 text-xs text-[#a8a29e]">
        <Link href={`/demo/${v}`} className="hover:text-[#57534e]">Shop</Link> / {category.name}
      </p>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{category.name}</h1>

      {products.length === 0 ? (
        <p className="text-sm text-[#78716c]">Nothing in this category yet.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-3">
          {products.map((p) => (
            <li key={p.id} className="group">
              <Link href={`/demo/${v}/product/${p.id}`} className="block">
                <Thumb hue={p.hue} className="mb-3 aspect-[4/5] w-full" />
                <h2 className="text-sm font-medium">{p.name}</h2>
                <p className="mt-0.5 text-sm text-[#78716c]">&pound;{p.price.toFixed(2)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
