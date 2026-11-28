import Link from "next/link";

export default async function WelcomePage({ params }: { params: Promise<{ v: string }> }) {
  const { v } = await params;
  return (
    <div className="mx-auto max-w-md text-center">
      <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-[#dcfce7]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2.5" aria-hidden>
          <path d="m4 12 5.5 5.5L20 7" />
        </svg>
      </div>
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Welcome to Lumen &amp; Co</h1>
      <p className="mb-6 text-sm text-[#57534e]">Your account is ready.</p>
      <p className="text-sm">
        <Link href={`/demo/${v}`} className="underline underline-offset-2">Start shopping</Link>
      </p>
    </div>
  );
}
