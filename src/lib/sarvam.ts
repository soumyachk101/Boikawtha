const BASE = "https://api.sarvam.ai";
export function apiKey() { return process.env.SARVAM_API_KEY?.trim() || null; }
export async function sarvamChat(messages: {role:string;content:string}[], maxTokens = 300) {
  const key = apiKey(); if (!key) throw new Error("missing_key");
  const res = await fetch(`${BASE}/v2/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: process.env.SARVAM_CHAT_MODEL || "sarvam-105b-conversations", messages, temperature: 0.4, max_tokens: maxTokens }),
  });
  if (!res.ok) throw new Error(`sarvam_chat_${res.status}: ${(await res.text()).slice(0,300)}`);
  const data = await res.json();
  return (data.choices?.[0]?.message?.content ?? "") as string;
}
export function parseJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/); if (!m) return null;
  try { return JSON.parse(m[0]) as T; } catch { return null; }
}
