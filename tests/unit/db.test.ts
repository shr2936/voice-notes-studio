import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { openRepository, type NewRecording, type Repository } from '../../src/core/db';

const item = (id: string, createdAt: number): NewRecording => ({
  meta: { id, name: id, createdAt, durationMs: 1000, size: 3, peaks: [0.5] },
  audio: new Blob(['abc'], { type: 'audio/webm' }),
});

describe('repository', () => {
  let factory: IDBFactory;
  let repo: Repository;
  beforeEach(() => {
    factory = new IDBFactory();
    repo = openRepository(factory);
  });

  it('lists newest first and round-trips audio', async () => {
    await repo.add([item('old', 1), item('new', 2)]);
    expect((await repo.list()).map((r) => r.id)).toEqual(['new', 'old']);
    expect(await (await repo.audio('old'))!.text()).toBe('abc');
  });

  it('persists across connections', async () => {
    await repo.add([item('a', 1)]);
    await repo.close();
    expect(await openRepository(factory).list()).toHaveLength(1);
  });

  it('renames without touching audio, and deletes both', async () => {
    await repo.add([item('a', 1)]);
    const [meta] = await repo.list();
    await repo.update({ ...meta!, name: 'renamed' });
    expect((await repo.list())[0]!.name).toBe('renamed');
    await repo.remove('a');
    expect(await repo.list()).toEqual([]);
    expect(await repo.audio('a')).toBeUndefined();
  });

  it('writes nothing if any item in a batch fails', async () => {
    const bad = item('b', 2);
    bad.meta.peaks = [(() => {}) as unknown as number]; // not structured-cloneable
    await expect(repo.add([item('a', 1), bad])).rejects.toThrow();
    expect(await repo.list()).toEqual([]);
    expect(await repo.audio('a')).toBeUndefined();
  });
});
