import { useEffect, useRef, type FormEvent } from 'react';
import type { Recording } from '../core/db';
import type { Player, PlayerState } from '../core/player';
import { useI18n } from '../i18n';
import { Waveform } from './Waveform';

const RATES = [0.75, 1, 1.25, 1.5, 2];

interface Props {
  recording: Recording | undefined;
  state: PlayerState;
  player: Player;
  theme: string;
  renaming: boolean;
  setRenaming(value: boolean): void;
  onRename(name: string): void;
  onPlay(): void;
  onDownload(): void;
  onDelete(): void;
}

export function PlayerPanel(props: Props) {
  const { recording, state, player, renaming, setRenaming } = props;
  const t = useI18n();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renaming) input.current?.select();
  }, [renaming]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = input.current!.value.trim();
    if (name) props.onRename(name);
    else setRenaming(false);
  };

  const loaded = recording !== undefined && state.id === recording.id;

  return (
    <section className="card" aria-labelledby="player-heading">
      <h2 id="player-heading">{t.m.player}</h2>
      {!recording ? (
        <p className="muted">{t.m.choose}</p>
      ) : (
        <>
          {renaming ? (
            <form className="rename" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setRenaming(false)}>
              <label htmlFor="rename">{t.m.name}</label>
              <input id="rename" ref={input} defaultValue={recording.name} maxLength={120} dir="auto" />
              <button type="submit">{t.m.save}</button>
            </form>
          ) : (
            <h3>
              <bdi>{recording.name}</bdi>
            </h3>
          )}
          <Waveform
            peaks={recording.peaks}
            positionMs={loaded ? state.positionMs : 0}
            durationMs={recording.durationMs}
            player={player}
            theme={props.theme}
          />
          <p className="times" dir="ltr">
            <span data-testid="position">{t.duration(loaded ? state.positionMs : 0)}</span>
            <span>{t.duration(recording.durationMs)}</span>
          </p>
          {loaded && state.status === 'error' && (
            <p className="error" role="alert">
              {t.m.errorPlayback}
            </p>
          )}
          <div className="actions">
            <button type="button" className="primary" onClick={props.onPlay}>
              {loaded && state.status === 'playing' ? t.m.pause : t.m.play}
            </button>
            <label className="inline">
              {t.m.speed}
              <select value={state.rate} onChange={(e) => player.setRate(Number(e.target.value))}>
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    {t.number(r)}×
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setRenaming(true)}>
              {t.m.rename}
            </button>
            <button type="button" onClick={props.onDownload}>
              {t.m.download}
            </button>
            <button type="button" className="danger" onClick={props.onDelete}>
              {t.m.delete}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
