/**
 * [INPUT]: depends on apiKey, getSarvamClient, resolveTtsConfig from @/lib/sarvam and sanitizeProText, stripProTags, FLASH_MAX_CHARS from @/lib/tts; accepts JSON { text, model, personaId, speaker }
 * [OUTPUT]: exports POST handler streaming audio/mpeg bytes from Bulbul v4 Pro/Flash with x-tts-warnings, x-tts-model, x-tts-speaker, and x-request-id headers
 * [POS]: streaming text-to-speech route in src/app/api/tts/stream minimizing barge-in latency for src/app/page.tsx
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

  const openStream = async (targetModel: typeof model, targetSpeaker: string, fallback: boolean) => {
    const isPro = targetModel === "bulbul:v4-pro";
    const text = isPro
      ? sanitizeProText(normalizeForSpeech(rawText))
      : normalizeForSpeech(stripProTags(rawText)).slice(0, FLASH_MAX_CHARS);
    if (!text) throw new Error("empty_after_sanitize");

    const { data, rawResponse } = await client.textToSpeech
      .convertStream({
        text,
        language_code: "en-IN",
        model: targetModel,
        speaker: targetSpeaker as SarvamAI.TextToSpeechSpeaker,
        output_audio_codec: "mp3",
        ...(isPro ? {} : { enable_preprocessing: true }),
      })
      .withRawResponse();

    const warnings = rawResponse.headers.get("x-tts-warnings");
    const requestId = rawResponse.headers.get("x-request-id");
    if (warnings) {
      console.warn(`[tts/stream] ${targetModel} request_id=${requestId ?? "unknown"} x-tts-warnings=`, warnings);
    }

    const headers = new Headers({
      "Content-Type": rawResponse.headers.get("content-type") || "audio/mpeg",
      "Cache-Control": "no-store",
      "X-TTS-Model": targetModel,
      "X-TTS-Speaker": targetSpeaker,
      "X-TTS-Fallback": fallback ? "1" : "0",
    });
    if (warnings) headers.set("X-TTS-Warnings", warnings);
    if (requestId) headers.set("X-Request-ID", requestId);

    return new Response(data.stream(), { status: 200, headers });
  };

  try {
    return await openStream(model, speaker, false);
  } catch (err: unknown) {
    const code = getStatusCode(err);
    // Pro returns 422 when model access is off, or 400 when streaming access is off separately.
    if (model === "bulbul:v4-pro" && (code === 422 || code === 400)) {
      const flash = resolveTtsConfig({ model: "bulbul:v4-flash", personaId });
      try {
        console.warn(`[tts/stream] bulbul:v4-pro stream failed (${code}); falling back to ${flash.model}`);
        return await openStream(flash.model, flash.speaker, true);
      } catch (fallbackErr: unknown) {
        const detail = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        return NextResponse.json(
          { error: "bulbul_stream_fallback_failed", detail: detail.slice(0, 300) },
          { status: 502 },
        );
      }
    }

    const detail = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `bulbul_stream_${code ?? "error"}`, detail: detail.slice(0, 300) },
      { status: code === 400 ? 400 : 502 },
    );
  }
}
