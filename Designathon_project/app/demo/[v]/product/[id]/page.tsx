"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PRODUCTS, flagsFor, productById } from "@/data/flags";
import { REVIEWS, type Review } from "@/data/content";
import { Cta, Field, Thumb } from "../../ui";

function Stars({ rating }: { rating: number }) {
  return (
    <span aria-hidden className="text-[#d97706] tracking-tight">
      {"★".repeat(rating)}{"☆".repeat(5 - rating)}
    </span>
  );
}

function RatingPicker({
  value,
  onChange,
  noLabel,
}: {
  value: number;
  onChange: (n: number) => void;
  noLabel: boolean;
}) {
  // DEFECT (v1): a row of icon-only buttons with no group label and no
  // per-star accessible name — a screen reader announces five identical,
  // unnamed buttons. Fixed in v2 with a group label and a name per star.
  return (
    <div
      role={noLabel ? undefined : "radiogroup"}
      aria-label={noLabel ? undefined : "Rating, out of 5 stars"}
      className="mb-3 flex gap-1 text-xl"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role={noLabel ? undefined : "radio"}
          aria-checked={noLabel ? undefined : value === n}
          aria-label={noLabel ? undefined : `${n} star${n === 1 ? "" : "s"}`}
          onClick={() => onChange(n)}
          className={n <= value ? "text-[#d97706]" : "text-[#78716c]"}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function ProductPage({
  params,
}: {
  params: Promise<{ v: string; id: string }>;
}) {
  const { v, id } = use(params);
  const f = flagsFor(v);
  const p = productById(id);
  const router = useRouter();
  const [qty, setQty] = useState(1);

  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [extraReviews, setExtraReviews] = useState<Review[]>([]);
  const reviews = [...(REVIEWS[p.id] ?? []), ...extraReviews];

  function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim() || rating === 0) return;
    setExtraReviews((r) => [...r, { id: `new-${r.length}`, author: "You", rating: rating as 1 | 2 | 3 | 4 | 5, comment }]);
    setRating(0);
    setComment("");
  }

  const related = PRODUCTS.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 3);

  return (
    <div>
    <div className="grid gap-10 sm:grid-cols-2">
      <Thumb hue={p.hue} className="aspect-[4/5] w-full" />

      <div>
        <h1 className="mb-1 text-2xl font-semibold tracking-tight">{p.name}</h1>
        <p className="mb-4 text-lg">&pound;{p.price.toFixed(2)}</p>
        <p className="mb-6 text-sm leading-relaxed text-[#57534e]">{p.blurb}</p>

        <div className="mb-6 flex items-center gap-3">
          <span className="text-sm text-[#57534e]">Quantity</span>
          <div className="flex items-center gap-1">
            {/* DEFECT: 24px targets fail WCAG 2.5.8 (24x24 minimum) and are
                punishing for anyone with a motor impairment. */}
            <button
              type="button"
              aria-label={f.iconOnlyNoLabel ? undefined : "Decrease quantity"}
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className={`grid place-items-center rounded border border-[#d6d3d1] ${
                f.tinyTargets ? "h-6 w-6 text-xs" : "h-10 w-10 text-base"
              }`}
            >
              &minus;
            </button>
            <span className="w-8 text-center text-sm tabular-nums">{qty}</span>
            <button
              type="button"
              aria-label={f.iconOnlyNoLabel ? undefined : "Increase quantity"}
              onClick={() => setQty((q) => q + 1)}
              className={`grid place-items-center rounded border border-[#d6d3d1] ${
                f.tinyTargets ? "h-6 w-6 text-xs" : "h-10 w-10 text-base"
              }`}
            >
              +
            </button>
          </div>
        </div>

        <Cta
          lowContrast={f.lowContrastCta}
          onClick={() => router.push(`/demo/${v}/cart`)}
        >
          {f.jargonCopy ? "Provision to basket" : "Add to basket"}
        </Cta>

        <p className="mt-4 text-xs text-[#78716c]">
          {f.hoverOnlyShipping ? (
            // DEFECT: delivery estimate reachable only by hover (title attribute).
            // Invisible to touch, keyboard and screen-reader users.
            <span title="Estimated delivery: 3-5 working days" className="underline decoration-dotted">
              Delivery information
            </span>
          ) : (
            <span>Estimated delivery: 3&ndash;5 working days</span>
          )}
        </p>
      </div>
    </div>

    {/* ------------------------------------------------------------ reviews */}
    <section className="mt-12 max-w-2xl">
      <h2 className="mb-4 text-lg font-semibold tracking-tight">Reviews</h2>

      {reviews.length === 0 ? (
        <p className="mb-6 text-sm text-[#78716c]">No reviews yet.</p>
      ) : (
        <ul className="mb-8 space-y-4">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-lg border border-[#e7e5e4] bg-white p-4">
              <div className="mb-1 flex items-center gap-2">
                <Stars rating={r.rating} />
                <span className="text-sm font-medium">{r.author}</span>
              </div>
              <p className="text-sm text-[#57534e]">{r.comment}</p>
            </li>
          ))}
        </ul>
      )}

      <h3 className="mb-3 text-sm font-semibold">Write a review</h3>
      <form onSubmit={submitReview}>
        <RatingPicker value={rating} onChange={setRating} noLabel={f.starRatingNoLabel} />
        <Field
          id="review-comment"
          label="Your review"
          placeholderOnly={f.placeholderAsLabel}
          value={comment}
          onChange={setComment}
        />
        <Cta type="submit">Submit review</Cta>
      </form>
    </section>

    {/* -------------------------------------------------- related products */}
    {related.length > 0 && (
      <section className="mt-12">
        <h2 className="mb-4 text-lg font-semibold tracking-tight">You might also like</h2>
        <ul className="grid gap-6 sm:grid-cols-3">
          {related.map((rp) => (
            <li key={rp.id}>
              <Link href={`/demo/${v}/product/${rp.id}`} className="block">
                <Thumb hue={rp.hue} className="mb-3 aspect-[4/5] w-full" />
                <h3 className="text-sm font-medium">{rp.name}</h3>
                <p className="mt-0.5 text-sm text-[#78716c]">&pound;{rp.price.toFixed(2)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    )}
    </div>
  );
}
