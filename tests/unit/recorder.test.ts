import { describe, expect, it, vi } from 'vitest';
import { classify, createRecorder } from '../../src/core/recorder';
import { fakeRecorderEnv } from './fakes';

describe('recorder controller', () => {
  it('excludes paused time from the duration and releases the microphone', async () => {
    const fake = fakeRecorderEnv();
    const onTake = vi.fn();
    const recorder = createRecorder(fake.env, onTake);
    await recorder.start();
    fake.advance(1000);
    recorder.pause();
    fake.advance(5000);
    recorder.resume();
    fake.advance(500);
    recorder.stop();
    expect(onTake).toHaveBeenCalledOnce();
    expect(onTake.mock.calls[0]![0].durationMs).toBe(1500);
    expect(onTake.mock.calls[0]![0].blob.size).toBe(3);
    expect(fake.track.stopped).toBe(true);
    expect(fake.meterClosed()).toBe(true);
    expect(recorder.getSnapshot().status).toBe('idle');
  });

  it('stops a late-arriving stream if cancelled during the permission prompt', async () => {
    const fake = fakeRecorderEnv();
    let grant!: () => void;
    fake.env.getUserMedia = () => new Promise((resolve) => (grant = () => resolve(fake.stream)));
    const recorder = createRecorder(fake.env, vi.fn());
    const starting = recorder.start();
    recorder.cancel();
    grant();
    await starting;
    expect(fake.track.stopped).toBe(true);
    expect(fake.media.calls).toEqual([]);
    expect(recorder.getSnapshot().status).toBe('idle');
  });

  it('ignores a second start while one is pending', async () => {
    const fake = fakeRecorderEnv();
    const getUserMedia = vi.fn(fake.env.getUserMedia);
    fake.env.getUserMedia = getUserMedia;
    const recorder = createRecorder(fake.env, vi.fn());
    await Promise.all([recorder.start(), recorder.start()]);
    expect(getUserMedia).toHaveBeenCalledOnce();
  });

  it('discards audio on cancel', async () => {
    const fake = fakeRecorderEnv();
    const onTake = vi.fn();
    const recorder = createRecorder(fake.env, onTake);
    await recorder.start();
    recorder.cancel();
    expect(onTake).not.toHaveBeenCalled();
    expect(fake.track.stopped).toBe(true);
  });

  it('saves what it has when the input device goes away', async () => {
    const fake = fakeRecorderEnv();
    const onTake = vi.fn();
    const recorder = createRecorder(fake.env, onTake);
    await recorder.start();
    fake.advance(800);
    fake.track.onended!(new Event('ended'));
    expect(onTake.mock.calls[0]![0].durationMs).toBe(800);
  });

  it('keeps the take when the MediaRecorder stops by itself', async () => {
    const fake = fakeRecorderEnv();
    const onTake = vi.fn();
    const recorder = createRecorder(fake.env, onTake);
    await recorder.start();
    fake.advance(300);
    fake.media.stop();
    expect(onTake.mock.calls[0]![0].durationMs).toBe(300);
    expect(recorder.getSnapshot().status).toBe('idle');
  });

  it('maps permission failures to an error state', async () => {
    const fake = fakeRecorderEnv();
    fake.env.getUserMedia = () => Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' }));
    const recorder = createRecorder(fake.env, vi.fn());
    await recorder.start();
    expect(recorder.getSnapshot()).toEqual({ status: 'error', error: 'permission-denied' });
  });

  it('releases the stream when the encoder cannot be created', async () => {
    const fake = fakeRecorderEnv();
    fake.env.createMediaRecorder = () => {
      throw new Error('nope');
    };
    const recorder = createRecorder(fake.env, vi.fn());
    await recorder.start();
    expect(recorder.getSnapshot()).toEqual({ status: 'error', error: 'unsupported' });
    expect(fake.track.stopped).toBe(true);
  });

  it('classifies DOMException names', () => {
    expect(classify({ name: 'NotFoundError' })).toBe('no-microphone');
    expect(classify(new TypeError())).toBe('unsupported');
    expect(classify(null)).toBe('recording-failed');
  });
});
