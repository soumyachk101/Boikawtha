import { NextResponse } from "next/server";
import { apiKey } from "@/lib/sarvam";
export async function POST(req: Request) {
  const key = apiKey();
  if (!key) return NextResponse.json({ error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" }, { status: 503 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob)) return NextResponse.json({ error: "audio file required" }, { status: 400 });
  const out = new FormData();
  out.append("file", file, "chunk.webm");
  out.append("model", process.env.SARVAM_STT_MODEL || "saaras:v3");
  out.append("language_code", "unknown");
  const res = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: out });
  if (!res.ok) return NextResponse.json({ error: `saaras_${res.status}`, detail: (await res.text()).slice(0,300) }, { status: 502 });
  const data = await res.json();
  return NextResponse.json({ transcript: data.transcript ?? "", language: data.language_code ?? null });
}
