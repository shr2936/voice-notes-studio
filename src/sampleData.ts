import { PEAK_BUCKETS } from './core/analyze';
import type { NewRecording } from './core/db';
import { computePeaks } from './core/peaks';

const RATE = 8000;

/** A short synthetic tone as 16-bit mono WAV. Exists to exercise the list at scale. */
function tone(seconds: number, hz: number) {
  const samples = new Float32Array(Math.round(RATE * seconds));
  for (let i = 0; i < samples.length; i++) {
    const envelope = Math.abs(Math.sin((i / samples.length) * Math.PI * 5));
    samples[i] = Math.sin((2 * Math.PI * hz * i) / RATE) * envelope * 0.25;
  }
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const ascii = (at: number, text: string) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, s * 0x7fff, true));
  return { blob: new Blob([view.buffer], { type: 'audio/wav' }), peaks: computePeaks(samples, PEAK_BUCKETS) };
}

export function sampleRecordings(count: number, name: (n: number) => string, now = Date.now()): NewRecording[] {
  // A handful of distinct clips reused across rows keeps generation instant.
  const clips = Array.from({ length: 8 }, (_, i) => ({ seconds: 1 + i * 0.25, ...tone(1 + i * 0.25, 220 + i * 55) }));
  return Array.from({ length: count }, (_, i) => {
    const clip = clips[i % clips.length]!;
    return {
      meta: {
        id: crypto.randomUUID(),
        name: name(i + 1),
        // Spaced into the past so samples sort below anything just recorded.
        createdAt: now - (i + 1) * 3_600_000,
        durationMs: clip.seconds * 1000,
        size: clip.blob.size,
        peaks: clip.peaks,
        sample: true,
      },
      audio: clip.blob,
    };
  });
}
