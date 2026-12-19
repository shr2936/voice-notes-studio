/**
 * Reduce PCM samples to `buckets` peak amplitudes in 0..1. O(samples), no allocation
 * beyond the result. Integer boundaries cover every sample exactly once.
 */
export function computePeaks(samples: Float32Array, buckets: number): number[] {
  const count = Math.min(buckets, samples.length);
  const peaks = new Array<number>(count);
  for (let b = 0; b < count; b++) {
    const from = Math.floor((b * samples.length) / count);
    const to = Math.floor(((b + 1) * samples.length) / count);
    let max = 0;
    for (let i = from; i < to; i++) {
      const v = Math.abs(samples[i]!);
      if (v > max) max = v;
    }
    peaks[b] = Math.min(1, max);
  }
  return peaks;
}
