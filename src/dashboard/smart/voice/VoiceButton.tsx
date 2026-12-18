import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { signal } from '../../notify';
import { setSmart, useSmart } from '../core/store';
import { engage } from '../privacy/engine';
import { parseCommand } from './commands';
import { listenOnce, stopListening, voiceSupported } from './listen';

/** A microphone button in the top bar. Shown only when voice commands are switched on and supported. */
export default function VoiceButton() {
  const s = useSmart();
  const navigate = useNavigate();
  const [ok, setOk] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const alive = useRef<boolean>(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; void stopListening(); }; }, []);
  useEffect(() => { if (s.voiceOn) void voiceSupported().then((v) => { if (alive.current) setOk(v); }); }, [s.voiceOn]);
  if (!s.voiceOn || !ok) return null;

  const tap = async () => {
    if (busy) { await stopListening(); return; }
    setBusy(true);
    signal('tick', 'Listening…', 'Say, for example: open finance');
    const r = await listenOnce(s.voiceLang);
    if (alive.current) setBusy(false);
    if (!r.ok) { signal('warning', r.message, '', 'red'); return; }
    const a = parseCommand(r.text);
    if (!a) { signal('info', 'Not understood: "' + r.text + '"', 'Try: open daily setup, open my journal, hide my balances.'); return; }
    if (a.type === 'refuse') { signal('warning', a.why, 'Heard: "' + r.text + '"', 'red'); return; }
    if (a.type === 'go') { signal('info', a.label, 'Heard: "' + r.text + '"'); navigate(a.to); return; }
    if (a.type === 'hideBalances') { setSmart({ hideBalances: true }); signal('info', 'Balances hidden', 'Heard: "' + r.text + '"'); return; }
    engage('manual');
  };

  return (
    <button type="button" className={'yk-iconbtn' + (busy ? ' sm-listening' : '')} aria-pressed={busy} aria-label={busy ? 'Stop listening' : 'Voice command'} title="Voice command" onClick={() => { void tap(); }}>
      <Mic size={20} aria-hidden="true" />
    </button>
  );
}
// yk-eof
