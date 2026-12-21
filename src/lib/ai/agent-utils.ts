/* ============================================================
   Shared agent utilities — JSON extraction from LLM output.
   Extracted from the retired Director agent loop so MENTOR
   (the teacher AI) keeps its parser; no Director AI code here.
   ============================================================ */

function escapeControlsInsideStrings(candidate: string): string {
  let out = "";
  let inStr = false;
  let esc = false;
  for (const ch of candidate) {
    if (esc) { out += ch; esc = false; continue; }
    if (ch === "\\") { out += ch; esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (inStr && (ch === "\n" || ch === "\r" || ch === "\t")) {
      out += ch === "\n" ? "\\n" : ch === "\r" ? "\\r" : "\\t";
      continue;
    }
    out += ch;
  }
  return out;
}

function tryParseObject(candidate: string): { action?: { tool: string; args: Record<string, unknown> }; final?: string } | null {
  for (const attempt of [candidate, escapeControlsInsideStrings(candidate)]) {
    try {
      const parsed = JSON.parse(attempt);
      if (parsed && typeof parsed === "object") {
        const out: { action?: { tool: string; args: Record<string, unknown> }; final?: string } = {};
        if (parsed.action && typeof parsed.action === "object" && typeof parsed.action.tool === "string") {
          out.action = { tool: parsed.action.tool, args: (parsed.action.args ?? {}) as Record<string, unknown> };
        }
        if (typeof parsed.final === "string") out.final = parsed.final;
        else if (typeof parsed.reply === "string") out.final = parsed.reply;
        return out;
      }
    } catch { /* try the repaired variant next */ }
  }
  return null;
}

export function extractJson(raw: string): { action?: { tool: string; args: Record<string, unknown> }; final?: string } | null {
  let text = raw.trim();
  // strip model thinking blocks if any leak into content
  const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  if (fence) text = fence[1].trim();
  const thinkEnd = text.lastIndexOf("</think>");
  if (thinkEnd !== -1) text = text.slice(thinkEnd + 8).trim();
  const start = text.indexOf("{");
  if (start === -1) return null;
  // balanced brace scan (strings aware)
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const parsed = tryParseObject(text.slice(start, i + 1));
        if (parsed) return parsed;
      }
    }
  }
  // unbalanced/cut-off output: try repairing the remainder to end of text
  return tryParseObject(text.slice(start));
}
