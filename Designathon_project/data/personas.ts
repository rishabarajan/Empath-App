import type { Persona } from "@/lib/types";

/* ============================================================================
   Persona library.

   Ability scores are 0..1 (1 = unimpaired) and feed the cognitive model:
     motor    -> Fitts effective target width (tremor shrinks it)
     vision   -> contrast threshold + effective target width
     literacy -> reading speed penalty + CEFR hard-word penalty
     cognition-> working-memory capacity
     techSavvy-> tolerance for jargon and unlabelled affordances
   ========================================================================== */

export const PERSONAS: Persona[] = [
  {
    id: "alex",
    name: "Alex Mercer",
    initials: "AM",
    age: 31,
    archetype: "Impatient power user",
    tagline: "Keyboard-first, scans not reads, abandons anything slow.",
    accent: "#41c7f5",
    goals: [
      "Finish the task in as few keystrokes as possible",
      "Never read instructions unless blocked",
    ],
    abilities: { vision: 1.0, motor: 1.0, cognition: 0.95, literacy: 1.0, techSavvy: 1.0 },
    behavior: {
      patienceBudgetMs: 78000,
      cognitiveCapacity: 14,
      readingWpm: 420,
      riskAversion: 0.1,
      frustrationMultiplier: 1.9,
      giveUpThreshold: 3,
    },
    perception: {
      fontScale: 1.0,
      blurPx: 0,
      contrastMultiplier: 1.0,
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      isMobile: false,
      locale: "en-US",
      cefrLevel: "C2",
      keyboardOnly: false,
      screenReader: false,
      colorVision: "typical",
      lensClass: "",
    },
    voice: {
      tone: "clipped, mildly irritated",
      quotes: {
        confused: "Why is this not obvious? I should not have to think here.",
        blocked: "Dead end. I am not hunting for this — closing the tab.",
        slow: "Four screens for a checkout. This should have been one.",
        success: "Fine. That worked.",
      },
    },
  },
  {
    id: "maya",
    name: "Maya Osei",
    initials: "MO",
    age: 24,
    archetype: "First-time user, mobile",
    tagline: "Never seen this product. On a phone, one thumb, half-distracted.",
    accent: "#7c5cff",
    goals: [
      "Work out what this site does and whether to trust it",
      "Complete the task without creating problems she cannot undo",
    ],
    abilities: { vision: 0.95, motor: 0.8, cognition: 0.85, literacy: 0.9, techSavvy: 0.6 },
    behavior: {
      patienceBudgetMs: 96000,
      cognitiveCapacity: 9,
      readingWpm: 240,
      riskAversion: 0.55,
      frustrationMultiplier: 1.4,
      giveUpThreshold: 4,
    },
    perception: {
      fontScale: 1.0,
      blurPx: 0,
      contrastMultiplier: 1.0,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      locale: "en-GB",
      cefrLevel: "C1",
      keyboardOnly: false,
      screenReader: false,
      colorVision: "typical",
      lensClass: "",
    },
    voice: {
      tone: "uncertain, asks questions",
      quotes: {
        confused: "I am not sure what this button is going to do.",
        blocked: "It will not let me continue and it has not told me why.",
        slow: "This is taking a lot longer than I expected.",
        success: "Okay, I think that actually worked.",
      },
    },
  },
  {
    id: "chen",
    name: "Chen Wei",
    initials: "CW",
    age: 29,
    archetype: "Non-native English speaker",
    tagline: "Reads English at CEFR B1. Translates mentally. Very cautious with money.",
    accent: "#3ddba4",
    goals: [
      "Understand exactly what is being agreed to before confirming",
      "Avoid any wording that is ambiguous about cost",
    ],
    abilities: { vision: 1.0, motor: 0.9, cognition: 0.9, literacy: 0.5, techSavvy: 0.7 },
    behavior: {
      patienceBudgetMs: 158000,
      cognitiveCapacity: 8,
      readingWpm: 155,
      riskAversion: 0.85,
      frustrationMultiplier: 1.2,
      giveUpThreshold: 5,
    },
    perception: {
      fontScale: 1.0,
      blurPx: 0,
      contrastMultiplier: 1.0,
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      isMobile: false,
      locale: "zh-CN",
      cefrLevel: "B1",
      keyboardOnly: false,
      screenReader: false,
      colorVision: "typical",
      lensClass: "",
    },
    voice: {
      tone: "careful, literal",
      quotes: {
        confused: "I do not know this word. Does it mean I am paying now?",
        blocked: "The message says the code, but not what I should do.",
        slow: "I am reading this again to be sure I understand.",
        success: "Good. The confirmation says clearly what happened.",
      },
    },
  },
  {
    id: "harold",
    name: "Harold Nwosu",
    initials: "HN",
    age: 71,
    archetype: "Older adult, low digital literacy",
    tagline: "Browser zoom at 150%. Mild hand tremor. Afraid of making a mistake.",
    accent: "#ff8a3d",
    goals: [
      "Complete the task without calling his daughter for help",
      "Be certain he has not been charged twice",
    ],
    abilities: { vision: 0.6, motor: 0.4, cognition: 0.7, literacy: 0.75, techSavvy: 0.2 },
    behavior: {
      patienceBudgetMs: 128000,
      cognitiveCapacity: 7,
      readingWpm: 135,
      riskAversion: 0.9,
      frustrationMultiplier: 1.6,
      giveUpThreshold: 4,
    },
    perception: {
      fontScale: 1.5,
      blurPx: 1.1,
      contrastMultiplier: 0.8,
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      isMobile: false,
      locale: "en-GB",
      cefrLevel: "B2",
      keyboardOnly: false,
      screenReader: false,
      colorVision: "typical",
      lensClass: "lens-elderly",
    },
    voice: {
      tone: "anxious, deferential",
      quotes: {
        confused: "I cannot tell which of these I am meant to press.",
        blocked: "It has stopped and I do not know what I did wrong.",
        slow: "I keep missing the button. My hand is not steady on these small ones.",
        success: "There it is. It has told me it is done.",
      },
    },
  },
  {
    id: "priya",
    name: "Priya Raman",
    initials: "PR",
    age: 34,
    archetype: "Low vision, screen reader, keyboard only",
    tagline: "NVDA user at 200% zoom. Never touches a mouse. Navigates by landmark and label.",
    accent: "#ff3d6b",
    goals: [
      "Reach the goal entirely by keyboard",
      "Know what every control does before activating it",
    ],
    abilities: { vision: 0.2, motor: 0.95, cognition: 0.95, literacy: 1.0, techSavvy: 0.9 },
    behavior: {
      patienceBudgetMs: 205000,
      cognitiveCapacity: 10,
      readingWpm: 200,
      riskAversion: 0.7,
      frustrationMultiplier: 1.3,
      giveUpThreshold: 4,
    },
    perception: {
      fontScale: 2.0,
      blurPx: 2.4,
      contrastMultiplier: 0.55,
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1,
      isMobile: false,
      locale: "en-IN",
      cefrLevel: "C2",
      keyboardOnly: true,
      screenReader: true,
      colorVision: "typical",
      lensClass: "lens-lowvision",
    },
    voice: {
      tone: "precise, matter-of-fact",
      quotes: {
        confused: "The screen reader announces button, button, button. None of them are named.",
        blocked: "Focus is trapped. Tab cycles three controls and never reaches the close.",
        slow: "I have tabbed past nineteen controls to reach the one I need.",
        success: "Clear label, focus moved to the confirmation. That is how it should work.",
      },
    },
  },
];

export const PERSONA_BY_ID: Record<string, Persona> = Object.fromEntries(
  PERSONAS.map((p) => [p.id, p]),
);

export function getPersona(id: string): Persona {
  const p = PERSONA_BY_ID[id];
  if (!p) throw new Error(`Unknown persona: ${id}`);
  return p;
}
