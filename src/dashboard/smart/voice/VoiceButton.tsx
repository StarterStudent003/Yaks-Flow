import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { signal } from '../../notify';
import { buzz } from '../../haptic';
import { useSmart } from '../core/store';
import { listenOnce, stopListening, voiceSupported } from './listen';
import { useVoiceRunner } from './run';
import { stopSpeaking } from './speak';
import { holdWake } from './wake';

/** A microphone button in the top bar. Shown only when voice commands are switched on and supported. */
export default function VoiceButton() {
  const s = useSmart();
  const run = useVoiceRunner();
  const [ok, setOk] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const alive = useRef<boolean>(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; void stopListening(); }; }, []);
  useEffect(() => { if (s.voiceOn) void voiceSupported().then((v) => { if (alive.current) setOk(v); }); }, [s.voiceOn]);
  if (!s.voiceOn || !ok) return null;

  const tap = async () => {
    if (busy) { await stopListening(); return; }
    void stopSpeaking();
    const release = holdWake();
    setBusy(true); buzz('tap');
    signal('tick', 'Listening…', 'Say: open chart, play Bloomberg, read the news, open finance');
    const r = await listenOnce(s.voiceLang);
    if (alive.current) setBusy(false);
    release();
    if (!r.ok) { signal('warning', r.message, '', 'red'); return; }
    await run(r.text);
  };

  return (
    <button type="button" className={'yk-iconbtn' + (busy ? ' sm-listening' : '')} aria-pressed={busy} aria-label={busy ? 'Stop listening' : 'Voice command'} title="Voice command" onClick={() => void tap()}>
      <Mic size={20} aria-hidden="true" />
    </button>
  );
}
// yk-eof
