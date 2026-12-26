# Boikawtha

Voice-first "explain it back" reading coach with smart mid-sentence barge-in.
Built for the Sarvam Year-End Hackathon, Track 01: Read More Books.
*Boi* (book) + *Kawtha* (words).

You finish a chapter and explain it aloud. Boikawtha listens continuously and
interrupts mid-sentence only when your explanation turns vague, jargon-heavy,
or factually wrong. Explain clearly and it stays silent — green pulse, no
interruption. Finish and you get a Knowledge Gap Card with a Feynman Score.

## How it works

1. Pick a pre-loaded chapter (Atomic Habits, Deep Work, Sapiens, Thinking Fast
   and Slow) or paste your own notes. Pick who interrupts you: Curious
   12-Year-Old, Skeptical Peer, or Book Club Host.
2. The browser streams mic audio in ~2.5s chunks (MediaRecorder + lightweight
   volume-based VAD) to **Saaras** speech-to-text, building a live transcript.
3. Every ~16 new words, or after a ~1s pause, the rolling transcript is scored
   silently for Clarity / Accuracy / Completeness against the chapter reference.
4. Silent pass (Clarity ≥ 0.45 and Accuracy ≥ 0.40): green pulse, mic stays
   open, nobody interrupts. Below threshold: mic pauses, **Sarvam-105B**
   generates a one-sentence interruption (max 15 words) in persona, **Bulbul**
   speaks it aloud, then the mic reopens for your answer.
5. Guardrails: 9s cooldown after each interruption, mic gated while Bulbul
   speaks (no echo), and a manual "Finish thought" button as demo fallback.
6. Finish → Knowledge Gap Card: Feynman Score 0–100, per-check score trend,
   and 2–3 missed or fuzzy concepts.

A Type mode mirrors the same loop without a microphone, so the demo works
anywhere.

## Sarvam products used

| Product | Role | Endpoint / model |
|---|---|---|
| Saaras (core) | Streaming-chunk speech-to-text | `POST api.sarvam.ai/speech-to-text`, `saaras:v3` |
| Sarvam-105B (core) | Silent scoring + persona interruptions + gap card | `POST api.sarvam.ai/v2/chat/completions`, `sarvam-105b-conversations` |
| Bulbul (bonus) | Spoken barge-in playback | `POST api.sarvam.ai/text-to-speech`, `bulbul:v3` |

**Honest note on Prism:** the brief names Sarvam Prism as the real-time
decisions layer. Prism is not a publicly documented API at build time, so the
scoring layer is implemented as structured probability scoring on
Sarvam-105B with the brief's exact thresholds (Clarity 0.45 / Accuracy 0.40).
The interface (`/api/check` → `{clarity, accuracy, completeness, interruption}`)
is shaped so a real Prism endpoint can drop in without UI changes.

## Run it

```bash
npm install
cp .env.example .env.local   # add your SARVAM_API_KEY from dashboard.sarvam.ai
npm run dev                  # http://localhost:3000
```

Without a key the UI still loads and Type mode accepts text; scoring,
transcription, and voice playback show a clear "add SARVAM_API_KEY" state
instead of failing silently.

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS. All Sarvam calls go through
Next API routes (`/api/stt`, `/api/check`, `/api/tts`, `/api/finish`) so the
key never reaches the browser. No database, no auth; last score in
localStorage; chapters are static JSON in `src/lib/books.ts` (original
summaries, no book text).

## 90-second demo

1. Hook (10s): "Stop highlighting books you forget. Explain them aloud and get
   interrupted the second your logic slips."
2. Silent pass (20s): Curious 12-Year-Old, explain Atomic Habits clearly for
   ~25 words — green pulse, no interruption.
3. Barge-in (30s): drop heavy jargon mid-sentence — Clarity meter dips red,
   mic mutes, Bulbul asks what that term means in everyday words.
4. Payoff (30s): answer with a simple analogy, meter jumps green, hit Finish,
   Knowledge Gap Card appears.
