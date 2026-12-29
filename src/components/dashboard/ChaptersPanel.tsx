"use client";
/**
 * [INPUT]: depends on Chapter from @/lib/books; CustomChapter, SessionRecord from @/lib/storage; Icons
 * [OUTPUT]: exports ChaptersPanel as a flat hairline-ruled index with underline scope tabs and search
 * [POS]: Chapters view inside /dashboard (DashboardShell view="chapters")
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useMemo, useState } from "react";
import type { Chapter } from "@/lib/books";
import type { CustomChapter, SessionRecord } from "@/lib/storage";
import { ArrowRightIcon, NoteIcon, PlusIcon, SearchIcon } from "@/components/Icons";

type ChaptersPanelProps = {
  preloaded: Chapter[];
  customChapters: CustomChapter[];
  sessions: SessionRecord[];
  activeChapterId: string;
  onPractice: (id: string) => void;
  onAddNotes: () => void;
  onEditCustom: (chapter: CustomChapter) => void;
};

type ScopeFilter = "all" | "books" | "notes";

export function ChaptersPanel({
  preloaded,
  customChapters,
  sessions,
  activeChapterId,
  onPractice,
  onAddNotes,
  onEditCustom,
}: ChaptersPanelProps) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<ScopeFilter>("all");

  const latestByChapter = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      if (!map.has(s.chapterId)) map.set(s.chapterId, s.score);
    }
    return map;
  }, [sessions]);

  const combined = useMemo<Array<Chapter & { customObj?: CustomChapter }>>(() => {
    const q = query.trim().toLowerCase();
    const list: Array<Chapter & { customObj?: CustomChapter }> = [
      ...(scope !== "notes" ? preloaded : []),
      ...(scope !== "books" ? customChapters.map((c) => ({ ...c, customObj: c })) : []),
    ];
    if (!q) return list;
    return list.filter(
      (c) =>
        c.book.toLowerCase().includes(q) ||
        c.chapter.toLowerCase().includes(q) ||
        c.author.toLowerCase().includes(q) ||
        c.keyIdeas.some((k) => k.toLowerCase().includes(q)),
    );
  }, [preloaded, customChapters, query, scope]);

  return (
    <div className="studio-paper scroll-pane flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[32px] leading-tight" style={{ color: "var(--color-text)" }}>
              Chapters
            </h1>
            <p className="mt-1 text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
              Select a chapter to explain aloud, or save your own reference notes.
            </p>
          </div>
          <button type="button" onClick={onAddNotes} className="btn-primary min-h-10 px-4 text-[13px]">
            <PlusIcon size={14} />
            <span>Add notes</span>
          </button>
        </div>

        {/* Underline scope tabs + search */}
        <div
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderBottom: "1px solid var(--color-border)" }}
        >
          <div role="tablist" aria-label="Chapter source" className="flex items-center gap-5">
            {([
              { id: "all", label: "All", count: preloaded.length + customChapters.length },
              { id: "books", label: "Books", count: preloaded.length },
              { id: "notes", label: "Notes", count: customChapters.length },
            ] as const).map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setScope(tab.id)}
                  className="relative pb-3 text-[13px] font-medium tabular-nums whitespace-nowrap"
                  style={{ color: active ? "var(--color-text)" : "var(--color-text-secondary)" }}
                >
                  {tab.label} ({tab.count})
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

          <div className="relative pb-2.5 sm:w-64">
            <SearchIcon
              size={14}
              className="pointer-events-none absolute left-3 top-[13px] opacity-60"
            />
            <label htmlFor="chapters-search" className="sr-only">
              Search chapters
            </label>
            <input
              id="chapters-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter books or terms"
              className="h-9 w-full rounded-[7px] pl-8 pr-3 text-[13px]"
              style={{
                backgroundColor: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                color: "var(--color-text)",
              }}
            />
          </div>
        </div>

        {/* Hairline-ruled index (zero card-inside-card) */}
        {combined.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-[15px] font-medium" style={{ color: "var(--color-text)" }}>
              {scope === "notes" && customChapters.length === 0
                ? "No custom notes saved yet."
                : "No chapters match your search."}
            </p>
            <button
              type="button"
              onClick={
                scope === "notes" && customChapters.length === 0
                  ? onAddNotes
                  : () => {
                      setQuery("");
                      setScope("all");
                    }
              }
              className="mt-3 text-[13px] font-semibold hover:underline"
              style={{ color: "var(--color-accent)" }}
            >
              {scope === "notes" && customChapters.length === 0
                ? "Add your first chapter note"
                : "Clear filters"}
            </button>
          </div>
        ) : (
          <ul style={{ borderBottom: "1px solid var(--color-border)" }}>
            {combined.map((c) => {
              const isActive = c.id === activeChapterId;
              const lastScore = latestByChapter.get(c.id);
              return (
                <li
                  key={c.id}
                  className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  style={{ borderTop: "1px solid var(--color-border)" }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-[15px] font-semibold" style={{ color: "var(--color-text)" }}>
                        {c.book}
                      </span>
                      <span className="text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
                        {c.author}
                      </span>
                      {lastScore !== undefined && (
                        <span
                          className="text-[12px] font-semibold tabular-nums"
                          style={{ color: lastScore >= 75 ? "var(--color-pass)" : "var(--color-fail)" }}
                        >
                          Last {lastScore}/100
                        </span>
                      )}
                    </div>
                    <p className="text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
                      {c.chapter}
                    </p>
                    <p className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                      Keyterms: {c.keyIdeas.join(", ")}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {c.customObj && (
                      <button
                        type="button"
                        onClick={() => onEditCustom(c.customObj!)}
                        className="btn-ghost min-h-9 px-2.5 text-[12px]"
                      >
                        <NoteIcon size={14} />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onPractice(c.id)}
                      className={
                        isActive ? "btn-primary min-h-9 px-3.5 text-[13px]" : "btn-secondary min-h-9 px-3.5 text-[13px]"
                      }
                    >
                      <span>{isActive ? "Active" : "Practice"}</span>
                      <ArrowRightIcon size={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
