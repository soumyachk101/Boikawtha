/**
 * [INPUT]: depends on SarvamAIClient from sarvamai (1.1.27-alpha.1), voice constants from @/lib/tts, and process.env.SARVAM_* overrides
 * [OUTPUT]: exports apiKey, getSarvamClient, resolveTtsConfig, sarvamChat, sarvamPrism, parseJson, and Prism types
 * [POS]: sole Sarvam AI SDK and REST client wrapper in src/lib, shared by all src/app/api/* route handlers
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { SarvamAIClient } from "sarvamai";
import {
  DEFAULT_FLASH_SPEAKER,
  DEFAULT_PRO_SPEAKER,
  PERSONA_FLASH_VOICES,
  PERSONA_PRO_VOICES,
  type TtsModelId,
} from "@/lib/tts";

export const SARVAM_BASE = "https://api.sarvam.ai";

export const DEFAULT_CHAT_MODEL = "sarvam-105b-conversations";
export const DEFAULT_PRISM_MODEL = "sarvam-prism";
export const DEFAULT_STT_MODEL = "saaras:v4";
export const DEFAULT_STT_MODE = "codemix";
export const DEFAULT_TTS_MODEL: TtsModelId = "bulbul:v4-pro";
export const TTS_TIMEOUT_SECONDS = 90;

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type PrismQuestion =
  | {
      type: "noul";
      instructions?: string | Record<string, unknown> | unknown[];
      criteria?: { true: string; false: string };
    }
  | {
      type: "choice";
      instructions?: string | Record<string, unknown> | unknown[];
      criteria: Record<string, string | null>;
    }
  | {
      type: "score";
      instructions?: string | Record<string, unknown> | unknown[];
      criteria: string[];
    };

export type PrismNoulAnswer = { type: "noul"; noul: number };
export type PrismChoiceAnswer = {
  type: "choice";
  choice: string;
  confidence: number;
  probabilities: Record<string, number>;
};
export type PrismScoreAnswer = {
  type: "score";
  score: number;
  confidence: number;
  legend: Record<string, string>;
  probabilities: Record<string, number>;
};
export type PrismAnswer = PrismNoulAnswer | PrismChoiceAnswer | PrismScoreAnswer;

export type PrismResponse = {
  model: string;
  answers: Record<string, PrismAnswer>;
  usage: { input_tokens: number; output_tokens: number };
};

export function apiKey(): string | null {
  return process.env.SARVAM_API_KEY?.trim() || null;
}

export function getSarvamClient(timeoutInSeconds = TTS_TIMEOUT_SECONDS): SarvamAIClient {
  const key = apiKey();
  if (!key) throw new Error("missing_key");
  return new SarvamAIClient({
    apiSubscriptionKey: key,
    timeoutInSeconds,
  });
}

function normalizeTtsModel(value?: string | null): TtsModelId {
  const v = value?.trim();
  if (v === "bulbul:v4-pro" || v === "bulbul:v4-flash" || v === "bulbul:v3") return v;
  return DEFAULT_TTS_MODEL;
}

export function resolveTtsConfig(options?: {
  model?: string | null;
  personaId?: string | null;
  speaker?: string | null;
}): { model: TtsModelId; speaker: string } {
  const model = normalizeTtsModel(options?.model || process.env.SARVAM_TTS_MODEL);
  const envSpeaker = process.env.SARVAM_TTS_SPEAKER?.trim();
  const explicitSpeaker = options?.speaker?.trim();
  const personaId = options?.personaId?.trim();

  if (model === "bulbul:v4-pro") {
    const personaSpeaker = personaId ? PERSONA_PRO_VOICES[personaId] : undefined;
    const candidate = explicitSpeaker || personaSpeaker || envSpeaker || DEFAULT_PRO_SPEAKER;
    return {
      model,
      speaker: candidate.includes("_") ? candidate : DEFAULT_PRO_SPEAKER,
    };
  }

  if (model === "bulbul:v4-flash") {
    const personaSpeaker = personaId ? PERSONA_FLASH_VOICES[personaId] : undefined;
    const candidate = explicitSpeaker || personaSpeaker || envSpeaker || DEFAULT_FLASH_SPEAKER;
    return {
      model,
      speaker: candidate.includes("_") ? candidate : DEFAULT_FLASH_SPEAKER,
    };
  }

  const candidate = explicitSpeaker || envSpeaker || "priya";
  return {
    model: "bulbul:v3",
    speaker: candidate.includes("_") ? "priya" : candidate,
  };
}

export async function sarvamChat(
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number; model?: string } | number = 300,
): Promise<string> {
  const key = apiKey();
  if (!key) throw new Error("missing_key");

  const { maxTokens = 300, temperature = 0.4, model } =
    typeof opts === "number" ? { maxTokens: opts } : opts;

  const res = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: model || process.env.SARVAM_CHAT_MODEL?.trim() || DEFAULT_CHAT_MODEL,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    throw new Error(`sarvam_chat_${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

export async function sarvamPrism(
  state: string | Record<string, unknown> | unknown[],
  questions: Record<string, PrismQuestion>,
): Promise<PrismResponse> {
  const key = apiKey();
  if (!key) throw new Error("missing_key");

  const res = await fetch(`${SARVAM_BASE}/v2/systemone`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": key,
    },
    body: JSON.stringify({
      model: process.env.SARVAM_PRISM_MODEL?.trim() || DEFAULT_PRISM_MODEL,
      state,
      questions,
    }),
  });

  if (!res.ok) {
    throw new Error(`sarvam_prism_${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  return (await res.json()) as PrismResponse;
}

export function parseJson<T>(text: string): T | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}
