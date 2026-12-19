import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { PlayerEnv, RecorderEnv } from '../core/env';
import { createPlayer } from '../core/player';
import { createRecorder, type Take } from '../core/recorder';
import type { Store } from '../core/store';

export const useStore = <T>(store: Store<T>) => useSyncExternalStore(store.subscribe, store.getSnapshot);

export function useRecorder(env: RecorderEnv, onTake: (take: Take) => void) {
  // The controller outlives renders, so it reads the latest callback through a ref.
  const latest = useRef(onTake);
  latest.current = onTake;
  const recorder = useMemo(() => createRecorder(env, (take) => latest.current(take)), [env]);
  useEffect(() => () => recorder.dispose(), [recorder]);
  return [useStore(recorder), recorder] as const;
}

export function usePlayer(env: PlayerEnv) {
  const player = useMemo(() => createPlayer(env), [env]);
  useEffect(() => () => player.unload(), [player]);
  return [useStore(player), player] as const;
}

/** A value mirrored to localStorage; storage being unavailable only costs persistence. */
export function usePreference<T extends string>(key: string, allowed: readonly T[], initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key) as T | null;
      return stored && allowed.includes(stored) ? stored : initial();
    } catch {
      return initial();
    }
  });
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        /* storage blocked */
      }
    },
    [key],
  );
  return [value, set] as const;
}
