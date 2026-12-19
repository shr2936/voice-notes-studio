import { useCallback, useEffect, useState } from 'react';
import type { NewRecording, Recording, Repository } from '../core/db';

const newestFirst = (a: Recording, b: Recording) => b.createdAt - a.createdAt;

/** Repository-backed list. State changes only after the write commits. */
export function useRecordings(repo: Repository) {
  const [items, setItems] = useState<Recording[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    repo.list().then(
      (rows) => {
        setItems(rows);
        setStatus('ready');
      },
      () => setStatus('failed'),
    );
  }, [repo]);

  const add = useCallback(
    async (added: NewRecording[]) => {
      await repo.add(added);
      setItems((prev) => [...prev, ...added.map((a) => a.meta)].sort(newestFirst));
    },
    [repo],
  );
  const update = useCallback(
    async (recording: Recording) => {
      await repo.update(recording);
      setItems((prev) => prev.map((r) => (r.id === recording.id ? recording : r)));
    },
    [repo],
  );
  const remove = useCallback(
    async (id: string) => {
      await repo.remove(id);
      setItems((prev) => prev.filter((r) => r.id !== id));
    },
    [repo],
  );

  return { items, status, add, update, remove };
}
