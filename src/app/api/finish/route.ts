/**
 * [INPUT]: depends on apiKey, sarvamChat, parseJson from @/lib/sarvam; accepts JSON { reference, transcript, scores }
 * [OUTPUT]: exports POST handler returning { score, gaps, summary } for the Knowledge Gap Card
 * [POS]: end-of-session evaluation API route in src/app/api/finish, called when the user finishes explaining
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { NextResponse } from "next/server";
import { apiKey, parseJson, sarvamChat } from "@/lib/sarvam";

type ScoreEntry = { clarity?: number; accuracy?: number; completeness?: number };
type FinishPayload = { score?: number; gaps?: unknown[]; summary?: string };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    reference?: unknown;
    transcript?: unknown;
    scores?: unknown;
  };
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const scores = Array.isArray(body.scores) ? (body.scores as ScoreEntry[]) : [];

  if (!transcript) {
    return NextResponse.json({ error: "transcript required" }, { status: 400 });
  }

  const avg = scores.length
    ? scores.reduce(
        (acc, s) => acc + ((Number(s.clarity) || 0) + (Number(s.accuracy) || 0) + (Number(s.completeness) || 0)) / 3,
        0,
      ) / scores.length
    : 0.5;

  if (!apiKey()) {
    return NextResponse.json({
      score: Math.round(avg * 100),
      gaps: ["Add SARVAM_API_KEY for a full gap analysis."],
      summary: "Session scored from live checks only.",
    });
  }

  try {
    const text = await sarvamChat(
      [
        {
          role: "system",
          content:
            'You evaluate a Feynman-style book chapter explanation. Reply ONLY JSON: {"score":0-100,"gaps":["2-3 short missed or fuzzy concepts"],"summary":"one crisp sentence"}',
        },
        {
          role: "user",
          content: `REFERENCE:\n${reference.slice(0, 6000)}\n\nEXPLANATION:\n${transcript.slice(0, 6000)}\n\nLive check average: ${avg.toFixed(2)}`,
        },
      ],
      { maxTokens: 320, temperature: 0.3 },
    );
    const parsed = parseJson<FinishPayload>(text);
    if (!parsed) throw new Error("bad_model_output");

    return NextResponse.json({
      score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || avg * 100))),
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps.slice(0, 3).map(String) : [],
      summary: String(parsed.summary || ""),
    });
  } catch {
    return NextResponse.json({
      score: Math.round(avg * 100),
      gaps: ["Gap analysis unavailable right now."],
      summary: "Scored from live checks.",
    });
  }
}
