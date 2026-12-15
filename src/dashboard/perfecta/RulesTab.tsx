import { Field, Seg, Switch } from '../kit';
import { RULES } from './engine';
import { resetRules, setRule, usePerfecta } from './store';
import { useSetupStore } from '../setup/store';

export default function RulesTab() {
  const { rules } = usePerfecta();
  const { settings } = useSetupStore();
  return (
    <>
      <p className="yk-fhint">Turn rules on or off. A rule set to Block makes the verdict "Breaks your rules"; Warn only asks for review. Reward-to-risk and maximum risk use your Settings values unless you type your own here.</p>
      <ul className="pf-rules">
        {RULES.map((d) => {
          const st = rules[d.id];
          if (!st) return null;
          const fb = d.fallback === 'minRR' ? settings.minRR : d.fallback === 'maxRisk' ? settings.maxRisk : '';
          return (
            <li key={d.id} className={'pf-rule' + (st.on ? '' : ' is-off')}>
              <Switch label={d.label} hint={d.help} checked={st.on} onChange={(v) => setRule(d.id, { on: v })} />
              {st.on && (
                <div className="pf-rule-opts">
                  <Seg label={d.label + ' severity'} value={st.block ? 'block' : 'warn'} onChange={(v) => setRule(d.id, { block: v === 'block' })}
                    options={[{ value: 'warn', label: 'Warn' }, { value: 'block', label: 'Block' }]} />
                  {d.unit && (
                    <Field label={'Value (' + d.unit + ')'}>
                      <input className="yk-in" inputMode="decimal" value={st.value} placeholder={fb ? 'Settings: ' + fb : ''}
                        onChange={(e) => setRule(d.id, { value: e.target.value })} />
                    </Field>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="yk-actions"><button type="button" className="yk-ghost" onClick={resetRules}>Restore default rules</button></div>
    </>
  );
}
// yk-eof
