import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { analyzePeaks } from '../core/analyze';
import { browserPlayerEnv, browserRecorderEnv } from '../core/browserEnv';
import type { Recording, Repository } from '../core/db';
import type { RecorderState } from '../core/machine';
import type { Take } from '../core/recorder';
import { createTranslator, detectLocale, I18nContext, locales, type Locale, type Translator } from '../i18n';
import { usePlayer, usePreference, useRecorder } from '../react/hooks';
import { useAnnouncer } from '../react/useAnnouncer';
import { useRecordings } from '../react/useRecordings';
import { useShortcuts } from '../react/useShortcuts';
import { sampleRecordings } from '../sampleData';
import { ConfirmDialog } from './ConfirmDialog';
import { PlayerPanel } from './PlayerPanel';
import { RecorderPanel } from './RecorderPanel';
import { RecordingList, type ListHandle } from './RecordingList';

const THEMES = ['system', 'light', 'dark'] as const;
const LOCALES = Object.keys(locales) as Locale[];

export function App({ repo }: { repo: Repository }) {
  const [locale, setLocale] = usePreference<Locale>('locale', LOCALES, () => detectLocale(navigator.languages));
  const [theme, setTheme] = usePreference<(typeof THEMES)[number]>('theme', THEMES, () => 'system');
  const [shortcuts, setShortcuts] = usePreference<'on' | 'off'>('shortcuts', ['on', 'off'], () => 'on');
  const t = useMemo(() => createTranslator(locale), [locale]);

  useLayoutEffect(() => {
    document.documentElement.lang = t.locale;
    document.documentElement.dir = t.dir;
    document.documentElement.dataset.theme = theme;
    document.title = t.m.appName;
  }, [t, theme]);

  const [message, announce] = useAnnouncer();
  const { items, status, add, update, remove } = useRecordings(repo);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Recording | null>(null);
  const [failure, setFailure] = useState<'errorSave' | 'errorPlayback' | null>(null);
  const list = useRef<ListHandle>(null);
  const [playerState, player] = usePlayer(browserPlayerEnv);
  const selected = items.find((r) => r.id === selectedId);

  // The selection as of right now, for async work that started under an older one.
  const wanted = useRef<string | null>(null);
  wanted.current = selectedId;

  const select = useCallback((id: string | null) => {
    wanted.current = id;
    setRenaming(false);
    setSelectedId(id);
  }, []);

  // Load the selected audio eagerly so the waveform can be seeked before the first play.
  const load = useCallback(
    async (recording: Recording): Promise<'loaded' | 'superseded' | 'missing'> => {
      if (player.getSnapshot().id === recording.id) return 'loaded';
      const blob = await repo.audio(recording.id).catch(() => undefined);
      // A slow read for an earlier selection must not replace the current one.
      if (wanted.current !== recording.id) return 'superseded';
      if (!blob) return 'missing';
      // Another caller may have loaded it while we were reading.
      if (player.getSnapshot().id !== recording.id) player.load(recording.id, blob, recording.durationMs);
      return 'loaded';
    },
    [player, repo],
  );
  useEffect(() => {
    if (player.getSnapshot().id !== selectedId) player.unload();
    if (selected) void load(selected);
  }, [selected?.id, load, player]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = async (recording: Recording) => {
    if (recording.id !== selectedId) select(recording.id);
    const outcome = await load(recording);
    if (outcome === 'missing') setFailure('errorPlayback');
    else if (outcome === 'loaded') player.toggle();
  };

  const saveTake = async ({ blob, durationMs }: Take) => {
    const createdAt = Date.now();
    const name = t.fill(t.m.defaultName, { date: t.date(createdAt) });
    // A waveform is decoration: failing to decode must not lose the audio.
    const peaks = await analyzePeaks(blob).catch(() => []);
    const meta: Recording = { id: crypto.randomUUID(), name, createdAt, durationMs, size: blob.size, peaks };
    try {
      await add([{ meta, audio: blob }]);
    } catch {
      setFailure('errorSave');
      return;
    }
    setFailure(null);
    select(meta.id);
    announce(t.fill(t.m.saved, { name }));
    // Ask the browser not to evict recordings under storage pressure.
    void navigator.storage?.persist?.();
  };

  const [recorderState, recorder] = useRecorder(browserRecorderEnv, saveTake);
  useRecorderAnnouncements(recorderState.status, announce, t.m);

  // Don't play audio into the microphone.
  useEffect(() => {
    if (recorderState.status === 'requesting') player.pause();
  }, [recorderState.status, player]);

  const confirmDelete = async () => {
    const target = pendingDelete!;
    const index = items.findIndex((r) => r.id === target.id);
    const neighbour = items[index + 1] ?? items[index - 1];
    setPendingDelete(null);
    await remove(target.id);
    select(neighbour?.id ?? null);
    announce(t.fill(t.m.deleted, { name: target.name }));
    // The control that opened the dialog may be gone, so choose where focus lands.
    requestAnimationFrame(() => {
      if (neighbour) list.current?.focus();
      else document.getElementById('record-button')?.focus();
    });
  };

  const closeRename = (value: boolean) => {
    setRenaming(value);
    if (!value) list.current?.focus();
  };

  const rename = async (name: string) => {
    if (!selected) return;
    await update({ ...selected, name });
    closeRename(false);
    announce(t.fill(t.m.renamed, { name }));
  };

  const download = async () => {
    if (!selected) return;
    const blob = await repo.audio(selected.id);
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const extension = /audio\/(\w+)/.exec(blob.type)?.[1] ?? 'webm';
    link.download = `${selected.name.replace(/[\\/:*?"<>|]+/g, '-')}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  const addSamples = async () => {
    const offset = items.filter((r) => r.sample).length;
    const batch = sampleRecordings(500, (n) => t.fill(t.m.sampleName, { n: t.number(offset + n) }));
    try {
      await add(batch);
      announce(t.count(items.length + batch.length));
    } catch {
      setFailure('errorSave');
    }
  };

  useShortcuts(!pendingDelete && shortcuts === 'on', {
    r: () => {
      const { status } = recorder.getSnapshot();
      if (status === 'recording' || status === 'paused') recorder.stop();
      else void recorder.start();
    },
    p: () => (recorder.getSnapshot().status === 'paused' ? recorder.resume() : recorder.pause()),
    k: () => void (selected && play(selected)),
  });

  return (
    <I18nContext.Provider value={t}>
      <a className="skip" href="#recordings">
        {t.m.skip}
      </a>
      <header>
        <div>
          <h1>{t.m.appName}</h1>
          <p className="muted">{t.m.tagline}</p>
        </div>
        <div className="settings">
          <label className="inline">
            {t.m.language}
            <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
              {LOCALES.map((code) => (
                <option key={code} value={code} lang={code}>
                  {locales[code].label}
                </option>
              ))}
            </select>
          </label>
          <label className="inline">
            {t.m.theme}
            <select value={theme} onChange={(e) => setTheme(e.target.value as (typeof THEMES)[number])}>
              <option value="system">{t.m.themeSystem}</option>
              <option value="light">{t.m.themeLight}</option>
              <option value="dark">{t.m.themeDark}</option>
            </select>
          </label>
        </div>
      </header>
      <main>
        <div className="column">
          <RecorderPanel state={recorderState} recorder={recorder} />
          {(failure || status === 'failed') && (
            <p className="error" role="alert">
              {t.m[failure ?? 'errorLoad']}
            </p>
          )}
          <PlayerPanel
            recording={selected}
            state={playerState}
            player={player}
            theme={theme}
            renaming={renaming}
            setRenaming={closeRename}
            onRename={(name) => void rename(name)}
            onPlay={() => selected && void play(selected)}
            onDownload={() => void download()}
            onDelete={() => selected && setPendingDelete(selected)}
          />
          <details className="card">
            <summary>{t.m.shortcuts}</summary>
            <label className="inline">
              <input
                type="checkbox"
                checked={shortcuts === 'on'}
                onChange={(e) => setShortcuts(e.target.checked ? 'on' : 'off')}
              />
              {t.m.enableShortcuts}
            </label>
            <ul>
              <li>{t.m.shortcutRecord}</li>
              <li>{t.m.shortcutPause}</li>
              <li>{t.m.shortcutPlay}</li>
            </ul>
          </details>
        </div>
        <section className="card" id="recordings" tabIndex={-1} aria-labelledby="recordings-heading">
          <div className="library-head">
            <h2 id="recordings-heading">{t.m.recordings}</h2>
            <span className="muted" data-testid="count">
              {t.count(items.length)}
            </span>
          </div>
          <p id="list-help" className="muted small">
            {t.m.listHelp}
          </p>
          {items.length > 0 ? (
            <RecordingList
              ref={list}
              items={items}
              selectedId={selectedId}
              onSelect={select}
              onPlay={(id) => {
                const recording = items.find((r) => r.id === id);
                if (recording) void play(recording);
              }}
              onRename={() => setRenaming(true)}
              onDelete={(id) => setPendingDelete(items.find((r) => r.id === id) ?? null)}
            />
          ) : (
            status === 'ready' && <p className="muted">{t.m.empty}</p>
          )}
          <button type="button" onClick={() => void addSamples()}>
            {t.m.addSamples}
          </button>
        </section>
      </main>
      <div className="sr-only" role="status" data-testid="announcer">
        {message}
      </div>
      {pendingDelete && (
        <ConfirmDialog
          message={t.fill(t.m.confirmDelete, { name: pendingDelete.name })}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </I18nContext.Provider>
  );
}

function useRecorderAnnouncements(
  status: RecorderState['status'],
  announce: (text: string) => void,
  m: Translator['m'],
) {
  const previous = useRef(status);
  useEffect(() => {
    const from = previous.current;
    if (from === status) return;
    previous.current = status;
    if (status === 'recording') announce(from === 'paused' ? m.recordingResumed : m.recordingStarted);
    else if (status === 'paused') announce(m.recordingPaused);
    // Leaving a capture for idle without passing through "stopping" means it was discarded.
    else if (status === 'idle' && (from === 'recording' || from === 'paused')) announce(m.recordingDiscarded);
  }, [status, announce, m]);
}
