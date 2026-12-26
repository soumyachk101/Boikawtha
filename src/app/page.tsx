/**
 * [INPUT]: depends on chapters from @/lib/books; LandingHeader, LandingWorkbench, VoiceAuditionBand, ExclusionGatesVisual, LandingFooter, Icons
 * [OUTPUT]: exports HomePage SSR landing page combining warm archival gallery surfaces with a crisp graphite interactive workbench
 * [POS]: root route (/) in src/app introducing Boikawtha and routing visitors directly into /dashboard
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */
import Link from "next/link";
import { chapters } from "@/lib/books";
import { ExclusionGatesVisual } from "@/components/landing/ExclusionGatesVisual";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingWorkbench } from "@/components/landing/LandingWorkbench";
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
        {/* Baseline-aligned editorial masthead + high-above-the-fold interactive workbench */}
        <section className="bg-[#f7f6f2] px-3.5 pt-8 pb-16 sm:px-8 sm:pt-10 sm:pb-20">
          <div className="mx-auto w-full max-w-[1220px]">
            <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)] lg:gap-12">
              <h1
                id="main-content"
                tabIndex={-1}
                className="font-display text-[clamp(2.55rem,4.8vw,4.3rem)] leading-[1.02] tracking-[-0.028em] text-[#141413]"
              >
                <span className="block">Read once.</span>
                <span className="block">Explain it back aloud.</span>
              </h1>

              <div className="flex flex-col items-start gap-5 lg:pb-1.5">
                <p className="max-w-[40ch] text-[1rem] leading-[1.58] text-[#52524c] sm:text-[1.0625rem]">
                  Stop highlighting chapters you forget. Boikawtha stays quiet when your reasoning is clear and interrupts aloud the second it slips.
                </p>

                <div className="flex flex-wrap items-center gap-4">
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
                  <a
                    href="#workflow"
                    className="inline-flex min-h-11 items-center text-sm font-semibold text-[#005bb5] hover:underline"
                  >
                    See the pipeline
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-8 sm:mt-11">
              <LandingWorkbench />
            </div>
          </div>
        </section>

        {/* Workflow: interactive radial mind map around the core coaching loop */}
        <section
          id="workflow"
          className="scroll-mt-24 border-t border-black/[0.07] bg-[#ffffff] px-5 py-20 sm:px-8 sm:py-24"
        >
          <div className="mx-auto max-w-[1220px] space-y-10">
            <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
              <h2 className="font-display text-[clamp(2.15rem,4.2vw,3.35rem)] leading-[1.06] tracking-[-0.025em] text-[#141413]">
                Four Sarvam models wired into one loop.
              </h2>
              <div className="flex flex-col items-start gap-3 lg:pb-1">
                <p className="max-w-[44ch] text-[15px] leading-relaxed text-[#52524c] sm:text-base">
                  Click any node in the mind map to inspect what it receives, its guardrail, and where it passes control next.
                </p>
                <Link
                  href="/dashboard?view=studio"
                  className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#005bb5] hover:underline"
                >
                  <span>Start a live session</span>
                  <ArrowRightIcon size={14} />
                </Link>
              </div>
            </div>

            <ModelLoopMindMap />
          </div>
        </section>

        {/* Live Bulbul v4 Pro voice audition section */}
        <VoiceAuditionBand />

        {/* Interactive scoring guardrails inside crisp graphite stage */}
        <section id="rules" className="scroll-mt-24 bg-[#ffffff] px-3.5 py-20 sm:px-8 sm:py-24">
          <div className="lp-stage mx-auto w-full max-w-[1220px] px-3 py-8 sm:px-8 sm:py-12 lg:px-10">
            <div className="mx-auto mb-7 max-w-2xl text-center">
              <h2 className="font-display text-[clamp(1.95rem,3.8vw,2.95rem)] leading-[1.08] tracking-[-0.024em] text-white">
                Strict enough to catch drift. Calm enough to let you think.
              </h2>
              <p className="mx-auto mt-3 max-w-[54ch] text-sm leading-relaxed text-[#d4d4d8]">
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
          className="scroll-mt-24 border-t border-black/[0.07] bg-[#f7f6f2] px-5 py-20 sm:px-8 sm:py-24"
        >
          <div className="mx-auto max-w-[1220px]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-[clamp(2.15rem,4.1vw,3.2rem)] leading-[1.06] tracking-[-0.025em] text-[#141413]">
                  Pick a chapter, or save your own notes.
                </h2>
                <p className="mt-3 max-w-[54ch] text-[15px] text-[#52524c] sm:text-base">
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
                        <p className="text-[18px] font-semibold text-[#141413] group-hover:text-[#005bb5]">
                          {chapter.book}
                        </p>
                        <p className="mt-0.5 text-sm text-[#52524c]">
                          {chapter.author}, {chapter.chapter}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#f1efe9] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#52524c]">
                        {chapter.minutes} min
                      </span>
                    </div>
                    <p className="border-t border-black/[0.06] pt-3 text-xs text-[#61615a]">
                      Keyterms: {chapter.keyIdeas.join(", ")}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Quiet typographic closing CTA (zero cloned 3D artwork) */}
        <section className="border-t border-black/[0.07] bg-[#ffffff] px-5 py-20 text-center sm:px-8 sm:py-24">
          <div className="mx-auto max-w-2xl">
            <h2 className="font-display text-[clamp(2.25rem,4.6vw,3.65rem)] leading-[1.05] tracking-[-0.028em] text-[#141413]">
              Close the book. Test what actually stuck.
            </h2>
            <p className="mx-auto mt-4 max-w-[46ch] text-base text-[#52524c]">
              Open the obsidian coaching studio to run a voice session or practice in Type mode right away.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="lp-cta-primary inline-flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold"
              >
                <span>Open studio</span>
                <ArrowRightIcon size={15} />
              </Link>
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
