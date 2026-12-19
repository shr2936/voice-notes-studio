import { computePeaks } from './peaks';

export interface PeaksRequest {
  samples: Float32Array;
  buckets: number;
}

self.onmessage = (ev: MessageEvent<PeaksRequest>) => {
  self.postMessage(computePeaks(ev.data.samples, ev.data.buckets));
};
