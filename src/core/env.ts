/**
 * The narrow slice of browser APIs the controllers need. Injecting it keeps the core
 * free of globals, so races and failures can be reproduced in Node with fakes.
 */
export interface StreamLike {
  getTracks(): { stop(): void; onended: ((ev: Event) => void) | null }[];
}

export interface MediaRecorderLike {
  readonly mimeType: string;
  ondataavailable: ((ev: { data: Blob }) => void) | null;
  onstop: ((ev: Event) => void) | null;
  onerror: ((ev: Event) => void) | null;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
}

export interface LevelMeter {
  /** Peak amplitude of the most recent audio frame, 0..1. */
  read(): number;
  close(): void;
}

export interface RecorderEnv {
  getUserMedia(): Promise<StreamLike>;
  createMediaRecorder(stream: StreamLike): MediaRecorderLike;
  createLevelMeter(stream: StreamLike): LevelMeter;
  now(): number;
}

export interface AudioLike {
  src: string;
  currentTime: number;
  playbackRate: number;
  onended: ((ev: Event) => void) | null;
  onerror: ((ev: Event | string) => void) | null;
  onpause: ((ev: Event) => void) | null;
  play(): Promise<void>;
  pause(): void;
}

export interface PlayerEnv {
  createAudio(): AudioLike;
  createUrl(blob: Blob): string;
  revokeUrl(url: string): void;
  /** Calls back once before the next paint; returns a cancel function. */
  frame(callback: () => void): () => void;
}
