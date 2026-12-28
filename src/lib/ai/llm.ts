/**
 * GEMINI LLM ADAPTER — Vercel-portable replacement for the sandbox SDK.
 *
 * The Z.ai sandbox SDK (z-ai-web-dev-sdk) only exists inside the Z.ai
 * preview environment. On Vercel — and anywhere else the app is hosted —
 * the assistants (MENTOR + the shared file-ingestion OCR) talk to the
 * Google Gemini REST API through this module instead. Same call surface
 * the agents already use:
 *   chatComplete(messages)  → plain text completion for the agent loops
 *   visionComplete(...)     → multimodal OCR for uploaded documents
 *
 * Configuration (server-side env only):
 *   GEMINI_API_KEY   Google AI Studio key (required — callers surface a
 *                    friendly error when it is missing)
 *   GEMINI_MODEL     default: gemini-3.5-flash-lite (Google's recommended
 *                    current default for new API users; override freely)
 *   LLM_TIMEOUT_MS   per-call timeout, default 110000. On Vercel set
 *                    45000 to stay inside its 60s function cap.
 */

const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS) || 110_000;

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export type LlmMessage = { role: "assistant" | "user"; content: string };

/**
 * Map the agents' internal roles onto Gemini: a leading assistant turn
 * (both agents open with their system prompt in that slot) becomes the
 * system instruction; every other assistant turn becomes "model".
 */
function toGeminiBody(messages: LlmMessage[]): Record<string, unknown> {
  const rest = [...messages];
  let systemInstruction: string | undefined;
  if (rest.length > 0 && rest[0].role === "assistant") {
    systemInstruction = rest[0].content;
    rest.shift();
  }
  return {
    ...(systemInstruction !== undefined ? { systemInstruction: { parts: [{ text: systemInstruction }] } } : {}),
    contents: rest.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
  };
}

async function callGemini(body: Record<string, unknown>, timeoutMs: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("The AI service is not configured on this server. Ask the administrator to set GEMINI_API_KEY.");
  const model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = "";
      try {
        const err = (await res.json()) as { error?: { message?: string } };
        if (err?.error?.message) detail = `: ${err.error.message}`;
      } catch {
        /* non-JSON error body — fall back to the bare status */
      }
      throw new Error(`The AI service rejected the request${detail || ` (${res.status})`}`);
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    return parts.map((p) => p?.text ?? "").join("");
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("The model is taking too long to respond. Try a shorter request.");
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** Plain chat completion — the MENTOR (and LUMEN) reasoning-loop call. */
export async function chatComplete(messages: LlmMessage[], timeoutMs = DEFAULT_TIMEOUT_MS): Promise<string> {
  return callGemini({ ...toGeminiBody(messages), generationConfig: { temperature: 0.4 } }, timeoutMs);
}

/** Multimodal call — a prompt plus one inline data-URL asset (image or PDF). */
export async function visionComplete(
  prompt: string,
  dataUrl: string,
  mime: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  return callGemini(
    {
      contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: b64 } }] }],
      generationConfig: { temperature: 0.1 },
    },
    timeoutMs,
  );
}
