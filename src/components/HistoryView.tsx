"use client";
/**
 * [INPUT]: depends on formatRelativeTime, SessionRecord from @/lib/storage; CloseIcon, SearchIcon, TrashIcon from @/components/Icons
 * [OUTPUT]: exports HistoryView flat hairline session table with mobile stacked rows, combinable filters, empty state, and review dialog
 * [POS]: History view inside /dashboard (DashboardShell view="history")
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { formatRelativeTime, type SessionRecord } from "@/lib/storage";
import { CloseIcon, SearchIcon, TrashIcon } from "@/components/Icons";
import { MagneticButton } from "@/components/landing/MagneticButton";

type HistoryViewProps = {
  sessions: SessionRecord[];
  onDelete: (id: string) => void;
  onStartStudio: () => void;
};

type ScoreFilter = "all" | "strong" | "review";

export function HistoryView({ sessions, onDelete, onStartStudio }: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [scoreFilter, setScoreFilter] = useState<ScoreFilter>("all");
  const [bookFilter, setBookFilter] = useState("all");
  const [bookMenuOpen, setBookMenuOpen] = useState(false);
  const [selected, setSelected] = useState<SessionRecord | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const bookMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!bookMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (bookMenuRef.current && !bookMenuRef.current.contains(e.target as Node)) {
        setBookMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBookMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bookMenuOpen]);

  const books = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sessions) {
      counts.set(s.book, (counts.get(s.book) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [sessions]);

  const byBookAndQuery = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (bookFilter !== "all" && s.book !== bookFilter) return false;
      if (!q) return true;
      return (
        s.book.toLowerCase().includes(q) ||
        s.chapter.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.transcript.toLowerCase().includes(q)
      );
    });
  }, [sessions, bookFilter, query]);

  const strongCount = byBookAndQuery.filter((s) => s.score >= 75).length;
  const reviewCount = byBookAndQuery.filter((s) => s.score < 75).length;

  const filtered = useMemo(() => {
    if (scoreFilter === "strong") return byBookAndQuery.filter((s) => s.score >= 75);
    if (scoreFilter === "review") return byBookAndQuery.filter((s) => s.score < 75);
    return byBookAndQuery;
  }, [byBookAndQuery, scoreFilter]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) dialog.showModal();
    if (!selected && dialog.open) dialog.close();
  }, [selected]);

  return (
    <div className="studio-paper scroll-pane flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="font-display text-[32px] leading-tight" style={{ color: "var(--color-text)" }}>
            History
          </h1>
          <p className="mt-1 text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
            {sessions.length === 0
              ? "Finished coaching sessions are saved locally in this browser."
              : `${sessions.length} finished ${sessions.length === 1 ? "session" : "sessions"} saved locally.`}
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="py-16 text-center" style={{ borderTop: "1px solid var(--color-border)" }}>
            <p className="text-[16px] font-semibold" style={{ color: "var(--color-text)" }}>
              No finished sessions yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
              Complete a chapter explanation in Studio to record your Feynman score, live checks, and missed concepts.
            </p>
            <MagneticButton className="mt-6">
              <button type="button" onClick={onStartStudio} className="btn-primary min-h-10 px-5 text-[13px]">
                Open Studio
              </button>
            </MagneticButton>
          </div>
        ) : (
          <>
            <div
              className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
              style={{ borderBottom: "1px solid var(--color-border)" }}
            >
              <div role="tablist" aria-label="Filter by score" className="flex items-center gap-5">
                {([
                  { id: "all", label: "All", count: byBookAndQuery.length },
                  { id: "strong", label: "75+", count: strongCount },
                  { id: "review", label: "Needs review", count: reviewCount },
                ] as const).map((tab) => {
                  const active = scoreFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setScoreFilter(tab.id)}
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

              <div className="flex flex-wrap items-center gap-2 pb-2.5">
                <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                  <SearchIcon
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 opacity-60"
                  />
                  <label htmlFor="history-search" className="sr-only">
                    Search sessions
                  </label>
                  <input
                    id="history-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search transcript"
                    className="h-9 w-full rounded-[7px] pl-8 pr-3 text-[13px]"
                    style={{
                      backgroundColor: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                      color: "var(--color-text)",
                    }}
                  />
                </div>
                <div ref={bookMenuRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={bookMenuOpen}
                    aria-label="Filter by book"
                    onClick={() => setBookMenuOpen((open) => !open)}
                    className="btn-secondary !flex h-9 items-center gap-2 px-3 text-[13px] font-normal"
                  >
                    <span className="truncate max-w-[160px]">
                      {bookFilter === "all"
                        ? `All books (${sessions.length})`
                        : `${bookFilter} (${books.find(([name]) => name === bookFilter)?.[1] ?? 0})`}
                    </span>
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="shrink-0 opacity-70"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  {bookMenuOpen && (
                    <ul
                      role="listbox"
                      aria-label="Books"
                      className="absolute right-0 z-30 mt-1.5 min-w-[200px] overflow-hidden rounded-[8px] py-1"
                      style={{
                        backgroundColor: "var(--color-rail)",
                        border: "1px solid var(--color-border-strong)",
                      }}
                    >
                      <li role="option" aria-selected={bookFilter === "all"}>
                        <button
                          type="button"
                          onClick={() => {
                            setBookFilter("all");
                            setBookMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-[var(--color-surface-hover)]"
                          style={{
                            color: bookFilter === "all" ? "var(--color-text)" : "var(--color-text-secondary)",
                            fontWeight: bookFilter === "all" ? 600 : 400,
                          }}
                        >
                          <span>All books</span>
                          <span className="tabular-nums text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                            {sessions.length}
                          </span>
                        </button>
                      </li>
                      {books.map(([bookName, count]) => {
                        const active = bookFilter === bookName;
                        return (
                          <li key={bookName} role="option" aria-selected={active}>
                            <button
                              type="button"
                              onClick={() => {
                                setBookFilter(bookName);
                                setBookMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] hover:bg-[var(--color-surface-hover)]"
                              style={{
                                color: active ? "var(--color-text)" : "var(--color-text-secondary)",
                                fontWeight: active ? 600 : 400,
                              }}
                            >
                              <span className="truncate">{bookName}</span>
                              <span className="tabular-nums text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                                {count}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="py-14 text-center">
                <p className="text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
                  No sessions match your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setBookFilter("all");
                    setScoreFilter("all");
                  }}
                  className="mt-2 text-[13px] font-semibold hover:underline"
                  style={{ color: "var(--color-accent)" }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                {/* Mobile stacked rows: actions always visible */}
                <ul className="md:hidden" style={{ borderBottom: "1px solid var(--color-border)" }}>
                  {filtered.map((s, idx) => {
                    const interrupted = s.checks.filter((c) => c.interrupted).length;
                    return (
                      <li
                        key={s.id}
                        className="space-y-2.5 py-4"
                        style={{ borderTop: idx > 0 ? "1px solid var(--color-border)" : "none" }}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold" style={{ color: "var(--color-text)" }}>
                              {s.book}
                            </p>
                            <p className="truncate text-[12px]" style={{ color: "var(--color-text-secondary)" }}>
                              {s.chapter}
                            </p>
                          </div>
                          <span
                            className="shrink-0 text-[13px] font-semibold tabular-nums"
                            style={{ color: s.score >= 75 ? "var(--color-pass)" : "var(--color-fail)" }}
                          >
                            {s.score}/100
                          </span>
                        </div>
                        <p className="text-[12px] tabular-nums" style={{ color: "var(--color-text-tertiary)" }}>
                          {s.personaName}, {s.checks.length} {s.checks.length === 1 ? "check" : "checks"} ({interrupted} interrupted), {formatRelativeTime(s.createdAt)}
                        </p>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => setSelected(s)} className="btn-secondary min-h-9 flex-1 text-[13px]">
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(s.id)}
                            aria-label={`Delete ${s.book} session`}
                            className="btn-ghost size-9 p-0"
                          >
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop flat semantic table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr
                        className="text-[12px]"
                        style={{
                          color: "var(--color-text-tertiary)",
                          borderBottom: "1px solid var(--color-border)",
                        }}
                      >
                        <th scope="col" className="py-3 pr-4 font-medium">Chapter</th>
                        <th scope="col" className="px-4 py-3 font-medium">Score</th>
                        <th scope="col" className="px-4 py-3 font-medium">Coach</th>
                        <th scope="col" className="px-4 py-3 font-medium">Checks</th>
                        <th scope="col" className="px-4 py-3 font-medium">Saved</th>
                        <th scope="col" className="py-3 pl-4 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((s) => {
                        const interrupted = s.checks.filter((c) => c.interrupted).length;
                        return (
                          <tr key={s.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
                            <td className="py-3.5 pr-4">
                              <p className="font-semibold" style={{ color: "var(--color-text)" }}>{s.book}</p>
                              <p className="text-[12px]" style={{ color: "var(--color-text-secondary)" }}>{s.chapter}</p>
                            </td>
                            <td className="px-4 py-3.5 tabular-nums font-semibold" style={{ color: s.score >= 75 ? "var(--color-pass)" : "var(--color-fail)" }}>
                              {s.score}
                            </td>
                            <td className="px-4 py-3.5" style={{ color: "var(--color-text)" }}>
                              <p>{s.personaName}</p>
                              <p className="text-[12px]" style={{ color: "var(--color-text-secondary)" }}>
                                {s.mode === "voice" ? "Voice" : "Type"}, {s.ttsModel === "bulbul:v4-pro" ? "Pro" : "Flash"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
                              {s.checks.length} ({interrupted} interrupted)
                            </td>
                            <td className="px-4 py-3.5 tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
                              {formatRelativeTime(s.createdAt)}
                            </td>
                            <td className="py-3.5 pl-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button type="button" onClick={() => setSelected(s)} className="btn-secondary min-h-8 px-3 text-[12px]">
                                  Review
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDelete(s.id)}
                                  aria-label={`Delete ${s.book} session`}
                                  className="btn-ghost size-8 p-0"
                                >
                                  <TrashIcon size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}

        <dialog
          ref={dialogRef}
          aria-labelledby="session-review-title"
          className="app-dialog"
          {...({ closedby: "any" } as Record<string, string>)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
          onClose={() => setSelected(null)}
        >
          {selected && (
            <>
              <div
                className="flex items-start justify-between gap-4 px-5 py-4"
                style={{ borderBottom: "1px solid var(--color-border)" }}
              >
                <div>
                  <h2 id="session-review-title" className="text-[16px] font-semibold" style={{ color: "var(--color-text)" }}>
                    {selected.book}: {selected.chapter}
                  </h2>
                  <p className="mt-0.5 text-[12px]" style={{ color: "var(--color-text-secondary)" }}>
                    {selected.personaName}, Feynman score {selected.score}/100
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close review"
                  autoFocus
                  className="btn-ghost size-9 p-0"
                >
                  <CloseIcon size={17} />
                </button>
              </div>
              <div className="scroll-pane space-y-5 p-5 text-[14px]">
                {selected.summary && (
                  <p className="leading-relaxed" style={{ color: "var(--color-text)" }}>{selected.summary}</p>
                )}
                <div>
                  <h3 className="text-[12px] font-semibold" style={{ color: "var(--color-text-tertiary)" }}>
                    Still fuzzy
                  </h3>
                  <ul className="mt-2">
                    {selected.gaps.map((g, i) => (
                      <li key={i} className="py-2" style={{ borderBottom: "1px solid var(--color-border)" }}>
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-[12px] font-semibold" style={{ color: "var(--color-text-tertiary)" }}>
                    Transcript
                  </h3>
                  <p
                    className="mt-2 rounded-[8px] p-4 leading-relaxed"
                    style={{ backgroundColor: "var(--color-surface)", color: "var(--color-text)" }}
                  >
                    {selected.transcript}
                  </p>
                </div>
              </div>
            </>
          )}
        </dialog>
      </div>
    </div>
  );
}
