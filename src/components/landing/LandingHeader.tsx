"use client";
/**
 * [INPUT]: depends on next/link, react hooks, motion/react spring pill, and Icons
 * [OUTPUT]: exports LandingHeader floating capsule navbar with scroll-progress bar and mobile menu dialog
 * [POS]: persistent top navigation on src/app/page.tsx inspired by Summovia's airy-to-frosted capsule rhythm
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { MagneticButton } from "@/components/landing/MagneticButton";
import {
  ArrowRightIcon,
  BoikawthaMark,
  CloseIcon,
  MenuIcon,
} from "@/components/Icons";

const SECTION_LINKS = [
  { id: "workflow", href: "#workflow", label: "Workflow" },
  { id: "voices", href: "#voices", label: "Voices" },
  { id: "rules", href: "#rules", label: "Rules" },
  { id: "chapters", href: "#chapters", label: "Chapters" },
] as const;

export function LandingHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>("workflow");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const reduce = useReducedMotion();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let rafId = 0;
    const updateScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));
    };
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateScroll();
      });
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const els = SECTION_LINKS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!els.length || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-22% 0px -52% 0px", threshold: [0.05, 0.25, 0.5] },
    );
    for (const el of els) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pillTargetId = hoveredId ?? (scrolled ? activeId : null);

  function openMenu() {
    dialogRef.current?.showModal();
    setMenuOpen(true);
  }

  function closeMenu() {
    dialogRef.current?.close();
    setMenuOpen(false);
  }

  return (
    <>
      <header className="pointer-events-none sticky top-0 z-40 px-3 pt-2.5 sm:px-5 sm:pt-3">
        <div
          className={`pointer-events-auto relative mx-auto flex w-full items-center justify-between gap-2 transition-[max-width,height,padding,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled
              ? "h-[56px] max-w-[960px] rounded-full border border-black/[0.09] bg-white/88 px-2.5 shadow-[0_18px_44px_-22px_rgb(10_10_12_/_0.22),inset_0_1px_0_rgb(255_255_255_/_0.9)] backdrop-blur-2xl sm:px-3"
              : "h-[58px] max-w-[1060px] rounded-full border border-[#3B4888]/10 bg-[#F8F5ED]/88 px-2.5 backdrop-blur-md sm:px-3"
          }`}
        >
          <Link
            href="/"
            aria-label="Boikawtha home"
            className="pressable group flex shrink-0 items-center gap-2 rounded-full py-1 ps-1 pe-2 text-[#3B4888] whitespace-nowrap sm:gap-2.5"
          >
            <BoikawthaMark size={28} className="transition-transform duration-200 group-hover:scale-105" />
            <span className="font-display inline-flex items-baseline text-[1.28rem] font-medium tracking-[-0.02em] text-[#3B4888] sm:text-[1.42rem]">
              <span>Boikawtha</span>
            </span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden md:flex md:items-center"
            onPointerLeave={() => setHoveredId(null)}
          >
            <div className="relative isolate flex items-center gap-0.5 rounded-full bg-black/[0.035] p-1 ring-1 ring-black/[0.04]">
              {SECTION_LINKS.map((link) => {
                const isActive = scrolled && activeId === link.id;
                const isPillHere = pillTargetId === link.id;
                return (
                  <a
                    key={link.id}
                    href={link.href}
                    aria-current={isActive ? "location" : undefined}
                    onPointerEnter={() => setHoveredId(link.id)}
                    onFocus={() => setHoveredId(link.id)}
                    onBlur={() => setHoveredId(null)}
                    className={`relative inline-flex h-8 items-center rounded-full px-3 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors duration-150 ${
                      isPillHere || isActive
                        ? "text-[#3B4888]"
                        : "text-[#505B8F] hover:text-[#3B4888]"
                    }`}
                  >
                    {isPillHere && (
                      <motion.span
                        layoutId="bw-nav-pill"
                        transition={
                          reduce ? { duration: 0 } : { type: "spring", duration: 0.34, bounce: 0.14 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 z-0 rounded-full bg-white shadow-[0_2px_8px_rgb(10_10_12_/_0.08),0_0_0_1px_rgb(10_10_12_/_0.06)]"
                      />
                    )}
                    <span className="relative z-10">{link.label}</span>
                  </a>
                );
              })}
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <MagneticButton>
              <Link
                href="/dashboard"
                className="lp-cta-primary group inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap sm:h-10 sm:px-4.5 sm:text-[0.8125rem]"
              >
                <span>Open studio</span>
                <ArrowRightIcon
                  size={14}
                  className="motion-safe:transition-transform motion-safe:duration-150 group-hover:translate-x-0.5"
                />
              </Link>
            </MagneticButton>
            <button
              type="button"
              onClick={openMenu}
              aria-controls="bw-mobile-menu"
              aria-expanded={menuOpen}
              aria-label="Open menu"
              className="pressable inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[#3B4888]/18 bg-[#fcfaf5] text-[#3B4888] hover:bg-[#CCD6F1]/50 md:hidden"
            >
              <MenuIcon size={17} />
            </button>
          </div>

          {/* 2px viewport scroll progress bar tucked cleanly inside the bottom capsule rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-14 bottom-[1px] left-14 h-[2px] overflow-hidden rounded-full"
          >
            <div
              className="h-full w-full origin-left bg-[#3B4888] transition-opacity duration-200"
              style={{
                transform: `scaleX(${scrollProgress})`,
                opacity: scrolled ? 1 : 0,
              }}
            />
          </div>
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id="bw-mobile-menu"
        aria-label="Site navigation"
        onClose={() => setMenuOpen(false)}
        onCancel={() => setMenuOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeMenu();
        }}
        className="pointer-events-auto m-0 ms-auto h-svh max-h-none w-80 max-w-[85dvw] border-s border-[#3B4888]/14 bg-[#F8F5ED] p-0 text-[#3B4888] shadow-2xl"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-black/[0.08] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <BoikawthaMark size={26} />
              <span className="font-display text-[1.3rem] font-medium tracking-[-0.02em] text-[#3B4888]">
                Boikawtha
              </span>
            </div>
            <button
              type="button"
              onClick={closeMenu}
              autoFocus
              aria-label="Close menu"
              className="pressable inline-flex size-11 items-center justify-center rounded-full border border-[#3B4888]/18 bg-[#fcfaf5] text-[#3B4888] hover:bg-[#CCD6F1]/50"
            >
              <CloseIcon size={17} />
            </button>
          </div>

          <nav aria-label="Mobile" className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-4">
            {SECTION_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                onClick={closeMenu}
                className={`pressable flex min-h-11 items-center rounded-full px-4 text-sm font-medium ${
                  activeId === link.id
                    ? "bg-[#CCD6F1] font-semibold text-[#3B4888]"
                    : "text-[#505B8F] hover:bg-[#CCD6F1]/40 hover:text-[#3B4888]"
                }`}
              >
                {link.label}
              </a>
            ))}
            <div className="mt-4 border-t border-black/[0.08] pt-4">
              <MagneticButton className="w-full">
                <Link
                  href="/dashboard"
                  onClick={closeMenu}
                  className="lp-cta-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold"
                >
                  <span>Open studio</span>
                  <ArrowRightIcon size={15} />
                </Link>
              </MagneticButton>
            </div>
          </nav>
        </div>
      </dialog>
    </>
  );
}
