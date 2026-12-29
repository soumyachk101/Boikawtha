/**
 * [INPUT]: depends on chapters from @/lib/books; LandingHeader, DotMorphVisual, VoiceAuditionBand, ExclusionGatesVisual, LandingFooter, Icons
 * [OUTPUT]: exports HomePage SSR landing page combining warm ivory paper surfaces with a slate-indigo dot-morph hero visual
 * [POS]: root route (/) in src/app introducing Boikawtha and routing visitors directly into /dashboard
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */
import Link from "next/link";
import { chapters } from "@/lib/books";
import { DotMorphVisual } from "@/components/landing/DotMorphVisual";
import { ExclusionGatesVisual } from "@/components/landing/ExclusionGatesVisual";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { MagneticButton } from "@/components/landing/MagneticButton";
import { ModelLoopMindMap } from "@/components/landing/ModelLoopMindMap";
import { VoiceAuditionBand } from "@/components/landing/VoiceAuditionBand";
import { ArrowRightIcon } from "@/components/Icons";

export default function HomePage() {
  return (
    <div className="landing-light relative min-h-svh">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      <LandingHeader />

      <main className="relative z-10">
        {/* Full-screen hero: heading, Feynman subheading, copy & CTAs left; dotted morph visual right */}
        <section className="flex min-h-[calc(100svh-70px)] flex-col justify-center bg-[#F8F5ED] px-5 py-10 sm:px-8 sm:py-12">
          <div className="mx-auto grid w-full max-w-[1220px] items-center gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-14">
            <div className="flex flex-col items-start">
              <h1
                id="main-content"
                tabIndex={-1}
                className="font-display text-[clamp(2.8rem,5.2vw,4.55rem)] leading-[1.03] tracking-[-0.028em] text-[#3B4888]"
              >
                <span className="block">Read once.</span>
                <span className="block">Explain it back aloud.</span>
              </h1>

              <p className="font-display mt-3 text-[clamp(1.35rem,2.3vw,1.9rem)] leading-[1.2] tracking-[-0.018em] text-[#505B8F]">
                Your personal Feynman coach
              </p>

              <p className="mt-6 max-w-[44ch] text-[1rem] leading-[1.6] text-[#505B8F] sm:text-[1.0625rem]">
                Stop highlighting chapters you forget. Boikawtha stays quiet when your reasoning is clear and interrupts aloud the second it slips.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <MagneticButton>
                  <Link
                    href="/dashboard"
                    className="lp-cta-primary group inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold"
                  >
                    <span>Open studio</span>
                    <ArrowRightIcon
                      size={15}
                      className="motion-safe:transition-transform motion-safe:duration-150 group-hover:translate-x-0.5"
                    />
                  </Link>
                </MagneticButton>
                <a
                  href="#workflow"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-[#3B4888] hover:underline"
                >
                  See the pipeline
                </a>
              </div>
            </div>

            <div className="w-full">
              <DotMorphVisual />
            </div>
          </div>
        </section>

        {/* Workflow: interactive radial mind map around the core coaching loop */}
        <section
          id="workflow"
          className="flex min-h-svh scroll-mt-16 flex-col justify-center border-t border-[#3B4888]/12 bg-[#fcfaf5] px-5 py-16 sm:px-8 sm:py-20"
        >
          <div className="mx-auto w-full max-w-[1220px] space-y-10">
            <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
              <h2 className="font-display text-[clamp(2.15rem,4.2vw,3.35rem)] leading-[1.06] tracking-[-0.025em] text-[#3B4888]">
                Four Sarvam models wired into one loop.
              </h2>
              <div className="flex flex-col items-start gap-3 lg:pb-1">
                <p className="max-w-[44ch] text-[15px] leading-relaxed text-[#505B8F] sm:text-base">
                  Click any node in the mind map to inspect what it receives, its guardrail, and where it passes control next.
                </p>
                <Link
                  href="/dashboard?view=studio"
                  className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#3B4888] hover:underline"
                >
                  <span>Start a live session</span>
                  <ArrowRightIcon size={14} />
                </Link>
              </div>
            </div>

            <ModelLoopMindMap />
          </div>
        </section>

        {/* Live Sarvam's new TTS model voice audition section */}
        <VoiceAuditionBand />

        {/* Interactive scoring guardrails inside crisp graphite stage */}
        <section id="rules" className="flex min-h-svh scroll-mt-16 flex-col justify-center bg-[#fcfaf5] px-3.5 py-16 sm:px-8 sm:py-20">
          <div className="lp-stage mx-auto w-full max-w-[1220px] px-3 py-8 sm:px-8 sm:py-12 lg:px-10">
            <div className="mx-auto mb-7 max-w-2xl text-center">
              <h2 className="font-display text-[clamp(1.95rem,3.8vw,2.95rem)] leading-[1.08] tracking-[-0.024em] text-white">
                Strict enough to catch drift. Calm enough to let you think.
              </h2>
              <p className="mx-auto mt-3 max-w-[54ch] text-sm leading-relaxed text-[#CCD6F1]">
                Toggle the barge-in guardrails below to inspect how Clarity, Accuracy, cooldown, and echo muting work together.
              </p>
            </div>
            <div className="lp-glass mx-auto max-w-[1040px]">
              <ExclusionGatesVisual />
            </div>
          </div>
        </section>

        {/* Chapters launcher */}
        <section
          id="chapters"
          className="flex min-h-svh scroll-mt-16 flex-col justify-center border-t border-[#3B4888]/12 bg-[#F8F5ED] px-5 py-16 sm:px-8 sm:py-20"
        >
          <div className="mx-auto w-full max-w-[1220px]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-[clamp(2.15rem,4.1vw,3.2rem)] leading-[1.06] tracking-[-0.025em] text-[#3B4888]">
                  Pick a chapter, or save your own notes.
                </h2>
                <p className="mt-3 max-w-[54ch] text-[15px] text-[#505B8F] sm:text-base">
                  Preloaded chapters ship with reference summaries and Saaras v4 keyterms. Custom notes live locally inside your dashboard.
                </p>
              </div>
              <Link
                href="/dashboard?view=chapters"
                className="lp-cta-secondary inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold"
              >
                Manage chapters
              </Link>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              {chapters.map((chapter) => (
                <Link
                  key={chapter.id}
                  href={`/dashboard?chapter=${chapter.id}&view=studio`}
                  className="lp-tray group block transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="lp-inner flex h-full flex-col justify-between gap-3 p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[18px] font-semibold text-[#3B4888] group-hover:underline">
                          {chapter.book}
                        </p>
                        <p className="mt-0.5 text-sm text-[#505B8F]">
                          {chapter.author}, {chapter.chapter}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#CCD6F1] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#3B4888]">
                        {chapter.minutes} min
                      </span>
                    </div>
                    <p className="border-t border-[#3B4888]/10 pt-3 text-xs text-[#616B9C]">
                      Keyterms: {chapter.keyIdeas.join(", ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Quiet typographic closing CTA (zero cloned 3D artwork) */}
        <section className="flex min-h-svh flex-col justify-center border-t border-[#3B4888]/12 bg-[#fcfaf5] px-5 py-16 text-center sm:px-8 sm:py-20">
          <div className="mx-auto w-full max-w-2xl">
            <h2 className="font-display text-[clamp(2.25rem,4.6vw,3.65rem)] leading-[1.05] tracking-[-0.028em] text-[#3B4888]">
              Close the book. Test what actually stuck.
            </h2>
            <p className="mx-auto mt-4 max-w-[46ch] text-base text-[#505B8F]">
              Open the obsidian coaching studio to run a voice session or practice in Type mode right away.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <MagneticButton>
                <Link
                  href="/dashboard"
                  className="lp-cta-primary inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold"
                >
                  <span>Open studio</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </MagneticButton>
              <a
                href="#voices"
                className="lp-cta-secondary inline-flex min-h-12 items-center rounded-full px-6 text-sm font-semibold"
              >
                Hear the coaches
              </a>
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
