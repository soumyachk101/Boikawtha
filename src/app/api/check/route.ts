import { NextResponse } from "next/server";
import { apiKey, sarvamChat, parseJson } from "@/lib/sarvam";

// Prism-style silent scoring. Sarvam Prism is not a public API at build time,
// so this uses Sarvam-105B structured probabilities (see README).
export async function POST(req: Request) {
  const { reference, transcript, personaPrompt } = await req.json().catch(() => ({}));
  if (!transcript || !reference) return NextResponse.json({ error: "transcript and reference required" }, { status: 400 });
  if (!apiKey()) return NextResponse.json({ error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" }, { status: 503 });
  try {
    const text = await sarvamChat([
      { role: "system", content: `You silently score a reader explaining a chapter aloud, Feynman style. Reply ONLY JSON: {"clarity":0..1,"accuracy":0..1,"completeness":0..1,"reason":"short","interruption":"one sentence, max 15 words, in persona, only if clarity<0.45 or accuracy<0.40 else empty"}
Persona: ${personaPrompt || ""}
Clarity = plain everyday words, no unexplained jargon. Accuracy = matches reference, no factual drift. Completeness = covers key ideas so far. Be strict: jargon without explanation => clarity below 0.45. Wrong claim vs reference => accuracy below 0.40.` },
      { role: "user", content: `REFERENCE:\n${reference}\n\nEXPLANATION SO FAR:\n${transcript}` },
    ], 260);
    const parsed = parseJson<any>(text);
    if (!parsed) return NextResponse.json({ error: "bad_model_output" }, { status: 502 });
    const clamp = (n:any)=>Math.max(0,Math.min(1,Number(n)||0));
    return NextResponse.json({ clarity: clamp(parsed.clarity), accuracy: clamp(parsed.accuracy), completeness: clamp(parsed.completeness), reason: String(parsed.reason||""), interruption: String(parsed.interruption||"").split(/\s+/).slice(0,15).join(" ") });
  } catch (e:any) { return NextResponse.json({ error: String(e.message||e) }, { status: 502 }); }
}
