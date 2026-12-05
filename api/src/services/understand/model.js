// The understand step's one model call: OpenAI JSON mode, Groq as fallback (same providers and order as the
// router). Takes chat messages, returns the reply text. Callers treat any failure as "not understood".
import OpenAI from "openai";
import { groqChatUrl, recordModelError, recordModelOk } from "../modelStatus.js";

const OPENAI_MODEL = "gpt-4o-mini";
const GROQ_MODEL = "qwen/qwen3.8-27b";
const TIMEOUT_MS = 15000;

// Same rule as the router: an empty key or the .env.example placeholder ("your_...") is no key.
const usable = (value) => {
  const key = typeof value === "string" ? value.trim() : "";
  return key && !key.startsWith("your_") ? key : "";
};

async function openai(messages) {
  const apiKey = usable(process.env.OPENAI_API_KEY);
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  const client = new OpenAI({ apiKey, timeout: TIMEOUT_MS });
  const response = await client.chat.completions.create({ model: OPENAI_MODEL, temperature: 0, response_format: { type: "json_object" }, messages });
  return response.choices?.[0]?.message?.content || "";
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
  return String(data.choices?.[0]?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

export async function understandModel(messages) {
  try {
    const text = await openai(messages);
    recordModelOk("openai");
    return text;
  } catch (err) {
    recordModelError("openai", err, "understand");
    const text = await groq(messages).catch((fallbackErr) => {
      recordModelError("groq", fallbackErr, "understand");
      throw fallbackErr;
    });
    recordModelOk("groq");
    return text;
  }
}
