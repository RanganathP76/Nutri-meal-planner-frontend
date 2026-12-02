import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Info, Lock, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { BASIC_STEPS, stepIcon } from '../../planner/adapters';
import { Button, Card, ErrorState, Photo, Skeleton } from '../../ui/Kit';
import MealBrowse from '../../components/MealBrowse';
import { Combo } from '../../meal/parts';
import { kcal, splitItems } from './homeData';
import ReplaceSheet from './ReplaceSheet';
import AddonSheet from './AddonSheet';
import { MealDetails } from './DetailSheets';
import './day.css';

// The meals of one day as a timeline: Breakfast, Lunch, Dinner (and the extra steps of Gym and Individual plans).
// An empty step has a plus. A planned step shows the full meal name with its add-on, and Replace and Details buttons.
// Used by Home (for the day picked in the strip) and by the Plan page.
export default function DayPlan({ data, date, today, planType, onChanged }) {
  const custom = planType === 'gym' || planType === 'individual';
  const [sheet, setSheet] = useState(null); // { type: 'pick' | 'details' | 'addon', id }
  const [done, setDone] = useState('');
  const day = data.day;
  const meta = data.meta || {};
  const steps = custom ? meta.steps || [] : BASIC_STEPS;
  const split = useMemo(() => splitItems(day), [day]);
  const images = day?.images || {};
  const targets = meta.targets || null;
  const diet = meta.profile?.dietType || 'vegetarian';
  const eaten = day?.plan?.totals || {};
  const close = () => setSheet(null);
  const step = sheet ? steps.find((s) => s.id === sheet.id) : null;
  const refresh = (text) => { setSheet(null); setDone(text || ''); onChanged(); };

  if (data.status === 'loading' || data.forDate !== date) return <div className="stack"><Skeleton height={120} /><Skeleton height={120} /><Skeleton height={120} /></div>;
  if (data.status === 'error') return <ErrorState title="We could not load your day" text={data.message} onRetry={data.reload} />;
  if (data.status === 'locked') return <Locked />;
  if (custom && !meta.profile) {
    return <Card><h3>Set up your profile</h3><p className="ui-muted">A few questions so your targets and portions fit your body.</p><Link to={`/${planType}/setup`} className="ui-btn accent">Start</Link></Card>;
  }
  if (data.dayFailed) return <p className="dp-warn" role="alert">This day could not be loaded. <button type="button" onClick={data.reload}>Try again</button></p>;

  return (
    <section className="dp" aria-label="Meals of the day">
      {done && <p className="dp-done" role="status"><Check size={15} aria-hidden="true" /> {done} <button type="button" onClick={() => setDone('')}>Dismiss</button></p>}
      <ol className="dp-list">
        {steps.map((s, i) => {
          const it = split.mainOf(s.id);
          const adds = it ? split.addonsOf(s.id) : [];
          const Icon = stepIcon(s.id);
          const prev = steps[i - 1];
          const needPrev = !it && prev && !split.mainOf(prev.id);
          const total = it ? kcal([it, ...adds]) : 0;
          return (
            <li key={s.id} className={`dp-slot${it ? ' full' : ''}`}>
              <span className="dp-dot" aria-hidden="true">{it ? <Check size={11} /> : null}</span>
              <div className="dp-box">
                <header>
                  <span><b>{s.label}</b><small>{it ? `${total} kcal` : 'Not planned'}</small></span>
                  {!it && <button type="button" className="dp-plus" onClick={() => setSheet({ type: 'pick', id: s.id })} aria-label={`Add ${s.label.toLowerCase()}`}><Plus size={18} aria-hidden="true" /></button>}
                </header>
                {!it ? (
                  <>
                    <button type="button" className="dp-choose" onClick={() => setSheet({ type: 'pick', id: s.id })}><Icon size={16} aria-hidden="true" /> Choose {s.label.toLowerCase()}</button>
                    {needPrev && <p className="dp-hint"><Info size={14} aria-hidden="true" /> Choose {prev.label.toLowerCase()} first, so your {s.label.toLowerCase()} suggestions fit your day.</p>}
                  </>
                ) : (
                  <>
                    <button type="button" className="dp-meal" onClick={() => setSheet({ type: 'details', id: s.id })} aria-label={`${s.label}: ${it.mealName}${adds.length ? ` with ${adds.map((p) => p.mealName).join(' and ')}` : ''}. Tap for details`}>
                      {adds.length > 0
                        ? <span className="dp-pic"><Combo compact items={[it, ...adds].map((p) => ({ name: p.mealName, image: images[p.mealId] || null }))} /></span>
                        : <Photo src={images[it.mealId] || null} alt="" className="dp-pic" iconSize={24} />}
                      <span className="dp-name"><strong>{it.mealName}</strong>{adds.map((p) => <em key={p.mealId}>+ {p.mealName}</em>)}</span>
                    </button>
                    <div className="dp-act">
                      <button type="button" onClick={() => setSheet({ type: 'pick', id: s.id })}><RefreshCw size={15} aria-hidden="true" /> Replace</button>
                      <button type="button" onClick={() => setSheet({ type: 'details', id: s.id })}><Info size={15} aria-hidden="true" /> Details</button>
                    </div>
                    {adds.length === 0 && <button type="button" className="dp-addon" onClick={() => setSheet({ type: 'addon', id: s.id })}><Sparkles size={14} aria-hidden="true" /> You can add a small add-on</button>}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {split.extras.length > 0 && <p className="dp-extra">Extra: {split.extras.map((x) => x.mealName).join(', ')}</p>}

      {step && sheet.type === 'pick' && <ReplaceSheet open onClose={close} kind={planType} step={step} day={day} date={date} dietType={diet} targets={targets} images={images} onSaved={(st, meal, n) => refresh(`${st.label} is now ${meal.name}${n ? ' with an add-on' : ''}.`)} />}
      {step && sheet.type === 'addon' && <AddonSheet open onClose={close} kind={planType} step={step} day={day} date={date} dietType={diet} onSaved={(m) => refresh(m ? `${m.name} added to ${step.label.toLowerCase()}.` : 'Add-on removed.')} />}
      {step && sheet.type === 'details' && split.mainOf(step.id) && (
        <MealDetails open onClose={close} step={step} item={split.mainOf(step.id)} addons={split.addonsOf(step.id)} images={images} targets={targets} eaten={eaten} micro={meta.micro || null} kind={planType} onReplace={() => setSheet({ type: 'pick', id: step.id })} />
      )}
      {today && date !== today && <p className="dp-fine">Planning ahead for this day. Your choices are saved as soon as you tap Done.</p>}
    </section>
  );
}

// No active plan: customers can still look at the meals.
function Locked() {
  const [slot, setSlot] = useState('breakfast');
  return (
    <>
      <Card className="lock-card"><Lock size={22} aria-hidden="true" /><h3>Get your daily picks with a plan</h3><p className="ui-muted">You can look at all our meals below. A plan unlocks nutrition, portions and saving your day.</p><Link to="/plans" className="ui-btn primary block">See plans</Link></Card>
      <div className="dp-slots">{BASIC_STEPS.map((s) => <button key={s.id} type="button" className={slot === s.id ? 'on' : ''} onClick={() => setSlot(s.id)}>{s.label}</button>)}</div>
      <MealBrowse key={slot} slot={slot} dietType="vegetarian" cuisine="All" />
      <Button variant="ghost" block onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top</Button>
    </>
  );
}
