# Boikawtha

Voice-first "explain it back" reading coach with smart mid-sentence barge-in.
Built for the Sarvam Year-End Hackathon, Track 01: Read More Books.
*Boi* (book) + *Kawtha* (words).

You finish a chapter and explain it aloud. Boikawtha listens continuously and
interrupts mid-sentence only when your explanation turns vague, jargon-heavy,
or factually wrong. Explain clearly and it stays silent — green pulse, no
interruption. Finish and you get a Knowledge Gap Card with a Feynman Score.

## How it works

1. Pick a pre-loaded chapter (Atomic Habits, Deep Work, Sapiens, Thinking, Fast
   and Slow) or paste your own notes. Pick who interrupts you: Curious
   12-Year-Old (`nupur_en_kids`), Skeptical Peer (`dev_en_conversational`), or
   Book Club Host (`aparna_en_companion`). Toggle **Pro** (expressive emotion
   tags + HTTP streaming) or **Flash** (low-latency voice) in the header.
2. The browser captures standalone 16 kHz mono WAV chunks (~2.5s each, silence
   skipped via peak VAD) and sends them with chapter `keyterms` to **Saaras v4**
   speech-to-text (`codemix` mode), building a live transcript.
3. Every ~16 new words, or after a ~1s pause, the rolling transcript is scored
   silently by **Sarvam Prism** (`POST /v2/systemone`) for calibrated Clarity,
   Accuracy, and Completeness probabilities against the chapter reference.
4. Silent pass (`Clarity >= 0.45` and `Accuracy >= 0.40`): green pulse, no LLM
   generation call, nobody interrupts. Below threshold: **Sarvam-105B
   Conversations** generates a one-sentence interruption (max 15 words) tagged
   with one of the 12 documented **Bulbul v4 Pro** emotion/sound tags (clean
   prose in the UI, tagged text for Pro audio). **Bulbul v4 Pro** streams MP3
   playback over `POST /api/tts/stream` (with REST `/api/tts` and automatic
   `bulbul:v4-flash` fallback on `422`), then listening resumes.
5. Guardrails: 9s cooldown after each interruption, mic buffer muted while
   Bulbul speaks (no echo), 500-char tag-sanitized Pro cap, 90s SDK timeout,
   and a manual "Finish thought" button as demo fallback.
6. Finish → Knowledge Gap Card: Feynman Score 0–100, per-check score trend,
   and 2–3 missed or fuzzy concepts.

A Type mode mirrors the same loop without a microphone, so the demo works
anywhere.

## Sarvam products used

| Product | Role | Endpoint / model |
|---|---|---|
| Saaras v4 | Chunked speech-to-text with `keyterms` | `POST api.sarvam.ai/speech-to-text`, `saaras:v4` (`codemix`) |
| Sarvam Prism | Silent calibrated scoring | `POST api.sarvam.ai/v2/systemone`, `sarvam-prism` |
| Sarvam-105B Conversations | Tagged persona interruptions (only on failure) + gap card | `POST api.sarvam.ai/v2/chat/completions`, `sarvam-105b-conversations` |
| Bulbul v4 Pro | Expressive streamed barge-in playback (`sarvamai@1.1.27-alpha.1`) | `POST api.sarvam.ai/text-to-speech/stream` & `/text-to-speech`, `bulbul:v4-pro` |
| Bulbul v4 Flash | Fast mode toggle & `422` fallback | Same TTS routes, `bulbul:v4-flash` |

## Run it

```bash
npm install
cp .env.example .env.local   # add your SARVAM_API_KEY from indus.sarvam.ai/key-management
npm run dev                  # http://localhost:3000
```

Without a key the UI still loads and Type mode accepts text; scoring,
transcription, and voice playback show a clear "add SARVAM_API_KEY" state
instead of failing silently.

## Stack

Next.js 15 (App Router) · React 19 · Tailwind CSS v4 · TypeScript 5 · `sarvamai@1.1.27-alpha.1`
