/**
 * [INPUT]: depends on apiKey, DEFAULT_STT_MODEL, DEFAULT_STT_MODE, SARVAM_BASE from @/lib/sarvam; accepts multipart audio file and optional JSON keyterms
 * [OUTPUT]: exports POST handler returning { transcript, language, languageProbability } from Saaras v4
 * [POS]: speech-to-text API route in src/app/api/stt, called by src/app/page.tsx for each captured audio chunk
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { NextResponse } from "next/server";
import { apiKey, DEFAULT_STT_MODE, DEFAULT_STT_MODEL, SARVAM_BASE } from "@/lib/sarvam";

function inferFilename(file: Blob): string {
  const type = file.type.toLowerCase();
  if (type.includes("wav")) return "chunk.wav";
  if (type.includes("mp3") || type.includes("mpeg")) return "chunk.mp3";
  if (type.includes("ogg")) return "chunk.ogg";
  if (type.includes("mp4") || type.includes("m4a")) return "chunk.m4a";
  return "chunk.webm";
}

function sanitizeKeyterms(raw: FormDataEntryValue | null): string[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const term = item.trim().slice(0, 64);
      if (!term || seen.has(term.toLowerCase())) continue;
      seen.add(term.toLowerCase());
      out.push(term);
      if (out.length >= 50) break;
    }
    return out;
  } catch {
    return [];
  }
}

export async function POST(req: Request) {
  const key = apiKey();
  if (!key) {
    return NextResponse.json(
      { error: "missing_key", message: "Add SARVAM_API_KEY to .env.local" },
      { status: 503 },
    );
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "audio file required" }, { status: 400 });
  }

  const model = process.env.SARVAM_STT_MODEL?.trim() || DEFAULT_STT_MODEL;
  const mode = process.env.SARVAM_STT_MODE?.trim() || DEFAULT_STT_MODE;
  const rawLang = form?.get("language_code");
  const requestedLang =
    typeof rawLang === "string" && rawLang.trim() ? rawLang.trim() : "unknown";
  const keyterms = sanitizeKeyterms(form?.get("keyterms") ?? null);

  const out = new FormData();
  out.append("file", file, inferFilename(file));
  out.append("model", model);
  out.append("mode", mode);
  out.append("language_code", requestedLang);
  if (model === "saaras:v4" && keyterms.length > 0) {
    out.append("keyterms", JSON.stringify(keyterms));
  }

  const res = await fetch(`${SARVAM_BASE}/speech-to-text`, {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: out,
  });

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    const message =
      res.status === 402
        ? "Sarvam credit balance is empty."
        : res.status === 403
          ? "Invalid SARVAM_API_KEY. Check .env.local."
          : `Saaras STT failed (${res.status}).`;
    return NextResponse.json({ error: `saaras_${res.status}`, message, detail }, { status: 502 });
  }

  const data = (await res.json()) as {
    transcript?: string;
    language_code?: string | null;
    language_probability?: number | null;
  };
  return NextResponse.json({
    transcript: data.transcript ?? "",
    language: data.language_code ?? null,
    languageProbability: data.language_probability ?? null,
  });
}
