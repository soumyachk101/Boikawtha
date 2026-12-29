"use client";
/**
 * [INPUT]: depends on next/link, react hooks, and Icons
 * [OUTPUT]: exports LandingFooter in brand slate indigo (#3B4888) with all navigation columns, back-to-top ring, and debossed BOIKAWTHA wordmark
 * [POS]: terminal footer on src/app/page.tsx
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowRightIcon, ArrowUpIcon, BoikawthaMark } from "@/components/Icons";
import { MagneticButton } from "@/components/landing/MagneticButton";

const RING_R = 18;
const RING_C = 2 * Math.PI * RING_R;

export function LandingFooter() {
  const progressCircleRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const circle = progressCircleRef.current;
    if (!circle) return;
    let raf = 0;
    const paint = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / max));
      circle.style.strokeDashoffset = String(RING_C * (1 - pct));
    };
    const onScroll = () => {
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          raf = 0;
          paint();
        });
      }
    };
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <footer className="bg-[#3B4888] text-[#F8F5ED]">
      <div className="mx-auto w-full max-w-[1260px] px-5 pt-16 pb-8 sm:px-8 sm:pb-10">
        <div className="grid gap-12 border-b border-white/12 pb-14 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-16">
          <div className="flex flex-col gap-4">
            <Link href="/" className="flex w-fit items-center gap-2.5 text-white">
              <BoikawthaMark size={30} />
              <span className="font-display text-[1.6rem] font-medium tracking-[-0.02em] text-white">
                Boikawtha
              </span>
            </Link>
            <p className="max-w-[34ch] text-sm leading-relaxed text-[#CCD6F1]">
              Boi (book) + Kawtha (words). Voice-first explain-it-back coaching built on Saaras v4, Sarvam Prism, Sarvam-105B Conversations, and Sarvam&apos;s new TTS model.
            </p>
            <div className="pt-1">
              <MagneticButton>
                <Link
                  href="/dashboard"
                  className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F8F5ED] px-5 text-sm font-semibold text-[#3B4888] hover:bg-[#CCD6F1]"
                >
                  <span>Open studio</span>
                  <ArrowRightIcon size={14} />
                </Link>
              </MagneticButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <nav aria-label="Footer overview" className="flex flex-col gap-3">
              <h2 className="font-sans text-xs font-semibold text-[#CCD6F1]">Overview</h2>
              <ul className="flex flex-col gap-2.5 text-sm text-[#F8F5ED]">
                <li><a href="#main-content" className="hover:text-white">Overview</a></li>
                <li><a href="#workflow" className="hover:text-white">How it works</a></li>
                <li><a href="#voices" className="hover:text-white">Voice personas</a></li>
                <li><a href="#rules" className="hover:text-white">Scoring gates</a></li>
              </ul>
            </nav>

            <nav aria-label="Footer studio" className="flex flex-col gap-3">
              <h2 className="font-sans text-xs font-semibold text-[#CCD6F1]">Studio</h2>
              <ul className="flex flex-col gap-2.5 text-sm text-[#F8F5ED]">
                <li><Link href="/dashboard" className="hover:text-white">Live studio</Link></li>
                <li><Link href="/dashboard?view=chapters" className="hover:text-white">Chapters &amp; notes</Link></li>
                <li><Link href="/dashboard?view=voices" className="hover:text-white">Voice personas</Link></li>
                <li><Link href="/dashboard?view=history" className="hover:text-white">Session history</Link></li>
              </ul>
            </nav>

            <nav aria-label="Footer models" className="flex flex-col gap-3">
              <h2 className="font-sans text-xs font-semibold text-[#CCD6F1]">Sarvam docs</h2>
              <ul className="flex flex-col gap-2.5 text-sm text-[#F8F5ED]">
                <li><a href="https://docs.sarvam.ai/api/api-guides-tutorials/models/saaras" target="_blank" rel="noopener noreferrer" className="hover:text-white">Saaras v4</a></li>
                <li><a href="https://docs.sarvam.ai/api/token-factory/models/sarvam-prism" target="_blank" rel="noopener noreferrer" className="hover:text-white">Sarvam Prism</a></li>
                <li><a href="https://docs.sarvam.ai/api/token-factory/models/sarvam-105b" target="_blank" rel="noopener noreferrer" className="hover:text-white">Sarvam-105B</a></li>
                <li><a href="https://docs.sarvam.ai/" target="_blank" rel="noopener noreferrer" className="hover:text-white">Sarvam TTS</a></li>
              </ul>
            </nav>
          </div>
        </div>

        {/* Bottom row: quiet scroll-progress back-to-top + oversized debossed wordmark */}
        <div className="flex items-center justify-end pt-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Scroll back to top"
            className="pressable relative inline-flex size-10 items-center justify-center rounded-full bg-white/8 text-white ring-1 ring-white/15 hover:bg-white/14"
          >
            <svg
              width={40}
              height={40}
              viewBox="0 0 40 40"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -rotate-90"
            >
              <circle cx="20" cy="20" r={RING_R} fill="none" stroke="rgb(255 255 255 / 0.16)" strokeWidth="2" />
              <circle
                ref={progressCircleRef}
                cx="20"
                cy="20"
                r={RING_R}
                fill="none"
                stroke="#CCD6F1"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={RING_C}
              />
            </svg>
            <ArrowUpIcon size={15} />
          </button>
        </div>

        <div className="mt-2 w-full overflow-hidden text-center select-none sm:mt-4" aria-hidden="true">
          <p
            className="font-display whitespace-nowrap text-[clamp(3.1rem,13.6vw,12.2rem)] leading-[0.86] font-normal tracking-[0.04em] uppercase"
            style={{
              color: "#333f78",
              textShadow:
                "0 1.5px 0 rgb(204 214 241 / 0.24), 0 -1px 1px rgb(16 22 48 / 0.52)",
              WebkitTextStroke: "0.75px rgb(204 214 241 / 0.08)",
            }}
          >
            BOIKAWTHA
          </p>
        </div>
      </div>
    </footer>
  );
}
