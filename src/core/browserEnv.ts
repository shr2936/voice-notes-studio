import type { AudioLike, MediaRecorderLike, PlayerEnv, RecorderEnv } from './env';

const MIME_PREFERENCE = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];

export const browserRecorderEnv: RecorderEnv = {
  getUserMedia() {
    // Undefined on insecure origins (plain http on a LAN address).
    if (!navigator.mediaDevices) return Promise.reject(new TypeError('mediaDevices unavailable'));
    return navigator.mediaDevices.getUserMedia({ audio: true });
  },
  createMediaRecorder(stream) {
    const mimeType = MIME_PREFERENCE.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream as MediaStream, mimeType ? { mimeType } : {});
    // The DOM's handler types are wider than the slice we use; this is the one adapter point.
    return recorder as unknown as MediaRecorderLike;
  },
  createLevelMeter(stream) {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(stream as MediaStream).connect(analyser);
    const frame = new Float32Array(analyser.fftSize);
    return {
      read() {
        analyser.getFloatTimeDomainData(frame);
        let max = 0;
        for (const v of frame) max = Math.max(max, Math.abs(v));
        return Math.min(1, max);
      },
      close: () => void context.close(),
    };
  },
  now: () => performance.now(),
};

export const browserPlayerEnv: PlayerEnv = {
  createAudio: () => new Audio() as unknown as AudioLike,
  createUrl: (blob) => URL.createObjectURL(blob),
  revokeUrl: (url) => URL.revokeObjectURL(url),
  frame(callback) {
    const handle = requestAnimationFrame(callback);
    return () => cancelAnimationFrame(handle);
  },
};
