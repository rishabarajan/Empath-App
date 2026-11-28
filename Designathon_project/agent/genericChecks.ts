import type { Page } from "playwright";
import type { JourneyStageMarker } from "../lib/types";

/* ============================================================================
   Generic, data-driven stage/success detection for external targets.

   Our own demo store uses URL-based detection (`successPathContains` /
   `pathContains`) because every screen really is its own route. A lot of
   real sites aren't — demoblaze's cart.html is the same URL whether the
   cart is empty or full, and "Place Order" / the confirmation are
   Bootstrap/SweetAlert overlays with no URL change at all. So every
   external target (built-in or user-submitted, see data/externalTargets.ts
   and lib/userTargets.ts) carries its own JourneyStageMarker list instead:
   each stage is a URL substring and/or a visible-text snippet, checked
   against the LIVE page rather than guessed from a URL pattern.

   `document.body.innerText` (not textContent) is what makes this safe for
   hidden overlays: it excludes display:none / visibility:hidden content the
   same way the browser does, so a marker only "counts" once it is actually
   shown to a real user — no CSS selectors to hand-write per site.
   ========================================================================== */

async function markerMatches(marker: JourneyStageMarker, page: Page): Promise<boolean> {
  if (marker.urlContains) {
    if (page.url().toLowerCase().includes(marker.urlContains.toLowerCase())) return true;
  }
  if (marker.textContains) {
    const text = await page
      .evaluate(() => document.body.innerText.toLowerCase())
      .catch(() => "");
    if (text.includes(marker.textContains.toLowerCase())) return true;
  }
  return false;
}

/** Walks the journey's stages from most-advanced to least, returns the first match. */
export async function stageForPage(stages: JourneyStageMarker[], page: Page): Promise<string> {
  for (let i = stages.length - 1; i >= 0; i--) {
    if (await markerMatches(stages[i], page).catch(() => false)) return stages[i].id;
  }
  return stages[0]?.id ?? "unknown";
}

/** The journey is complete once its last stage's marker matches. */
export async function successReached(lastStage: JourneyStageMarker, page: Page): Promise<boolean> {
  return markerMatches(lastStage, page).catch(() => false);
}
