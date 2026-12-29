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

function clampReplyWords(text: string, maxWords = 26): string {
  return text
    .replace(/^["'“”]+|["'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, maxWords)
    .join(" ");
}

type ExchangeTurn = { role: "coach" | "user"; text: string };

function sanitizeHistory(raw: unknown): ExchangeTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is ExchangeTurn =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as ExchangeTurn).role === "coach" || (item as ExchangeTurn).role === "user") &&
        typeof (item as ExchangeTurn).text === "string" &&
        (item as ExchangeTurn).text.trim().length > 0,
    )
    .slice(-6)
    .map((item) => ({ role: item.role, text: item.text.trim().slice(0, 400) }));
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
    history?: unknown;
    nudgeType?: unknown;
  };
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  const transcript = typeof body.transcript === "string" ? body.transcript.trim() : "";
  const personaPrompt = typeof body.personaPrompt === "string" ? body.personaPrompt.trim() : "";
  const personaId = typeof body.personaId === "string" ? body.personaId.trim() : "kid";
  const isStuckNudge = body.nudgeType === "stuck";
  const history = sanitizeHistory(body.history);
  const historyText = history
    .map((h) => `${h.role === "coach" ? "Coach asked" : "Learner replied"}: ${h.text}`)
    .join("\n");

  if (!reference || (!isStuckNudge && !transcript)) {
    return NextResponse.json({ error: "transcript and reference required" }, { status: 400 });
  }
  if (!apiKey()) {
    return NextResponse.json(
      { error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" },
      { status: 503 },
    );
  }

  try {
    if (isStuckNudge) {
      const line = await sarvamChat(
        [
          {
            role: "system",
            content: `${personaPrompt || "You are a warm, patient reading coach."} The learner paused and seems stuck after explaining only part of the chapter (possibly just a few words).
Gently help them restart WITHOUT giving away the answer. Briefly echo what they just started saying (if they said anything), then ask ONE easy, concrete guiding question about the next idea in the reference so they can keep going naturally. Do NOT repeat a question from RECENT CONVERSATION.
Start your reply with EXACTLY one emotion tag from <confused>, <happy>, <whisper>, <sad>, <fear>, <angry>, <shout> (prefer <happy> or <confused> for warmth). Optionally include [LAUGH] or [SIGH]. No quotes or other tags. Spell out technical acronyms as full words when natural (e.g. "breadth-first search" instead of "BFS"). 1-2 short spoken sentences, maximum 24 words total.`,
          },
          {
            role: "user",
            content: `REFERENCE:\n${reference.slice(0, 2000)}${
              historyText ? `\n\nRECENT CONVERSATION:\n${historyText}` : ""
            }\n\nWHAT THE LEARNER SAID SO FAR:\n${transcript ? transcript.slice(-1500) : "(They haven't started speaking yet.)"}`,
          },
        ],
        { maxTokens: 90, temperature: 0.5 },
      );

      const strippedLine = clampReplyWords(stripProTags(line), 24);
      const sanitizedTagged = sanitizeProText(line.replace(/^["'“”]+|["'“”]+$/g, ""));
      const detected = extractLeadingEmotion(sanitizedTagged);
      const emotion = detected || (personaId === "host" ? "happy" : "confused");
      const expressiveInterruption = detected
        ? sanitizeProText(sanitizedTagged.length <= 240 ? sanitizedTagged : `<${detected}>${strippedLine}`)
        : sanitizeProText(`<${emotion}>${strippedLine}`);

      return NextResponse.json({
        reason: "Gentle check-in after a pause.",
        interruption: strippedLine,
        expressiveInterruption,
        emotion,
        source: "stuck-nudge",
      });
    }

    const prism = await sarvamPrism(
      {
        reference: reference.slice(0, 12000),
        explanation_so_far: transcript.slice(0, 12000),
        ...(historyText ? { recent_exchange: historyText.slice(-1500) } : {}),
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
            content: `${personaPrompt || "You are a warm, attentive reading coach."} The learner is explaining a chapter aloud and needs a nudge because ${issue}.
First, show you actually heard them by briefly acknowledging one concrete thing they just said (using their idea, not generic praise). Then ask ONE natural follow-up question that gently helps them clarify or correct the fuzzy/wrong part. Do NOT repeat a question already asked in RECENT CONVERSATION.
Start your reply with EXACTLY one emotion tag from <confused>, <happy>, <angry>, <fear>, <sad>, <whisper>, <shout>. Optionally include one sound tag from [SIGH] or [LAUGH] at a natural pause. Use no other tags or quotes. Spell out technical acronyms as full words when natural (e.g. "breadth-first search" instead of "BFS"). Keep it to 1-2 short spoken sentences, maximum 26 words total.`,
          },
          {
            role: "user",
            content: `REFERENCE:\n${reference.slice(0, 2000)}${
              historyText ? `\n\nRECENT CONVERSATION:\n${historyText}` : ""
            }\n\nLEARNER'S EXPLANATION SO FAR:\n${transcript.slice(-1800)}`,
          },
        ],
        { maxTokens: 95, temperature: 0.45 },
      );

      const strippedLine = clampReplyWords(stripProTags(line));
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
