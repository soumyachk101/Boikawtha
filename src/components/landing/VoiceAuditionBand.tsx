"use client";
/**
 * [INPUT]: depends on personas, PersonaId from @/lib/books; PERSONA_PRO_VOICES from @/lib/tts; Icons; calls POST /api/tts/stream
 * [OUTPUT]: exports VoiceAuditionBand live Bulbul v4 Pro persona preview section
 * [POS]: voices section on src/app/page.tsx allowing visitors to hear each real persona voice before opening /dashboard
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useRef, useState } from "react";
import { personas, type PersonaId } from "@/lib/books";
import { PERSONA_PRO_VOICES } from "@/lib/tts";
import { PlayIcon, StopIcon } from "@/components/Icons";

const SAMPLES: Record<PersonaId, { tagged: string; clean: string; tag: string }> = {
  kid: {
    tagged: "<confused>Wait... why do tiny daily habits add up so fast?",
    clean: "Wait, why do tiny daily habits add up so fast?",
    tag: "confused",
  },
  peer: {
    tagged: "<confused>Hold on. Does that actually match what the author argued?",
    clean: "Hold on. Does that actually match what the author argued?",
    tag: "confused",
  },
  host: {
    tagged: "<happy>Nice start! [LAUGH] Can you give one everyday example of that?",
    clean: "Nice start! Can you give one everyday example of that?",
    tag: "happy",
  },
};

export function VoiceAuditionBand() {
  const [playingId, setPlayingId] = useState<PersonaId | null>(null);
  const [loadingId, setLoadingId] = useState<PersonaId | null>(null);
  const [error, setError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => () => stop(), []);

  function stop() {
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

  async function togglePlay(id: PersonaId) {
    if (playingId === id || loadingId === id) {
      stop();
      return;
    }
    stop();
    setError("");
    setLoadingId(id);

    try {
      const res = await fetch("/api/tts/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: SAMPLES[id].tagged,
          model: "bulbul:v4-pro",
          personaId: id,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.message || "Voice preview unavailable. Check SARVAM_API_KEY in .env.local.");
        setLoadingId(null);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      urlRef.current = url;
      audioRef.current = audio;
      audio.onended = stop;
      audio.onerror = () => {
        setError("Could not play this audio sample.");
        stop();
      };
      setLoadingId(null);
      setPlayingId(id);
      await audio.play();
    } catch {
      setError("Network error while fetching live voice audio.");
      stop();
    }
  }

  return (
    <section id="voices" className="flex min-h-svh scroll-mt-16 flex-col justify-center border-t border-[#3B4888]/12 bg-[#F8F5ED] px-5 py-16 sm:px-8 sm:py-20">
      <div className="mx-auto w-full max-w-[1220px]">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <h2 className="font-display text-[clamp(2.15rem,4.2vw,3.35rem)] leading-[1.06] tracking-[-0.025em] text-[#3B4888]">
            Three reading partners, each powered by Sarvam&apos;s new TTS model.
          </h2>
          <p className="max-w-[44ch] text-[15px] leading-relaxed text-[#505B8F] sm:text-base lg:pb-1">
            Emotion tags stay out of the transcript bubble while guiding the spoken performance. Audition each voice live below.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-2xl border border-[#dc2626]/20 bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]"
          >
            {error}
          </p>
        )}

        <div className="lp-tray mt-10">
          <div className="lp-inner divide-y divide-black/[0.07]">
            {personas.map((p) => {
              const active = playingId === p.id;
              const loading = loadingId === p.id;
              const sample = SAMPLES[p.id];
              return (
                <div
                  key={p.id}
                  className="grid gap-4 p-5 sm:p-6 md:grid-cols-[15rem_1fr_auto] md:items-center md:gap-8"
                >
                  <div>
                    <p className="text-[16px] font-semibold text-[#3B4888]">{p.name}</p>
                    <p className="mt-0.5 font-mono text-[12px] text-[#505B8F]">
                      {PERSONA_PRO_VOICES[p.id]}
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] text-[#3B4888]">&ldquo;{sample.clean}&rdquo;</p>
                    <p className="mt-1 text-[13px] text-[#505B8F]">
                      {p.desc}. Default tag: &lt;{sample.tag}&gt;
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void togglePlay(p.id)}
                    disabled={loading}
                    className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold disabled:opacity-60 md:w-36 ${
                      active ? "lp-cta-primary" : "lp-cta-secondary"
                    }`}
                  >
                    {active ? <StopIcon size={12} /> : <PlayIcon size={12} />}
                    <span>{loading ? "Loading..." : active ? "Stop" : "Play sample"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
