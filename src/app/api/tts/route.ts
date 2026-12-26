import { NextResponse } from "next/server";
import { apiKey } from "@/lib/sarvam";
export async function POST(req: Request) {
  const key = apiKey();
  if (!key) return NextResponse.json({ error: "missing_key" }, { status: 503 });
  const { text } = await req.json().catch(() => ({}));
  if (!text) return NextResponse.json({ error: "text required" }, { status: 400 });
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST", headers: { "Content-Type": "application/json", "api-subscription-key": key },
    body: JSON.stringify({ text: String(text).slice(0,500), language_code: "en-IN", model: process.env.SARVAM_TTS_MODEL || "bulbul:v3", speaker: process.env.SARVAM_TTS_SPEAKER || "priya", output_audio_codec: "mp3" }),
  });
  if (!res.ok) return NextResponse.json({ error: `bulbul_${res.status}`, detail: (await res.text()).slice(0,300) }, { status: 502 });
  const data = await res.json();
  return NextResponse.json({ audio: data.audios?.[0] ?? null }); // base64 mp3
}
