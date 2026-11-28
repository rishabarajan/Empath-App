import type { Browser, Page } from "playwright";
import type { Persona, StepRecord } from "../lib/types";

/* ============================================================================
   Shared browser/page setup, used by both the internal-demo-store agent
   (run.ts) and the external-target agent (runExternal.ts).
   ========================================================================== */

export function log(message: string) {
  process.stdout.write(JSON.stringify({ type: "log", message }) + "\n");
}

/** Browser context shaped to the persona abilities. */
export async function openPage(browser: Browser, persona: Persona): Promise<Page> {
  const ctx = await browser.newContext({
    viewport: persona.perception.viewport,
    deviceScaleFactor: persona.perception.deviceScaleFactor,
    isMobile: persona.perception.isMobile,
    hasTouch: persona.perception.isMobile,
    locale: persona.perception.locale,
    reducedMotion: "reduce",
  });
  const page = await ctx.newPage();

  // tsx/esbuild compiles with keepNames, which emits __name() wrappers around
  // functions. Those helpers do not exist inside the page, so define a no-op
  // before any evaluated code runs.
  await page.addInitScript(() => {
    (globalThis as any).__name = (fn: any) => fn;
  });

  // Every important interaction on some sites (demoblaze in particular) goes
  // through a native browser alert()/confirm()/prompt(). An unhandled dialog
  // blocks the entire tab, so every page the agent drives gets a handler —
  // harmless for sites (like our own demo store) that never raise one.
  page.on("dialog", (dialog) => {
    log(`dialog(${dialog.type()}): ${dialog.message()}`);
    dialog.accept().catch(() => {});
  });

  // Browser zoom, as an older or low-vision user would actually set it.
  if (persona.perception.fontScale !== 1) {
    await page.addInitScript((scale: number) => {
      document.addEventListener("DOMContentLoaded", () => {
        (document.documentElement.style as any).zoom = String(scale);
      });
    }, persona.perception.fontScale);
  }
  return page;
}

/** Performs the chosen action. Returns false when it could not be executed. */
export async function execute(page: Page, step: StepRecord): Promise<boolean> {
  const { action, snapshot } = step;
  const el = action.elementIndex !== null ? snapshot.elements[action.elementIndex] : null;
  if (!el) return false;

  const bySelector = page.locator(el.selector).first();
  const byName = el.accessibleName
    ? page.getByRole(el.role as any, { name: el.accessibleName, exact: false }).first()
    : null;

  const targets = [bySelector, byName].filter(Boolean) as ReturnType<typeof page.locator>[];

  for (const t of targets) {
    try {
      if (await t.count() === 0) continue;
      if (action.type === "type") {
        await t.fill(action.value ?? "", { timeout: 2500 });
      } else {
        await t.click({ timeout: 3000 });
      }
      await page.waitForTimeout(260);
      return true;
    } catch {
      /* try the next locator strategy */
    }
  }
  return false;
}
