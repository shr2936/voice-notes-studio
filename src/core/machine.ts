/**
 * The recorder's lifecycle as a pure function. Every legal transition is listed here;
 * anything else returns the same state object, which the controller treats as "ignore".
 */
export type RecorderError = 'permission-denied' | 'no-microphone' | 'unsupported' | 'recording-failed';

export type RecorderState =
  | { status: 'idle' }
  | { status: 'requesting' }
  | { status: 'recording' }
  | { status: 'paused' }
  | { status: 'stopping' }
  | { status: 'error'; error: RecorderError };

export type RecorderEvent =
  | { type: 'START' }
  | { type: 'GRANTED' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'STOP' }
  | { type: 'FINISHED' }
  | { type: 'CANCEL' }
  | { type: 'FAIL'; error: RecorderError };

type Status = RecorderState['status'];
type SimpleEvent = Exclude<RecorderEvent['type'], 'FAIL'>;
type SimpleStatus = Exclude<Status, 'error'>;

const table: Record<Status, Partial<Record<SimpleEvent, SimpleStatus>>> = {
  idle: { START: 'requesting' },
  requesting: { GRANTED: 'recording', CANCEL: 'idle' },
  recording: { PAUSE: 'paused', STOP: 'stopping', CANCEL: 'idle' },
  paused: { RESUME: 'recording', STOP: 'stopping', CANCEL: 'idle' },
  stopping: { FINISHED: 'idle', CANCEL: 'idle' },
  error: { START: 'requesting', CANCEL: 'idle' },
};

export function transition(state: RecorderState, event: RecorderEvent): RecorderState {
  if (event.type === 'FAIL') {
    const busy = state.status !== 'idle' && state.status !== 'error';
    return busy ? { status: 'error', error: event.error } : state;
  }
  const next = table[state.status][event.type];
  return next ? { status: next } : state;
}
