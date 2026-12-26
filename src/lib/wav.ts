/**
 * [INPUT]: depends on browser AudioContext/MediaStream APIs (client-only)
 * [OUTPUT]: exports encodeWav16kMono and startWavChunkRecorder for standalone 16kHz PCM WAV chunks with built-in peak VAD
 * [POS]: audio capture helper in src/lib consumed by src/app/page.tsx so every Saaras REST chunk carries a valid WAV header
 * [PROTOCOL]: Update this header on change, then check GEMINI.md
 */

export type WavRecorderCallbacks = {
  onChunk: (wavBlob: Blob) => void;
  onVoiceActivity: () => void;
  onSilenceAfterSpeech: () => void;
  isMuted: () => boolean;
};

export type WavRecorderHandle = {
  stop: () => void;
};

const TARGET_SAMPLE_RATE = 16000;
const CHUNK_MS = 2500;
const VOICE_PEAK_THRESHOLD = 0.035;
const SILENCE_TRIGGER_MS = 1000;

function downsampleTo16k(input: Float32Array, sourceRate: number): Int16Array {
  if (sourceRate === TARGET_SAMPLE_RATE) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : input[start] ?? 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out;
}

export function encodeWav16kMono(samples: Int16Array): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, TARGET_SAMPLE_RATE, true);
  view.setUint32(28, TARGET_SAMPLE_RATE * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    view.setInt16(offset, samples[i], true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function startWavChunkRecorder(
  stream: MediaStream,
  callbacks: WavRecorderCallbacks,
): WavRecorderHandle {
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const processor = ctx.createScriptProcessor(4096, 1, 1);
  // Route through a zero-gain node so processing runs without mic loopback.
  const silence = ctx.createGain();
  silence.gain.value = 0;

  let chunks: Int16Array[] = [];
  let totalSamples = 0;
  let chunkHasVoice = false;
  let lastVoiceAt = Date.now();
  let silenceNotified = true;
  let stopped = false;

  const flush = () => {
    if (!totalSamples) return;
    const merged = new Int16Array(totalSamples);
    let offset = 0;
    for (const part of chunks) {
      merged.set(part, offset);
      offset += part.length;
    }
    const hadVoice = chunkHasVoice;
    chunks = [];
    totalSamples = 0;
    chunkHasVoice = false;

    // Skip pure silence to save Saaras credits and avoid phantom transcripts.
    if (hadVoice && merged.length >= TARGET_SAMPLE_RATE * 0.35) {
      callbacks.onChunk(encodeWav16kMono(merged));
    }
  };

  processor.onaudioprocess = (event) => {
    if (stopped) return;
    if (callbacks.isMuted()) {
      chunks = [];
      totalSamples = 0;
      chunkHasVoice = false;
      return;
    }

    const input = event.inputBuffer.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < input.length; i++) {
      const abs = Math.abs(input[i]);
      if (abs > peak) peak = abs;
    }

    const now = Date.now();
    if (peak >= VOICE_PEAK_THRESHOLD) {
      chunkHasVoice = true;
      lastVoiceAt = now;
      silenceNotified = false;
      callbacks.onVoiceActivity();
    } else if (!silenceNotified && now - lastVoiceAt >= SILENCE_TRIGGER_MS) {
      silenceNotified = true;
      callbacks.onSilenceAfterSpeech();
    }

    const pcm = downsampleTo16k(input, ctx.sampleRate);
    chunks.push(pcm);
    totalSamples += pcm.length;

    if (totalSamples >= (TARGET_SAMPLE_RATE * CHUNK_MS) / 1000) {
      flush();
    }
  };

  source.connect(processor);
  processor.connect(silence);
  silence.connect(ctx.destination);
  if (ctx.state === "suspended") void ctx.resume();

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      flush();
      processor.onaudioprocess = null;
      try {
        source.disconnect();
        processor.disconnect();
        silence.disconnect();
      } catch {}
      void ctx.close().catch(() => {});
    },
  };
}
