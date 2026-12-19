import { describe, expect, it } from 'vitest';
import { computePeaks } from '../../src/core/peaks';
import { visibleIndexes } from '../../src/core/virtual';

describe('computePeaks', () => {
  it('takes the absolute maximum per bucket', () => {
    expect(computePeaks(Float32Array.from([0, -0.5, 0.25, 0.1]), 2)).toEqual([0.5, 0.25]);
  });
  it('does not drop tail samples when the length is not a multiple', () => {
    const samples = new Float32Array(1001);
    samples[1000] = 1;
    expect(computePeaks(samples, 160).at(-1)).toBe(1);
  });
  it('handles fewer samples than buckets, empty input and clipping', () => {
    expect(computePeaks(Float32Array.from([2]), 8)).toEqual([1]);
    expect(computePeaks(new Float32Array(), 8)).toEqual([]);
  });
});

describe('visibleIndexes', () => {
  const base = { viewportHeight: 100, rowHeight: 10, count: 1000, overscan: 2 };
  it('renders the viewport plus overscan', () => {
    const indexes = visibleIndexes({ ...base, scrollTop: 500 });
    expect([indexes[0], indexes.at(-1)]).toEqual([48, 62]);
  });
  it('keeps the active row mounted when scrolled away, in DOM order', () => {
    expect(visibleIndexes({ ...base, scrollTop: 500 }, 3)[0]).toBe(3);
    expect(visibleIndexes({ ...base, scrollTop: 500 }, 900).at(-1)).toBe(900);
  });
  it('is empty for an empty list', () => {
    expect(visibleIndexes({ ...base, count: 0, scrollTop: 0 }, 0)).toEqual([]);
  });
});
