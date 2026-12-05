// The understand step's one model call: OpenAI JSON mode, Groq as fallback (same providers and order as the
// router). Takes chat messages, returns the reply text. Callers treat any failure as "not understood".
// createUnderstandModel({ onCall }) reports each call's provider, token use and raw reply (the eval cell uses it).
import OpenAI from "openai";
import { groqChatUrl, recordModelError, recordModelOk } from "../modelStatus.js";

// Config switch (no prompt or call change): DIRA_UNDERSTAND_MODEL picks the OpenAI model; default gpt-4o-mini.
export const OPENAI_MODEL = (process.env.DIRA_UNDERSTAND_MODEL || "").trim() || "gpt-4o-mini";
export const GROQ_MODEL = "qwen/qwen3.8-27b";
const TIMEOUT_MS = 15000;

// Same rule as the router: an empty key or the .env.example placeholder ("your_...") is no key.
const usable = (value) => {
  const key = typeof value === "string" ? value.trim() : "";
  return key && !key.startsWith("your_") ? key : "";
};

const usageOf = (usage = {}) => ({
  input: usage.prompt_tokens || 0,
  cachedInput: usage.prompt_tokens_details?.cached_tokens || 0,
  output: usage.completion_tokens || 0,
});

async function openai(messages) {
  const apiKey = usable(process.env.OPENAI_API_KEY);
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  const client = new OpenAI({ apiKey, timeout: TIMEOUT_MS });
  const response = await client.chat.completions.create({ model: OPENAI_MODEL, temperature: 0, response_format: { type: "json_object" }, messages });
  return { text: response.choices?.[0]?.message?.content || "", usage: usageOf(response.usage), model: OPENAI_MODEL };
}

async function groq(messages) {
  const key = usable(process.env.GROQ_API_KEY);
  if (!key) throw new Error("GROQ_API_KEY is not set");
  const response = await fetch(groqChatUrl(), {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: GROQ_MODEL, temperature: 0, max_tokens: 900, messages: messages.map((m, i) => (i === 0 ? { ...m, content: `${m.content}\nReturn JSON only.` } : m)) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw Object.assign(new Error(`Groq understand status ${response.status}`), { status: response.status });
  const data = await response.json();
  const text = String(data.choices?.[0]?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  return { text, usage: usageOf(data.usage), model: GROQ_MODEL };
}

export function createUnderstandModel({ onCall } = {}) {
  return async function understandModelCall(messages) {
    let result;
    let provider = "openai";
    try {
      result = await openai(messages);
      recordModelOk("openai");
    } catch (err) {
      recordModelError("openai", err, "understand");
      provider = "groq";
      try {
        result = await groq(messages);
        recordModelOk("groq");
      } catch (fallbackErr) {
        recordModelError("groq", fallbackErr, "understand");
        onCall?.({ provider, failed: true, error: fallbackErr.message });
        throw fallbackErr;
      }
    }
    onCall?.({ provider, model: result.model, usage: result.usage, raw: result.text });
    return result.text;
  };
}

export const understandModel = createUnderstandModel();
