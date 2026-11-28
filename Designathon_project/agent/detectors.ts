import type { FrictionEvent, Journey, PageSnapshot, Persona } from "../lib/types";
import {
  ERROR_CODE_PATTERN,
  GOOD_CTA_EXAMPLES,
  REMEDIATION_VERBS,
  VAGUE_CTA_LABELS,
} from "../data/lexicons";

/* ============================================================================
   Deterministic friction + accessibility detectors.

   Every event carries: what was measured, the threshold it failed, the WCAG
   criterion where one applies, and a concrete fix. Nothing is inferred.
   Persona ability scores modulate thresholds — this is what makes a finding
   persona-relative rather than a generic lint result.
   ========================================================================== */

type Ctx = { snap: PageSnapshot; persona: Persona; journey: Journey };

const visibleInteractive = (s: PageSnapshot) =>
  s.elements.filter((e) => e.visible && e.isInteractive && !e.ariaHidden);

/* -- 1. contrast ---------------------------------------------------------- */
function lowContrast({ snap, persona }: Ctx): FrictionEvent[] {
  const out: FrictionEvent[] = [];
  for (const el of visibleInteractive(snap)) {
    if (el.contrastRatio === null || !el.text) continue;
    const required = el.isLargeText ? 3.0 : 4.5;
    // Reduced vision raises the contrast a person actually needs.
    const effective = el.contrastRatio * persona.perception.contrastMultiplier;
    if (effective >= required) continue;
    out.push({
      rule: "low-contrast",
      category: "accessibility",
      message: `"${el.accessibleName.slice(0, 40)}" renders at ${el.contrastRatio}:1 against its background. ${persona.name} perceives roughly ${effective.toFixed(2)}:1.`,
      elementIndex: el.index,
      selector: el.selector,
      measured: el.contrastRatio,
      threshold: required,
      unit: ":1",
      wcag: { criterion: "1.4.3 Contrast (Minimum)", level: "AA" },
      weight: el.contrastRatio < 2 ? 0.95 : 0.7,
      fixEffort: 0.1,
      fix: `Darken the foreground or lighten the background until the ratio is at least ${required}:1. A ${el.isLargeText ? "large" : "body"}-size control at ${el.contrastRatio}:1 is unreadable for low-vision users and in bright light.`,
    });
  }
  return out;
}

/* -- 2. missing accessible name ------------------------------------------- */
function missingName({ snap }: Ctx): FrictionEvent[] {
  return visibleInteractive(snap)
    .filter((el) => !el.accessibleName.trim() && el.role !== "generic")
    .map((el) => ({
      rule: "missing-accessible-name",
      category: "accessibility" as const,
      message: `A ${el.role} has no accessible name. A screen reader announces only "${el.role}".`,
      elementIndex: el.index,
      selector: el.selector,
      measured: "(empty)",
      threshold: "non-empty name",
      unit: null,
      wcag: { criterion: "4.1.2 Name, Role, Value", level: "A" as const },
      weight: 0.9,
      fixEffort: 0.05,
      fix: `Add an aria-label describing the action, e.g. aria-label="Search products". Icon-only controls carry no text node, so assistive technology has nothing to read.`,
    }));
}

/* -- 3. placeholder as label ---------------------------------------------- */
function placeholderLabel({ snap }: Ctx): FrictionEvent[] {
  return snap.elements
    .filter((el) => el.visible && ["textbox", "combobox"].includes(el.role) && !el.hasLabel && el.placeholder)
    .map((el) => ({
      rule: "placeholder-as-label",
      category: "accessibility" as const,
      message: `"${el.placeholder}" is a placeholder, not a label. It disappears the moment typing starts.`,
      elementIndex: el.index,
      selector: el.selector,
      measured: "placeholder only",
      threshold: "persistent <label>",
      unit: null,
      wcag: { criterion: "3.3.2 Labels or Instructions", level: "A" as const },
      weight: 0.72,
      fixEffort: 0.15,
      fix: `Add a visible <label for="${el.selector.replace("#", "")}">. Users who are interrupted mid-form lose all context when placeholders vanish, and the field becomes unverifiable before submitting.`,
    }));
}

/* -- 4. target size ------------------------------------------------------- */
function tinyTarget({ snap, persona }: Ctx): FrictionEvent[] {
  // WCAG 2.2 AA floor is 24px; motor impairment effectively raises it.
  const base = 24;
  const required = Math.round(base / Math.max(0.35, persona.abilities.motor));
  return visibleInteractive(snap)
    .filter((el) => Math.min(el.bbox.width, el.bbox.height) > 0)
    .filter((el) => Math.min(el.bbox.width, el.bbox.height) < required)
    .map((el) => {
      const got = Math.min(el.bbox.width, el.bbox.height);
      return {
        rule: "tiny-target",
        category: "accessibility" as const,
        message: `"${el.accessibleName.slice(0, 30) || el.role}" is ${el.bbox.width}×${el.bbox.height}px. ${persona.name} needs about ${required}px to hit it reliably.`,
        elementIndex: el.index,
        selector: el.selector,
        measured: got,
        threshold: required,
        unit: "px",
        wcag: { criterion: "2.5.8 Target Size (Minimum)", level: "AA" as const },
        weight: got < 20 ? 0.8 : 0.55,
        fixEffort: 0.12,
        fix: `Grow the hit area to at least ${required}×${required}px, or keep the visual size and add padding. Small targets cause repeated mis-taps for anyone with a tremor or using a thumb.`,
      };
    });
}

/* -- 5. focus trap -------------------------------------------------------- */
function focusTrap({ snap }: Ctx): FrictionEvent[] {
  if (!snap.focusTrapDetected) return [];
  return [{
    rule: "focus-trap",
    category: "accessibility",
    message: "A modal dialog is open and no focusable control inside it can dismiss it. Keyboard users cannot escape.",
    elementIndex: null,
    selector: '[role=dialog][aria-modal="true"]',
    measured: "0 reachable exits",
    threshold: ">=1 reachable exit",
    unit: null,
    wcag: { criterion: "2.1.2 No Keyboard Trap", level: "A" },
    weight: 1.0,
    fixEffort: 0.2,
    fix: "Give the close control tabIndex 0 and an accessible name, and bind Escape to dismiss. A keyboard user currently has to reload the page to get out.",
  }];
}

/* -- 6. invisible focus --------------------------------------------------- */
function invisibleFocus({ snap }: Ctx): FrictionEvent[] {
  if (snap.invisibleFocusIndices.length === 0) return [];
  return [{
    rule: "invisible-focus",
    category: "accessibility",
    message: `${snap.invisibleFocusIndices.length} focusable control(s) show no visible focus indicator when tabbed to.`,
    elementIndex: null,
    selector: null,
    measured: snap.invisibleFocusIndices.length,
    threshold: 0,
    unit: "controls",
    wcag: { criterion: "2.4.7 Focus Visible", level: "AA" },
    weight: 0.68,
    fixEffort: 0.08,
    fix: "Apply a 2px outline with 3:1 contrast on :focus-visible. Without it a keyboard user cannot tell where they are on the page.",
  }];
}

/* -- 7. unclear error ----------------------------------------------------- */
function unclearError({ snap }: Ctx): FrictionEvent[] {
  return snap.errorTexts
    .filter((t) => ERROR_CODE_PATTERN.test(t))
    .filter((t) => !REMEDIATION_VERBS.some((v) => t.toLowerCase().includes(v)))
    .map((t) => ({
      rule: "unclear-error",
      category: "content" as const,
      message: `Error message "${t.slice(0, 70)}" states a condition but never says what to do about it.`,
      elementIndex: null,
      selector: "[role=alert]",
      measured: t.slice(0, 90),
      threshold: "states the corrective action",
      unit: null,
      wcag: { criterion: "3.3.3 Error Suggestion", level: "AA" as const },
      weight: 0.88,
      fixEffort: 0.1,
      fix: `Replace with the specific fix, e.g. "Your card number should be 16 digits. Check it and try again." A status code tells the user nothing they can act on and is a common abandonment point.`,
    }));
}

/* -- 8. jargon / reading level -------------------------------------------- */
function jargonAndReading({ snap, persona }: Ctx): FrictionEvent[] {
  const out: FrictionEvent[] = [];
  const tolerance = (persona.abilities.literacy + persona.abilities.techSavvy) / 2;

  if (snap.textStats.jargonTerms.length > 0 && tolerance < 0.85) {
    out.push({
      rule: "jargon-above-level",
      category: "content",
      message: `Copy uses ${snap.textStats.jargonTerms.length} specialist term(s): ${snap.textStats.jargonTerms.slice(0, 5).join(", ")}.`,
      elementIndex: null,
      selector: "body",
      measured: snap.textStats.jargonTerms.slice(0, 8).join(", "),
      threshold: "plain language",
      unit: null,
      wcag: null,
      weight: 0.6,
      fixEffort: 0.1,
      fix: `Replace with everyday words — "remit" becomes "pay", "provision" becomes "add". Financial jargon makes people stop and verify they are not being charged twice.`,
    });
  }

  const grade = snap.textStats.fleschKincaidGrade;
  const maxGrade = persona.perception.cefrLevel === "B1" ? 8 : persona.abilities.literacy < 0.8 ? 10 : 14;
  if (grade > maxGrade && snap.textStats.wordCount > 25) {
    out.push({
      rule: "reading-level-too-high",
      category: "content",
      message: `Page reads at grade ${grade}. ${persona.name} reads comfortably to about grade ${maxGrade}.`,
      elementIndex: null,
      selector: "body",
      measured: grade,
      threshold: maxGrade,
      unit: "grade",
      wcag: { criterion: "3.1.5 Reading Level", level: "AAA" },
      weight: 0.45,
      fixEffort: 0.25,
      fix: "Shorten sentences and swap multi-syllable words for common ones. Aim for grade 8 on transactional screens.",
    });
  }

  if (snap.textStats.hardWords.length > 4 && persona.abilities.literacy < 0.7) {
    out.push({
      rule: "vocabulary-above-cefr",
      category: "content",
      message: `${snap.textStats.hardWords.length} words sit above ${persona.perception.cefrLevel}: ${snap.textStats.hardWords.slice(0, 5).join(", ")}.`,
      elementIndex: null,
      selector: "body",
      measured: snap.textStats.hardWords.length,
      threshold: 4,
      unit: "words",
      wcag: null,
      weight: 0.5,
      fixEffort: 0.2,
      fix: `Rewrite at CEFR ${persona.perception.cefrLevel}. Non-native readers translate unfamiliar words mentally, which multiplies time on task and raises anxiety around payment.`,
    });
  }
  return out;
}

/* -- 9. dead end ---------------------------------------------------------- */
function deadEnd({ snap, journey }: Ctx): FrictionEvent[] {
  if (snap.path.includes(journey.successPathContains)) return [];
  const forward = visibleInteractive(snap).filter(
    (e) => ["button", "link"].includes(e.role) && !e.disabled && e.accessibleName.trim(),
  );
  if (forward.length > 0) return [];
  return [{
    rule: "dead-end",
    category: "flow",
    message: "No labelled control on this screen moves the journey forward.",
    elementIndex: null,
    selector: snap.path,
    measured: 0,
    threshold: ">=1 forward action",
    unit: "actions",
    wcag: null,
    weight: 1.0,
    fixEffort: 0.4,
    fix: "Add a clearly labelled primary action. A screen with no forward path guarantees abandonment.",
  }];
}

/* -- 10. hover-only content ----------------------------------------------- */
function hoverOnly({ snap, persona }: Ctx): FrictionEvent[] {
  return visibleInteractive(snap)
    .filter((el) => el.hoverOnlyText && el.hoverOnlyText.length > 3)
    .map((el) => ({
      rule: "hover-only-content",
      category: "accessibility" as const,
      message: `"${el.hoverOnlyText}" is only reachable by hovering. Invisible on touch, to keyboard users and to ${persona.perception.screenReader ? "this screen reader" : "anyone not using a mouse"}.`,
      elementIndex: el.index,
      selector: el.selector,
      measured: "title attribute only",
      threshold: "rendered in the page",
      unit: null,
      wcag: { criterion: "1.3.1 Info and Relationships", level: "A" as const },
      weight: 0.66,
      fixEffort: 0.1,
      fix: `Render the text inline. Delivery estimates drive the choice being made here, so hiding them behind hover removes the basis for the decision on mobile entirely.`,
    }));
}

/* -- 11. unmarked required ------------------------------------------------ */
function unmarkedRequired({ snap }: Ctx): FrictionEvent[] {
  const bad = snap.elements.filter((el) => el.visible && el.required && !el.requiredMarked);
  if (bad.length === 0) return [];
  return [{
    rule: "unmarked-required",
    category: "friction",
    message: `${bad.length} required field(s) carry no visible required indicator.`,
    elementIndex: bad[0].index,
    selector: bad[0].selector,
    measured: bad.length,
    threshold: 0,
    unit: "fields",
    wcag: { criterion: "3.3.2 Labels or Instructions", level: "A" },
    weight: 0.58,
    fixEffort: 0.08,
    fix: "Mark required fields in the label and state the rule before submission, not after it fails.",
  }];
}

/* -- 12. no error summary ------------------------------------------------- */
function noErrorSummary({ snap }: Ctx): FrictionEvent[] {
  if (!snap.hasErrorText || snap.hasErrorSummary) return [];
  return [{
    rule: "no-error-summary",
    category: "accessibility",
    message: "Validation failed but errors are only shown beside each field, and focus was never moved.",
    elementIndex: null,
    selector: "form",
    measured: "no summary, focus unmoved",
    threshold: "summary + focus moved",
    unit: null,
    wcag: { criterion: "3.3.1 Error Identification", level: "A" },
    weight: 0.8,
    fixEffort: 0.25,
    fix: "Render a summary at the top of the form with links to each failed field, give it role=alert, and move focus to it on submit. Screen-reader users currently get no notification that anything failed.",
  }];
}

/* -- 13. ambiguous CTA ---------------------------------------------------- */
function ambiguousCta({ snap }: Ctx): FrictionEvent[] {
  return visibleInteractive(snap)
    .filter((el) => ["button", "link"].includes(el.role))
    .filter((el) => VAGUE_CTA_LABELS.includes(el.accessibleName.trim().toLowerCase()))
    .map((el) => {
      const key = el.accessibleName.trim().toLowerCase();
      return {
        rule: "ambiguous-cta",
        category: "content" as const,
        message: `"${el.accessibleName}" does not say what happens next. On a payment flow that ambiguity reads as risk.`,
        elementIndex: el.index,
        selector: el.selector,
        measured: el.accessibleName,
        threshold: "names the outcome",
        unit: null,
        wcag: null,
        weight: 0.52,
        fixEffort: 0.05,
        fix: `Name the outcome, e.g. "${GOOD_CTA_EXAMPLES[key] ?? "Continue to payment"}". Cautious users hesitate or re-read when a button could mean "charge me now".`,
      };
    });
}

/* -- 14. disabled-looking control ----------------------------------------- */
function fauxDisabled({ snap }: Ctx): FrictionEvent[] {
  return visibleInteractive(snap)
    .filter((el) => el.looksDisabled && el.role === "button" && !el.disabled)
    .map((el) => ({
      rule: "looks-disabled",
      category: "friction" as const,
      message: `"${el.accessibleName.slice(0, 30)}" is enabled but styled like a disabled control (${el.contrastRatio}:1).`,
      elementIndex: el.index,
      selector: el.selector,
      measured: el.contrastRatio,
      threshold: 4.5,
      unit: ":1",
      wcag: { criterion: "1.4.3 Contrast (Minimum)", level: "AA" as const },
      weight: 0.92,
      fixEffort: 0.05,
      fix: "Style enabled primary actions at full contrast. Users read grey-on-grey as 'blocked' and stop here believing the flow is broken.",
    }));
}

/* -- 15. duplicate label target -------------------------------------------- */
function duplicateLabelTarget({ snap }: Ctx): FrictionEvent[] {
  return (snap.duplicateLabelTargets ?? []).map((id) => {
    const el = snap.elements.find((e) => e.selector === `#${id}`);
    return {
      rule: "duplicate-label-target",
      category: "accessibility" as const,
      message: `More than one <label> targets #${id}. The accessible name resolves to whichever one the browser associates first${el ? ` — currently "${el.accessibleName.slice(0, 40)}"` : ""}, not necessarily the label that actually describes the field.`,
      elementIndex: el?.index ?? null,
      selector: `#${id}`,
      measured: `duplicate for="${id}"`,
      threshold: "one label per field",
      unit: null,
      wcag: { criterion: "1.3.1 Info and Relationships", level: "A" as const },
      weight: 0.85,
      fixEffort: 0.08,
      fix: `Give each <label> a unique "for" target, or delete the extra label and keep only the one that describes the field. A screen reader may announce this field by the wrong label entirely, not just a missing one.`,
    };
  });
}

/* -- 16. axe baseline ------------------------------------------------------ */
function axeBaseline({ snap }: Ctx): FrictionEvent[] {
  const covered = new Set(["color-contrast", "button-name", "link-name", "label", "target-size"]);
  return snap.axeViolations
    .filter((v) => !covered.has(v.id))
    .map((v) => ({
      rule: `axe:${v.id}`,
      category: "accessibility" as const,
      message: v.help,
      elementIndex: null,
      selector: v.nodes[0]?.target ?? null,
      measured: `${v.nodes.length} node(s)`,
      threshold: "0",
      unit: null,
      wcag: v.wcagTags.length
        ? { criterion: v.wcagTags.join(", "), level: v.wcagTags.includes("wcag2a") ? ("A" as const) : ("AA" as const) }
        : null,
      weight: v.impact === "critical" ? 0.85 : v.impact === "serious" ? 0.65 : 0.4,
      fixEffort: 0.2,
      fix: `${v.help}. See ${v.helpUrl}`,
    }));
}

const DETECTORS = [
  lowContrast, missingName, placeholderLabel, tinyTarget, focusTrap,
  invisibleFocus, unclearError, jargonAndReading, deadEnd, hoverOnly,
  unmarkedRequired, noErrorSummary, ambiguousCta, fauxDisabled,
  duplicateLabelTarget, axeBaseline,
];

export function detectFriction(snap: PageSnapshot, persona: Persona, journey: Journey): FrictionEvent[] {
  const ctx: Ctx = { snap, persona, journey };
  const all = DETECTORS.flatMap((d) => {
    try { return d(ctx); } catch { return []; }
  });
  // One event per rule+selector per screen.
  const seen = new Set<string>();
  return all.filter((e) => {
    const k = `${e.rule}|${e.selector ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
