/**
 * [INPUT]: depends on browser AudioContext/MediaStream APIs (client-only)
 * [OUTPUT]: exports encodeWav16kMono and startWavChunkRecorder for pause-aware 16kHz PCM WAV utterance chunks with pre-roll and RMS+peak VAD
 * [POS]: audio capture helper in src/lib consumed by DashboardClient.tsx so Saaras receives whole phrases instead of mid-word slices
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
const PRE_ROLL_MS = 320;
const SILENCE_FLUSH_MS = 900;
const MAX_CHUNK_MS = 8000;
const MIN_SPEECH_MS = 350;
const VOICE_PEAK_THRESHOLD = 0.024;
const VOICE_RMS_THRESHOLD = 0.007;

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

function mergeInt16(parts: Int16Array[]): Int16Array {
  let len = 0;
  for (const part of parts) len += part.length;
  const merged = new Int16Array(len);
  let offset = 0;
  for (const part of parts) {
    merged.set(part, offset);
    offset += part.length;
  }
  return merged;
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

  const preRollMaxSamples = Math.floor((TARGET_SAMPLE_RATE * PRE_ROLL_MS) / 1000);
  const minSamples = Math.floor((TARGET_SAMPLE_RATE * MIN_SPEECH_MS) / 1000);
  const maxSamples = Math.floor((TARGET_SAMPLE_RATE * MAX_CHUNK_MS) / 1000);

  let preRoll: Int16Array[] = [];
  let preRollSamples = 0;
  let utterance: Int16Array[] = [];
  let utteranceSamples = 0;
  let inSpeech = false;
  let lastVoiceAt = 0;
  let stopped = false;

  const resetBuffers = () => {
    preRoll = [];
    preRollSamples = 0;
    utterance = [];
    utteranceSamples = 0;
    inSpeech = false;
  };

  const pushPreRoll = (pcm: Int16Array) => {
    preRoll.push(pcm);
    preRollSamples += pcm.length;
    while (preRollSamples > preRollMaxSamples && preRoll.length > 1) {
      const removed = preRoll.shift();
      if (removed) preRollSamples -= removed.length;
    }
  };

  const flushUtterance = (notifySilence: boolean) => {
    if (!inSpeech || utteranceSamples < minSamples) {
      utterance = [];
      utteranceSamples = 0;
      inSpeech = false;
      return;
    }
    const merged = mergeInt16(utterance);
    utterance = [];
    utteranceSamples = 0;
    inSpeech = false;
    callbacks.onChunk(encodeWav16kMono(merged));
    if (notifySilence) callbacks.onSilenceAfterSpeech();
  };

  processor.onaudioprocess = (event) => {
    if (stopped) return;
    if (callbacks.isMuted()) {
      resetBuffers();
      return;
    }

    const input = event.inputBuffer.getChannelData(0);
    let peak = 0;
    let sumSq = 0;
    for (let i = 0; i < input.length; i++) {
      const sample = input[i];
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, input.length));
    const hasVoice = peak >= VOICE_PEAK_THRESHOLD || rms >= VOICE_RMS_THRESHOLD;

    const pcm = downsampleTo16k(input, ctx.sampleRate);
    const now = Date.now();

    if (hasVoice) {
      if (!inSpeech) {
        inSpeech = true;
        utterance = [...preRoll];
        utteranceSamples = preRollSamples;
        preRoll = [];
        preRollSamples = 0;
      }
      lastVoiceAt = now;
      utterance.push(pcm);
      utteranceSamples += pcm.length;
      callbacks.onVoiceActivity();

      // Safety cap for very long continuous explanations with no pause.
      if (utteranceSamples >= maxSamples) {
        flushUtterance(false);
      }
      return;
    }

    if (inSpeech) {
      utterance.push(pcm);
      utteranceSamples += pcm.length;
      if (now - lastVoiceAt >= SILENCE_FLUSH_MS) {
        flushUtterance(true);
      } else if (utteranceSamples >= maxSamples) {
        flushUtterance(false);
      }
    } else {
      pushPreRoll(pcm);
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
      flushUtterance(false);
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
