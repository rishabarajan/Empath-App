import Link from "next/link";
import { flagsFor } from "@/data/flags";
import { CATEGORIES } from "@/data/flags";

export default async function DemoLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ v: string }>;
}) {
  const { v } = await params;
  const f = flagsFor(v);

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#1c1917] antialiased">
      <header className="border-b border-[#e7e5e4] bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-4">
          <Link href={`/demo/${v}`} className="text-lg font-semibold tracking-tight">
            Lumen <span className="font-normal text-[#78716c]">&amp; Co</span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm text-[#57534e] sm:flex">
            <Link href={`/demo/${v}`} className="hover:text-[#1c1917]">Shop</Link>
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/demo/${v}/category/${c.slug}`} className="hover:text-[#1c1917]">
                {c.name}
              </Link>
            ))}
            <Link href={`/demo/${v}/help`} className="hover:text-[#1c1917]">Help</Link>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {/* DEFECT: icon-only controls with no accessible name (v1) */}
            <Link
              href={`/demo/${v}/search`}
              aria-label={f.iconOnlyNoLabel ? undefined : "Search products"}
              className="grid h-9 w-9 place-items-center rounded-full text-[#57534e] hover:bg-[#f5f5f4]"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" />
              </svg>
            </Link>

            <Link
              href={`/demo/${v}/login`}
              aria-label={f.iconOnlyNoLabel ? undefined : "Account"}
              className="grid h-9 w-9 place-items-center rounded-full text-[#57534e] hover:bg-[#f5f5f4]"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
            </Link>

            <Link
              href={`/demo/${v}/cart`}
              aria-label={f.iconOnlyNoLabel ? undefined : "Basket"}
              className="grid h-9 w-9 place-items-center rounded-full text-[#57534e] hover:bg-[#f5f5f4]"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 2 4 6v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6l-2-4z" /><path d="M4 6h16" /><path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>

      <footer className="border-t border-[#e7e5e4]">
        <div className="mx-auto max-w-5xl px-6 py-8">
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            {/* DEFECT (v1): identical vague link text for three different
                destinations — "learn more" matches the ambiguous-cta lexicon.
                Fixed in v2 with descriptive text naming each destination. */}
            <Link href={`/demo/${v}/help`} className="text-[#57534e] hover:text-[#1c1917]">
              {f.vagueFooterLinks ? "Learn more" : "Help centre"}
            </Link>
            <Link href={`/demo/${v}/shipping-returns`} className="text-[#57534e] hover:text-[#1c1917]">
              {f.vagueFooterLinks ? "Learn more" : "Shipping & Returns"}
            </Link>
            <Link href={`/demo/${v}/about`} className="text-[#57534e] hover:text-[#1c1917]">
              {f.vagueFooterLinks ? "Learn more" : "About us"}
            </Link>
          </div>
          <p className="mt-6 text-xs text-[#a8a29e]">
            Lumen &amp; Co — demo storefront under test ({v}). Not a real shop.
          </p>
        </div>
      </footer>
    </div>
  );
}
