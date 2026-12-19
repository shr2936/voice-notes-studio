import type { LevelMeter, MediaRecorderLike, RecorderEnv, StreamLike } from './env';
import { transition, type RecorderError, type RecorderEvent, type RecorderState } from './machine';
import { createStore } from './store';

export interface Take {
  blob: Blob;
  durationMs: number;
}

export type Recorder = ReturnType<typeof createRecorder>;

export function createRecorder(env: RecorderEnv, onTake: (take: Take) => void) {
  const store = createStore<RecorderState>({ status: 'idle' });

  let stream: StreamLike | null = null;
  let media: MediaRecorderLike | null = null;
  let meter: LevelMeter | null = null;
  let chunks: Blob[] = [];
  let bankedMs = 0;
  let segmentStart: number | null = null;
  // Bumped on every start and teardown. Async callbacks from an older session compare and bail.
  let session = 0;

  const send = (event: RecorderEvent): boolean => {
    const prev = store.getSnapshot();
    const next = transition(prev, event);
    store.set(next);
    return next !== prev;
  };

  const elapsedMs = () => bankedMs + (segmentStart === null ? 0 : env.now() - segmentStart);

  const bankSegment = () => {
    bankedMs = elapsedMs();
    segmentStart = null;
  };

  const release = () => {
    session++;
    if (media) media.ondataavailable = media.onstop = media.onerror = null;
    meter?.close();
    stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    media = meter = stream = null;
    chunks = [];
    segmentStart = null;
  };

  const fail = (error: RecorderError) => {
    release();
    send({ type: 'FAIL', error });
  };

  async function start(): Promise<void> {
    if (!send({ type: 'START' })) return;
    const mine = ++session;
    bankedMs = 0;

    let granted: StreamLike;
    try {
      granted = await env.getUserMedia();
    } catch (cause) {
      if (mine === session) fail(classify(cause));
      return;
    }
    if (mine !== session) {
      // Cancelled while the permission prompt was open: never leave the mic live.
      granted.getTracks().forEach((t) => t.stop());
      return;
    }

    stream = granted;
    try {
      media = env.createMediaRecorder(granted);
      meter = env.createLevelMeter(granted);
      media.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      media.onerror = () => fail('recording-failed');
      media.onstop = finish;
      media.start();
    } catch {
      fail('unsupported');
      return;
    }
    // Device unplugged or permission revoked: keep what was captured.
    granted.getTracks().forEach((t) => (t.onended = stop));
    segmentStart = env.now();
    send({ type: 'GRANTED' });
  }

  function finish() {
    // The recorder can stop on its own when the track ends, before stop() is called.
    if (send({ type: 'STOP' })) bankSegment();
    const take: Take = {
      blob: new Blob(chunks, { type: media?.mimeType || chunks[0]?.type || 'audio/webm' }),
      durationMs: Math.round(bankedMs),
    };
    release();
    send({ type: 'FINISHED' });
    if (take.blob.size > 0) onTake(take);
  }

  function stop() {
    if (!send({ type: 'STOP' })) return;
    bankSegment();
    media?.stop();
  }

  return {
    subscribe: store.subscribe,
    getSnapshot: store.getSnapshot,
    start,
    stop,
    pause() {
      if (!send({ type: 'PAUSE' })) return;
      bankSegment();
      media?.pause();
    },
    resume() {
      if (!send({ type: 'RESUME' })) return;
      segmentStart = env.now();
      media?.resume();
    },
    cancel() {
      if (send({ type: 'CANCEL' })) release();
    },
    dispose() {
      send({ type: 'CANCEL' });
      release();
    },
    elapsedMs,
    level: () => (store.getSnapshot().status === 'recording' ? (meter?.read() ?? 0) : 0),
  };
}

export function classify(cause: unknown): RecorderError {
  const name = (cause as { name?: string } | null)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'permission-denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-microphone';
  if (name === 'NotSupportedError' || name === 'TypeError') return 'unsupported';
  return 'recording-failed';
}
