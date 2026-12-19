import type { AudioLike, PlayerEnv } from './env';
import { createStore } from './store';

export type PlayerStatus = 'empty' | 'paused' | 'playing' | 'error';

export interface PlayerState {
  status: PlayerStatus;
  id: string | null;
  positionMs: number;
  durationMs: number;
  rate: number;
}

export type Player = ReturnType<typeof createPlayer>;

/**
 * Duration comes from the caller, not the media element: Chromium reports Infinity
 * for MediaRecorder WebM because the container is written without a duration.
 */
export function createPlayer(env: PlayerEnv) {
  const store = createStore<PlayerState>({ status: 'empty', id: null, positionMs: 0, durationMs: 0, rate: 1 });
  const patch = (next: Partial<PlayerState>) => store.set({ ...store.getSnapshot(), ...next });

  let audio: AudioLike | null = null;
  let url: string | null = null;
  let cancelFrame: (() => void) | null = null;

  const stopTicking = () => {
    cancelFrame?.();
    cancelFrame = null;
  };

  const position = () => Math.min((audio?.currentTime ?? 0) * 1000, store.getSnapshot().durationMs);

  const tick = () => {
    patch({ positionMs: position() });
    cancelFrame = env.frame(tick);
  };

  function unload() {
    stopTicking();
    if (audio) {
      audio.onended = audio.onerror = audio.onpause = null;
      audio.pause();
      audio = null;
    }
    if (url) env.revokeUrl(url);
    url = null;
    patch({ status: 'empty', id: null, positionMs: 0, durationMs: 0 });
  }

  function load(id: string, blob: Blob, durationMs: number) {
    unload();
    const el = env.createAudio();
    url = env.createUrl(blob);
    el.src = url;
    el.playbackRate = store.getSnapshot().rate;
    el.onended = () => {
      stopTicking();
      patch({ status: 'paused', positionMs: durationMs });
    };
    el.onerror = () => {
      stopTicking();
      patch({ status: 'error' });
    };
    // The OS or a headset button can pause us without going through pause().
    el.onpause = () => {
      if (store.getSnapshot().status !== 'playing') return;
      stopTicking();
      patch({ status: 'paused', positionMs: position() });
    };
    audio = el;
    patch({ status: 'paused', id, durationMs });
  }

  function seek(ms: number) {
    if (!audio) return;
    const clamped = Math.max(0, Math.min(ms, store.getSnapshot().durationMs));
    audio.currentTime = clamped / 1000;
    patch({ positionMs: clamped });
  }

  async function play() {
    const el = audio;
    const { status, positionMs, durationMs } = store.getSnapshot();
    if (!el || status !== 'paused') return;
    if (positionMs >= durationMs) seek(0);
    patch({ status: 'playing' });
    try {
      await el.play();
    } catch {
      // A rejection for an element we have since replaced or paused is not an error.
      if (el === audio && store.getSnapshot().status === 'playing') patch({ status: 'error' });
      return;
    }
    if (el === audio && store.getSnapshot().status === 'playing') {
      stopTicking();
      tick();
    }
  }

  function pause() {
    if (store.getSnapshot().status !== 'playing') return;
    stopTicking();
    patch({ status: 'paused', positionMs: position() });
    audio?.pause();
  }

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    load,
    unload,
    play,
    pause,
    seek,
    toggle: () => (store.getSnapshot().status === 'playing' ? pause() : void play()),
    setRate(rate: number) {
      if (audio) audio.playbackRate = rate;
      patch({ rate });
    },
  };
}
