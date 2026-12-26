/**
 * [INPUT]: pure TypeScript helpers with zero runtime dependencies
 * [OUTPUT]: exports PRO_EMOTION_TAGS, PRO_SOUND_TAGS, PRO_MAX_CHARS, PERSONA_PRO_VOICES, PERSONA_FLASH_VOICES, sanitizeProText, stripProTags, extractLeadingEmotion, splitForPro, and TtsModelId
 * [POS]: Bulbul v4 Pro tag and voice contract module in src/lib, shared by api/tts, api/tts/stream, api/check, and sarvam.ts
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

export type TtsModelId = "bulbul:v4-pro" | "bulbul:v4-flash" | "bulbul:v3";

export const PRO_MAX_CHARS = 500;
export const FLASH_MAX_CHARS = 2500;
export const DEFAULT_PRO_SPEAKER = "aparna_en_companion";
export const DEFAULT_FLASH_SPEAKER = "aparna_en_edtech";

export const PRO_EMOTION_TAGS = [
  "happy",
  "sad",
  "angry",
  "fear",
  "confused",
  "lust",
  "whisper",
  "shout",
] as const;

export const PRO_SOUND_TAGS = ["LAUGH", "CRY", "SIGH", "COUGH"] as const;

export type ProEmotionTag = (typeof PRO_EMOTION_TAGS)[number];

const EMOTION_SET = new Set<string>(PRO_EMOTION_TAGS);
const SOUND_SET = new Set<string>(PRO_SOUND_TAGS);

// Curated from the Bulbul v4 Pro voices-by-use-case guide (verified live on Pro).
export const PERSONA_PRO_VOICES: Record<string, string> = {
  kid: "nupur_en_kids",
  peer: "dev_en_conversational",
  host: "aparna_en_companion",
};

export const PERSONA_FLASH_VOICES: Record<string, string> = {
  kid: "aparna_en_edtech",
  peer: "simran_en_customer",
  host: "aparna_en_companion",
};

export function extractLeadingEmotion(text: string): ProEmotionTag | "" {
  const m = text.match(/<([a-z]+)>/i);
  if (!m) return "";
  const tag = m[1].toLowerCase();
  return EMOTION_SET.has(tag) ? (tag as ProEmotionTag) : "";
}

export function stripProTags(text: string): string {
  return text
    .replace(/<\/?[a-z]+>/gi, " ")
    .replace(/\[[A-Z_]+\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Keeps only the 12 documented Bulbul v4 Pro tags so unknown markup is never read aloud.
 * Enforces max 1 emotion tag and max 2 sound tags, and caps total length at 500 chars.
 */
export function sanitizeProText(raw: string, maxChars = PRO_MAX_CHARS): string {
  let emotionUsed = false;
  let openEmotion: string | null = null;
  let soundCount = 0;

  let cleaned = raw
    .replace(/<\/([a-z]+)>/gi, (_, name: string) => {
      const tag = name.toLowerCase();
      if (EMOTION_SET.has(tag) && openEmotion === tag) {
        openEmotion = null;
        return `</${tag}>`;
      }
      return "";
    })
    .replace(/<([a-z]+)>/gi, (_, name: string) => {
      const tag = name.toLowerCase();
      if (!EMOTION_SET.has(tag) || emotionUsed) return "";
      emotionUsed = true;
      openEmotion = tag;
      return `<${tag}>`;
    })
    .replace(/\[\/?([A-Za-z_]+)\]/g, (full, name: string) => {
      if (full.startsWith("[/")) return "";
      const tag = name.toUpperCase();
      if (!SOUND_SET.has(tag) || soundCount >= 2) return "";
      soundCount++;
      return `[${tag}]`;
    })
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length > maxChars) {
    cleaned = cleaned.slice(0, maxChars).replace(/\s+\S*$/, "").trim();
  }

  // Reject tag-only payloads (Bulbul v4 Pro returns 400 when no spoken words remain).
  if (!stripProTags(cleaned)) return "";
  return cleaned;
}

/** Splits scripts over 500 characters on sentence boundaries, repeating the leading emotion tag. */
export function splitForPro(text: string, maxChars = PRO_MAX_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars) return [sanitizeProText(trimmed, maxChars)].filter(Boolean);

  const emotion = extractLeadingEmotion(trimmed);
  const prefix = emotion ? `<${emotion}>` : "";
  const sentences = trimmed.match(/[^.!?]+[.!?]*\s*/g) ?? [trimmed];
  const parts: string[] = [];
  let current = "";

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) parts.push(sanitizeProText(current, maxChars));
    current =
      prefix && !sentence.startsWith("<") && (prefix + sentence).length <= maxChars
        ? `${prefix}${sentence}`
        : sentence.slice(0, maxChars);
  }
  if (current) parts.push(sanitizeProText(current, maxChars));
  return parts.filter(Boolean);
}
