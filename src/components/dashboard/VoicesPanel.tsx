"use client";
/**
 * [INPUT]: depends on personas, PersonaId from @/lib/books; PERSONA_PRO_VOICES, PERSONA_FLASH_VOICES from @/lib/tts; Icons; calls POST /api/tts/stream
 * [OUTPUT]: exports VoicesPanel flat hairline voice audition sheet for Bulbul v4 Pro and Flash
 * [POS]: Voices view inside /dashboard (DashboardShell view="voices")
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useRef, useState } from "react";
import { personas, type PersonaId } from "@/lib/books";
import { PERSONA_FLASH_VOICES, PERSONA_PRO_VOICES } from "@/lib/tts";
import { PlayIcon, StopIcon } from "@/components/Icons";

type VoicesPanelProps = {
  personaId: PersonaId;
  ttsTier: "bulbul:v4-pro" | "bulbul:v4-flash";
  onSelectPersona: (id: PersonaId) => void;
  onSelectTier: (tier: "bulbul:v4-pro" | "bulbul:v4-flash") => void;
};

const PRESETS = [
  { label: "Confused", text: "<confused>Wait... why does that actually happen?" },
  { label: "Happy", text: "<happy>Nice! [LAUGH] That explanation made total sense." },
  { label: "Skeptical", text: "<angry>Hold on, that contradicts the main idea of the chapter." },
  { label: "Whisper", text: "<whisper>Think closely... what did the author leave out?" },
];

export function VoicesPanel({
  personaId,
  ttsTier,
  onSelectPersona,
  onSelectTier,
}: VoicesPanelProps) {
  const [sampleText, setSampleText] = useState(PRESETS[0].text);
  const [playingId, setPlayingId] = useState<PersonaId | null>(null);
  const [loadingId, setLoadingId] = useState<PersonaId | null>(null);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => () => stopAudio(), []);

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setPlayingId(null);
    setLoadingId(null);
  }

  async function audition(id: PersonaId) {
    if (playingId === id || loadingId === id) {
      stopAudio();
      return;
    }
    stopAudio();
    setError("");
    setLoadingId(id);

    try {
      const res = await fetch("/api/tts/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sampleText.trim() || PRESETS[0].text,
          model: ttsTier,
          personaId: id,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.message || "Audio synthesis failed. Check SARVAM_API_KEY.");
        setLoadingId(null);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      urlRef.current = url;
      audioRef.current = audio;
      audio.onended = stopAudio;
      audio.onerror = () => {
        setError("Browser could not play the streamed audio.");
        stopAudio();
      };
      setLoadingId(null);
      setPlayingId(id);
      await audio.play();
    } catch {
      setError("Network error while streaming voice audio.");
      stopAudio();
    }
  }

  return (
    <div className="studio-paper scroll-pane flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[32px] leading-tight" style={{ color: "var(--color-text)" }}>
              Voices
            </h1>
            <p className="mt-1 text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
              Audition Sarvam&apos;s new TTS model emotion tags or switch to Flash for lower latency.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Voice engine"
            className="flex items-center gap-4"
            style={{ borderBottom: "1px solid var(--color-border)" }}
          >
            {([
              { id: "bulbul:v4-pro", label: "Sarvam's new TTS model" },
              { id: "bulbul:v4-flash", label: "Fast TTS" },
            ] as const).map((tier) => {
              const active = ttsTier === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectTier(tier.id)}
                  className="relative pb-2 text-[13px] font-medium whitespace-nowrap"
                  style={{ color: active ? "var(--color-text)" : "var(--color-text-secondary)" }}
                >
                  {tier.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-[-1px] h-[2px]"
                      style={{ backgroundColor: "var(--color-accent)" }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <label
            htmlFor="audition-line"
            className="block text-[13px] font-medium"
            style={{ color: "var(--color-text-secondary)" }}
          >
            Test line (500 characters max on Pro; tags are stripped automatically on Flash)
          </label>
          <input
            id="audition-line"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value.slice(0, 500))}
            className="h-11 w-full rounded-[8px] px-3.5 text-[14px]"
            style={{
              backgroundColor: "var(--color-surface)",
              border: "1px solid var(--color-border-strong)",
              color: "var(--color-text)",
            }}
          />
          <div className="flex flex-wrap gap-2 pt-1">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setSampleText(preset.text)}
                className="btn-ghost min-h-8 px-2.5 text-[12px]"
                style={{ border: "1px solid var(--color-border)" }}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[8px] px-4 py-3 text-[13px]"
            style={{
              backgroundColor: "var(--color-fail-surface)",
              border: "1px solid var(--color-fail-border)",
              color: "var(--color-fail)",
            }}
          >
            {error}
          </p>
        )}

        <ul style={{ borderBottom: "1px solid var(--color-border)" }}>
          {personas.map((p) => {
            const selected = personaId === p.id;
            const active = playingId === p.id;
            const loading = loadingId === p.id;
            const voiceId =
              ttsTier === "bulbul:v4-pro"
                ? PERSONA_PRO_VOICES[p.id]
                : PERSONA_FLASH_VOICES[p.id];

            return (
              <li
                key={p.id}
                className="grid gap-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                style={{ borderTop: "1px solid var(--color-border)" }}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-[15px] font-semibold" style={{ color: "var(--color-text)" }}>
                      {p.name}
                    </span>
                    <span className="font-mono text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                      {voiceId}
                    </span>
                  </div>
                  <p className="text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
                    {p.desc}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void audition(p.id)}
                    disabled={loading}
                    className="btn-secondary min-h-9 px-3.5 text-[13px]"
                  >
                    {active ? <StopIcon size={12} /> : <PlayIcon size={12} />}
                    <span>{loading ? "Loading" : active ? "Stop" : "Preview"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPersona(p.id)}
                    className={
                      selected ? "btn-primary min-h-9 px-3.5 text-[13px]" : "btn-ghost min-h-9 px-3 text-[13px]"
                    }
                  >
                    {selected ? "Active" : "Use"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
