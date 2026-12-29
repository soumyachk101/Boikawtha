"use client";
/**
 * [INPUT]: depends on react hooks and Icons
 * [OUTPUT]: exports ExclusionGatesVisual interactive guardrail toggle panel inside cobalt .lp-stage
 * [POS]: mid-page interactive rules showcase on src/app/page.tsx inspired by Summovia's ExclusionPipelineVisual
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useState } from "react";
import { AlertIcon, CheckCircleIcon } from "@/components/Icons";

const GATES = [
  {
    id: "clarity",
    title: "Clarity below 45%",
    detail: "Catches buzzwords or circular definitions a 12-year-old cannot follow.",
    defaultOn: true,
    triggersLine: "Wait, what does synergistic mean in everyday words?",
  },
  {
    id: "accuracy",
    title: "Accuracy below 40%",
    detail: "Flags factual drift against the selected chapter summary or custom notes.",
    defaultOn: true,
    triggersLine: "Hold on, the author argued small declines compound too.",
  },
  {
    id: "cooldown",
    title: "9-second cooldown",
    detail: "Holds back another interruption so you can finish answering calmly.",
    defaultOn: true,
    triggersLine: "",
  },
  {
    id: "echo",
    title: "Mic muted during speech",
    detail: "Drops PCM audio chunks while the coach speaks so it never transcribes itself.",
    defaultOn: true,
    triggersLine: "",
  },
] as const;

export function ExclusionGatesVisual() {
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GATES.map((g) => [g.id, g.defaultOn])),
  );

  const activeCount = Object.values(enabled).filter(Boolean).length;
  const bothScoreGatesOn = enabled.clarity && enabled.accuracy;

  return (
    <div className="overflow-hidden rounded-[16px] bg-[#fcfaf5] shadow-[0_24px_64px_-22px_rgb(59_72_136_/_0.28)] ring-1 ring-[#3B4888]/12">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3B4888]/12 bg-[#CCD6F1]/45 px-5 py-3.5">
        <p className="text-sm font-semibold text-[#3B4888]">Real-time barge-in guardrails</p>
        <span className="rounded-full bg-[#F8F5ED] px-3 py-1 text-xs font-semibold tabular-nums text-[#3B4888] ring-1 ring-[#3B4888]/16">
          {activeCount} of {GATES.length} active
        </span>
      </div>

      <div className="grid gap-6 p-5 md:grid-cols-[1.25fr_0.9fr] md:p-6">
        <ul className="divide-y divide-[#3B4888]/12 rounded-2xl ring-1 ring-[#3B4888]/12">
          {GATES.map((gate) => {
            const on = Boolean(enabled[gate.id]);
            return (
              <li key={gate.id} className="flex items-start justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-semibold text-[#3B4888]">{gate.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#505B8F]">{gate.detail}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`Toggle ${gate.title}`}
                  onClick={() => setEnabled((prev) => ({ ...prev, [gate.id]: !prev[gate.id] }))}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                    on ? "bg-[#3B4888]" : "bg-[#CCD6F1]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`block size-5 rounded-full bg-white shadow transition-transform ${
                      on ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#CCD6F1]/40 p-5 ring-1 ring-[#3B4888]/12">
          <div>
            <p className="text-xs font-semibold text-[#505B8F]">Resulting coach behavior</p>
            <p className="mt-2 flex items-start gap-2 text-sm font-semibold text-[#3B4888]">
              {bothScoreGatesOn ? (
                <>
                  <CheckCircleIcon size={17} className="mt-0.5 shrink-0 text-[#16a34a]" />
                  <span>Balanced coaching: interrupts jargon and wrong claims only.</span>
                </>
              ) : (
                <>
                  <AlertIcon size={17} className="mt-0.5 shrink-0 text-[#b45309]" />
                  <span>
                    {!enabled.clarity && !enabled.accuracy
                      ? "Coach stays silent for every answer."
                      : !enabled.clarity
                        ? "Jargon passes unchecked; only factual drift interrupts."
                        : "Factual drift passes unchecked; only low clarity interrupts."}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="space-y-2 border-t border-[#3B4888]/14 pt-4 text-xs text-[#505B8F]">
            <p>
              Cooldown:{" "}
              <strong className="font-semibold text-[#3B4888]">
                {enabled.cooldown ? "9s breathing room" : "Off (risks overlapping replies)"}
              </strong>
            </p>
            <p>
              Echo protection:{" "}
              <strong className="font-semibold text-[#3B4888]">
                {enabled.echo ? "Active during TTS" : "Off (risks self-transcription)"}
              </strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
