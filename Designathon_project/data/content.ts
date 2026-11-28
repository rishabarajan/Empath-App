/* ============================================================================
   Static content for the expanded storefront: reviews, mock order history,
   and FAQ copy. Nothing here is randomised or time-based — every run against
   this data produces the same DOM, which is what the determinism claim in
   README.md depends on.
   ========================================================================== */

export interface Review {
  id: string;
  author: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
}

export const REVIEWS: Record<string, Review[]> = {
  "aurora-lamp": [
    { id: "r1", author: "Priya S.", rating: 5, comment: "Dims low enough for evenings. Arrived well packed." },
    { id: "r2", author: "Devon M.", rating: 4, comment: "Lovely warm light. Cord is a little short for my side table." },
  ],
  "linen-throw": [
    { id: "r3", author: "Alex R.", rating: 5, comment: "Softer than it looks in photos, and the weight is just right." },
    { id: "r4", author: "Chen W.", rating: 3, comment: "Nice colour but a thread pulled within a week." },
  ],
  "clay-mug": [
    { id: "r5", author: "Harold N.", rating: 5, comment: "Handle is a good size for my grip. Doesn't sweat with cold drinks either." },
  ],
};

export interface Order {
  id: string;
  date: string;
  item: string;
  total: string;
  status: "Delivered" | "Dispatched" | "Processing";
}

export const ORDER_HISTORY: Order[] = [
  { id: "ORD-10492", date: "2026-10-02", item: "Aurora Table Lamp", total: "£49.00", status: "Delivered" },
  { id: "ORD-10377", date: "2026-08-21", item: "Stonewashed Linen Throw", total: "£68.00", status: "Delivered" },
  { id: "ORD-10215", date: "2026-06-14", item: "Hand-thrown Clay Mug ×2", total: "£44.00", status: "Delivered" },
];

export interface FaqEntry {
  id: string;
  question: string;
  plain: string;
  /** Rendered instead of `plain` when the jargonCopy defect flag is on. */
  jargon: string;
}

export const FAQ: FaqEntry[] = [
  {
    id: "delivery-time",
    question: "How long does delivery take?",
    plain: "Most orders arrive within 3-5 working days. You'll get a tracking link by email once it ships.",
    jargon: "Fulfilment SLAs target a T+3 to T+5 dispatch-to-delivery window, contingent on carrier throughput.",
  },
  {
    id: "returns-window",
    question: "Can I return something?",
    plain: "Yes — items can be returned within 30 days of delivery for a full refund. See Shipping & Returns for how.",
    jargon: "A 30-day remittance-eligible return window applies, subject to the goods being in resaleable condition.",
  },
  {
    id: "payment-methods",
    question: "What payment methods do you accept?",
    plain: "All major debit and credit cards.",
    jargon: "We provision settlement via all major card-present and card-not-present instruments.",
  },
  {
    id: "track-order",
    question: "Where's my order?",
    plain: "Check Account → Order history for the latest status, or use the tracking link in your dispatch email.",
    jargon: "Consignment status is surfaced in the Account module's order ledger, keyed to the dispatch manifest.",
  },
];
