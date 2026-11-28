import fs from "node:fs";

/* ============================================================================
   Provider-agnostic Gen AI client.

   Opt-in, additive, and OFF by default — see agent/aiNarrator.ts for the one
   place this gets called. Written against the OpenAI-compatible
   `chat/completions` shape, which Google Gemini's official compatibility
   endpoint, Groq, and OpenRouter all accept unchanged, so switching provider
   is three environment variables, never a code change:

     EMPATH_LLM_API_KEY    required — no key, no calls, ever (see llmConfig)
     EMPATH_LLM_BASE_URL   default: Gemini's OpenAI-compatible endpoint
     EMPATH_LLM_MODEL      default: "gemini-flash-latest" (a Google alias that
                            tracks whatever the current recommended free Flash
                            model is, so this doesn't rot as models rotate)

   Every call in this module fails SAFE: any missing config, network error,
   timeout, non-2xx response or unparseable body resolves to `null` rather
   than throwing. A caller never needs its own try/catch — that is the whole
   point of keeping this additive to a deterministic pipeline that must keep
   working with zero network access.
   ========================================================================== */

export interface LLMConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function llmConfig(): LLMConfig | null {
  const apiKey = process.env.EMPATH_LLM_API_KEY;
  if (!apiKey) return null;
  return {
    apiKey,
    baseUrl:
      process.env.EMPATH_LLM_BASE_URL ??
      "https://generativelanguage.googleapis.com/v1beta/openai",
    model: process.env.EMPATH_LLM_MODEL ?? "gemini-flash-latest",
  };
}

const TIMEOUT_MS = 12_000;

function mimeTypeFor(path: string): string {
  if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
  return "image/png";
}

/**
 * One vision call: a text prompt plus a screenshot already on disk.
 * Returns the model's reply text, trimmed, or null on any failure at all.
 */
export async function visionCritique(
  prompt: string,
  screenshotPath: string,
  config: LLMConfig | null = llmConfig(),
): Promise<string | null> {
  if (!config) return null;

  let dataUri: string;
  try {
    const buf = fs.readFileSync(screenshotPath);
    dataUri = `data:${mimeTypeFor(screenshotPath)};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 120,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUri } },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json: any = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) return null;
    return text.trim().slice(0, 400);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
