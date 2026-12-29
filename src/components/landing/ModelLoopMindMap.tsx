"use client";
/**
 * [INPUT]: depends on react hooks and Icons
 * [OUTPUT]: exports ModelLoopMindMap interactive radial mind-map showing how Saaras v4, Sarvam Prism, Sarvam-105B Conversations, and Bulbul v4 Pro connect around the coaching loop
 * [POS]: workflow section visualization on src/app/page.tsx replacing the linear 4-card list
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useState } from "react";
import { MicIcon, ShieldIcon, VolumeIcon, FilterIcon } from "@/components/Icons";

type NodeId = "saaras" | "prism" | "llm" | "bulbul";

const NODES: ReadonlyArray<{
  id: NodeId;
  phase: string;
  model: string;
  endpoint: string;
  title: string;
  summary: string;
  feeds: string;
  gate: string;
  icon: typeof MicIcon;
  positionClass: string;
  lineColor: string;
}> = [
  {
    id: "saaras",
    phase: "1. Listen",
    model: "Saaras v4",
    endpoint: "POST /speech-to-text",
    title: "Standalone 16 kHz WAV chunks with keyterms",
    summary:
      "Captures mono PCM WAV segments, skips silent frames with peak VAD, and transcribes in codemix mode biased toward the chapter's key terms.",
    feeds: "Rolling transcript -> Sarvam Prism",
    gate: "Active only while mic is unmuted",
    icon: MicIcon,
    positionClass: "lg:col-start-1 lg:row-start-1",
    lineColor: "var(--lp-blue)",
  },
  {
    id: "prism",
    phase: "2. Score",
    model: "Sarvam Prism",
    endpoint: "POST /v2/systemone",
    title: "Calibrated probabilities with zero JSON prompting",
    summary:
      "Evaluates Clarity, Accuracy, and Completeness every 16 words or after a 1-second pause. Clear answers stay silent without calling a chat model.",
    feeds: "Pass -> Green pulse | Fail -> Sarvam-105B",
    gate: "Clarity < 45% or Accuracy < 40%",
    icon: FilterIcon,
    positionClass: "lg:col-start-3 lg:row-start-1",
    lineColor: "var(--lp-pass)",
  },
  {
    id: "llm",
    phase: "3. Interrupt",
    model: "Sarvam-105B Conversations",
    endpoint: "POST /v2/chat/completions",
    title: "One 15-word persona question, only on slip",
    summary:
      "Runs strictly when Prism flags low clarity or factual drift. Returns clean prose for the UI plus one documented Sarvam's new TTS model emotion tag.",
    feeds: "Tagged line -> Sarvam's new TTS model",
    gate: "9s cooldown after every interruption",
    icon: ShieldIcon,
    positionClass: "lg:col-start-3 lg:row-start-3",
    lineColor: "var(--lp-fail)",
  },
  {
    id: "bulbul",
    phase: "4. Speak",
    model: "Sarvam's new TTS model",
    endpoint: "POST /text-to-speech/stream",
    title: "Emotion-tagged streamed playback",
    summary:
      "Streams MP3 audio in the persona voice via sarvamai@1.1.27-alpha.1 (with automatic fast TTS fallback). Drops mic input while speaking.",
    feeds: "Playback ends -> Mic reopens to Saaras v4",
    gate: "500-char cap, 90s client timeout",
    icon: VolumeIcon,
    positionClass: "lg:col-start-1 lg:row-start-3",
    lineColor: "var(--lp-blue)",
  },
];

// Connector geometry in normalized 1000x460 coordinates aligned to the 32% / 36% / 32% desktop grid.
// Cards sit in 0..320 and 680..1000; hub sits centered in 412..588 leaving open corridors for curves and labels.
const CONNECTOR_PATHS: Record<
  NodeId,
  { d: string; labelLeft: string; labelTop: string; branchLabel: string }
> = {
  saaras: {
    d: "M 320 82 C 378 82, 378 212, 412 212",
    labelLeft: "36.6%",
    labelTop: "11%",
    branchLabel: "transcript",
  },
  prism: {
    d: "M 680 82 C 622 82, 622 212, 588 212",
    labelLeft: "63.4%",
    labelTop: "11%",
    branchLabel: "scores",
  },
  llm: {
    d: "M 680 378 C 622 378, 622 248, 588 248",
    labelLeft: "63.4%",
    labelTop: "89%",
    branchLabel: "barge-in",
  },
  bulbul: {
    d: "M 320 378 C 378 378, 378 248, 412 248",
    labelLeft: "36.6%",
    labelTop: "89%",
    branchLabel: "audio",
  },
};

export function ModelLoopMindMap() {
  const [selectedId, setSelectedId] = useState<NodeId>("prism");
  const selected = NODES.find((n) => n.id === selectedId) ?? NODES[1];

  return (
    <div className="space-y-5">
      <div className="lp-tray">
        <div className="lp-inner relative overflow-hidden p-5 sm:p-7">
          {/* Inner stage wraps both SVG overlay and 3x3 grid identically so coords always line up */}
          <div className="relative">
            {/* Desktop radial mind-map connectors (non-scaling-stroke keeps crispness at any width) */}
            <svg
              viewBox="0 0 1000 460"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            >
              {/* Outer cycle loop hairlines showing 1 -> 2 -> 3 -> 4 -> 1 strictly in open corridors */}
              <path
                d="M 320 76 L 680 76"
                stroke="var(--lp-line-strong)"
                strokeWidth="1.25"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
              <path
                d="M 840 164 L 840 296"
                stroke="var(--lp-line-strong)"
                strokeWidth="1.25"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
              <path
                d="M 680 384 L 320 384"
                stroke="var(--lp-line-strong)"
                strokeWidth="1.25"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />
              <path
                d="M 160 296 L 160 164"
                stroke="var(--lp-line-strong)"
                strokeWidth="1.25"
                strokeDasharray="5 5"
                vectorEffect="non-scaling-stroke"
                fill="none"
              />

              {/* Curved hub-and-spoke branches strictly inside the 320..412 and 588..680 open corridors */}
              {NODES.map((node) => {
                const path = CONNECTOR_PATHS[node.id];
                const active = selectedId === node.id;
                return (
                  <path
                    key={node.id}
                    d={path.d}
                    stroke={active ? node.lineColor : "var(--lp-line-strong)"}
                    strokeWidth={active ? 2.25 : 1.25}
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                    style={{ transition: "stroke 180ms ease, stroke-width 180ms ease" }}
                  />
                );
              })}
            </svg>

            {/* Crisp non-stretched HTML branch labels placed cleanly above the open connector curves */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
              {NODES.map((node) => {
                const path = CONNECTOR_PATHS[node.id];
                const active = selectedId === node.id;
                return (
                  <span
                    key={node.id}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 text-[12px] whitespace-nowrap"
                    style={{
                      left: path.labelLeft,
                      top: path.labelTop,
                      backgroundColor: "var(--lp-surface)",
                      color: active ? node.lineColor : "var(--lp-faint)",
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    {path.branchLabel}
                  </span>
                );
              })}
            </div>

            {/* Desktop 32% / 36% / 32% mind-map layout with equal-height rows / Mobile & tablet vertical connected tree */}
            <div className="relative z-10 flex flex-col gap-3 lg:grid lg:min-h-[420px] lg:grid-cols-[minmax(0,32%)_minmax(0,1fr)_minmax(0,32%)] lg:grid-rows-[1fr_auto_1fr] lg:gap-0">
              {/* Central Hub Node */}
              <div
                className="order-first mb-1 rounded-[14px] px-4 py-5 text-center lg:order-none lg:col-start-2 lg:row-start-2 lg:my-2 lg:mb-2 lg:w-[min(12.5rem,56%)] lg:justify-self-center"
                style={{ backgroundColor: "var(--lp-ink)", color: "var(--lp-surface)" }}
              >
                <p className="text-[12px] font-semibold" style={{ color: "var(--color-text-secondary)" }}>
                  Core coaching loop
                </p>
                <p className="mt-1 font-display text-[1.35rem] font-medium tracking-[-0.02em]" style={{ color: "var(--lp-surface)" }}>
                  Boikawtha
                </p>
                <p className="mt-1.5 text-[12px] leading-snug" style={{ color: "var(--color-text)" }}>
                  Silent when clear. Interrupts only on slip.
                </p>
              </div>

              {/* Mobile & tablet vertical spine cue */}
              <div className="relative space-y-3 pl-5 before:absolute before:top-3 before:bottom-3 before:left-1.5 before:w-[1.5px] before:bg-[var(--lp-line-strong)] lg:contents">
                {NODES.map((node) => {
                  const Icon = node.icon;
                  const active = selectedId === node.id;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedId(node.id)}
                      aria-pressed={active}
                      className={`pressable relative flex h-full w-full flex-col justify-between rounded-[12px] border p-4 text-left transition-[background-color,border-color] duration-150 lg:self-stretch ${node.positionClass}`}
                      style={{
                        backgroundColor: active ? "var(--lp-bg)" : "var(--lp-surface)",
                        borderColor: active ? "var(--lp-ink)" : "var(--lp-line)",
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-1/2 -left-[18px] size-2.5 -translate-y-1/2 rounded-full border-2 lg:hidden"
                        style={{
                          borderColor: "var(--lp-surface)",
                          backgroundColor: active ? "var(--lp-blue)" : "var(--lp-faint)",
                        }}
                      />
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p
                              className="text-[12px] font-semibold"
                              style={{ color: active ? node.lineColor : "var(--lp-muted)" }}
                            >
                              {node.phase}
                            </p>
                            <p className="mt-0.5 text-[15px] font-semibold" style={{ color: "var(--lp-ink)" }}>
                              {node.model}
                            </p>
                          </div>
                          <span
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px]"
                            style={{
                              backgroundColor: active ? "var(--lp-ink)" : "var(--lp-subtle)",
                              color: active ? "var(--lp-surface)" : "var(--lp-muted)",
                            }}
                          >
                            <Icon size={15} />
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] leading-snug" style={{ color: "var(--lp-muted)" }}>
                          {node.title}
                        </p>
                      </div>
                      <p className="mt-2.5 font-mono text-[12px] font-normal" style={{ color: "var(--lp-faint)" }}>
                        {node.endpoint}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Selected branch detail bar */}
      <div className="lp-tray">
        <div
          key={selected.id}
          className="lp-inner grid gap-4 p-5 sm:grid-cols-[1.35fr_0.65fr] sm:items-center sm:p-6"
        >
          <div>
            <p className="text-[12px] font-semibold" style={{ color: selected.lineColor }}>
              {selected.phase}: {selected.model}
            </p>
            <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: "var(--lp-ink)" }}>
              {selected.summary}
            </p>
          </div>
          <div
            className="space-y-2 border-t pt-3 text-[12px] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0"
            style={{ borderColor: "var(--lp-line)" }}
          >
            <p style={{ color: "var(--lp-muted)" }}>
              <strong className="font-semibold" style={{ color: "var(--lp-ink)" }}>Flow:</strong> {selected.feeds}
            </p>
            <p style={{ color: "var(--lp-muted)" }}>
              <strong className="font-semibold" style={{ color: "var(--lp-ink)" }}>Rule:</strong> {selected.gate}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
