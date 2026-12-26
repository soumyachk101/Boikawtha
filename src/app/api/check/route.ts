/**
 * [INPUT]: depends on apiKey, sarvamPrism, sarvamChat, PrismScoreAnswer from @/lib/sarvam and extractLeadingEmotion, sanitizeProText, stripProTags from @/lib/tts
 * [OUTPUT]: exports POST handler returning { clarity, accuracy, completeness, reason, interruption, expressiveInterruption, emotion, source }
 * [POS]: real-time scoring and conditional expressive barge-in route in src/app/api/check
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { NextResponse } from "next/server";
import { apiKey, sarvamChat, sarvamPrism, type PrismScoreAnswer } from "@/lib/sarvam";
import { extractLeadingEmotion, sanitizeProText, stripProTags } from "@/lib/tts";

const CLARITY_THRESHOLD = 0.45;
const ACCURACY_THRESHOLD = 0.40;

const CLARITY_LEVELS = [
  "Mostly unexplained jargon, buzzwords, or vague filler that a 12-year-old cannot follow",
  "Several unclear phrases or unexplained terms; meaning is hard to grasp",
  "Partially clear everyday explanation with a few fuzzy concepts",
  "Mostly clear, plain-language explanation with good intuitive phrasing",
  "Crystal clear, simple everyday language with zero unexplained jargon",
];

const ACCURACY_LEVELS = [
  "Directly contradicts or reverses core facts in the reference text",
  "Contains clear factual errors or major misconceptions compared to the reference",
  "Mixed accuracy: vaguely related but blurs or misstates key details",
  "Mostly accurate and aligned with the reference, with minor imprecision",
  "Fully faithful and factually accurate to the reference text",
];

const COMPLETENESS_LEVELS = [
  "Covers almost none of the reference chapter's core ideas",
  "Touches one minor detail while missing the main thesis",
  "Covers roughly half of the key ideas so far",
  "Covers most core ideas with minor omissions",
  "Covers all major ideas from the reference clearly",
];

function normalizeScore(answer: unknown, levelsCount: number): number {
  const score = (answer as PrismScoreAnswer | undefined)?.score;
  if (typeof score !== "number" || !Number.isFinite(score) || levelsCount < 2) return 0;
  return Math.max(0, Math.min(1, score / (levelsCount - 1)));
}

function buildReason(clarity: number, accuracy: number, completeness: number): string {
  const lowClarity = clarity < CLARITY_THRESHOLD;
  const lowAccuracy = accuracy < ACCURACY_THRESHOLD;
  if (lowClarity && lowAccuracy) return "Unexplained jargon and factual drift from the chapter.";
  if (lowClarity) return "Needs simpler, everyday words.";
  if (lowAccuracy) return "Check alignment with the chapter's key claim.";
  if (completeness < 0.4) return "Clear so far. Keep adding the remaining ideas.";
  return "Clear and accurate so far.";
}

function clampFifteenWords(text: string): string {
  return text
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 15)
    .join(" ");
}

function defaultEmotionForPersona(personaId: string): string {
  if (personaId === "peer") return "confused";
  if (personaId === "host") return "happy";
  return "confused";
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    reference?: unknown;
    transcript?: unknown;
    personaPrompt?: unknown;
    personaId?: unknown;
  };
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const personaPrompt = typeof body.personaPrompt === "string" ? body.personaPrompt.trim() : "";
  const personaId = typeof body.personaId === "string" ? body.personaId.trim() : "kid";

  if (!transcript || !reference) {
    return NextResponse.json({ error: "transcript and reference required" }, { status: 400 });
  }
  if (!apiKey()) {
    return NextResponse.json(
      { error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" },
      { status: 503 },
    );
  }

  try {
    const prism = await sarvamPrism(
      {
        reference: reference.slice(0, 12000),
        explanation_so_far: transcript.slice(0, 12000),
      },
      {
        clarity: {
          type: "score",
          instructions:
            "Rate how clear and jargon-free explanation_so_far is for a Feynman-style explain-it-back session.",
          criteria: CLARITY_LEVELS,
        },
        accuracy: {
          type: "score",
          instructions:
            "Rate how factually accurate explanation_so_far is compared strictly against reference.",
          criteria: ACCURACY_LEVELS,
        },
        completeness: {
          type: "score",
          instructions:
            "Rate how completely explanation_so_far covers the main ideas in reference.",
          criteria: COMPLETENESS_LEVELS,
        },
      },
    );

    const clarity = normalizeScore(prism.answers.clarity, CLARITY_LEVELS.length);
    const accuracy = normalizeScore(prism.answers.accuracy, ACCURACY_LEVELS.length);
    const completeness = normalizeScore(prism.answers.completeness, COMPLETENESS_LEVELS.length);
    const reason = buildReason(clarity, accuracy, completeness);
    const shouldInterrupt = clarity < CLARITY_THRESHOLD || accuracy < ACCURACY_THRESHOLD;

    let interruption = "";
    let expressiveInterruption = "";
    let emotion = "";

    if (shouldInterrupt) {
      const issue =
        clarity < CLARITY_THRESHOLD && accuracy < ACCURACY_THRESHOLD
          ? "their explanation is both jargon-heavy/vague and factually inaccurate"
          : clarity < CLARITY_THRESHOLD
            ? "their explanation uses vague or unexplained jargon"
            : "their explanation contradicts or distorts the reference";

      const line = await sarvamChat(
        [
          {
            role: "system",
            content: `${personaPrompt || "You are a sharp, helpful reading coach."} Interrupt mid-sentence because ${issue}.
Start your reply with EXACTLY one emotion tag from <confused>, <happy>, <angry>, <fear>, <sad>, <whisper>, <shout>. Optionally include one sound tag from [SIGH] or [LAUGH] at a natural pause. Use no other tags or quotes. Write ONLY one natural spoken sentence, maximum 15 words.`,
          },
          {
            role: "user",
            content: `REFERENCE:\n${reference.slice(0, 2000)}\n\nEXPLANATION SO FAR:\n${transcript.slice(-1500)}`,
          },
        ],
        { maxTokens: 70, temperature: 0.5 },
      );

      const strippedLine = clampFifteenWords(stripProTags(line));
      const sanitizedTagged = sanitizeProText(line.replace(/^["'“”]+|["'“”]+$/g, ""));
      const detected = extractLeadingEmotion(sanitizedTagged);

      interruption = strippedLine;
      if (detected) {
        emotion = detected;
        expressiveInterruption = sanitizeProText(
          sanitizedTagged.length <= 240 ? sanitizedTagged : `<${detected}>${strippedLine}`,
        );
      } else {
        const fallbackEmotion = defaultEmotionForPersona(personaId);
        emotion = fallbackEmotion;
        expressiveInterruption = sanitizeProText(`<${fallbackEmotion}>${strippedLine}`);
      }
    }

    return NextResponse.json({
      clarity,
      accuracy,
      completeness,
      reason,
      interruption,
      expressiveInterruption,
      emotion,
      source: "sarvam-prism",
    });
  } catch (e: unknown) {
    const raw = e instanceof Error ? e.message : String(e);
    const message = raw.includes("_402:")
      ? "Sarvam credit balance is empty."
      : raw.includes("_403:")
        ? "Invalid SARVAM_API_KEY. Check .env.local."
        : "Scoring temporarily unavailable. Keep going, your transcript is saved.";
    return NextResponse.json({ error: raw, message }, { status: 502 });
  }
}
