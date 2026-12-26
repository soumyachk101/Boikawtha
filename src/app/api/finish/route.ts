import { NextResponse } from "next/server";
import { apiKey, sarvamChat, parseJson } from "@/lib/sarvam";
export async function POST(req: Request) {
  const { reference, transcript, scores } = await req.json().catch(() => ({}));
  if (!transcript) return NextResponse.json({ error: "transcript required" }, { status: 400 });
  const avg = Array.isArray(scores) && scores.length ? scores.reduce((a:any,s:any)=>a+(s.clarity+s.accuracy+s.completeness)/3,0)/scores.length : 0.5;
  if (!apiKey()) return NextResponse.json({ score: Math.round(avg*100), gaps: ["Add SARVAM_API_KEY for a full gap analysis."], summary: "Session scored from live checks only." });
  try {
    const text = await sarvamChat([
      { role:"system", content:'Reply ONLY JSON: {"score":0-100,"gaps":["2-3 short missed or fuzzy concepts"],"summary":"one crisp sentence"}' },
      { role:"user", content:`REFERENCE:\n${reference}\n\nEXPLANATION:\n${transcript}\n\nLive check average: ${avg.toFixed(2)}` },
    ], 320);
    const p = parseJson<any>(text);
    if (!p) throw new Error("bad_model_output");
    return NextResponse.json({ score: Math.max(0,Math.min(100,Math.round(Number(p.score)||avg*100))), gaps: (p.gaps||[]).slice(0,3).map(String), summary: String(p.summary||"") });
  } catch { return NextResponse.json({ score: Math.round(avg*100), gaps:["Gap analysis unavailable right now."], summary:"Scored from live checks." }); }
}
