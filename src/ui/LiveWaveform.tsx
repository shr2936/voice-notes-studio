import { useEffect, useRef } from 'react';
import type { RecorderState } from '../core/machine';
import type { Recorder } from '../core/recorder';
import { useI18n } from '../i18n';
import { cssColor, drawBar, prepare } from './canvas';

const STEP = 4;

/**
 * Scrolling level history plus the elapsed clock. Both are written straight to the DOM
 * from one animation frame loop, so recording causes no React re-renders per frame.
 */
export function LiveWaveform({ recorder, status }: { recorder: Recorder; status: RecorderState['status'] }) {
  const t = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const history = useRef<number[]>([]);
  const active = status === 'recording' || status === 'paused';

  useEffect(() => {
    if (!active) history.current = [];
    let frame = 0;
    const draw = () => {
      if (status === 'recording') history.current.push(recorder.level());
      const { context, width, height } = prepare(canvas.current!);
      const capacity = Math.floor(width / STEP);
      history.current.splice(0, history.current.length - capacity);
      context.fillStyle = cssColor(canvas.current!, '--accent');
      history.current.forEach((level, i) => {
        drawBar(context, width - (history.current.length - i) * STEP, STEP - 1, height, level);
      });
      clock.current!.textContent = t.duration(active ? recorder.elapsedMs() : 0);
      if (status === 'recording') frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [recorder, status, active, t]);

  return (
    <div className="live">
      {/* Timelines stay left-to-right in every locale, as media controls conventionally do. */}
      <canvas ref={canvas} dir="ltr" role="img" aria-label={t.m.liveWaveform} />
      <span ref={clock} className="clock" data-testid="clock" />
    </div>
  );
}
