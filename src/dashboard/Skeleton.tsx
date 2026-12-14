interface SkProps {
  w?: string | number;
  h?: string | number;
  r?: number;
  round?: boolean;
}

export function Sk({ w = '100%', h = 14, r = 8, round = false }: SkProps) {
  return (
    <span
      className="yk-sk"
      aria-hidden="true"
      style={{ width: w, height: h, borderRadius: round ? 999 : r }}
    />
  );
}

const SIX = [0, 1, 2, 3, 4, 5];
const FIVE = [0, 1, 2, 3, 4];
const FOUR = [0, 1, 2, 3];

function PanelHead({ title }: { title: string }) {
  return (
    <div className="yk-panel-head">
      <span className="yk-sr">{title}</span>
      <Sk w={150} h={18} />
      <Sk w={90} h={12} />
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="yk-page" role="status" aria-busy="true" aria-live="polite">
      <span className="yk-sr">Loading dashboard</span>

      <section className="yk-hero yk-stack">
        <Sk w="min(420px,80%)" h={34} />
        <Sk w="min(560px,95%)" h={14} />
        <Sk w="min(440px,70%)" h={14} />
      </section>

      <section className="yk-cards" aria-hidden="true">
        {SIX.map((i) => (
          <div key={i} className="yk-card yk-card-sk">
            <Sk w="55%" h={12} />
            <Sk w="62%" h={30} />
            <Sk w="92%" h={12} />
            <Sk w="40%" h={12} />
          </div>
        ))}
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-grow2">
          <PanelHead title="Equity curve" />
          <Sk h={220} r={10} />
        </div>
        <div className="yk-panel yk-grow1">
          <PanelHead title="Upcoming economic events" />
          <div className="yk-stack">
            {FOUR.map((i) => (
              <div key={i} className="yk-sk-line">
                <Sk w={36} h={36} r={8} />
                <div className="yk-stack yk-fill">
                  <Sk w="80%" h={12} />
                  <Sk w="50%" h={10} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-grow2">
          <PanelHead title="Recent trades" />
          <div className="yk-stack">
            <Sk h={34} r={6} />
            {FIVE.map((i) => (
              <Sk key={i} h={22} r={6} />
            ))}
          </div>
        </div>
        <div className="yk-panel yk-grow1">
          <PanelHead title="Recent analysis reports" />
          <div className="yk-stack">
            {FOUR.map((i) => (
              <div key={i} className="yk-sk-line">
                <Sk w={28} h={28} round />
                <div className="yk-stack yk-fill">
                  <Sk w="85%" h={12} />
                  <Sk w="45%" h={10} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="yk-row" aria-hidden="true">
        <div className="yk-panel yk-grow1">
          <PanelHead title="Tasks and reminders" />
          <div className="yk-stack">
            {FOUR.map((i) => (
              <div key={i} className="yk-sk-line">
                <Sk w={20} h={20} r={5} />
                <Sk w="70%" h={12} />
              </div>
            ))}
          </div>
        </div>
        <div className="yk-panel yk-grow1">
          <PanelHead title="Recent forum activity" />
          <div className="yk-stack">
            {FOUR.map((i) => (
              <div key={i} className="yk-sk-line">
                <Sk w={32} h={32} round />
                <div className="yk-stack yk-fill">
                  <Sk w="75%" h={12} />
                  <Sk w="40%" h={10} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function SectionSkeleton() {
  return (
    <div className="yk-page" role="status" aria-busy="true" aria-live="polite">
      <span className="yk-sr">Loading section</span>

      <section className="yk-hero yk-stack">
        <Sk w="min(380px,75%)" h={34} />
        <Sk w="min(520px,92%)" h={14} />
      </section>

      <section className="yk-panel" aria-hidden="true">
        <PanelHead title="Sub-sections" />
        <div className="yk-stack">
          {FIVE.map((i) => (
            <div key={i} className="yk-sk-line yk-sk-sub">
              <Sk w="45%" h={14} />
              <Sk w={64} h={20} round />
            </div>
          ))}
        </div>
      </section>

      <section className="yk-panel" aria-hidden="true">
        <div className="yk-sk-line">
          <Sk w={44} h={44} r={10} />
          <div className="yk-stack yk-fill">
            <Sk w="35%" h={16} />
            <Sk w="90%" h={12} />
            <Sk w="60%" h={12} />
          </div>
        </div>
      </section>
    </div>
  );
}
// yk-eof
