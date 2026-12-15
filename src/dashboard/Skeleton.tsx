interface SkProps {
  w?: string | number;
  h?: string | number;
  r?: number;
  round?: boolean;
}

export function Sk({ w = '100%', h = 14, r = 8, round = false }: SkProps) {
  return (
    <span className="yk-sk" aria-hidden="true"
      style={{ width: w, height: h, borderRadius: round ? 999 : r }} />
  );
}

const SIX = [0, 1, 2, 3, 4, 5];
const FIVE = [0, 1, 2, 3, 4];
const FOUR = [0, 1, 2, 3];
const TONES = ['purple', 'purple', 'aqua', 'purple', 'aqua', 'red'];

function PanelHead() {
  return (
    <div className="yk-panel-head">
      <Sk w={140} h={18} />
      <Sk w={56} h={14} />
    </div>
  );
}

function ListRows({ lead }: { lead: number }) {
  return (
    <div className="yk-stack">
      {FOUR.map((i) => (
        <div key={i} className="yk-sk-line">
          <Sk w={lead} h={lead} round />
          <div className="yk-stack yk-fill">
            <Sk w="80%" h={12} />
            <Sk w="46%" h={10} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="yk-page" role="status" aria-busy="true" aria-live="polite">
      <span className="yk-sr">Loading dashboard</span>

      <div className="yk-hero">
        <Sk w="min(360px,70%)" h={36} />
        <Sk w={96} h={30} round />
      </div>

      <section className="yk-cards" aria-hidden="true">
        {SIX.map((i) => (
          <div key={i} className={'yk-kpi yk-kpi-sk yk-t-' + TONES[i]}>
            <div className="yk-kpi-top">
              <Sk w={40} h={40} r={12} />
              <Sk w={16} h={16} round />
            </div>
            <Sk w="55%" h={12} />
            <Sk w="62%" h={28} />
            <Sk w="40%" h={11} />
          </div>
        ))}
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-t-aqua yk-grow2">
          <PanelHead />
          <Sk h={200} r={14} />
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <PanelHead />
          <ListRows lead={34} />
        </div>
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-t-silver yk-grow2">
          <PanelHead />
          <div className="yk-stack">
            <Sk h={30} r={8} />
            {FIVE.map((i) => (<Sk key={i} h={20} r={8} />))}
          </div>
        </div>
        <div className="yk-panel yk-t-purple yk-grow1">
          <PanelHead />
          <ListRows lead={28} />
        </div>
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-t-aqua yk-grow1">
          <PanelHead />
          <ListRows lead={22} />
        </div>
        <div className="yk-panel yk-t-silver yk-grow1">
          <PanelHead />
          <ListRows lead={32} />
        </div>
      </section>
    </div>
  );
}

export function SectionSkeleton() {
  return (
    <div className="yk-page" role="status" aria-busy="true" aria-live="polite">
      <span className="yk-sr">Loading section</span>
      <div className="yk-hero yk-stack">
        <Sk w="min(340px,70%)" h={36} />
        <Sk w="min(420px,90%)" h={14} />
      </div>
      <section className="yk-panel yk-t-purple" aria-hidden="true">
        <PanelHead />
        <div className="yk-stack">
          {FIVE.map((i) => (
            <div key={i} className="yk-sk-line yk-sk-sub">
              <Sk w="45%" h={14} />
              <Sk w={56} h={20} round />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
// yk-eof
