/**
 * [INPUT]: depends on apiKey, getSarvamClient, resolveTtsConfig from @/lib/sarvam and sanitizeProText, stripProTags, FLASH_MAX_CHARS from @/lib/tts; accepts JSON { text, model, personaId, speaker }
 * [OUTPUT]: exports POST handler returning base64 MP3 { audio, model, speaker, requestId, warnings, fallback } via SarvamAIClient (90s timeout)
 * [POS]: REST text-to-speech route in src/app/api/tts supporting Bulbul v4 Pro emotion tags with graceful fallback to Bulbul v4 Flash on 422
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { NextResponse } from "next/server";
import type { SarvamAI } from "sarvamai";
import { apiKey, getSarvamClient, resolveTtsConfig } from "@/lib/sarvam";
import { FLASH_MAX_CHARS, normalizeForSpeech, sanitizeProText, stripProTags } from "@/lib/tts";

function getStatusCode(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "statusCode" in err) {
    const code = (err as { statusCode?: unknown }).statusCode;
    return typeof code === "number" ? code : undefined;
  }
  return undefined;
}

export async function POST(req: Request) {
  if (!apiKey()) {
    return NextResponse.json(
      { error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" },
      { status: 503 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    text?: unknown;
    model?: unknown;
    personaId?: unknown;
    speaker?: unknown;
  };
  const rawText = typeof body.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }

  const personaId = typeof body.personaId === "string" ? body.personaId : undefined;
  const requestedModel = typeof body.model === "string" ? body.model : undefined;
  const requestedSpeaker = typeof body.speaker === "string" ? body.speaker : undefined;
  const { model, speaker } = resolveTtsConfig({
    model: requestedModel,
    personaId,
    speaker: requestedSpeaker,
  });

  const client = getSarvamClient(90);

  const synthesize = async (targetModel: typeof model, targetSpeaker: string) => {
    const isPro = targetModel === "bulbul:v4-pro";
    const text = isPro
      ? sanitizeProText(normalizeForSpeech(rawText))
      : normalizeForSpeech(stripProTags(rawText)).slice(0, FLASH_MAX_CHARS);
    if (!text) throw new Error("empty_after_sanitize");

    // temperature and enable_preprocessing have no effect on bulbul:v4-pro, so omit them for Pro.
    const res = await client.textToSpeech.convert({
      text,
      language_code: "en-IN",
      model: targetModel,
      speaker: targetSpeaker as SarvamAI.TextToSpeechSpeaker,
      output_audio_codec: "mp3",
      ...(isPro ? {} : { enable_preprocessing: true }),
    });

    if (res.warnings?.length) {
      console.warn(`[tts] ${targetModel} request_id=${res.request_id ?? "unknown"} warnings=`, res.warnings);
    }
    return res;
  };

  try {
    const res = await synthesize(model, speaker);
    return NextResponse.json({
      audio: res.audios?.[0] ?? null,
      model,
      speaker,
      requestId: res.request_id ?? null,
      warnings: res.warnings ?? null,
      fallback: false,
    });
  } catch (err: unknown) {
    const code = getStatusCode(err);
    // 422 means bulbul:v4-pro is not enabled for this account; fall back to Flash cleanly.
    if (model === "bulbul:v4-pro" && code === 422) {
      const flash = resolveTtsConfig({ model: "bulbul:v4-flash", personaId });
      try {
        const res = await synthesize(flash.model, flash.speaker);
        console.warn(`[tts] bulbul:v4-pro unavailable (422); fell back to ${flash.model}`);
        return NextResponse.json({
          audio: res.audios?.[0] ?? null,
          model: flash.model,
          speaker: flash.speaker,
          requestId: res.request_id ?? null,
          warnings: res.warnings ?? null,
          fallback: true,
        });
      } catch (fallbackErr: unknown) {
        const detail = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        return NextResponse.json({ error: "bulbul_fallback_failed", detail: detail.slice(0, 300) }, { status: 502 });
      }
    }

    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `bulbul_${code ?? "error"}`, detail: detail.slice(0, 300) },
      { status: code === 400 ? 400 : 502 },
    );
  }
}
