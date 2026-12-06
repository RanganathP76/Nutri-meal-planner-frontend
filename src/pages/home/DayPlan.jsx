import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, Info, Lock, Plus, RefreshCw, Sparkles, Users, X } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { BASIC_STEPS, makeAdapter, stepIcon } from '../../planner/adapters';
import { Button, Card, ErrorState, Photo, Skeleton, useFeedback } from '../../ui/Kit';
import MealBrowse from '../../components/MealBrowse';
import { Combo } from '../../meal/parts';
import { NutriRings } from '../../meal/Nutri';
import AgeSheet from '../../meal/AgeSheet';
import { kcal, splitItems } from './homeData';
import ReplaceSheet from './ReplaceSheet';
import AddonSheet from './AddonSheet';
import PlanDetailsSheet from './PlanDetailsSheet';
import './day.css';

// A portion as separate lines, for example "2 pcs  Chapati" and "250 g  Palya", not one long sentence
const UNIT = { piece: 'pcs', pieces: 'pcs', gram: 'g', grams: 'g', katori: 'katori', cup: 'cup' };
const portionRows = (it) => {
  const c = (it.components || []).filter((x) => x.name && x.quantity != null);
  if (c.length) return c.map((x) => ({ q: `${x.quantityText ?? x.quantity} ${UNIT[x.unit] || x.unit || ''}`.trim(), name: x.name }));
  return it.portionText ? [{ q: '', name: it.portionText }] : [];
};
const SLOT_CLS = { breakfast: 's-morning', lunch: 's-noon', dinner: 's-night', pre_workout: 's-pre', post_workout: 's-post' };
const sum5 = (items) => Object.fromEntries(['calories', 'protein', 'carbohydrates', 'fat', 'fiber'].map((k) => [k, items.reduce((t, i) => t + (Number(i?.nutrition?.[k]) || 0), 0)]));

// The meals of one day as a timeline: Breakfast, Lunch, Dinner (and the extra steps of Gym and Individual plans).
// An empty step has a plus. A planned step shows the full meal name with its add-on, the portion, five nutrient rings,
// and Replace, Details and Remove. A day that has passed is dimmed and can only be looked at.
export default function DayPlan({ data, date, today, planType, onChanged }) {
  const custom = planType === 'gym' || planType === 'individual';
  const { confirm } = useFeedback();
  const adapter = useMemo(() => makeAdapter(planType), [planType]);
  const [sheet, setSheet] = useState(null); // { type: 'pick' | 'details' | 'addon' | 'age', id }
  const [done, setDone] = useState('');
  const [err, setErr] = useState('');
  const day = data.day;
  const meta = data.meta || {};
  const steps = custom ? meta.steps || [] : BASIC_STEPS;
  const split = useMemo(() => splitItems(day), [day]);
  const images = day?.images || {};
  const targets = meta.targets || null;
  const diet = meta.profile?.dietType || 'vegetarian';
  const eaten = day?.plan?.totals || {};
  const readOnly = Boolean(today) && date < today;
  const close = () => setSheet(null);
  const step = sheet ? steps.find((s) => s.id === sheet.id) : null;
  const refresh = (text) => { setSheet(null); setDone(text || ''); onChanged(); };

  const remove = async (s) => {
    const it = split.mainOf(s.id);
    if (!(await confirm({ title: `Remove ${s.label.toLowerCase()}?`, text: `${it.mealName} will be taken out of this day. You can add another meal after that.`, okLabel: 'Remove', danger: true }))) return;
    setErr('');
    try {
      const cur = adapter.parseDay(day);
      const picks = { ...cur.picks }; delete picks[s.id];
      await api.put(adapter.dayUrl(date), adapter.saveBody(picks, cur.addons.filter((a) => a.target !== s.id)));
      refresh(`${s.label} removed.`);
    } catch (e) { setErr(errorMessage(e)); }
  };

  // Take one small extra off a meal. The meal itself stays.
  const removeAddon = async (s, mealId) => {
    setErr('');
    try {
      const cur = adapter.parseDay(day);
      await api.put(adapter.dayUrl(date), adapter.saveBody(cur.picks, cur.addons.filter((a) => !(a.target === s.id && a.mealId === mealId))));
      refresh('Add-on removed.');
    } catch (e) { setErr(errorMessage(e)); }
  };

  if (data.status === 'loading' || data.forDate !== date) return <div className="stack"><Skeleton height={120} /><Skeleton height={120} /><Skeleton height={120} /></div>;
  if (data.status === 'error') return <ErrorState title="We could not load your day" text={data.message} onRetry={data.reload} />;
  if (data.status === 'locked') return <Locked />;
  if (custom && !meta.profile) {
    return <Card><h3>Set up your profile</h3><p className="ui-muted">A few questions so your targets and portions fit your body.</p><Link to={`/${planType}/setup`} className="ui-btn accent">Start</Link></Card>;
  }
  if (data.dayFailed) return <p className="dp-warn" role="alert">This day could not be loaded. <button type="button" onClick={data.reload}>Try again</button></p>;
  const nothing = readOnly && split.mains.length === 0;

  return (
    <section className={`dp${readOnly ? ' past' : ''}`} aria-label="Meals of the day">
      {done && <p className="dp-done" role="status"><Check size={15} aria-hidden="true" /> {done} <button type="button" onClick={() => setDone('')}>Dismiss</button></p>}
      {err && <p className="dp-warn" role="alert">{err}</p>}
      {readOnly && <p className="dp-pastnote"><Eye size={15} aria-hidden="true" /> {nothing ? 'Nothing was planned on this day.' : 'This day has passed. You can look at your meals and open their details, but not change them.'}</p>}
      <ol className="dp-list">
        {steps.map((s, i) => {
          const it = split.mainOf(s.id);
          const adds = it ? split.addonsOf(s.id) : [];
          const Icon = stepIcon(s.id);
          const prev = steps[i - 1];
          const needPrev = !it && !readOnly && prev && !split.mainOf(prev.id);
          const plate = it ? [it, ...adds] : [];
          const total = it ? kcal(plate) : 0;
          const portions = it && planType !== 'basic' ? plate.flatMap(portionRows) : [];
          if (readOnly && !it) return null;
          return (
            <li key={s.id} className={`dp-slot ${SLOT_CLS[s.id] || 's-extra'}${it ? ' full' : ''}`}>
              <span className="dp-dot" aria-hidden="true">{it ? <Check size={11} /> : null}</span>
              <div className="dp-box">
                <header>
                  <span className="dp-badge" aria-hidden="true"><Icon size={17} /></span>
                  <span className="dp-title"><b>{s.label}</b><small>{it ? `${total} kcal${adds.length ? ' with add-on' : ''}` : 'Not planned'}</small></span>
                  {!it && !readOnly && <button type="button" className="dp-plus" onClick={() => setSheet({ type: 'pick', id: s.id })} aria-label={`Add ${s.label.toLowerCase()}`}><Plus size={18} aria-hidden="true" /></button>}
                  {it && !readOnly && <button type="button" className="dp-x" onClick={() => remove(s)} aria-label={`Remove ${s.label.toLowerCase()}`}><X size={16} aria-hidden="true" /></button>}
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
                        ? <span className="dp-pic wide"><Combo compact items={plate.map((p) => ({ name: p.mealName, image: images[p.mealId] || null }))} /></span>
                        : <Photo src={images[it.mealId] || null} alt="" className="dp-pic" iconSize={24} />}
                      <span className="dp-name"><strong>{it.mealName}</strong>{adds.map((p) => <em key={p.mealId}>+ {p.mealName}</em>)}{targets?.calories > 0 && <span className="dp-share">{Math.round((total / targets.calories) * 100)}% of your day's energy</span>}</span>
                    </button>
                    <NutriRings n={sum5(plate)} targets={targets} />
                    {portions.length > 0 && (
                      <div className="dp-pbox">
                        <p className="dp-label">Your portion</p>
                        <ul className="dp-portion" aria-label="Portion">{portions.map((t, k) => <li key={k}>{t.q ? <b>{t.q}</b> : null}<span>{t.name}</span></li>)}</ul>
                      </div>
                    )}
                    {planType === 'basic' && <button type="button" className="dp-age" onClick={() => setSheet({ type: 'age', id: s.id })}><Users size={14} aria-hidden="true" /> Portions by age</button>}
                    <div className={`dp-act${readOnly ? ' one' : ''}`}>
                      {!readOnly && <button type="button" onClick={() => setSheet({ type: 'pick', id: s.id })}><RefreshCw size={15} aria-hidden="true" /> Replace</button>}
                      <button type="button" onClick={() => setSheet({ type: 'details', id: s.id })}><Info size={15} aria-hidden="true" /> Details</button>
                    </div>
                    {!readOnly && adds.length > 0 && (
                      <ul className="dp-added" aria-label="Small extras on this meal">
                        {adds.map((p) => (
                          <li key={p.mealId}>
                            <span className="da-ok" aria-hidden="true"><Check size={13} /></span>
                            <span className="da-name"><b>{p.mealName}</b><small>Small extra added</small></span>
                            <button type="button" className="da-rm" onClick={() => removeAddon(s, p.mealId)} aria-label={`Remove ${p.mealName}`}><X size={14} aria-hidden="true" /> Remove</button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {!readOnly && adds.length === 0 && <button type="button" className="dp-addon" onClick={() => setSheet({ type: 'addon', id: s.id })}><span className="da-plus" aria-hidden="true"><Plus size={14} /></span><span className="da-txt"><b>Add a small extra</b><small>Fruit, curd or a drink to round off this meal</small></span><Sparkles size={15} aria-hidden="true" /></button>}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {split.extras.length > 0 && <p className="dp-extra">Extra: {split.extras.map((x) => x.mealName).join(', ')}</p>}

      {step && sheet.type === 'pick' && <ReplaceSheet open onClose={close} kind={planType} step={step} day={day} date={date} dietType={diet} targets={targets} eaten={eaten} images={images} onRemove={() => { close(); remove(step); }} onSaved={(st, meal, n) => refresh(`${st.label} is now ${meal.name}${n ? ' with an add-on' : ''}.`)} />}
      {step && sheet.type === 'addon' && <AddonSheet open onClose={close} kind={planType} step={step} day={day} date={date} dietType={diet} onSaved={(m) => refresh(m ? `${m.name} added to ${step.label.toLowerCase()}.` : 'Add-on removed.')} />}
      {step && sheet.type === 'age' && split.mainOf(step.id) && <AgeSheet open onClose={close} items={[split.mainOf(step.id), ...split.addonsOf(step.id)].map((p) => ({ mealId: p.mealId, name: p.mealName }))} />}
      {step && sheet.type === 'details' && split.mainOf(step.id) && (
        <PlanDetailsSheet open onClose={close} step={step} item={split.mainOf(step.id)} addons={split.addonsOf(step.id)} images={images} targets={targets} eaten={eaten} kind={planType} readOnly={readOnly}
          onReplace={() => setSheet({ type: 'pick', id: step.id })} onRemove={() => { close(); remove(step); }} />
      )}
      {!readOnly && today && date !== today && <p className="dp-fine">Planning ahead for this day. Your choices are saved as soon as you tap Done.</p>}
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
