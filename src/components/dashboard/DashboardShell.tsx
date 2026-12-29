"use client";
/**
 * [INPUT]: depends on next/link, react, and Icons
 * [OUTPUT]: exports DashboardShell, DashboardView, and DashboardCounts
 * [POS]: flat full-bleed hairline workspace shell for /dashboard with fixed left rail and mobile bottom bar
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import Link from "next/link";
import type { ReactNode } from "react";
import {
  BoikawthaMark,
  BookIcon,
  ChevronRightIcon,
  HistoryIcon,
  HomeIcon,
  MicIcon,
  PlusIcon,
  VolumeIcon,
} from "@/components/Icons";

export type DashboardView = "studio" | "chapters" | "voices" | "history";

export type DashboardCounts = {
  chapters: number;
  voices: number;
  sessions: number;
  avgScore: number | null;
};

type DashboardShellProps = {
  view: DashboardView;
  onViewChange: (view: DashboardView) => void;
  counts: DashboardCounts;
  breadcrumbDetail?: string;
  headerActions?: ReactNode;
  onAddNotes: () => void;
  children: ReactNode;
};

const NAV_ITEMS: ReadonlyArray<{
  id: DashboardView;
  label: string;
  icon: typeof MicIcon;
}> = [
  { id: "studio", label: "Studio", icon: MicIcon },
  { id: "chapters", label: "Chapters", icon: BookIcon },
  { id: "voices", label: "Voices", icon: VolumeIcon },
  { id: "history", label: "History", icon: HistoryIcon },
];

export function DashboardShell({
  view,
  onViewChange,
  counts,
  breadcrumbDetail,
  headerActions,
  onAddNotes,
  children,
}: DashboardShellProps) {
  const getCount = (id: DashboardView): string | null => {
    if (id === "chapters") return String(counts.chapters);
    if (id === "voices") return String(counts.voices);
    if (id === "history") return String(counts.sessions);
    return null;
  };

  return (
    <div
      className="flex h-dvh w-full overflow-hidden"
      style={{ backgroundColor: "var(--color-canvas)", color: "var(--color-text)" }}
    >
      {/* Seamless fixed left rail (zero outer padding card-inside-card gimmick) */}
      <aside
        aria-label="Dashboard navigation"
        className="hidden h-dvh w-[236px] shrink-0 flex-col lg:flex"
        style={{
          backgroundColor: "var(--color-rail)",
          borderRight: "1px solid var(--color-border)",
        }}
      >
        <div
          className="flex h-[56px] shrink-0 items-center justify-between px-4"
          style={{ borderBottom: "1px solid var(--color-border)" }}
        >
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-[14px] font-semibold tracking-tight whitespace-nowrap"
            style={{ color: "var(--color-text)" }}
          >
            <BoikawthaMark size={22} />
            <span>Boikawtha</span>
          </Link>
          <button
            type="button"
            onClick={onAddNotes}
            aria-label="Add custom chapter notes"
            title="Add chapter notes"
            className="btn-ghost size-8 p-0"
          >
            <PlusIcon size={15} />
          </button>
        </div>

        <nav aria-label="Workspace views" className="scroll-pane flex-1 p-3">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              const count = getCount(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onViewChange(item.id)}
                    aria-current={active ? "page" : undefined}
                    className="pressable relative flex min-h-10 w-full items-center justify-between rounded-full px-3.5 text-[13px] whitespace-nowrap"
                    style={{
                      backgroundColor: active ? "var(--color-surface-active)" : "transparent",
                      color: active ? "var(--color-text)" : "var(--color-text-secondary)",
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon size={15} />
                      <span>{item.label}</span>
                    </span>
                    {count !== null && (
                      <span
                        className="text-[12px] tabular-nums"
                        style={{ color: active ? "var(--color-text)" : "var(--color-text-tertiary)" }}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Quiet hairline status readout (zero fake metrics, zero glow, zero duplicate button) */}
        <div
          className="shrink-0 space-y-2 px-4 py-3.5 text-[12px]"
          style={{ borderTop: "1px solid var(--color-border)" }}
        >
          <div className="flex items-center justify-between gap-2 tabular-nums">
            <span style={{ color: "var(--color-text-tertiary)" }}>Saved sessions</span>
            <span style={{ color: "var(--color-text)" }}>{counts.sessions}</span>
          </div>
          {counts.avgScore !== null && (
            <div className="flex items-center justify-between gap-2 tabular-nums">
              <span style={{ color: "var(--color-text-tertiary)" }}>Mean score</span>
              <span style={{ color: "var(--color-text)" }}>{counts.avgScore}/100</span>
            </div>
          )}
          <Link
            href="/"
            className="mt-1 flex min-h-9 items-center gap-2 rounded-full px-2 pt-1 text-[12px] font-medium hover:opacity-100"
            style={{ color: "var(--color-text-secondary)" }}
          >
            <HomeIcon size={14} />
            <span>Back to landing</span>
          </Link>
        </div>
      </aside>

      {/* Main pane: top bar + independent scrolling canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {view === "studio" ? (
          <header className="flex min-h-[56px] shrink-0 items-stretch lg:grid lg:grid-cols-[minmax(0,1fr)_316px]">
            <div
              className="studio-paper flex min-w-0 flex-1 items-center gap-2 px-4 py-2 sm:px-9"
              style={{ borderBottom: "1px solid var(--color-border)" }}
            >
              <Link
                href="/"
                aria-label="Boikawtha landing page"
                className="inline-flex size-9 shrink-0 items-center justify-center lg:hidden"
              >
                <BoikawthaMark size={22} />
              </Link>
              <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="font-semibold" style={{ color: "var(--color-text)" }}>
                  {NAV_ITEMS.find((i) => i.id === view)?.label}
                </span>
                {breadcrumbDetail && (
                  <>
                    <ChevronRightIcon size={13} className="shrink-0 opacity-60" />
                    <span className="truncate" style={{ color: "var(--color-text-secondary)" }}>
                      {breadcrumbDetail}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div
              className="flex shrink-0 items-center justify-center gap-2 px-4 py-2 sm:px-5 lg:border-l lg:border-[var(--color-border)]"
              style={{
                backgroundColor: "var(--color-rail)",
                borderBottom: "1px solid var(--color-border)",
              }}
            >
              {headerActions}
              <button
                type="button"
                onClick={onAddNotes}
                className="btn-secondary min-h-9 px-3.5 text-[13px] lg:w-full"
              >
                <PlusIcon size={14} />
                <span>Add Notes</span>
              </button>
            </div>
          </header>
        ) : (
          <header
            className="studio-paper flex min-h-[56px] shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6"
            style={{
              backgroundColor: "var(--color-canvas)",
              borderBottom: "1px solid var(--color-border)",
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href="/"
                aria-label="Boikawtha landing page"
                className="inline-flex size-9 shrink-0 items-center justify-center lg:hidden"
              >
                <BoikawthaMark size={22} />
              </Link>
              <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
                <span className="font-semibold" style={{ color: "var(--color-text)" }}>
                  {NAV_ITEMS.find((i) => i.id === view)?.label}
                </span>
                {breadcrumbDetail && (
                  <>
                    <ChevronRightIcon size={13} className="shrink-0 opacity-50" />
                    <span className="truncate" style={{ color: "var(--color-text-secondary)" }}>
                      {breadcrumbDetail}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {headerActions}
              <button
                type="button"
                onClick={onAddNotes}
                className="btn-secondary min-h-8 px-3 text-[12px]"
              >
                <PlusIcon size={13} />
                <span>Notes</span>
              </button>
            </div>
          </header>
        )}

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden pb-[60px] lg:pb-0">
          {children}
        </div>
      </div>

      {/* Mobile bottom tab bar (4 clear destinations, >= 48px touch height) */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 px-2 pt-1 lg:hidden"
        style={{
          backgroundColor: "var(--color-rail)",
          borderTop: "1px solid var(--color-border)",
          paddingBottom: "max(0.35rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewChange(item.id)}
                aria-current={active ? "page" : undefined}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-full text-[12px] font-medium whitespace-nowrap"
                style={{
                  backgroundColor: active ? "var(--color-surface-active)" : "transparent",
                  color: active ? "var(--color-text)" : "var(--color-text-secondary)",
                }}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
