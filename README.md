# Boikawtha

Voice-first "explain it back" reading coach with smart mid-sentence barge-in based on the Feynman technique of studying.
Built for the Sarvam Year-End Hackathon, Track 01: Read More Books.
*Boi* (book) + *Kawtha* (words).

You finish a chapter and explain it aloud. Boikawtha listens continuously and
interrupts mid-sentence only when your explanation turns vague, jargon-heavy,
or factually wrong. Explain clearly and it stays silent — green pulse, no
interruption. Finish and you get a Knowledge Gap Card with a Feynman Score.

## What is the Feynman technique

The Feynman technique is a learning method popularized by physicist Richard
Feynman built on a simple idea: if you can't explain a concept in plain,
everyday language without relying on jargon, you don't fully understand it yet.

It follows four steps:
1. **Pick a topic** (a chapter, article, or your own notes).
2. **Explain it simply** in your own words, as if teaching someone new to it.
3. **Spot the gaps** wherever you hesitate, turn vague, or get a fact wrong.
4. **Revisit and simplify** those exact fuzzy points until the explanation flows
   clearly.

Boikawtha turns step 2 and step 3 into a live voice loop — catching jargon,
drift, and long pauses in real time instead of letting passive rereading fool
you into thinking a chapter stuck.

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
   with one of the 12 documented **Sarvam's new TTS model** emotion/sound tags (clean
   prose in the UI, tagged text for Pro audio). **Sarvam's new TTS model** streams MP3
   playback over `POST /api/tts/stream` (with REST `/api/tts` and automatic
   fast TTS fallback on `422`), then listening resumes.
5. Guardrails: 9s cooldown after each interruption, mic buffer muted while
   the coach speaks (no echo), 500-char tag-sanitized Pro cap, 90s SDK timeout,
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
| Sarvam's new TTS model | Expressive streamed barge-in playback (`sarvamai@1.1.27-alpha.1`) | `POST api.sarvam.ai/text-to-speech/stream` & `/text-to-speech` |
| Fast TTS mode | Fast mode toggle & `422` fallback | Same TTS routes |

## Architecture

```mermaid
flowchart TD
    User["Learner (Speak or Type)"] --> Mic["Pause-aware WAV Recorder (16 kHz PCM, pre-roll, peak+RMS VAD)"]
    Mic -->|"Ordered STT queue + chapter keyterms"| STT["POST /api/stt (Saaras v4, codemix + language lock)"]
    User -->|"Type mode text"| Transcript["Rolling Transcript + Conversation History"]
    STT --> Transcript

    Transcript -->|"~18 new words or pause (>=20 words total)"| Check["POST /api/check"]
    Transcript -->|"~6.5s silent pause (stuck rescue)"| Check

    Check --> Prism["Sarvam Prism (/v2/systemone)"]
    Prism -->|"Clarity >= 0.45 and Accuracy >= 0.40"| Pass["Silent Pass (Green pulse, no interruption)"]
    Prism -->|"Below threshold"| LLM["Sarvam-105B Conversations (/v2/chat/completions)"]
    Check -->|"nudgeType: stuck"| LLM

    LLM -->|"Emotion-tagged reply (max 24-26 words)"| TTS["POST /api/tts/stream & /api/tts (Sarvam's new TTS model / Fast TTS fallback)"]
    TTS -->|"MP3 stream (mic muted, 9s-20s cooldown)"| User
    TTS -->|"Playback ends -> resume listening"| Mic

    User -->|"Click Finish session (flushes final chunk)"| Finish["POST /api/finish (Sarvam-105B Conversations)"]
    Finish --> GapCard["Knowledge Gap Card (Feynman Score 0-100 ring + still-fuzzy items)"]
    GapCard --> Storage["localStorage History (boikawtha-sessions-v1)"]
```

## Setup & run locally

### Prerequisites

- **Node.js 18+** (20 LTS or newer recommended) and `npm`
- A **Sarvam AI API key** from [indus.sarvam.ai/key-management](https://indus.sarvam.ai/key-management)
- A modern browser (Chrome, Edge, Safari, or Firefox) with microphone access for **Speak** mode (optional — **Type** mode works without a mic)

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd Boikawtha
npm install
```

### 2. Create `.env.local` from the template

**macOS / Linux (bash/zsh):**

```bash
cp .env.example .env.local
```

**Windows (PowerShell):**

```powershell
Copy-Item .env.example .env.local
```

### 3. Add your `SARVAM_API_KEY`

Open `.env.local` and paste your key:

```env
SARVAM_API_KEY=your_actual_sarvam_api_key
```

> `.env.local` is already listed in `.gitignore`, so your key will never be committed. You can leave the optional model override lines in `.env.example` as-is — the app uses working defaults automatically.

### 4. Start the app

**Development mode:**

```bash
npm run dev
```

**Production build (matches deployment):**

```bash
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000), then click **Open studio** (or go directly to [http://localhost:3000/dashboard](http://localhost:3000/dashboard)).

> Next.js reads `.env.local` only when the server starts. If you add or change `SARVAM_API_KEY` while the server is running, stop it (`Ctrl+C`) and start it again.

### 5. Try a session

1. Pick one of the preloaded chapters (or click **+ Add Notes** to paste your own).
2. Choose a coach persona (**Curious 12-Year-Old**, **Skeptical Peer**, or **Book Club Host**).
3. Choose **Expressive** or **Fast** voice style and **Speak** or **Type** mode in the right panel.
4. Click **Start explaining**. Allow microphone access if using **Speak** mode.
5. Click **Finish session** when done to generate your Knowledge Gap Card and save it to **History** (stored locally in `localStorage`).

### Troubleshooting

- **"Add SARVAM_API_KEY to .env.local"**: Confirm the file is named `.env.local` (not `.env.local.txt`), sits in the project root next to `package.json`, and restart the server.
- **No key yet?**: The UI still loads and **Type** mode accepts text; transcription, live scoring, and voice playback show a clear key prompt instead of failing silently.
- **Microphone blocked**: Check browser site permissions for `localhost:3000`, or switch the right-panel toggle to **Type** mode.
- **402 / 403 errors from Sarvam**: `402` means your credit balance is empty; `403` means the API key is invalid.
- **Deploying (e.g. Vercel)**: Add `SARVAM_API_KEY` in your hosting dashboard's Environment Variables settings and trigger a fresh redeploy.

## Stack

Next.js 15 (App Router) · React 19 · Tailwind CSS v4 · TypeScript 5 · `sarvamai@1.1.27-alpha.1`
