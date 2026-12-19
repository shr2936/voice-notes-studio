import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Player } from '../core/player';
import { useI18n } from '../i18n';
import { cssColor, drawBar, prepare, useRepaintKey } from './canvas';

interface Props {
  peaks: number[];
  positionMs: number;
  durationMs: number;
  player: Player;
  theme: string;
}

/** The recording's waveform, doubling as an ARIA slider for seeking. */
export function Waveform({ peaks, positionMs, durationMs, player, theme }: Props) {
  const t = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const repaint = useRepaintKey(canvas, theme);
  const progress = durationMs ? positionMs / durationMs : 0;

  useEffect(() => {
    const { context, width, height } = prepare(canvas.current!);
    const played = cssColor(canvas.current!, '--accent');
    const rest = cssColor(canvas.current!, '--wave');
    const step = width / Math.max(1, peaks.length);
    peaks.forEach((peak, i) => {
      context.fillStyle = i / peaks.length < progress ? played : rest;
      drawBar(context, i * step, Math.max(1, step - 1), height, peak);
    });
  }, [peaks, progress, repaint]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = Math.max(500, durationMs / 20);
    const targets: Record<string, number> = {
      ArrowLeft: positionMs - step,
      ArrowDown: positionMs - step,
      ArrowRight: positionMs + step,
      ArrowUp: positionMs + step,
      PageDown: positionMs - step * 4,
      PageUp: positionMs + step * 4,
      Home: 0,
      End: durationMs,
    };
    if (event.key === ' ') player.toggle();
    else if (event.key in targets) player.seek(targets[event.key]!);
    else return;
    event.preventDefault();
  };

  const seekTo = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    player.seek(((event.clientX - box.left) / box.width) * durationMs);
  };

  return (
    <div
      className="wave"
      dir="ltr"
      role="slider"
      tabIndex={0}
      aria-label={t.m.seek}
      aria-valuemin={0}
      aria-valuemax={Math.round(durationMs / 100) / 10}
      aria-valuenow={Math.round(positionMs / 100) / 10}
      aria-valuetext={t.fill(t.m.positionOf, { position: t.duration(positionMs), duration: t.duration(durationMs) })}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seekTo(e);
      }}
      onPointerMove={(e) => e.buttons === 1 && seekTo(e)}
    >
      <canvas ref={canvas} />
    </div>
  );
}
