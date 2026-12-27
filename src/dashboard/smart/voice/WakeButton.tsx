import { useEffect, useRef, useState } from 'react';
import { Ear, EarOff } from 'lucide-react';
import { signal } from '../../notify';
import { useSmart } from '../core/store';
import { voiceSupported } from './listen';
import { useVoiceRunner } from './run';
import { holdWake, startWake, useWake } from './wake';

/** Runs "Hey Yaks" and shows its state in the top bar. Tap it to pause or resume. Mounted once, with the voice button. */
export default function WakeButton() {
  const s = useSmart();
  const w = useWake();
  const run = useVoiceRunner();
  const runRef = useRef(run);
  runRef.current = run;
  const [ok, setOk] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const release = useRef<(() => void) | null>(null);
  const want = s.voiceOn && s.wakeOn;

  useEffect(() => { if (want) void voiceSupported().then(setOk); }, [want]);
  useEffect(() => {
    if (!want || !ok) return;
    const stop = startWake({
      lang: s.voiceLang,
      onCommand: (t) => { void runRef.current(t); },
      onProblem: (why) => { signal('warning', why, '', 'red'); },
    });
    return () => { stop(); release.current?.(); release.current = null; };
  }, [want, ok, s.voiceLang]);
  useEffect(() => { if (!paused && release.current) { release.current(); release.current = null; } }, [paused]);

  if (!want || !ok) return null;
  const toggle = (): void => {
    if (paused) { setPaused(false); return; }
    release.current = holdWake(); setPaused(true);
  };
  const label = paused ? 'Hey Yaks is paused. Tap to listen again.' : w.state === 'error' ? w.note : w.state === 'awake' ? 'Listening for your command' : 'Listening for Hey Yaks. Tap to pause.';
  return (
    <button type="button" className={'yk-iconbtn wk-btn is-' + (paused ? 'paused' : w.state)} aria-pressed={!paused} aria-label={label} title={label} onClick={toggle}>
      {paused || w.state === 'error' ? <EarOff size={20} aria-hidden="true" /> : <Ear size={20} aria-hidden="true" />}
      <i className="wk-dot" aria-hidden="true" />
    </button>
  );
}
// yk-eof
