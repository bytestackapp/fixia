import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Crown, TrendingUp, Sparkles } from 'lucide-react';
import { call } from '../../lib/api.js';
import { useAct } from '../../lib/queries.js';
import { peso, PERIOD, daysLeft } from '../../lib/format.js';
import PlanPicker from '../../components/PlanPicker.jsx';
import Button from '../../components/ui/Button.jsx';
import { Status } from '../../components/ui/Kit.jsx';
import { Confirm } from '../../components/ui/Dialog.jsx';

function FeaturedCard({ f, points }) {
  const nav = useNavigate();
  const renew = useAct('featured.renew', { invalidate: ['profile'], ok: (d) => `Your shop is featured again. ${d.points} points left.` });
  const finished = !f.active && !f.elite && f.quota > 0 && f.used >= f.quota;
  const pct = f.quota ? Math.min(100, (f.used / f.quota) * 100) : 0;
  let state = ['neutral', 'Not applicable'], text = f.eligible ? 'Your featured placement is not running right now. Contact support if you think this is a mistake.' : 'Your plan does not include featured placement.';
  if (f.elite) { state = ['ok', 'Elite']; text = 'Your shop is always in the featured pool. There is no limit on appearances.'; }
  else if (f.active) { state = ['ok', 'Active']; text = 'Your shop is in the featured pool. Each time it appears on the Home screen counts as one appearance.'; }
  else if (finished) { state = ['warn', 'Finished']; text = 'Your shop used all its featured appearances.'; }
  return (
    <section className="sec" style={{ marginBottom: 0 }}>
      <div className="cluster" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', marginBottom: 10 }}>
        <h2 className="sec__title" style={{ marginBottom: 0 }}><Sparkles size={15} aria-hidden="true" /> Featured placement</h2>
        <Status kind={state[0]}>{state[1]}</Status>
      </div>
      <div className="stack">
        {!f.elite && (f.active || finished) && (
          <div>
            <div className="cluster" style={{ justifyContent: 'space-between' }}><span className="small muted">Appearances used</span><b className="num small">{f.used} / {f.quota}</b></div>
            <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        <p className="small muted">{text}</p>
        {f.boostPending && <div className="banner banner--warn"><h3>Payment under review</h3><p>We are checking your featured boost payment. You will get a message when it is approved.</p></div>}
        {f.canRenew && (f.renewPoints > 0 || f.boostPrice > 0 ? (
          <div className="stack">
            <b className="small">Feature your shop again</b>
            <div className="cluster">
              {f.renewPoints > 0 && <Button loading={renew.isPending} disabled={points < f.renewPoints} onClick={() => renew.mutate({})}>Use {f.renewPoints} points</Button>}
              {f.boostPrice > 0 && <Button variant="secondary" onClick={() => nav('/boost')}>Pay {peso(f.boostPrice)}</Button>}
            </div>
            {f.renewPoints > 0 && <p className="small muted">You have {points} point{points === 1 ? '' : 's'}. {points < f.renewPoints && <>Earn more in the <Link to="/profile?tab=referral" style={{ color: 'var(--brand)', textDecoration: 'none', fontWeight: 700 }}>Referrals</Link> tab.</>}</p>}
          </div>
        ) : <p className="small muted">Featuring again is not available right now.</p>)}
      </div>
    </section>
  );
}

export default function Plan({ data }) {
  const nav = useNavigate(); const { plan, pendingUpgrade } = data;
  const { data: all } = useQuery({ queryKey: ['plans'], queryFn: () => call('plans.list'), staleTime: 300_000 });
  const [pick, setPick] = useState('');
  const end = data.account.subscriptionEnd, left = daysLeft(end);
  const cur = plan && { ...plan, ...((all?.items || []).find((p) => p.id === plan.id) || {}) };
  const ups = (all?.items || []).filter((p) => p.price > (plan?.price || 0));
  const chosen = ups.find((p) => p.id === pick);
  const f = data.provider?.featured;
  return (
    <div className="stack stack--lg" style={{ maxWidth: 560 }}>
      <section className="sec" style={{ marginBottom: 0 }}>
        <h2 className="sec__title"><Crown size={15} aria-hidden="true" /> Current plan</h2>
        <div className="stack">
          <div className="small">
            <p className="muted">You are currently on the {plan?.name || 'Free'} plan.</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span>Expires:</span>
              <span style={{ fontWeight: 700, ...(end && left <= 7 ? { color: 'var(--danger)' } : {}) }}>
                {end ? `${left} day${left === 1 ? '' : 's'}` : plan?.price > 0 && plan.period !== 'lifetime' ? 'Starts once approved' : 'Never'}
              </span>
            </div>
          </div>
          {cur && <PlanPicker plans={[cur]} value="" onChange={() => {}} name="current" />}
        </div>
      </section>

      {pendingUpgrade ? (
        <div className="banner banner--warn"><h3>Upgrade under review</h3><p>We are checking your payment (reference <b>{pendingUpgrade.reference || '—'}</b>). You will get a message when it is approved.</p></div>
      ) : ups.length ? (
        <section className="sec" style={{ marginBottom: 0 }}>
          <h2 className="sec__title"><TrendingUp size={15} aria-hidden="true" /> Upgrade</h2>
          <div className="stack">
            <p className="muted small">Unused days on your current plan are credited to the new one. Tap a plan to choose it.</p>
            <PlanPicker plans={ups} value={pick} onChange={setPick} />
          </div>
        </section>
      ) : plan?.price > 0 ? (
        <section className="sec" style={{ marginBottom: 0 }}>
          <h2 className="sec__title"><TrendingUp size={15} aria-hidden="true" /> Upgrade</h2>
          <p className="muted small">You are on the highest available plan.</p>
        </section>
      ) : null}

      {f && <FeaturedCard f={f} points={data.referral?.points || 0} />}

      <Confirm open={!!chosen} title={`Avail ${chosen?.name || ''}?`} confirmLabel="Yes, avail it" onClose={() => setPick('')} onConfirm={() => nav(`/checkout/${chosen.id}`)}>
        {chosen && `You are about to avail ${chosen.name} for ${peso(chosen.price)} / ${PERIOD[chosen.period] || chosen.period}. You will choose how to pay on the next screen.`}
      </Confirm>
    </div>
  );
}