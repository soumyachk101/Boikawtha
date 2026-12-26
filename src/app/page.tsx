"use client";
import { useEffect, useRef, useState } from "react";
import { chapters, personas, type PersonaId } from "@/lib/books";

type Scores = { clarity: number; accuracy: number; completeness: number };
type Turn = { at: number; scores: Scores; interrupted: boolean; reason: string };
type Phase = "pick" | "live" | "done";

export default function Home() {
  const [chapterId, setChapterId] = useState(chapters[0].id);
  const [personaId, setPersonaId] = useState<PersonaId>("kid");
  const [custom, setCustom] = useState("");
  const [phase, setPhase] = useState<Phase>("pick");
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [transcript, setTranscript] = useState("");
  const [typed, setTyped] = useState("");
  const [scores, setScores] = useState<Scores | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState("Pick a chapter, then explain it aloud.");
  const [interruption, setInterruption] = useState("");
  const [pulse, setPulse] = useState(0);
  const [listening, setListening] = useState(false);
  const [result, setResult] = useState<{ score: number; gaps: string[]; summary: string } | null>(null);
  const [error, setError] = useState("");

  const chapter = chapters.find(c => c.id === chapterId)!;
  const persona = personas.find(p => p.id === personaId)!;
  const reference = custom.trim() || chapter.reference;

  const wordsSinceCheck = useRef(0);
  const lastCheckAt = useRef(0);
  const cooldownUntil = useRef(0);
  const checking = useRef(false);
  const speaking = useRef(false);
  const transcriptRef = useRef("");
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const vadRef = useRef<number | null>(null);
  const lastVoiceAt = useRef(0);

  useEffect(() => { transcriptRef.current = transcript; }, [transcript]);
  useEffect(() => () => stopMic(), []);

  function appendWords(text: string) {
    const clean = text.trim(); if (!clean) return;
    setTranscript(prev => (prev ? prev + " " + clean : clean));
    wordsSinceCheck.current += clean.split(/\s+/).length;
    if (wordsSinceCheck.current >= 16) void runCheck();
  }

  async function runCheck(force = false) {
    const now = Date.now();
    if (checking.current || speaking.current) return;
    if (!force && now < cooldownUntil.current) return;
    if (!force && now - lastCheckAt.current < 2500) return;
    const text = transcriptRef.current.trim();
    if (text.split(/\s+/).length < 8) return;
    checking.current = true; lastCheckAt.current = now; wordsSinceCheck.current = 0;
    try {
      const res = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, transcript: text, personaPrompt: persona.prompt }) });
      const data = await res.json();
      if (!res.ok) { setError(data.message || "Scoring unavailable. Check SARVAM_API_KEY, or keep talking — your transcript is saved."); return; }
      setError("");
      const s: Scores = { clarity: data.clarity, accuracy: data.accuracy, completeness: data.completeness };
      setScores(s);
      const bad = s.clarity < 0.45 || s.accuracy < 0.40;
      setTurns(t => [...t, { at: now, scores: s, interrupted: bad, reason: data.reason || "" }]);
      if (!bad) { setStatus("Clear so far. Keep going."); setPulse(p => p + 1); return; }
      const line = data.interruption || "Hold on — can you say that in everyday words?";
      cooldownUntil.current = Date.now() + 9000;
      setInterruption(line); setStatus(persona.name + " jumped in.");
      await speak(line);
    } catch { setError("Network hiccup during scoring. Keep going."); }
    finally { checking.current = false; }
  }

  async function speak(line: string) {
    speaking.current = true; pauseMic();
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line }) });
      const data = await res.json().catch(() => ({}));
      if (data.audio) {
        await new Promise<void>(resolve => {
          const audio = new Audio(`data:audio/mp3;base64,${data.audio}`);
          audio.onended = () => resolve(); audio.onerror = () => resolve();
          audio.play().catch(() => resolve());
        });
      } else if ("speechSynthesis" in window) {
        await new Promise<void>(resolve => { const u = new SpeechSynthesisUtterance(line); u.onend = () => resolve(); u.onerror = () => resolve(); speechSynthesis.speak(u); });
      }
    } finally { speaking.current = false; if (mode === "voice" && phase === "live") resumeMic(); }
  }

  function pauseMic() { try { if (recorderRef.current?.state === "recording") recorderRef.current.pause(); } catch {} }
  function resumeMic() { try { if (recorderRef.current?.state === "paused") recorderRef.current.resume(); } catch {} }
  function stopMic() {
    try { recorderRef.current?.stop(); } catch {}
    streamRef.current?.getTracks().forEach(t => t.stop());
    if (vadRef.current) cancelAnimationFrame(vadRef.current);
    setListening(false);
  }

  async function startVoice() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = rec;
      rec.ondataavailable = async e => {
        if (!e.data.size || speaking.current) return;
        const form = new FormData(); form.append("file", e.data);
        try {
          const res = await fetch("/api/stt", { method: "POST", body: form });
          const data = await res.json();
          if (res.ok && data.transcript) appendWords(data.transcript);
          else if (!res.ok) setError(data.message || "Transcription unavailable — switch to Type mode to demo.");
        } catch {}
      };
      rec.start(2500); // ~2.5s chunks to Saaras
      setListening(true); setStatus("Listening. Explain the chapter in your own words.");
      // Lightweight VAD: pause check on ~1s silence
      const ctx = new AudioContext(); const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser(); analyser.fftSize = 512; src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount); lastVoiceAt.current = Date.now();
      const tick = () => {
        analyser.getByteTimeDomainData(buf);
        const level = Math.max(...buf.map(v => Math.abs(v - 128))) / 128;
        if (level > 0.06) lastVoiceAt.current = Date.now();
        else if (Date.now() - lastVoiceAt.current > 1000 && wordsSinceCheck.current >= 6) { lastVoiceAt.current = Date.now(); void runCheck(); }
        vadRef.current = requestAnimationFrame(tick);
      }; tick();
    } catch { setError("Mic blocked. Allow microphone access, or use Type mode."); setMode("text"); }
  }

  function start() {
    setTranscript(""); setTurns([]); setScores(null); setResult(null); setInterruption(""); setError("");
    wordsSinceCheck.current = 0; cooldownUntil.current = 0; setPhase("live");
    if (mode === "voice") void startVoice(); else setStatus("Type your explanation. It gets checked as you go.");
  }

  async function finish() {
    stopMic(); setPhase("done"); setStatus("Scoring your explanation…");
    const res = await fetch("/api/finish", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reference, transcript: transcriptRef.current, scores: turns.map(t => t.scores) }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    const final = data || { score: 0, gaps: ["Could not score this session."], summary: "" };
    setResult(final);
    try { localStorage.setItem("boikawtha-last", JSON.stringify({ chapter: chapter.book, score: final.score, at: Date.now() })); } catch {}
  }

  const meter = (label: string, value: number | undefined, threshold: number) => (
    <div>
      <div className="flex justify-between text-[13px]"><span className="text-[#a1a1a6]">{label}</span>
      <span className="tabular-nums">{value === undefined ? "—" : Math.round(value * 100) + "%"}</span></div>
      <div className="mt-1.5 h-1.5 rounded-full bg-[#272729] overflow-hidden">
        <div className="meter h-full rounded-full" style={{ width: `${(value ?? 0) * 100}%`, background: value === undefined ? "#48484a" : value >= threshold ? "#30d158" : "#ff453a" }} />
      </div>
    </div>
  );

  return (
    <main className="mx-auto max-w-6xl px-5 py-8 md:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">Boikawtha</h1>
          <p className="mt-2 text-[#a1a1a6] max-w-xl">Stop highlighting books you forget. Explain a chapter aloud — get interrupted the second your logic slips.</p>
        </div>
        <div className="flex rounded-full bg-[#1d1d1f] p-1" role="tablist" aria-label="Input mode">
          {(["voice","text"] as const).map(m => (
            <button key={m} onClick={() => setMode(m)} className={`px-4 py-1.5 rounded-full text-sm ${mode===m ? "bg-white text-black font-medium" : "text-[#a1a1a6]"}`}>{m === "voice" ? "Speak" : "Type"}</button>
          ))}
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[320px_1fr]">
        <aside className="lg:sticky lg:top-8 self-start">
          <h2 className="text-lg font-semibold">Chapter</h2>
          <div className="mt-3 divide-y divide-[#333336]">
            {chapters.map(c => (
              <button key={c.id} onClick={() => setChapterId(c.id)} className="w-full text-left py-3.5 flex justify-between gap-3">
                <span><span className={`block font-medium ${chapterId===c.id ? "text-white" : "text-[#a1a1a6]"}`}>{c.book}</span>
                <span className="block text-sm text-[#a1a1a6] mt-0.5">{c.chapter}</span></span>
                <span className="text-sm text-[#a1a1a6] tabular-nums">{c.minutes} min</span>
              </button>
            ))}
          </div>
          <label className="block mt-5 text-sm text-[#a1a1a6]">Or paste your own chapter notes
            <textarea value={custom} onChange={e => setCustom(e.target.value)} rows={4} placeholder="Paste notes here — scoring uses these instead."
              className="mt-2 w-full rounded-xl bg-[#1d1d1f] border border-[#333336] p-3 text-white placeholder:text-[#636366]" />
          </label>
          <h2 className="text-lg font-semibold mt-8">Who interrupts you</h2>
          <div className="mt-3 space-y-2">
            {personas.map(p => (
              <button key={p.id} onClick={() => setPersonaId(p.id)} className={`w-full text-left rounded-xl px-4 py-3 ${personaId===p.id ? "bg-white text-black" : "bg-[#1d1d1f] text-white"}`}>
                <span className="block font-medium">{p.name}</span>
                <span className={`block text-sm ${personaId===p.id ? "text-black/60" : "text-[#a1a1a6]"}`}>{p.desc}</span>
              </button>
            ))}
          </div>
        </aside>

        <section>
          <div className="rounded-3xl bg-[#1d1d1f] p-6 md:p-8">
            <div className="flex items-center gap-4">
              <div key={pulse} className={`h-14 w-14 shrink-0 rounded-full grid place-items-center ${listening ? "bg-[#30d158] pulsing" : "bg-[#272729]"}`} aria-hidden>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={listening ? "#000" : "#f5f5f7"} strokeWidth="2" strokeLinecap="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/></svg>
              </div>
              <div>
                <p className="font-medium text-lg">{chapter.book} — {chapter.chapter}</p>
                <p className="text-[#a1a1a6]" aria-live="polite">{status}</p>
              </div>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-3">
              {meter("Clarity", scores?.clarity, 0.45)}
              {meter("Accuracy", scores?.accuracy, 0.40)}
              {meter("Completeness", scores?.completeness, 0.40)}
            </div>

            {interruption && <div className="rise mt-6 rounded-2xl bg-[#272729] px-5 py-4"><p className="text-sm text-[#a1a1a6]">{persona.name}</p><p className="mt-1 text-lg">“{interruption}”</p></div>}
            {error && <p className="mt-5 text-[#ff9f0a] text-sm" role="alert">{error}</p>}

            <div className="mt-6 min-h-28 rounded-2xl bg-black/40 border border-[#333336] p-5 leading-relaxed">
              {transcript || <span className="text-[#636366]">Your explanation will appear here as you speak. Key ideas to cover: {chapter.keyIdeas.join(" · ")}</span>}
            </div>

            {mode === "text" && phase === "live" && (
              <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); appendWords(typed); setTyped(""); }}>
                <input value={typed} onChange={e => setTyped(e.target.value)} placeholder="Type the next part of your explanation…" className="flex-1 rounded-full bg-[#272729] px-5 py-3 placeholder:text-[#636366]" />
                <button className="rounded-full bg-white text-black font-medium px-5">Add</button>
              </form>
            )}

            <div className="mt-7 flex flex-wrap gap-3">
              {phase !== "live"
                ? <button onClick={start} className="rounded-full bg-white text-black font-semibold px-7 py-3">Start explaining</button>
                : <>
                    <button onClick={() => void runCheck(true)} className="rounded-full bg-[#272729] px-6 py-3 font-medium">Finish thought</button>
                    <button onClick={() => void finish()} className="rounded-full bg-white text-black font-semibold px-7 py-3">Finish</button>
                  </>}
            </div>
          </div>

          {phase === "done" && result && (
            <div className="rise mt-6 rounded-3xl bg-[#1d1d1f] p-6 md:p-8">
              <div className="flex items-end justify-between gap-4">
                <div><h2 className="text-xl font-semibold">Knowledge Gap Card</h2><p className="text-[#a1a1a6] mt-1">{result.summary}</p></div>
                <div className="text-right"><p className="text-5xl font-semibold tabular-nums">{result.score}</p><p className="text-sm text-[#a1a1a6]">Feynman score</p></div>
              </div>
              {turns.length > 0 && (
                <div className="mt-6 flex items-end gap-1.5 h-20" aria-label="Score trend">
                  {turns.map((t, i) => { const v = (t.scores.clarity + t.scores.accuracy + t.scores.completeness) / 3;
                    return <div key={i} title={`Check ${i+1}: ${Math.round(v*100)}%`} className="flex-1 rounded-t" style={{ height: `${Math.max(8, v*100)}%`, background: t.interrupted ? "#ff453a" : "#30d158" }} />; })}
                </div>
              )}
              <h3 className="mt-6 font-medium">Still fuzzy</h3>
              <ul className="mt-2 space-y-1.5 text-[#e8e8ed]">{result.gaps.map((g, i) => <li key={i}>— {g}</li>)}</ul>
              <button onClick={start} className="mt-7 rounded-full bg-white text-black font-semibold px-7 py-3">Explain it again</button>
            </div>
          )}
          <p className="mt-6 text-sm text-[#636366]">Saaras listens · Sarvam-105B scores and interrupts · Bulbul speaks. Boi (book) + Kawtha (words).</p>
        </section>
      </div>
    </main>
  );
}
