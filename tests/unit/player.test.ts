import { describe, expect, it } from 'vitest';
import { createPlayer } from '../../src/core/player';
import { fakePlayerEnv } from './fakes';

const blob = new Blob(['x']);

describe('player controller', () => {
  it('clamps seeks to the known duration', () => {
    const fake = fakePlayerEnv();
    const player = createPlayer(fake.env);
    player.load('a', blob, 2000);
    player.seek(9000);
    expect(player.getSnapshot().positionMs).toBe(2000);
    player.seek(-5);
    expect(player.getSnapshot().positionMs).toBe(0);
  });

  it('restarts from zero when played at the end', async () => {
    const fake = fakePlayerEnv();
    const player = createPlayer(fake.env);
    player.load('a', blob, 2000);
    player.seek(2000);
    await player.play();
    expect(fake.elements[0]!.currentTime).toBe(0);
    expect(player.getSnapshot().status).toBe('playing');
  });

  it('revokes the object URL and silences the old element when switching', async () => {
    const fake = fakePlayerEnv();
    const player = createPlayer(fake.env);
    player.load('a', blob, 1000);
    await player.play();
    player.load('b', blob, 1000);
    expect(fake.elements[0]!.paused).toBe(true);
    expect(fake.revoked).toHaveLength(1);
    expect(player.getSnapshot()).toMatchObject({ id: 'b', status: 'paused' });
  });

  it('does not report an error for a play() interrupted by a newer load', async () => {
    const fake = fakePlayerEnv();
    let reject!: (e: Error) => void;
    fake.setPlay(() => new Promise<void>((_, r) => (reject = r)));
    const player = createPlayer(fake.env);
    player.load('a', blob, 1000);
    const playing = player.play();
    player.load('b', blob, 1000);
    reject(new Error('AbortError'));
    await playing;
    expect(player.getSnapshot()).toMatchObject({ id: 'b', status: 'paused' });
  });

  it('keeps the playback rate across recordings', () => {
    const fake = fakePlayerEnv();
    const player = createPlayer(fake.env);
    player.setRate(1.5);
    player.load('a', blob, 1000);
    expect(fake.elements[0]!.playbackRate).toBe(1.5);
  });
});
