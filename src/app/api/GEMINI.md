# src/app/api/
> L2 | Parent: /GEMINI.md
Member list
check/route.ts: POST handler scoring explanations via Sarvam Prism and generating tagged persona interruptions via Sarvam-105B when clarity < 0.45 or accuracy < 0.40
finish/route.ts: POST handler generating the end-of-session Knowledge Gap Card JSON via Sarvam-105B Conversations
stt/route.ts: POST handler forwarding multipart audio and sanitized keyterms to Saaras v4 (/speech-to-text)
tts/route.ts: POST handler synthesizing base64 MP3 via SarvamAIClient (Bulbul v4 Pro with 90s timeout, warning logs, and Flash fallback on 422)
tts/stream/route.ts: POST handler streaming audio/mpeg bytes from Bulbul v4 Pro/Flash with X-TTS-Warnings, X-TTS-Model, X-TTS-Speaker, and X-Request-ID headers
[PROTOCOL]: Update this header on change, then check GEMINI.md
