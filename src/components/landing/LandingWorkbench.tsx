"use client";
/**
 * [INPUT]: depends on chapters, personas from @/lib/books; PERSONA_PRO_VOICES from @/lib/tts; Icons; calls POST /api/tts/stream for live persona audition
 * [OUTPUT]: exports LandingWorkbench light macOS-style interactive workspace framed inside the cobalt hero stage
 * [POS]: hero interactive showcase on src/app/page.tsx mirroring Summovia's .lp-stage + .lp-glass + 5-tab workbench pattern
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { chapters, personas, type PersonaId } from "@/lib/books";
import { PERSONA_PRO_VOICES } from "@/lib/tts";
import {
  AlertIcon,
  ArrowUpRightIcon,
  BookIcon,
  CheckCircleIcon,
  FilterIcon,
  MicIcon,
  PlayIcon,
  ShieldIcon,
  StopIcon,
  VolumeIcon,
} from "@/components/Icons";

type TabId = "coach" | "voices" | "chapters" | "rules" | "stack";

const TABS: ReadonlyArray<{ id: TabId; label: string; icon: typeof MicIcon }> = [
  { id: "coach", label: "Live coach", icon: MicIcon },
  { id: "voices", label: "Voices", icon: VolumeIcon },
  { id: "chapters", label: "Chapters", icon: BookIcon },
  { id: "rules", label: "Scoring gates", icon: FilterIcon },
  { id: "stack", label: "Sarvam stack", icon: ShieldIcon },
];

const SAMPLES = {
  pass: {
    label: "Silent pass",
    transcript:
      "Getting one percent better each day adds up like interest in a bank account. Early progress stays invisible during the plateau of latent potential until daily work breaks through.",
    clarity: 87,
    accuracy: 87,
    completeness: 69,
    note: "No interruption triggered. Sarvam-105B is skipped so silent checks finish fast.",
    interruption: "",
  },
  barge: {
    label: "Barge-in",
    transcript:
      "Daily habits barely matter at all. Ignore small routines and only chase giant goals once a year because small declines never add up.",
    clarity: 76,
    accuracy: 6,
    completeness: 5,
    note: "Accuracy dropped below 40%. Sarvam's new TTS model interrupts aloud in persona.",
    interruption: "Wait, small declines do not matter at all?",
  },
} as const;

const VOICE_LINES: Record<PersonaId, string> = {
  kid: "<confused>Wait... why do tiny daily habits add up so fast?",
  peer: "<confused>Hold on. Does that actually match what the author argued?",
  host: "<happy>Nice start! [LAUGH] Can you give one everyday example of that?",
};

const STACK_ROWS = [
  {
    model: "saaras:v4",
    endpoint: "POST /speech-to-text",
    role: "16 kHz mono WAV chunks, codemix mode, chapter keyterms",
  },
  {
    model: "sarvam-prism",
    endpoint: "POST /v2/systemone",
    role: "Calibrated Clarity, Accuracy, Completeness scores",
  },
  {
    model: "sarvam-105b-conversations",
    endpoint: "POST /v2/chat/completions",
    role: "Conditional 15-word persona interruption & Knowledge Gap Card",
  },
  {
    model: "bulbul:v4-pro",
    endpoint: "POST /text-to-speech/stream",
    role: "Emotion-tagged streamed MP3 playback (Flash fallback on 422)",
  },
];

export function LandingWorkbench() {
  const [activeTab, setActiveTab] = useState<TabId>("coach");
  const [scenarioKey, setScenarioKey] = useState<"pass" | "barge">("pass");
  const [playingId, setPlayingId] = useState<PersonaId | null>(null);
  const [loadingId, setLoadingId] = useState<PersonaId | null>(null);
  const [voiceErr, setVoiceErr] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const scenario = SAMPLES[scenarioKey];

  useEffect(() => {
    return () => stopAudio();
  }, []);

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
    setVoiceErr("");
    setLoadingId(id);
    try {
      const res = await fetch("/api/tts/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: VOICE_LINES[id],
          model: "bulbul:v4-pro",
          personaId: id,
        }),
      });
      if (!res.ok) {
        setVoiceErr("Live voice preview unavailable. Check SARVAM_API_KEY in .env.local.");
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
        setVoiceErr("Audio playback failed in this browser.");
        stopAudio();
      };
      setLoadingId(null);
      setPlayingId(id);
      await audio.play();
    } catch {
      setVoiceErr("Network error while fetching sample audio.");
      stopAudio();
    }
  }

  return (
    <div
      id="workbench"
      className="lp-stage scroll-mt-24 px-2.5 py-5 sm:px-6 sm:py-9 lg:px-10 lg:py-11"
    >
      <div className="mx-auto mb-5 flex max-w-2xl flex-col items-center gap-1.5 text-center sm:mb-7">
        <p className="font-display text-[1.35rem] font-medium tracking-[-0.02em] text-white sm:text-[1.8rem]">
          Silent when you are clear. Aloud when you slip.
        </p>
        <p className="text-xs text-white/88 sm:text-sm">
          Interactive preview using recorded smoke-test scores and live Sarvam&apos;s new TTS model audio.
        </p>
      </div>

      {/* Frosted glass bezel wrapping crisp white macOS-style app frame */}
      <div className="lp-glass mx-auto max-w-[1080px]">
        <div className="overflow-hidden rounded-[16px] bg-[#fcfaf5] shadow-[0_24px_64px_-22px_rgb(59_72_136_/_0.3)] ring-1 ring-[#3B4888]/12">
          {/* Clean studio header bar (no fake OS traffic lights or URL pill per Hallmark Floor 47a) */}
          <div className="flex items-center justify-between gap-2 border-b border-[#3B4888]/12 bg-[#CCD6F1]/40 px-4 py-3 sm:px-5">
            <span className="text-xs font-semibold text-[#3B4888]">
              Boikawtha interactive coach preview
            </span>
            <Link
              href="/dashboard"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold whitespace-nowrap text-[#3B4888] hover:underline"
            >
              <span>Open full studio</span>
              <ArrowUpRightIcon size={13} />
            </Link>
          </div>

          {/* Mobile wrapped tab strip */}
          <div
            role="tablist"
            aria-label="Preview tabs"
            className="flex flex-wrap items-center gap-1.5 border-b border-[#3B4888]/12 bg-[#F8F5ED] px-3 py-2.5 lg:hidden"
          >
            {TABS.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`min-h-9 rounded-full px-3.5 text-xs font-semibold ${
                    active
                      ? "bg-[#3B4888] text-[#F8F5ED]"
                      : "bg-[#fcfaf5] text-[#505B8F] ring-1 ring-[#3B4888]/14"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Desktop 2-column app shell preview */}
          <div className="grid lg:grid-cols-[220px_minmax(0,1fr)]">
            <aside className="hidden border-r border-[#3B4888]/12 bg-[#CCD6F1]/32 p-3 lg:flex lg:flex-col lg:gap-1">
              <p className="px-2.5 pt-1 pb-2 text-[12px] font-semibold text-[#505B8F]">
                Studio preview
              </p>
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.id)}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-full px-3.5 text-left text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-[#fcfaf5] font-semibold text-[#3B4888] shadow-[0_1px_3px_rgb(59_72_136_/_0.12)] ring-1 ring-[#3B4888]/14"
                        : "text-[#505B8F] hover:bg-[#CCD6F1]/40 hover:text-[#3B4888]"
                    }`}
                  >
                    <Icon size={15} />
                    <span>{t.label}</span>
                  </button>
                );
              })}

              <div className="mt-auto rounded-xl border border-[#3B4888]/12 bg-[#fcfaf5] p-3">
                <p className="text-[12px] font-semibold text-[#505B8F]">Interruption bars</p>
                <p className="mt-1 text-xs text-[#3B4888] tabular-nums">Clarity &lt; 45%</p>
                <p className="text-xs text-[#3B4888] tabular-nums">Accuracy &lt; 40%</p>
              </div>
            </aside>

            <div className="min-h-[340px] p-5 sm:p-7">
              {activeTab === "coach" && (
                <div className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-semibold text-[#3B4888]">
                        Atomic Habits: The surprising power of tiny gains
                      </p>
                      <p className="text-xs text-[#505B8F]">
                        Toggle a recorded sample to see how Sarvam Prism gates barge-in.
                      </p>
                    </div>
                    <div
                      role="tablist"
                      aria-label="Sample scenario"
                      className="inline-flex rounded-full bg-[#CCD6F1]/55 p-1 ring-1 ring-[#3B4888]/14"
                    >
                      {(["pass", "barge"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          role="tab"
                          aria-selected={scenarioKey === k}
                          onClick={() => setScenarioKey(k)}
                          className={`min-h-8 rounded-full px-3.5 text-xs font-semibold ${
                            scenarioKey === k
                              ? "bg-[#3B4888] text-[#F8F5ED]"
                              : "text-[#505B8F] hover:text-[#3B4888]"
                          }`}
                        >
                          {SAMPLES[k].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-5 md:grid-cols-[1.35fr_1fr]">
                    <div className="flex flex-col gap-4">
                      <div className="rounded-2xl bg-[#F8F5ED] p-4 ring-1 ring-[#3B4888]/12">
                        <p className="text-[12px] font-semibold text-[#505B8F]">
                          Transcript sent to /v2/systemone
                        </p>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-[#3B4888]">
                          {scenario.transcript}
                        </p>
                      </div>

                      {scenario.interruption ? (
                        <div className="rounded-2xl border border-[#dc2626]/20 bg-[#fef2f2] p-4">
                          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#b91c1c]">
                            <AlertIcon size={14} />
                            <span>Curious 12-Year-Old (confused, nupur_en_kids)</span>
                          </p>
                          <p className="mt-1 text-[15px] font-medium text-[#3B4888]">
                            &ldquo;{scenario.interruption}&rdquo;
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-2xl border border-[#15803d]/20 bg-[#f0fdf4] p-4 text-xs font-semibold text-[#166534]">
                          <CheckCircleIcon size={16} />
                          <span>{scenario.note}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#F8F5ED] p-4 ring-1 ring-[#3B4888]/12">
                      <div className="space-y-4">
                        {[
                          { label: "Clarity", val: scenario.clarity, min: 45 },
                          { label: "Accuracy", val: scenario.accuracy, min: 40 },
                          { label: "Completeness", val: scenario.completeness, min: 40 },
                        ].map((m) => {
                          const ok = m.val >= m.min;
                          return (
                            <div key={m.label}>
                              <div className="flex items-baseline justify-between text-xs">
                                <span className="font-semibold text-[#3B4888]">{m.label}</span>
                                <span className="tabular-nums text-[#505B8F]">
                                  {m.val}% ({ok ? "Pass" : `< ${m.min}%`})
                                </span>
                              </div>
                              <div className="relative mt-1.5 h-2 rounded-full bg-black/[0.08]">
                                <div
                                  className="meter-fill h-full rounded-full"
                                  style={{
                                    width: `${m.val}%`,
                                    background: ok ? "#16a34a" : "#dc2626",
                                  }}
                                />
                                <span
                                  aria-hidden="true"
                                  className="absolute top-[-3px] h-3.5 w-[2px] rounded-full bg-[#3B4888]/50"
                                  style={{ left: `${m.min}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-[12px] leading-relaxed text-[#505B8F]">
                        Measured live with <code className="font-mono font-medium">sarvam-prism</code>.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === "voices" && (
                <div className="space-y-4">
                  <div>
                    <p className="text-[15px] font-semibold text-[#3B4888]">
                      Live Sarvam&apos;s new TTS model persona auditions
                    </p>
                    <p className="text-xs text-[#505B8F]">
                      Streams real MP3 audio directly from /api/tts/stream with emotion tags.
                    </p>
                  </div>
                  {voiceErr && (
                    <p role="alert" className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs text-[#b91c1c]">
                      {voiceErr}
                    </p>
                  )}
                  <div className="divide-y divide-[#3B4888]/12 rounded-2xl ring-1 ring-[#3B4888]/12">
                    {personas.map((p) => {
                      const active = playingId === p.id;
                      const loading = loadingId === p.id;
                      return (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#3B4888]">{p.name}</p>
                            <p className="text-xs text-[#505B8F]">
                              {PERSONA_PRO_VOICES[p.id]}, {p.desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void audition(p.id)}
                            disabled={loading}
                            className="lp-cta-secondary inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold disabled:opacity-60"
                          >
                            {active ? <StopIcon size={12} /> : <PlayIcon size={12} />}
                            <span>{loading ? "Loading..." : active ? "Stop" : "Play sample"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === "chapters" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {chapters.map((c) => (
                    <Link
                      key={c.id}
                      href={`/dashboard?chapter=${c.id}`}
                      className="group flex flex-col justify-between gap-2 rounded-2xl bg-[#F8F5ED] p-4 ring-1 ring-[#3B4888]/12 hover:bg-[#CCD6F1]/40 hover:ring-[#3B4888]/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#3B4888] group-hover:underline">
                            {c.book}
                          </p>
                          <p className="text-xs text-[#505B8F]">{c.author}</p>
                        </div>
                        <span className="text-xs tabular-nums text-[#616B9C]">{c.minutes}m</span>
                      </div>
                      <p className="text-xs text-[#505B8F]">{c.chapter}</p>
                    </Link>
                  ))}
                </div>
              )}

              {activeTab === "rules" && (
                <div className="divide-y divide-[#3B4888]/12 rounded-2xl bg-[#F8F5ED] ring-1 ring-[#3B4888]/12">
                  {[
                    ["Clarity gate", "Below 45%", "Interrupts when explanations lean on unexplained jargon."],
                    ["Accuracy gate", "Below 40%", "Interrupts when claims contradict the chapter reference."],
                    ["Cooldown guardrail", "9 seconds", "Prevents back-to-back interruptions while you answer."],
                    ["Echo-gate mute", "While speaking", "Drops mic audio frames during coach TTS playback."],
                  ].map(([title, value, desc]) => (
                    <div key={title} className="flex flex-wrap items-baseline justify-between gap-3 p-4">
                      <div>
                        <p className="text-sm font-semibold text-[#3B4888]">{title}</p>
                        <p className="text-xs text-[#505B8F]">{desc}</p>
                      </div>
                      <span className="rounded-full bg-[#CCD6F1] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#3B4888] ring-1 ring-[#3B4888]/14">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "stack" && (
                <div className="divide-y divide-black/[0.07] rounded-2xl ring-1 ring-black/[0.07]">
                  {STACK_ROWS.map((row) => (
                    <div key={row.model} className="grid gap-1 p-4 sm:grid-cols-[13rem_1fr] sm:items-baseline sm:gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#3B4888]">{row.model}</p>
                        <p className="font-mono text-[12px] text-[#3B4888]/80">{row.endpoint}</p>
                      </div>
                      <p className="text-xs leading-relaxed text-[#505B8F]">{row.role}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
