"use client";
/**
 * [INPUT]: depends on chapters, personas, PersonaId from @/lib/books; startWavChunkRecorder from @/lib/wav; storage helpers; PERSONA_*_VOICES; DashboardShell, ChaptersPanel, VoicesPanel, HistoryView, NotesDialog, Icons
 * [OUTPUT]: exports DashboardClient implementing the flat open-canvas Studio (default) with hairline inspector rail plus Chapters, Voices, and History views
 * [POS]: main client controller for src/app/dashboard/page.tsx
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

import { useEffect, useRef, useState } from "react";
import { chapters, personas, type Chapter, type PersonaId } from "@/lib/books";
import { startWavChunkRecorder, type WavRecorderHandle } from "@/lib/wav";
import {
  deleteCustomChapter,
  deleteSession,
  loadCustomChapters,
  loadSessions,
  saveCustomChapter,
  saveSession,
  type CustomChapter,
  type SessionRecord,
} from "@/lib/storage";
import { PERSONA_FLASH_VOICES, PERSONA_PRO_VOICES } from "@/lib/tts";
import { DashboardShell, type DashboardView } from "@/components/dashboard/DashboardShell";
import { ChaptersPanel } from "@/components/dashboard/ChaptersPanel";
import { VoicesPanel } from "@/components/dashboard/VoicesPanel";
import { HistoryView } from "@/components/HistoryView";
import { NotesDialog } from "@/components/NotesDialog";
import {
  AlertIcon,
  KeyboardIcon,
  MicIcon,
  VolumeIcon,
} from "@/components/Icons";

type Scores = { clarity: number; accuracy: number; completeness: number };
type Turn = { at: number; scores: Scores; interrupted: boolean; reason: string };
type Phase = "pick" | "live" | "done";

const VALID_VIEWS = new Set<DashboardView>(["studio", "chapters", "voices", "history"]);

export function DashboardClient({
  initialChapterId,
  initialView,
}: {
  initialChapterId?: string;
  initialView?: string;
}) {
  const defaultView: DashboardView =
    initialView && VALID_VIEWS.has(initialView as DashboardView)
      ? (initialView as DashboardView)
      : "studio";

  const [view, setView] = useState<DashboardView>(defaultView);
  const [customChapters, setCustomChapters] = useState<CustomChapter[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [chapterId, setChapterId] = useState(
    chapters.some((c) => c.id === initialChapterId) ? initialChapterId! : chapters[0].id,
  );
  const [personaId, setPersonaId] = useState<PersonaId>("kid");
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [ttsTier, setTtsTier] = useState<"bulbul:v4-pro" | "bulbul:v4-flash">("bulbul:v4-pro");
  const [tierToggleTick, setTierToggleTick] = useState(0);
  const [modeToggleTick, setModeToggleTick] = useState(0);
  const [phase, setPhase] = useState<Phase>("pick");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [scores, setScores] = useState<Scores | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState("Press Start explaining to begin your session.");
  const [interruption, setInterruption] = useState("");
  const [spokenInterruption, setSpokenInterruption] = useState("");
  const [emotion, setEmotion] = useState("");
  const [passTick, setPassTick] = useState(0);
  const [listening, setListening] = useState(false);
  const [checkingUi, setCheckingUi] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [result, setResult] = useState<{ score: number; gaps: string[]; summary: string } | null>(null);
  const [error, setError] = useState("");
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<CustomChapter | null>(null);

  const wordsSinceCheck = useRef(0);
  const lastCheckAt = useRef(0);
  const cooldownUntil = useRef(0);
  const checking = useRef(false);
  const speaking = useRef(false);
  const transcriptRef = useRef("");
  const phaseRef = useRef<Phase>("pick");
  const modeRef = useRef<"voice" | "text">("voice");
  const ttsTierRef = useRef<"bulbul:v4-pro" | "bulbul:v4-flash">("bulbul:v4-pro");
  const keytermsRef = useRef<string[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const wavRef = useRef<WavRecorderHandle | null>(null);
  const sttQueueRef = useRef<Promise<void>>(Promise.resolve());
  const detectedLangRef = useRef<string>("unknown");
  const exchangeRef = useRef<Array<{ role: "coach" | "user"; text: string }>>([]);
  const finishingRef = useRef(false);
  const lastActivityAtRef = useRef(0);
  const consecutiveStuckRef = useRef(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsReaderRef = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(null);
  const ttsCancelledRef = useRef(false);

  useEffect(() => {
    const savedCustom = loadCustomChapters();
    const savedSessions = loadSessions();
    setCustomChapters(savedCustom);
    setSessions(savedSessions);
    if (
      initialChapterId &&
      !chapters.some((c) => c.id === initialChapterId) &&
      savedCustom.some((c) => c.id === initialChapterId)
    ) {
      setChapterId(initialChapterId);
    }
  }, [initialChapterId]);

  const allChapters: Chapter[] = [...chapters, ...customChapters];
  const chapter = allChapters.find((c) => c.id === chapterId) ?? chapters[0];
  const persona = personas.find((p) => p.id === personaId) ?? personas[0];
  const activeVoiceId =
    ttsTier === "bulbul:v4-pro"
      ? PERSONA_PRO_VOICES[persona.id]
      : PERSONA_FLASH_VOICES[persona.id];
  const keyterms = [chapter.book, chapter.author, ...chapter.keyIdeas].filter(Boolean);
  const avgScore =
    sessions.length > 0
      ? Math.round(sessions.reduce((sum, s) => sum + s.score, 0) / sessions.length)
      : null;

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    ttsTierRef.current = ttsTier;
  }, [ttsTier]);
  useEffect(() => {
    keytermsRef.current = keyterms;
  }, [chapter.id, chapter.book, chapter.author, chapter.keyIdeas]);
  useEffect(
    () => () => {
      stopMic();
      stopSpeaking();
    },
    [],
  );

  function appendWords(text: string) {
    const clean = text.trim();
    if (!clean) return;
    lastActivityAtRef.current = Date.now();
    consecutiveStuckRef.current = 0;
    const nextTranscript = transcriptRef.current ? `${transcriptRef.current} ${clean}` : clean;
    transcriptRef.current = nextTranscript;
    setTranscript(nextTranscript);
    if (exchangeRef.current.length > 0) {
      const last = exchangeRef.current[exchangeRef.current.length - 1];
      if (last.role === "user") {
        last.text = `${last.text} ${clean}`.slice(-400);
      } else {
        exchangeRef.current.push({ role: "user", text: clean.slice(0, 400) });
      }
      if (exchangeRef.current.length > 8) {
        exchangeRef.current = exchangeRef.current.slice(-8);
      }
    }
    wordsSinceCheck.current += clean.split(/\s+/).length;
    if (wordsSinceCheck.current >= 18) void runCheck();
  }

  async function runCheck(force = false) {
    const now = Date.now();
    if (checking.current || speaking.current || phaseRef.current !== "live") return;
    if (!force && now < cooldownUntil.current) return;
    if (!force && now - lastCheckAt.current < 2500) return;

    const text = transcriptRef.current.trim();
    const minWords = force ? 8 : 20;
    if (text.split(/\s+/).filter(Boolean).length < minWords) {
      if (force) setError("Say or type at least 8 words before running a check.");
      return;
    }

    checking.current = true;
    setCheckingUi(true);
    lastCheckAt.current = now;
    wordsSinceCheck.current = 0;

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: chapter.reference,
          transcript: text,
          personaPrompt: persona.prompt,
          personaId: persona.id,
          history: exchangeRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Scoring unavailable. Check SARVAM_API_KEY in .env.local.");
        return;
      }

      setError("");
      const s: Scores = {
        clarity: data.clarity,
        accuracy: data.accuracy,
        completeness: data.completeness,
      };
      setScores(s);
      const bad = s.clarity < 0.45 || s.accuracy < 0.40;
      setTurns((t) => [...t, { at: now, scores: s, interrupted: bad, reason: data.reason || "" }]);

      if (!bad) {
        setStatus(data.reason || "Clear and accurate so far. Keep going.");
        setPassTick((p) => p + 1);
        return;
      }

      const cleanLine = data.interruption || "Hold on, can you say that in everyday words?";
      const taggedLine =
        ttsTierRef.current === "bulbul:v4-pro" && data.expressiveInterruption
          ? data.expressiveInterruption
          : cleanLine;
      cooldownUntil.current = Date.now() + 9000;
      exchangeRef.current = [
        ...exchangeRef.current,
        { role: "coach" as const, text: String(cleanLine) },
      ].slice(-8);
      setInterruption(cleanLine);
      setSpokenInterruption(taggedLine);
      setEmotion(typeof data.emotion === "string" ? data.emotion : "");
      setStatus(`${persona.name} interrupted aloud.`);
      await speak(taggedLine, cleanLine);
    } catch {
      setError("Network hiccup during scoring. Keep going.");
    } finally {
      checking.current = false;
      setCheckingUi(false);
    }
  }

  async function runStuckCheck() {
    if (checking.current || speaking.current || phaseRef.current !== "live") return;
    if (consecutiveStuckRef.current >= 2) return;

    checking.current = true;
    setCheckingUi(true);
    consecutiveStuckRef.current += 1;
    // Wait for any in-flight utterance transcription so the nudge reflects the exact words spoken.
    await sttQueueRef.current;
    if (phaseRef.current !== "live" || speaking.current) {
      checking.current = false;
      setCheckingUi(false);
      return;
    }

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: chapter.reference,
          transcript: transcriptRef.current.trim(),
          personaPrompt: persona.prompt,
          personaId: persona.id,
          history: exchangeRef.current,
          nudgeType: "stuck",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.interruption) return;

      const cleanLine = String(data.interruption);
      const taggedLine =
        ttsTierRef.current === "bulbul:v4-pro" && data.expressiveInterruption
          ? String(data.expressiveInterruption)
          : cleanLine;
      cooldownUntil.current = Date.now() + 20000;
      exchangeRef.current = [
        ...exchangeRef.current,
        { role: "coach" as const, text: cleanLine },
      ].slice(-8);
      setInterruption(cleanLine);
      setSpokenInterruption(taggedLine);
      setEmotion(typeof data.emotion === "string" ? data.emotion : "");
      setStatus(`${persona.name} checked in to help you keep going.`);
      await speak(taggedLine, cleanLine);
    } catch {
      // Stay quiet if a silence nudge fails transiently.
    } finally {
      lastActivityAtRef.current = Date.now();
      checking.current = false;
      setCheckingUi(false);
    }
  }

  // Gentle automatic check-in when the learner pauses silently for ~6.5s (even after only 4-5 words).
  useEffect(() => {
    if (phase !== "live" || mode !== "voice") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (checking.current || speaking.current || phaseRef.current !== "live") return;
      if (consecutiveStuckRef.current >= 2) return;
      if (now < cooldownUntil.current) return;
      if (now - lastActivityAtRef.current >= 6500) {
        void runStuckCheck();
      }
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, chapter.id, persona.id]);

  function stopSpeaking() {
    ttsCancelledRef.current = true;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (ttsReaderRef.current) {
      void ttsReaderRef.current.cancel().catch(() => {});
      ttsReaderRef.current = null;
    }
    if (activeAudioRef.current) {
      const a = activeAudioRef.current;
      activeAudioRef.current = null;
      a.onended = null;
      a.onerror = null;
      try {
        a.pause();
        a.removeAttribute("src");
        a.load();
      } catch {}
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    speaking.current = false;
    setReplaying(false);
  }

  async function playBlobUrl(url: string): Promise<void> {
    if (ttsCancelledRef.current) {
      URL.revokeObjectURL(url);
      return;
    }
    await new Promise<void>((resolve) => {
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      activeAudioUrlRef.current = url;
      const done = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        if (activeAudioUrlRef.current === url) activeAudioUrlRef.current = null;
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
    });
  }

  async function playStreamingAudio(res: Response): Promise<boolean> {
    const body = res.body;
    if (!body || ttsCancelledRef.current) return false;

    const canUseMse =
      typeof window !== "undefined" &&
      "MediaSource" in window &&
      MediaSource.isTypeSupported("audio/mpeg");

    if (!canUseMse) {
      const blob = await res.blob();
      if (!blob.size || ttsCancelledRef.current) return false;
      await playBlobUrl(URL.createObjectURL(blob));
      return true;
    }

    return await new Promise<boolean>((resolve) => {
      const ms = new MediaSource();
      const url = URL.createObjectURL(ms);
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      activeAudioUrlRef.current = url;
      let settled = false;
      let receivedAny = false;
      const finishPlay = (ok: boolean) => {
        if (settled) return;
        settled = true;
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
        if (activeAudioUrlRef.current === url) activeAudioUrlRef.current = null;
        ttsReaderRef.current = null;
        URL.revokeObjectURL(url);
        resolve(ok);
      };

      audio.onended = () => finishPlay(receivedAny);
      audio.onerror = () => finishPlay(false);

      ms.addEventListener(
        "sourceopen",
        async () => {
          if (ttsCancelledRef.current) return finishPlay(false);
          const sb = ms.addSourceBuffer("audio/mpeg");
          const reader = body.getReader();
          ttsReaderRef.current = reader;
          const waitUpdate = () =>
            new Promise<void>((r) => {
              if (!sb.updating) return r();
              sb.addEventListener("updateend", () => r(), { once: true });
            });

          try {
            let playAttempted = false;
            while (true) {
              if (ttsCancelledRef.current) {
                void reader.cancel().catch(() => {});
                return finishPlay(false);
              }
              const { value, done } = await reader.read();
              if (done || ttsCancelledRef.current) break;
              if (!value?.byteLength) continue;
              receivedAny = true;
              await waitUpdate();
              if (ttsCancelledRef.current || ms.readyState !== "open") break;
              sb.appendBuffer(value);
              if (!playAttempted) {
                playAttempted = true;
                audio.play().catch(() => finishPlay(false));
              }
            }
            if (ttsCancelledRef.current) return finishPlay(false);
            await waitUpdate();
            if (ms.readyState === "open") {
              try {
                ms.endOfStream();
              } catch {}
            }
            if (!receivedAny) finishPlay(false);
          } catch {
            finishPlay(false);
          }
        },
        { once: true },
      );
    });
  }

  async function speak(line: string, plainFallback = line) {
    stopSpeaking();
    ttsCancelledRef.current = false;
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    speaking.current = true;
    try {
      const payload = JSON.stringify({
        text: line,
        model: ttsTierRef.current,
        personaId,
      });

      let played = false;
      try {
        const streamRes = await fetch("/api/tts/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: controller.signal,
        });
        if (streamRes.ok && !ttsCancelledRef.current) {
          played = await playStreamingAudio(streamRes);
        }
      } catch {
        if (ttsCancelledRef.current) return;
        // Fall through to REST synthesis.
      }

      if (!played && !ttsCancelledRef.current) {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          signal: controller.signal,
        }).catch(() => null);
        const data = res ? await res.json().catch(() => ({})) : {};
        if (data.audio && !ttsCancelledRef.current) {
          await new Promise<void>((resolve) => {
            const audio = new Audio(`data:audio/mp3;base64,${data.audio}`);
            activeAudioRef.current = audio;
            const done = () => {
              if (activeAudioRef.current === audio) activeAudioRef.current = null;
              resolve();
            };
            audio.onended = done;
            audio.onerror = done;
            audio.play().catch(done);
          });
          played = true;
        }
      }

      if (!played && !ttsCancelledRef.current && "speechSynthesis" in window) {
        await new Promise<void>((resolve) => {
          const u = new SpeechSynthesisUtterance(plainFallback);
          u.onend = () => resolve();
          u.onerror = () => resolve();
          speechSynthesis.speak(u);
        });
      }
    } finally {
      if (ttsAbortRef.current === controller) ttsAbortRef.current = null;
      speaking.current = false;
      lastActivityAtRef.current = Date.now();
      if (!ttsCancelledRef.current && phaseRef.current === "live" && modeRef.current === "voice") {
        setStatus("Your turn. Answer and keep explaining.");
      }
    }
  }

  async function replayInterruption() {
    if (!interruption || replaying) return;
    setReplaying(true);
    try {
      await speak(
        ttsTierRef.current === "bulbul:v4-pro" ? spokenInterruption || interruption : interruption,
        interruption,
      );
    } finally {
      setReplaying(false);
    }
  }

  function stopMic() {
    wavRef.current?.stop();
    wavRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setListening(false);
  }

  function sendAudioChunk(wavBlob: Blob) {
    if ((phaseRef.current !== "live" && !finishingRef.current) || speaking.current) return;
    sttQueueRef.current = sttQueueRef.current.then(async () => {
      if ((phaseRef.current !== "live" && !finishingRef.current) || speaking.current) return;
      const form = new FormData();
      form.append("file", wavBlob, "chunk.wav");
      form.append("language_code", detectedLangRef.current);
      if (keytermsRef.current.length > 0) {
        form.append("keyterms", JSON.stringify(keytermsRef.current));
      }
      try {
        const res = await fetch("/api/stt", { method: "POST", body: form });
        const data = await res.json();
        if (res.ok) {
          if (
            detectedLangRef.current === "unknown" &&
            typeof data.language === "string" &&
            data.language &&
            typeof data.languageProbability === "number" &&
            data.languageProbability >= 0.7
          ) {
            detectedLangRef.current = data.language;
          }
          if (data.transcript) appendWords(data.transcript);
        } else {
          setError(data.message || "Transcription unavailable. Switch to Type mode to continue.");
        }
      } catch {
        setError("Network hiccup while transcribing your last phrase.");
      }
    });
  }

  async function startVoice() {
    setError("");
    stopMic();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (phaseRef.current !== "live" || modeRef.current !== "voice") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      wavRef.current = startWavChunkRecorder(stream, {
        isMuted: () => speaking.current || phaseRef.current !== "live",
        onChunk: (wavBlob) => {
          sendAudioChunk(wavBlob);
        },
        onVoiceActivity: () => {
          lastActivityAtRef.current = Date.now();
          consecutiveStuckRef.current = 0;
        },
        onSilenceAfterSpeech: () => {
          // Wait for the just-flushed phrase to finish transcribing before evaluating.
          void sttQueueRef.current.then(() => {
            if (wordsSinceCheck.current >= 10) void runCheck();
          });
        },
      });
      setListening(true);
      setStatus("Listening. Explain the chapter in your own words.");
    } catch {
      setError("Microphone blocked. Allow mic access, or switch to Type mode.");
      modeRef.current = "text";
      setMode("text");
    }
  }

  function handleModeChange(next: "voice" | "text") {
    if (next !== modeRef.current) setModeToggleTick((t) => t + 1);
    modeRef.current = next;
    setMode(next);
    if (phaseRef.current !== "live") return;
    if (next === "text") {
      stopMic();
      setStatus("Type mode active. Your transcript stays intact.");
    } else {
      void startVoice();
    }
  }

  function selectChapterAndOpenStudio(id: string) {
    stopSpeaking();
    if (phaseRef.current === "live") stopMic();
    setChapterId(id);
    setPhase("pick");
    phaseRef.current = "pick";
    setTranscript("");
    transcriptRef.current = "";
    setScores(null);
    setTurns([]);
    setResult(null);
    setInterruption("");
    setSpokenInterruption("");
    setEmotion("");
    setError("");
    setStatus("Chapter loaded. Press Start explaining to begin.");
    setView("studio");
  }

  function startSession() {
    stopSpeaking();
    stopMic();
    setTranscript("");
    setTurns([]);
    setScores(null);
    setResult(null);
    setInterruption("");
    setSpokenInterruption("");
    setEmotion("");
    setError("");
    wordsSinceCheck.current = 0;
    cooldownUntil.current = 0;
    detectedLangRef.current = "unknown";
    exchangeRef.current = [];
    sttQueueRef.current = Promise.resolve();
    finishingRef.current = false;
    lastActivityAtRef.current = Date.now();
    consecutiveStuckRef.current = 0;
    transcriptRef.current = "";
    phaseRef.current = "live";
    setPhase("live");
    if (modeRef.current === "voice") {
      void startVoice();
    } else {
      setStatus("Type your explanation below. Live scoring runs as you add thoughts.");
    }
  }

  async function finishSession() {
    finishingRef.current = true;
    stopSpeaking();
    stopMic();
    setFinishing(true);
    setStatus("Finishing transcription...");
    await sttQueueRef.current;
    finishingRef.current = false;
    phaseRef.current = "done";
    setPhase("done");
    setError("");

    const finalTranscript = transcriptRef.current.trim();
    if (!finalTranscript) {
      setFinishing(false);
      setResult({
        score: 0,
        gaps: ["Explain at least a sentence before finishing to get a gap analysis."],
        summary: "No explanation was recorded in this session.",
      });
      setStatus("Session ended before any explanation was captured.");
      return;
    }

    setStatus("Scoring your explanation...");
    try {
      const res = await fetch("/api/finish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: chapter.reference,
          transcript: finalTranscript,
          scores: turns.map((t) => t.scores),
        }),
      }).catch(() => null);

      const data = res ? await res.json().catch(() => null) : null;
      const finalResult =
        res?.ok && data
          ? {
              score: Number(data.score) || 0,
              gaps: Array.isArray(data.gaps) ? data.gaps : [],
              summary: String(data.summary || ""),
            }
          : { score: 0, gaps: ["Could not score this session."], summary: "Scoring failed." };

      setResult(finalResult);
      setStatus("Session scored and saved to History.");

      if (res?.ok && data) {
        const record: SessionRecord = {
          id: `sess-${Date.now()}`,
          chapterId: chapter.id,
          book: chapter.book,
          chapter: chapter.chapter,
          personaId: persona.id,
          personaName: persona.name,
          ttsModel: ttsTierRef.current,
          mode: modeRef.current,
          score: finalResult.score,
          summary: finalResult.summary,
          gaps: finalResult.gaps,
          transcript: finalTranscript,
          checks: turns.map((t) => ({
            at: t.at,
            clarity: t.scores.clarity,
            accuracy: t.scores.accuracy,
            completeness: t.scores.completeness,
            interrupted: t.interrupted,
            reason: t.reason,
          })),
          createdAt: Date.now(),
        };
        setSessions(saveSession(record));
      }
    } finally {
      setFinishing(false);
    }
  }

  function handleSaveCustomChapter(record: CustomChapter) {
    setCustomChapters(saveCustomChapter(record));
    setChapterId(record.id);
    setView("studio");
    setStatus(`Saved "${record.book}" to your chapters.`);
  }

  function handleDeleteCustomChapter(id: string) {
    setCustomChapters(deleteCustomChapter(id));
    if (chapterId === id) setChapterId(chapters[0].id);
  }

  const renderGauge = (label: string, value: number | undefined, minPercent: number) => {
    const pct = value === undefined ? undefined : Math.round(value * 100);
    const passed = pct !== undefined && pct >= minPercent;
    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2 text-[13px]">
          <span className="font-medium" style={{ color: "var(--color-text)" }}>
            {label}
          </span>
          <span
            className="tabular-nums text-[12px]"
            style={{
              color:
                pct === undefined
                  ? "var(--color-text-tertiary)"
                  : passed
                    ? "var(--color-pass)"
                    : "var(--color-fail)",
            }}
          >
            {pct === undefined ? `Bar ${minPercent}%` : `${pct}% ${passed ? "Pass" : "Low"}`}
          </span>
        </div>
        <div
          className="relative h-1.5 overflow-visible rounded-full"
          style={{ backgroundColor: "var(--color-track)" }}
        >
          <div
            className="meter-fill h-full w-full rounded-full"
            style={{
              transform: `scaleX(${(pct ?? 0) / 100})`,
              backgroundColor:
                pct === undefined ? "transparent" : passed ? "var(--color-pass)" : "var(--color-fail)",
            }}
          />
          <span
            aria-hidden="true"
            className="absolute top-[-3px] h-3 w-[1.5px]"
            style={{ left: `${minPercent}%`, backgroundColor: "var(--color-tick)" }}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      <DashboardShell
        view={view}
        onViewChange={setView}
        counts={{
          chapters: allChapters.length,
          voices: personas.length,
          sessions: sessions.length,
          avgScore,
        }}
        breadcrumbDetail={view === "studio" ? chapter.book : undefined}
        headerActions={null}
        onAddNotes={() => {
          setEditingChapter(null);
          setNotesDialogOpen(true);
        }}
      >
        {view === "chapters" && (
          <ChaptersPanel
            preloaded={chapters}
            customChapters={customChapters}
            sessions={sessions}
            activeChapterId={chapter.id}
            onPractice={selectChapterAndOpenStudio}
            onAddNotes={() => {
              setEditingChapter(null);
              setNotesDialogOpen(true);
            }}
            onEditCustom={(c) => {
              setEditingChapter(c);
              setNotesDialogOpen(true);
            }}
          />
        )}

        {view === "voices" && (
          <VoicesPanel
            personaId={personaId}
            ttsTier={ttsTier}
            onSelectPersona={setPersonaId}
            onSelectTier={setTtsTier}
          />
        )}

        {view === "history" && (
          <HistoryView
            sessions={sessions}
            onDelete={(id) => setSessions(deleteSession(id))}
            onStartStudio={() => setView("studio")}
          />
        )}

        {view === "studio" && (
          /* Open full-bleed asymmetric 2-pane studio separated by one hairline (single scroll on tablet/mobile, dual scroll on desktop) */
          <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_316px] lg:overflow-hidden">
            {/* Left primary stage: calm reading-room transcript canvas */}
            <div className="studio-paper flex flex-col px-5 py-7 sm:px-9 sm:py-9 lg:overflow-y-auto">
              <div className="mx-auto flex w-full max-w-[68ch] flex-1 flex-col">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6" style={{ borderBottom: "1px solid var(--color-border)" }}>
                  <div className="min-w-0">
                    <h1 className="font-display text-[clamp(1.85rem,2.8vw,2.35rem)] leading-[1.1]" style={{ color: "var(--color-text)" }}>
                      {chapter.book}
                    </h1>
                    <p className="mt-1 text-[14px]" style={{ color: "var(--color-text-secondary)" }}>
                      {chapter.author}, {chapter.chapter}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {phase !== "live" ? (
                      <button type="button" onClick={startSession} className="btn-primary min-h-10 px-4 text-[13px]">
                        {mode === "voice" ? <MicIcon size={14} /> : <KeyboardIcon size={14} />}
                        <span>Start explaining</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => void runCheck(true)}
                          disabled={checkingUi}
                          className="btn-secondary min-h-10 px-3.5 text-[13px]"
                        >
                          {checkingUi ? "Checking..." : "Check now"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void finishSession()}
                          disabled={finishing}
                          className="btn-primary min-h-10 px-4 text-[13px]"
                        >
                          {finishing ? "Scoring..." : "Finish session"}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Live status line */}
                <div className="flex items-center gap-3 py-4">
                  <span
                    key={passTick}
                    aria-hidden="true"
                    className={`grid size-7 shrink-0 place-items-center rounded-[6px] ${passTick > 0 ? "pass-ring-once" : ""}`}
                    style={{
                      backgroundColor: listening ? "var(--color-pass-surface)" : "var(--color-surface)",
                      color: listening ? "var(--color-pass)" : "var(--color-text-secondary)",
                    }}
                  >
                    {mode === "voice" ? <MicIcon size={14} /> : <KeyboardIcon size={14} />}
                  </span>
                  <p aria-live="polite" className="text-[13px]" style={{ color: "var(--color-text-secondary)" }}>
                    {status}
                  </p>
                </div>

                {/* Semantic left-stripe callout only when an actual interruption fires */}
                {interruption && (
                  <div
                    className="mb-6 flex flex-wrap items-start justify-between gap-4 py-3 pl-4"
                    style={{
                      borderLeft: "2px solid var(--color-fail)",
                      backgroundColor: "var(--color-fail-surface)",
                    }}
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <p className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: "var(--color-fail)" }}>
                        <AlertIcon size={14} />
                        <span>
                          {persona.name}
                          {ttsTier === "bulbul:v4-pro" && emotion ? ` (${emotion})` : ""}
                        </span>
                      </p>
                      <p className="mt-1 text-[16px] leading-snug" style={{ color: "var(--color-text)" }}>
                        &ldquo;{interruption}&rdquo;
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void replayInterruption()}
                      disabled={replaying}
                      className="btn-ghost mr-2 min-h-8 px-2.5 text-[12px]"
                    >
                      <VolumeIcon size={14} />
                      <span>{replaying ? "Playing" : "Replay"}</span>
                    </button>
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="mb-5 rounded-[8px] px-3.5 py-2.5 text-[13px]"
                    style={{
                      backgroundColor: "var(--color-fail-surface)",
                      border: "1px solid var(--color-fail-border)",
                      color: "var(--color-fail)",
                    }}
                  >
                    {error}
                  </p>
                )}

                {/* Main open transcript canvas */}
                <div className="flex-1 py-4">
                  {transcript ? (
                    <div className="space-y-2">
                      <p className="text-[12px] tabular-nums" style={{ color: "var(--color-text-tertiary)" }}>
                        {transcript.trim().split(/\s+/).length} words captured
                      </p>
                      <p className="text-[18px] leading-[1.68] sm:text-[19px]" style={{ color: "var(--color-text)" }}>
                        {transcript}
                      </p>
                    </div>
                  ) : (
                    <div className="py-10">
                      <p className="text-[18px] leading-[1.6] sm:text-[19px]" style={{ color: "var(--color-text-tertiary)" }}>
                        {phase === "live"
                          ? mode === "voice"
                            ? "Listening for your explanation..."
                            : "Type your first sentence below to start."
                          : "Explain this chapter in plain words without looking at the text. Cover: "}
                        {phase !== "live" && (
                          <span style={{ color: "var(--color-text-secondary)" }}>
                            {chapter.keyIdeas.join(", ")}.
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {mode === "text" && phase === "live" && (
                  <form
                    className="mt-4 flex flex-col gap-2 pt-4 sm:flex-row"
                    style={{ borderTop: "1px solid var(--color-border)" }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      appendWords(typed);
                      setTyped("");
                    }}
                  >
                    <label htmlFor="typed-explanation" className="sr-only">
                      Type your explanation
                    </label>
                    <input
                      id="typed-explanation"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      placeholder="Write the next sentence of your explanation..."
                      className="h-11 flex-1 rounded-[8px] px-3.5 text-[14px]"
                      style={{
                        backgroundColor: "var(--color-surface)",
                        border: "1px solid var(--color-border-strong)",
                        color: "var(--color-text)",
                      }}
                    />
                    <button type="submit" className="btn-secondary min-h-11 px-4 text-[13px]">
                      Add thought
                    </button>
                  </form>
                )}

                {/* Post-session Knowledge Gap Card directly on canvas */}
                {phase === "done" && result && (
                  <section
                    className="mt-8 space-y-6 pt-8"
                    style={{ borderTop: "1px solid var(--color-border-strong)" }}
                  >
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="max-w-lg">
                        <h2 className="font-display text-[26px]" style={{ color: "var(--color-text)" }}>
                          Knowledge Gap Card
                        </h2>
                        <p className="mt-1 text-[14px] leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
                          {result.summary}
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-1.5">
                        {(() => {
                          const clamped = Math.max(0, Math.min(100, result.score));
                          const r = 44;
                          const c = 2 * Math.PI * r;
                          const offset = c * (1 - clamped / 100);
                          return (
                            <div
                              className="relative grid size-[104px] place-items-center"
                              role="img"
                              aria-label={`Feynman score ${clamped} out of 100`}
                            >
                              <svg
                                width={104}
                                height={104}
                                viewBox="0 0 104 104"
                                aria-hidden="true"
                                className="absolute inset-0 -rotate-90"
                              >
                                <circle
                                  cx="52"
                                  cy="52"
                                  r={r}
                                  fill="none"
                                  stroke="#CCD6F1"
                                  strokeWidth="8"
                                />
                                <circle
                                  cx="52"
                                  cy="52"
                                  r={r}
                                  fill="none"
                                  stroke="#3B4888"
                                  strokeWidth="8"
                                  strokeLinecap="round"
                                  strokeDasharray={c}
                                  strokeDashoffset={offset}
                                  className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500 motion-safe:ease-out"
                                />
                              </svg>
                              <div className="relative flex items-baseline justify-center tabular-nums lining-nums">
                                <span
                                  className="font-display text-[30px] leading-none font-medium"
                                  style={{ color: "var(--color-text)" }}
                                >
                                  {clamped}
                                </span>
                                <span
                                  className="text-[12px] font-medium"
                                  style={{ color: "var(--color-text-secondary)" }}
                                >
                                  /100
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                        <p className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                          Feynman score
                        </p>
                      </div>
                    </div>

                    {turns.length > 0 && (
                      <div>
                        <p className="text-[12px] font-medium" style={{ color: "var(--color-text-tertiary)" }}>
                          Average score per live check
                        </p>
                        <div className="mt-3 flex h-24 items-end gap-3">
                          {turns.map((t, i) => {
                            const avgPct = Math.round(
                              ((t.scores.clarity + t.scores.accuracy + t.scores.completeness) / 3) * 100,
                            );
                            return (
                              <div key={t.at} className="flex h-full max-w-[84px] flex-1 flex-col items-center justify-end gap-1.5">
                                <span className="text-[12px] tabular-nums" style={{ color: "var(--color-text-secondary)" }}>
                                  {avgPct}%
                                </span>
                                <div
                                  className="w-full rounded-t-[4px]"
                                  style={{
                                    height: `${Math.max(10, avgPct)}%`,
                                    backgroundColor: t.interrupted ? "var(--color-fail)" : "var(--color-pass)",
                                  }}
                                />
                                <span className="text-[12px] tabular-nums" style={{ color: "var(--color-text-tertiary)" }}>
                                  #{i + 1}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <h3 className="text-[13px] font-semibold" style={{ color: "var(--color-text-secondary)" }}>
                        Still fuzzy
                      </h3>
                      <ul className="mt-2">
                        {result.gaps.map((gap, i) => (
                          <li
                            key={i}
                            className="py-2.5 text-[14px] leading-relaxed"
                            style={{
                              borderBottom: "1px solid var(--color-border)",
                              color: "var(--color-text)",
                            }}
                          >
                            {gap}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button type="button" onClick={startSession} className="btn-primary min-h-10 px-4 text-[13px]">
                        Explain it again
                      </button>
                      <button type="button" onClick={() => setView("history")} className="btn-secondary min-h-10 px-4 text-[13px]">
                        View history
                      </button>
                    </div>
                  </section>
                )}

                <p className="mt-8 pt-4 text-[12px]" style={{ borderTop: "1px solid var(--color-border)", color: "var(--color-text-tertiary)" }}>
                  Saaras v4 ({ttsTier === "bulbul:v4-pro" ? "Sarvam's new TTS model" : "Fast TTS"}, {activeVoiceId}), Sarvam Prism scoring, Sarvam-105B barge-in.
                </p>
              </div>
            </div>

            {/* Right hairline inspector column (independent scroll on desktop, natural flow on tablet/mobile) */}
            <aside
              aria-label="Session inspector"
              className="space-y-7 border-t border-[var(--color-border)] px-5 py-6 lg:overflow-y-auto lg:border-t-0 lg:border-l"
              style={{ backgroundColor: "var(--color-rail)" }}
            >
              <section className="space-y-4">
                <h2 className="text-[13px] font-semibold" style={{ color: "var(--color-text)" }}>
                  Live scores
                </h2>
                <div className="space-y-4">
                  {renderGauge("Clarity", scores?.clarity, 45)}
                  {renderGauge("Accuracy", scores?.accuracy, 40)}
                  {renderGauge("Completeness", scores?.completeness, 40)}
                </div>
              </section>

              <section className="space-y-3 pt-6" style={{ borderTop: "1px solid var(--color-border)" }}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-semibold" style={{ color: "var(--color-text)" }}>
                    Coach persona
                  </h2>
                  <button
                    type="button"
                    onClick={() => setView("voices")}
                    className="text-[12px] font-medium hover:underline"
                    style={{ color: "var(--color-accent)" }}
                  >
                    Audition
                  </button>
                </div>
                <div role="radiogroup" aria-label="Coach persona" className="space-y-1">
                  {personas.map((p) => {
                    const selected = personaId === p.id;
                    const voiceId =
                      ttsTier === "bulbul:v4-pro"
                        ? PERSONA_PRO_VOICES[p.id]
                        : PERSONA_FLASH_VOICES[p.id];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setPersonaId(p.id)}
                        className="pressable flex w-full flex-col gap-0.5 rounded-full px-4 py-2.5 text-left"
                        style={{
                          backgroundColor: selected ? "var(--color-surface-active)" : "transparent",
                        }}
                      >
                        <span className="flex items-center justify-between gap-2 text-[13px] font-medium" style={{ color: "var(--color-text)" }}>
                          <span>{p.name}</span>
                          {selected && (
                            <span className="text-[12px]" style={{ color: "var(--color-accent)" }}>
                              Active
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                          {voiceId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-4 pt-6" style={{ borderTop: "1px solid var(--color-border)" }}>
                <h2 className="text-[13px] font-semibold" style={{ color: "var(--color-text)" }}>
                  Session controls
                </h2>

                <div className="space-y-2">
                  <p className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                    Voice engine
                  </p>
                  <div
                    role="tablist"
                    aria-label="Voice engine"
                    data-active={ttsTier === "bulbul:v4-pro" ? "left" : "right"}
                    className="studio-toggle"
                  >
                    <span aria-hidden="true" className="studio-toggle-thumb">
                      <span
                        key={tierToggleTick}
                        className={`studio-toggle-thumb-fill ${tierToggleTick > 0 ? "toggle-squash" : ""}`}
                      />
                    </span>
                    {([
                      { id: "bulbul:v4-pro", label: "Expressive" },
                      { id: "bulbul:v4-flash", label: "Fast" },
                    ] as const).map((tier) => {
                      const active = ttsTier === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            if (tier.id !== ttsTier) setTierToggleTick((t) => t + 1);
                            setTtsTier(tier.id);
                          }}
                          className="studio-toggle-btn"
                        >
                          {tier.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[12px]" style={{ color: "var(--color-text-tertiary)" }}>
                    Input mode
                  </p>
                  <div
                    role="tablist"
                    aria-label="Input mode"
                    data-active={mode === "voice" ? "left" : "right"}
                    className="studio-toggle studio-toggle--light"
                  >
                    <span aria-hidden="true" className="studio-toggle-thumb">
                      <span
                        key={modeToggleTick}
                        className={`studio-toggle-thumb-fill ${modeToggleTick > 0 ? "toggle-squash" : ""}`}
                      />
                    </span>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "voice"}
                      onClick={() => handleModeChange("voice")}
                      className="studio-toggle-btn"
                    >
                      <MicIcon size={12} />
                      <span>Speak</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "text"}
                      onClick={() => handleModeChange("text")}
                      className="studio-toggle-btn"
                    >
                      <KeyboardIcon size={12} />
                      <span>Type</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setView("chapters")}
                  className="text-[12px] font-medium hover:underline"
                  style={{ color: "var(--color-accent)" }}
                >
                  Switch chapter
                </button>
              </section>
            </aside>
          </div>
        )}
      </DashboardShell>

      <NotesDialog
        open={notesDialogOpen}
        editing={editingChapter}
        onClose={() => {
          setNotesDialogOpen(false);
          setEditingChapter(null);
        }}
        onSave={handleSaveCustomChapter}
        onDelete={handleDeleteCustomChapter}
      />
    </>
  );
}
