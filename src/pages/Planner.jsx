import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Info, ShieldAlert, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addDays, todayKey } from '../utils/date';
import { balanceOf } from '../utils/balance';
import { BASIC_STEPS } from '../planner/adapters';
import { AllergySheet } from '../planner/Sheets';
import { Progress, Quality, useFeedback } from '../ui/Kit';
import { FreePlanner } from './home/FreePreview';
import DateStrip from './home/DateStrip';
import DayPlan from './home/DayPlan';
import { NO_TOTALS, splitItems, useHomeData } from './home/homeData';
import '../planner/planner.css';
import './Planner.css';

// The Plan page: a day as a timeline. Tap a meal to choose or replace it, then tap Done.
// Choices are saved as soon as they are made, and Home shows them straight away.
export default function Planner() {
  const { user } = useAuth();
  const { notify } = useFeedback();
  const [params, setParams] = useSearchParams();
  const plan = user.activePlan;
  const planType = plan?.isActive ? plan.planType : 'basic';
  const custom = planType === 'gym' || planType === 'individual';
  const today = todayKey();
  const want = params.get('date');
  const [date, setDate] = useState(want && want >= today && want <= addDays(today, 6) ? want : today);
  // A date or step in the link is used once, then removed, so a reload opens on today
  useEffect(() => { if (params.has('date')) setParams((p) => { const n = new URLSearchParams(p); n.delete('date'); return n; }, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [allergy, setAllergy] = useState(false);
  const data = useHomeData({ custom, base: `/${planType}`, today: date, free: !plan?.isActive });

  const split = useMemo(() => splitItems(data.day), [data.day]);
  const steps = custom ? data.meta?.steps || [] : BASIC_STEPS;
  const targets = data.meta?.targets;
  const eaten = data.day?.plan?.totals || NO_TOTALS;
  const b = balanceOf(eaten.calories, targets?.calories);
  const planned = steps.filter((s) => split.mainOf(s.id)).length;
  const missing = steps.filter((s) => !split.mainOf(s.id)).map((s) => s.label.toLowerCase());

  if (!plan?.isActive && data.status !== 'ready') {
    return (
      <div className="pl">
        <header className="pl-head"><h1>Meal planner</h1></header>
        <FreePlanner />
      </div>
    );
  }

  return (
    <div className="pl">
      <header className="pl-head">
        <h1>Meal planner</h1>
        {planType === 'basic' && <button type="button" className="pl-icon" onClick={() => setAllergy(true)} aria-label="Food allergies"><ShieldAlert size={19} aria-hidden="true" /></button>}
      </header>

      <DateStrip today={today} value={date} onChange={setDate} saved={data.saved} />

      {data.status === 'ready' && planned === 0 && date >= today && (
        <p className="pl-empty"><Info size={16} aria-hidden="true" /> No meals planned for this day. Start by adding your meals below.</p>
      )}
      {data.status === 'ready' && planned > 0 && targets && (
        <div className="pl-sum">
          <span><b>{Math.round(eaten.calories)}</b> of {Math.round(targets.calories)} kcal · {planned} of {steps.length} meals</span>
          <Progress value={Math.min(100, b.percent)} />
          <span className="pl-sum-note">{b.percent > 0 && <Quality b={b} />}{missing.length > 0 && ` ${missing.join(', ')} ${date < today ? 'was not planned' : 'not planned yet'}`}</span>
        </div>
      )}

      <DayPlan data={data} date={date} today={today} planType={planType} onChanged={data.reload} />

      <Link to="/ai" className="pl-ai"><span className="pl-ai-ico"><Sparkles size={18} aria-hidden="true" /></span><span><b>Let AI plan the whole day</b><small>See 3 full-day options and pick one</small></span></Link>
      <p className="ui-muted pl-note">General suggestions, not medical advice. Allergy information may be incomplete, so check ingredients yourself.</p>

      {planType === 'basic' && <AllergySheet open={allergy} onClose={() => setAllergy(false)} onSaved={() => { data.reload(); notify('Allergies saved. Meals are updated.'); }} />}
    </div>
  );
}
