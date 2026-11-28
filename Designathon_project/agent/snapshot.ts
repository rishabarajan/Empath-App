import type { Page } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import type {
  AxeViolation,
  ElementSnapshot,
  PageSnapshot,
  Persona,
  TextStats,
} from "../lib/types";
import { fleschKincaidGrade, hardWordsFor, jargonIn } from "../data/lexicons";

/* ============================================================================
   Page perception. Everything downstream — detectors, cognition, findings —
   reads from the PageSnapshot this module produces. Nothing here is inferred:
   every number is measured from the live DOM.
   ========================================================================== */

/** Runs inside the browser. Returns raw element data for the snapshot. */
function extractElements() {
  const INTERACTIVE = "a,button,input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=radio],[tabindex]";

  const parseRgb = (s: string): number[] => {
    const m = s.match(/[\d.]+/g);
    if (!m) return [0, 0, 0, 1];
    const v = m.slice(0, 3).map(Number);
    return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, m[3] !== undefined ? Number(m[3]) : 1];
  };

  const lum = (c: number[]) => {
    const f = (x: number) => {
      const s = x / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };

  const contrast = (fg: number[], bg: number[]) => {
    const a = Math.max(lum(fg), lum(bg));
    const b = Math.min(lum(fg), lum(bg));
    return Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100;
  };

  const effectiveBg = (el: Element): number[] => {
    let n: Element | null = el;
    while (n && n !== document.documentElement) {
      const c = parseRgb(getComputedStyle(n).backgroundColor);
      if (c[3] > 0.05) return c;
      n = n.parentElement;
    }
    return [255, 255, 255, 1];
  };

  const cssPath = (el: Element): string => {
    if (el.id) return `#${el.id}`;
    const parts: string[] = [];
    let n: Element | null = el;
    let depth = 0;
    while (n && n.nodeType === 1 && depth < 4) {
      let part = n.tagName.toLowerCase();
      if (n.id) { parts.unshift(`#${n.id}`); break; }
      const parent = n.parentElement;
      if (parent) {
        const sibs = Array.from(parent.children).filter((c) => c.tagName === n!.tagName);
        if (sibs.length > 1) part += `:nth-of-type(${sibs.indexOf(n) + 1})`;
      }
      parts.unshift(part);
      n = n.parentElement;
      depth++;
    }
    return parts.join(" > ");
  };

  const accName = (el: Element): string => {
    const aria = el.getAttribute("aria-label");
    if (aria) return aria.replace(/\s+/g, " ").trim();
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const t = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
      if (t.trim()) return t.trim();
    }
    if (el.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lab?.textContent?.trim()) return lab.textContent.trim();
    }
    const wrapping = el.closest("label");
    if (wrapping?.textContent?.trim()) return wrapping.textContent.trim();
    const title = el.getAttribute("title");
    if (title) return title.trim();
    const alt = el.getAttribute("alt");
    if (alt) return alt.trim();
    const txt = (el as HTMLElement).innerText ?? el.textContent ?? "";
    return txt.replace(/\s+/g, " ").trim().slice(0, 120);
  };

  const roleOf = (el: Element): string => {
    const r = el.getAttribute("role");
    if (r) return r;
    const t = el.tagName.toLowerCase();
    if (t === "a") return (el as HTMLAnchorElement).href ? "link" : "generic";
    if (t === "button" || t === "summary") return "button";
    if (t === "select") return "combobox";
    if (t === "textarea") return "textbox";
    if (t === "input") {
      const ty = (el as HTMLInputElement).type;
      if (ty === "checkbox") return "checkbox";
      if (ty === "radio") return "radio";
      if (ty === "submit" || ty === "button") return "button";
      return "textbox";
    }
    if (/^h[1-6]$/.test(t)) return "heading";
    return "generic";
  };

  const regionOf = (el: Element): string => {
    if (el.closest('[role=dialog]')) return "dialog";
    if (el.closest("header")) return "header";
    if (el.closest("footer")) return "footer";
    if (el.closest("nav")) return "nav";
    if (el.closest("form")) return "form";
    return "main";
  };

  const nodes = Array.from(document.querySelectorAll<HTMLElement>(INTERACTIVE));
  const seen = new Set<Element>();
  const out: any[] = [];

  for (const el of nodes) {
    if (seen.has(el) || out.length >= 140) continue;
    seen.add(el);

    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const visible =
      rect.width > 0 && rect.height > 0 &&
      cs.visibility !== "hidden" && cs.display !== "none" &&
      Number(cs.opacity) > 0.05;

    const fg = parseRgb(cs.color);
    const bg = effectiveBg(el);
    const fontSize = parseFloat(cs.fontSize) || 16;
    const bold = Number(cs.fontWeight) >= 700;
    const isLargeText = fontSize >= 24 || (fontSize >= 18.66 && bold);
    const name = accName(el);
    const tag = el.tagName.toLowerCase();
    const isInput = tag === "input" || tag === "select" || tag === "textarea";

    // "looks disabled": greyed foreground on a greyed background while the
    // control is in fact enabled and clickable.
    const looksDisabled =
      !(el as HTMLInputElement).disabled &&
      contrast(fg, bg) < 3.0 &&
      lum(bg) > 0.6 && lum(fg) > 0.45;

    const titleAttr = el.getAttribute("title");

    out.push({
      selector: cssPath(el),
      tag,
      role: roleOf(el),
      accessibleName: name,
      text: (el.innerText ?? "").trim().slice(0, 160),
      href: el.getAttribute("href"),
      region: regionOf(el),
      bbox: {
        x: Math.round(rect.x), y: Math.round(rect.y),
        width: Math.round(rect.width), height: Math.round(rect.height),
      },
      visible,
      isInteractive: true,
      focusable: el.tabIndex >= 0 && !(el as HTMLInputElement).disabled,
      tabIndex: el.tabIndex,
      disabled: Boolean((el as HTMLInputElement).disabled),
      ariaHidden: el.getAttribute("aria-hidden") === "true",
      hasLabel: isInput
        ? Boolean(
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) ||
            el.closest("label"),
          )
        : true,
      placeholder: el.getAttribute("placeholder"),
      required: Boolean((el as HTMLInputElement).required) || el.getAttribute("aria-required") === "true",
      requiredMarked: (() => {
        if (!el.id) return false;
        const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        return Boolean(lab && /[*]|required/i.test(lab.textContent ?? ""));
      })(),
      fontSizePx: Math.round(fontSize * 10) / 10,
      isLargeText,
      fgColor: cs.color,
      bgColor: `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`,
      contrastRatio: contrast(fg, bg),
      hoverOnlyText: titleAttr && !name.includes(titleAttr) ? titleAttr : null,
      looksDisabled,
    });
  }

  const headingOutline = Array.from(document.querySelectorAll("h1,h2,h3,h4,h5,h6")).map((h) => ({
    level: Number(h.tagName[1]),
    text: (h.textContent ?? "").trim().slice(0, 100),
  }));

  const errorNodes = Array.from(
    document.querySelectorAll('[role=alert],[aria-invalid=true],.error,[id$="-err"]'),
  );
  const errorTexts = errorNodes
    .map((n) => (n.textContent ?? "").trim())
    .filter((t) => t.length > 0)
    .slice(0, 6);

  const hasErrorSummary = Boolean(
    document.querySelector('[role=alert]') &&
    (document.querySelector('[role=alert]')?.querySelectorAll("li").length ?? 0) > 0,
  );

  // More than one <label for="X"> targeting the same field: the accessible
  // name resolves to whichever label the browser's association algorithm
  // picks first, which need not be the one that actually describes the field.
  const labelForCounts = new Map<string, number>();
  for (const l of Array.from(document.querySelectorAll("label[for]"))) {
    const f = l.getAttribute("for");
    if (f) labelForCounts.set(f, (labelForCounts.get(f) ?? 0) + 1);
  }
  const duplicateLabelTargets = [...labelForCounts.entries()]
    .filter(([, n]) => n > 1)
    .map(([id]) => id);

  return {
    bodyText: (document.body.innerText ?? "").slice(0, 8000),
    hasErrorSummary,
    elements: out,
    headingOutline,
    errorTexts,
    duplicateLabelTargets,
  };
}

/** Walks real tab order, and checks whether focus is visibly indicated. */
async function probeKeyboard(page: Page, elementCount: number) {
  return page.evaluate((max: number) => {
    const focusables = Array.from(
      document.querySelectorAll<HTMLElement>(
        "a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex='-1'])",
      ),
    ).filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !(el as HTMLInputElement).disabled;
    });

    const order: number[] = focusables.map((_, i) => i);
    const invisibleFocus: number[] = [];

    for (let i = 0; i < Math.min(focusables.length, max); i++) {
      const el = focusables[i];
      const before = getComputedStyle(el);
      const b = { outline: before.outlineStyle + before.outlineWidth, shadow: before.boxShadow, border: before.borderColor };
      el.focus();
      const after = getComputedStyle(el);
      const changed =
        after.outlineStyle + after.outlineWidth !== b.outline ||
        after.boxShadow !== b.shadow ||
        after.borderColor !== b.border;
      const hasRing = after.outlineStyle !== "none" && parseFloat(after.outlineWidth) > 0;
      if (!changed && !hasRing) invisibleFocus.push(i);
    }
    (document.activeElement as HTMLElement | null)?.blur?.();

    // A modal traps focus when it is open but contains no reachable control
    // that can dismiss it.
    const dialog = document.querySelector('[role=dialog][aria-modal="true"]');
    let trapped = false;
    if (dialog) {
      const inside = Array.from(
        dialog.querySelectorAll<HTMLElement>("a[href],button,input,select,textarea,[tabindex]"),
      );
      const reachable = inside.filter((el) => el.tabIndex >= 0 && !(el as HTMLInputElement).disabled);
      const escapes = reachable.filter((el) =>
        /close|cancel|dismiss|back/i.test(
          (el.getAttribute("aria-label") ?? "") + " " + (el.textContent ?? ""),
        ),
      );
      trapped = reachable.length > 0 && escapes.length === 0;
    }

    return { focusOrder: order.slice(0, max), invisibleFocus, focusTrapDetected: trapped };
  }, elementCount);
}

async function runAxe(page: Page): Promise<AxeViolation[]> {
  try {
    const res = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    return res.violations.map((v: any) => ({
      id: v.id,
      impact: v.impact ?? "minor",
      help: v.help,
      helpUrl: v.helpUrl,
      wcagTags: (v.tags ?? []).filter((t: string) => t.startsWith("wcag")),
      nodes: (v.nodes ?? []).slice(0, 4).map((n: any) => ({
        target: Array.isArray(n.target) ? n.target.join(" ") : String(n.target),
        html: String(n.html ?? "").slice(0, 200),
      })),
    }));
  } catch {
    return [];
  }
}

function textStatsFor(text: string, persona: Persona): TextStats {
  const words = text.match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
  const sentences = Math.max(1, (text.match(/[.!?]+/g) ?? []).length);
  const avgLen = words.length ? words.reduce((s, w) => s + w.length, 0) / words.length : 0;
  return {
    wordCount: words.length,
    sentenceCount: sentences,
    fleschKincaidGrade: fleschKincaidGrade(text),
    avgWordLength: Math.round(avgLen * 10) / 10,
    hardWords: hardWordsFor(text, persona.perception.cefrLevel).slice(0, 25),
    jargonTerms: jargonIn(text),
  };
}

export async function captureSnapshot(
  page: Page,
  persona: Persona,
  screenshotPath: string,
  screenshotRel: string,
): Promise<PageSnapshot> {
  // Determinism depends on capturing a settled page. Without this, late
  // hydration changes the element count between runs and the cognitive model
  // -- which is itself exact -- produces different totals from different input.
  //
  // The networkidle timeout is generous on purpose: against `next dev`,
  // Turbopack compiles each route on its first visit, which can take several
  // seconds — nowhere near 3s on a route nobody has hit yet. A snapshot taken
  // before that finishes can capture the PREVIOUS page's DOM under the NEW
  // page's URL (the client-side history entry commits before the route's
  // content does), which silently corrupts the run rather than erroring. The
  // longer ceiling only ever gets used on a genuinely slow cold compile —
  // once a route is warm, networkidle resolves immediately either way.
  await page.waitForLoadState("domcontentloaded");
  try {
    await page.waitForLoadState("networkidle", { timeout: 15_000 });
  } catch {
    /* some pages keep a connection open; the settle below still applies */
  }
  await page.waitForTimeout(400);

  const raw = (await page.evaluate(extractElements)) as any;
  const kb = await probeKeyboard(page, 40);
  const axeViolations = await runAxe(page);

  await page.screenshot({ path: screenshotPath, fullPage: false });

  const elements: ElementSnapshot[] = raw.elements.map((e: any, i: number) => ({ index: i, ...e }));
  const url = page.url();

  return {
    url,
    path: new URL(url).pathname,
    title: await page.title(),
    screenshot: screenshotRel,
    elements,
    textStats: textStatsFor(raw.bodyText, persona),
    interactiveCount: elements.filter((e) => e.visible && e.isInteractive).length,
    axeViolations,
    focusOrder: kb.focusOrder,
    focusTrapDetected: kb.focusTrapDetected,
    invisibleFocusIndices: kb.invisibleFocus,
    headingOutline: raw.headingOutline,
    hasErrorText: raw.errorTexts.length > 0,
    hasErrorSummary: Boolean(raw.hasErrorSummary),
    errorTexts: raw.errorTexts,
    duplicateLabelTargets: raw.duplicateLabelTargets ?? [],
  };
}
