/**
 * [INPUT]: depends on Chapter and PersonaId from @/lib/books; browser localStorage (guarded for SSR)
 * [OUTPUT]: exports CustomChapter, SessionRecord, loadCustomChapters, saveCustomChapter, deleteCustomChapter, loadSessions, saveSession, deleteSession, and formatRelativeTime
 * [POS]: client-side persistence module in src/lib powering real Dashboard History and custom chapter notes without fabricated data
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import type { Chapter, PersonaId } from "@/lib/books";

export type CustomChapter = Chapter & {
  custom: true;
  createdAt: number;
};

export type StoredScoreEntry = {
  at: number;
  clarity: number;
  accuracy: number;
  completeness: number;
  interrupted: boolean;
  reason: string;
};

export type SessionRecord = {
  id: string;
  chapterId: string;
  book: string;
  chapter: string;
  personaId: PersonaId;
  personaName: string;
  ttsModel: "bulbul:v4-pro" | "bulbul:v4-flash";
  mode: "voice" | "text";
  score: number;
  summary: string;
  gaps: string[];
  transcript: string;
  checks: StoredScoreEntry[];
  createdAt: number;
};

const CUSTOM_CHAPTERS_KEY = "boikawtha-custom-chapters-v1";
const SESSIONS_KEY = "boikawtha-sessions-v1";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode errors cleanly.
  }
}

export function loadCustomChapters(): CustomChapter[] {
  const list = readJson<CustomChapter[]>(CUSTOM_CHAPTERS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveCustomChapter(chapter: CustomChapter): CustomChapter[] {
  const existing = loadCustomChapters().filter((c) => c.id !== chapter.id);
  const next = [chapter, ...existing];
  writeJson(CUSTOM_CHAPTERS_KEY, next);
  return next;
}

export function deleteCustomChapter(id: string): CustomChapter[] {
  const next = loadCustomChapters().filter((c) => c.id !== id);
  writeJson(CUSTOM_CHAPTERS_KEY, next);
  return next;
}

export function loadSessions(): SessionRecord[] {
  const list = readJson<SessionRecord[]>(SESSIONS_KEY, []);
  return Array.isArray(list) ? list.sort((a, b) => b.createdAt - a.createdAt) : [];
}

export function saveSession(record: SessionRecord): SessionRecord[] {
  const existing = loadSessions().filter((s) => s.id !== record.id);
  const next = [record, ...existing].slice(0, 100);
  writeJson(SESSIONS_KEY, next);
  return next;
}

export function deleteSession(id: string): SessionRecord[] {
  const next = loadSessions().filter((s) => s.id !== id);
  writeJson(SESSIONS_KEY, next);
  return next;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
