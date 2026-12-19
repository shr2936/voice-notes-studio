import type { AudioLike, MediaRecorderLike, PlayerEnv, RecorderEnv, StreamLike } from '../../src/core/env';

export function fakeRecorderEnv() {
  let time = 0;
  const track = { stopped: false, stop() { this.stopped = true; }, onended: null as ((ev: Event) => void) | null };
  const stream: StreamLike = { getTracks: () => [track] };
  const media: MediaRecorderLike & { calls: string[] } = {
    calls: [],
    mimeType: 'audio/webm',
    ondataavailable: null,
    onstop: null,
    onerror: null,
    start() { this.calls.push('start'); },
    pause() { this.calls.push('pause'); },
    resume() { this.calls.push('resume'); },
    stop() {
      this.calls.push('stop');
      this.ondataavailable?.({ data: new Blob(['abc']) });
      this.onstop?.(new Event('stop'));
    },
  };
  let meterClosed = false;
  const env: RecorderEnv = {
    getUserMedia: async () => stream,
    createMediaRecorder: () => media,
    createLevelMeter: () => ({ read: () => 0.5, close: () => void (meterClosed = true) }),
    now: () => time,
  };
  return { env, media, track, stream, advance: (ms: number) => void (time += ms), meterClosed: () => meterClosed };
}

export function fakePlayerEnv() {
  const elements: (AudioLike & { paused: boolean })[] = [];
  const revoked: string[] = [];
  let playImpl = async () => {};
  const env: PlayerEnv = {
    createAudio() {
      const el: AudioLike & { paused: boolean } = {
        src: '',
        currentTime: 0,
        playbackRate: 1,
        paused: true,
        onended: null,
        onerror: null,
        onpause: null,
        play() { this.paused = false; return playImpl(); },
        pause() { this.paused = true; },
      };
      elements.push(el);
      return el;
    },
    createUrl: () => `blob:${elements.length}`,
    revokeUrl: (url) => void revoked.push(url),
    frame: () => () => {},
  };
  return { env, elements, revoked, setPlay: (impl: () => Promise<void>) => void (playImpl = impl) };
}
