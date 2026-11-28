import type { AppVersion } from "@/lib/types";

/* ============================================================================
   Planted UX defects in the demo store.

   v1 ships 15 defects. v2 fixes 10, keeps 5, and introduces 1 regression —
   so the comparison view shows Fixed / Still broken / New rather than an
   unconvincing all-green diff. Most of these are driven by the same
   flag-gated primitives (Cta/Field/ErrorSummary in app/demo/[v]/ui.tsx)
   reused across every page, not one-off per-page hacks — the same real
   defect (e.g. low contrast) shows up sitewide in v1 and is fixed sitewide
   in v2, which is also just how design-system bugs behave in practice.
   ========================================================================== */

export interface DefectFlags {
  /** Primary CTA at ~1.4:1 contrast. WCAG 1.4.3 fail. */
  lowContrastCta: boolean;
  /** Icon-only controls with no accessible name. WCAG 4.1.2 fail. */
  iconOnlyNoLabel: boolean;
  /** Inputs labelled only by placeholder. WCAG 3.3.2 fail. */
  placeholderAsLabel: boolean;
  /** "Error 422" with no remediation. */
  crypticError: boolean;
  /** 5-screen checkout that should be 2. */
  longCheckout: boolean;
  /** 24px tap targets. WCAG 2.5.8 fail. */
  tinyTargets: boolean;
  /** Promo modal traps keyboard focus. WCAG 2.1.2 fail. */
  focusTrapModal: boolean;
  /** Enabled submit styled to look disabled. */
  disabledLookingSubmit: boolean;
  /** Financial jargon in primary copy. */
  jargonCopy: boolean;
  /** Required fields with no visible indicator. */
  unmarkedRequired: boolean;
  /** Validation errors not summarised, focus not moved. */
  noErrorSummary: boolean;
  /** Delivery estimate only in a title attribute. */
  hoverOnlyShipping: boolean;
  /** v2-only regression: unlabelled express-checkout control. */
  expressCheckoutNoLabel: boolean;
  /** Product review star rating has no accessible name. WCAG 4.1.2 fail. */
  starRatingNoLabel: boolean;
  /** A zero-result search is a dead end: no suggested action forward. */
  searchDeadEnd: boolean;
  /** Footer links all read "Learn more" instead of naming their destination. */
  vagueFooterLinks: boolean;
}

export const FLAGS: Record<Extract<AppVersion, "v1" | "v2">, DefectFlags> = {
  v1: {
    lowContrastCta: true,
    iconOnlyNoLabel: true,
    placeholderAsLabel: true,
    crypticError: true,
    longCheckout: true,
    tinyTargets: true,
    focusTrapModal: true,
    disabledLookingSubmit: true,
    jargonCopy: true,
    unmarkedRequired: true,
    noErrorSummary: true,
    hoverOnlyShipping: true,
    expressCheckoutNoLabel: false,
    starRatingNoLabel: true,
    searchDeadEnd: true,
    vagueFooterLinks: true,
  },
  v2: {
    // --- fixed in v2 (10) ---
    lowContrastCta: false,
    iconOnlyNoLabel: false,
    placeholderAsLabel: false,
    crypticError: false,
    longCheckout: false,
    jargonCopy: false,
    noErrorSummary: false,
    starRatingNoLabel: false,
    searchDeadEnd: false,
    vagueFooterLinks: false,
    // --- still broken in v2 (5) ---
    tinyTargets: true,
    focusTrapModal: true,
    disabledLookingSubmit: true,
    unmarkedRequired: true,
    hoverOnlyShipping: true,
    // --- new in v2 (1) ---
    expressCheckoutNoLabel: true,
  },
};

export function flagsFor(v: string): DefectFlags {
  return FLAGS[(v === "v2" ? "v2" : "v1") as AppVersion];
}

export type ProductCategory = "lighting" | "textiles" | "tableware";

export const CATEGORIES: { slug: ProductCategory; name: string }[] = [
  { slug: "lighting", name: "Lighting" },
  { slug: "textiles", name: "Textiles" },
  { slug: "tableware", name: "Tableware" },
];

export const PRODUCTS = [
  {
    id: "aurora-lamp",
    name: "Aurora Table Lamp",
    price: 49.0,
    blurb: "Warm dimmable light with a brushed brass stem and linen shade.",
    hue: 38,
    category: "lighting" as ProductCategory,
  },
  {
    id: "halo-pendant",
    name: "Halo Pendant Light",
    price: 89.0,
    blurb: "A single blown-glass globe on a slim brass rod. Dims to a candle's glow.",
    hue: 44,
    category: "lighting" as ProductCategory,
  },
  {
    id: "drift-floor-lamp",
    name: "Drift Floor Lamp",
    price: 129.0,
    blurb: "Oak-stemmed reading lamp with a tilting linen shade.",
    hue: 32,
    category: "lighting" as ProductCategory,
  },
  {
    id: "linen-throw",
    name: "Stonewashed Linen Throw",
    price: 68.0,
    blurb: "Heavyweight French linen, softened through three stone washes.",
    hue: 196,
    category: "textiles" as ProductCategory,
  },
  {
    id: "wool-cushion",
    name: "Boiled Wool Cushion",
    price: 34.0,
    blurb: "Dense, felted wool in a slouchy square — holds its shape, not its dust.",
    hue: 352,
    category: "textiles" as ProductCategory,
  },
  {
    id: "waffle-bath-towel",
    name: "Waffle Bath Towel",
    price: 26.0,
    blurb: "Combed cotton waffle weave. Dries fast, takes up little drawer space.",
    hue: 206,
    category: "textiles" as ProductCategory,
  },
  {
    id: "clay-mug",
    name: "Hand-thrown Clay Mug",
    price: 22.0,
    blurb: "Speckled stoneware with a matte glaze. Dishwasher safe.",
    hue: 14,
    category: "tableware" as ProductCategory,
  },
  {
    id: "olive-wood-board",
    name: "Olive Wood Serving Board",
    price: 38.0,
    blurb: "Each board is a different cut, so the grain never quite repeats.",
    hue: 82,
    category: "tableware" as ProductCategory,
  },
  {
    id: "stoneware-bowl-set",
    name: "Stoneware Bowl Set (4)",
    price: 54.0,
    blurb: "Four nesting bowls in a soft reactive glaze — no two glaze the same.",
    hue: 168,
    category: "tableware" as ProductCategory,
  },
];

export function productById(id: string) {
  return PRODUCTS.find((p) => p.id === id) ?? PRODUCTS[0];
}

export function productsByCategory(slug: string) {
  return PRODUCTS.filter((p) => p.category === slug);
}
