import { useRef } from 'react';
import type { RecorderError, RecorderState } from '../core/machine';
import type { Recorder } from '../core/recorder';
import { useI18n } from '../i18n';
import { LiveWaveform } from './LiveWaveform';

const errorText = {
  'permission-denied': 'errorPermission',
  'no-microphone': 'errorNoMic',
  unsupported: 'errorUnsupported',
  'recording-failed': 'errorRecording',
} as const satisfies Record<RecorderError, string>;

export function RecorderPanel({ state, recorder }: { state: RecorderState; recorder: Recorder }) {
  const t = useI18n();
  const main = useRef<HTMLButtonElement>(null);
  const { status } = state;
  const capturing = status === 'recording' || status === 'paused';
  const label = { requesting: t.m.requesting, stopping: t.m.saving, recording: t.m.stop, paused: t.m.stop };

  return (
    <section className="card" aria-labelledby="recorder-heading">
      <h2 id="recorder-heading">{t.m.recorder}</h2>
      <LiveWaveform recorder={recorder} status={status} />
      {state.status === 'error' && (
        <p className="error" role="alert">
          {t.m[errorText[state.error]]}
        </p>
      )}
      <div className="actions">
        {/*
          One button that changes role, so keyboard focus survives the Record → Stop swap.
          While busy it uses aria-disabled: a truly disabled button would drop focus.
        */}
        <button
          ref={main}
          type="button"
          id="record-button"
          className="primary"
          data-recording={capturing}
          aria-disabled={status === 'requesting' || status === 'stopping'}
          onClick={() => (capturing ? recorder.stop() : void recorder.start())}
        >
          {status === 'idle' || status === 'error' ? t.m.record : label[status]}
        </button>
        {capturing && (
          <button type="button" onClick={() => (status === 'paused' ? recorder.resume() : recorder.pause())}>
            {status === 'paused' ? t.m.resume : t.m.pause}
          </button>
        )}
        {(capturing || status === 'requesting') && (
          <button
            type="button"
            onClick={() => {
              // This button is about to unmount; hand focus back to Record first.
              main.current!.focus();
              recorder.cancel();
            }}
          >
            {t.m.cancel}
          </button>
        )}
      </div>
    </section>
  );
}
