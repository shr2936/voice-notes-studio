import { describe, expect, it } from 'vitest';
import { transition, type RecorderEvent, type RecorderState } from '../../src/core/machine';

const run = (...events: RecorderEvent['type'][]) =>
  events.reduce<RecorderState>((s, type) => transition(s, { type } as RecorderEvent), { status: 'idle' });

describe('recorder state machine', () => {
  it('follows the normal capture path', () => {
    expect(run('START', 'GRANTED', 'PAUSE', 'RESUME', 'STOP').status).toBe('stopping');
    expect(run('START', 'GRANTED', 'STOP', 'FINISHED').status).toBe('idle');
  });

  it('returns the same object for an illegal event', () => {
    const idle: RecorderState = { status: 'idle' };
    for (const type of ['PAUSE', 'RESUME', 'STOP', 'GRANTED', 'FINISHED', 'CANCEL'] as const) {
      expect(transition(idle, { type })).toBe(idle);
    }
  });

  it('records the failure reason and allows retrying', () => {
    const failed = transition({ status: 'requesting' }, { type: 'FAIL', error: 'permission-denied' });
    expect(failed).toEqual({ status: 'error', error: 'permission-denied' });
    expect(transition(failed, { type: 'START' }).status).toBe('requesting');
  });

  it('ignores failures when nothing is in progress', () => {
    const idle: RecorderState = { status: 'idle' };
    expect(transition(idle, { type: 'FAIL', error: 'recording-failed' })).toBe(idle);
  });
});
