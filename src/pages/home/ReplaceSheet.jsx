import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, RefreshCw, Info, Search } from 'lucide-react';
import { useCuisines, cuisineLabel } from '../../utils/useCuisines';
import CuisineFilter from '../../components/CuisineFilter';
import api, { errorMessage } from '../../api/client';
import { Sheet, Photo } from '../../ui/Kit';
import { APP_SEED } from '../../utils/seed';
import { makeAdapter } from '../../planner/adapters';
import { combineNutrition } from '../../planner/mealHelpers';
import { Combo } from '../../meal/parts';
import { NutriRings } from '../../meal/Nutri';
import { mealTags } from '../../meal/insights';
import MealReport from '../../meal/MealReport';
import { plateGroups } from '../../meal/portionRows';

const SIZE = 3; // a page is 3 meals; with a saved secondary food style it is 3 primary + 1 secondary (the server says which)
const asList = (a) => (a ? [a] : []);

// Choose or replace the meal for one part of today, without leaving Home.
//  List: three meals at a time, Veg or Non-veg, a cuisine row, "Show other 3". Tap a meal for its full details.
//  Details: the plate (meal and add-on together), five nutrients in colour, what is on the plate, why it was suggested, add-on choice.
// It uses the same server ranking and the same save as the planner, so what is chosen here is exactly what the planner would save.
export default function ReplaceSheet({ open, onClose, kind, step, day, date, dietType: startDiet, targets, eaten = null, images, onSaved, draft = null, onPick = null, onRemove = null }) {
  const adapter = useMemo(() => makeAdapter(kind), [kind]);
  const [diet, setDiet] = useState(startDiet || 'vegetarian');
  const { cat, count: cuisineCount, hasMine, start: cuisineStart } = useCuisines(open);
  const [cuisine, setCuisine] = useState(cuisineStart); // 'mine' = the food style saved in Account
  const [pages, setPages] = useState([]);
  const [at, setAt] = useState(0);
  const [total, setTotal] = useState(0);
  const [size, setSize] = useState(SIZE);
  const [phase, setPhase] = useState('loading');
  const [more, setMore] = useState(false);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [q, setQ] = useState('');
  const [qd, setQd] = useState('');                 // the search words, after a short pause in typing
  const [view, setView] = useState(null);        // the meal whose details are open
  const [addons, setAddons] = useState([]);       // add-ons chosen for that meal: [{ meal }]
  const run = useRef(0);

  const current = useMemo(() => draft || (day?.plan ? adapter.parseDay(day) : { picks: {}, addons: [] }), [adapter, day, draft]);
  const listRef = useRef(null);
  const currentId = current.picks[step.id]?._id || null;
  const params = useMemo(() => {
    const others = { ...current.picks }; delete others[step.id];
    const base = adapter.recsParams({ stepId: step.id, dietType: diet, cuisine, date, seed: APP_SEED, picks: others, addons: current.addons.filter((a) => a.target !== step.id) });
    return qd.length >= 2 ? { ...base, q: qd } : base;
  }, [adapter, current, step.id, diet, cuisine, date, qd]);
  const searching = qd.length >= 2;
  const stepsBefore = ['breakfast', 'lunch', 'dinner'];
  const prevStep = stepsBefore[stepsBefore.indexOf(step.id) - 1];
  const prevMissing = prevStep && !current.picks[prevStep];
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 350); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (!open) { setQ(''); setQd(''); } }, [open]);
  const paramsRef = useRef(params); paramsRef.current = params;

  const load = useCallback(() => {
    const id = ++run.current;
    setPhase('loading'); setMsg(''); setPages([]); setAt(0);
    api.get(adapter.recsUrl, { params: paramsRef.current })
      .then(({ data }) => { if (id !== run.current) return; setPages([data.meals || []]); setTotal(data.total || (data.meals || []).length); if (!data.search) setSize(data.pageSize || SIZE); setPhase('ready'); })
      .catch((e) => { if (id !== run.current) return; setMsg(errorMessage(e)); setPhase(e.response?.data?.code === 'SUBSCRIPTION_REQUIRED' ? 'locked' : 'error'); });
  }, [adapter]);
  useEffect(() => { if (open) load(); else run.current += 1; }, [open, diet, cuisine, step.id, qd, load]);

  useEffect(() => { if (at > 0 || pages.length > 1) listRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [at, pages.length]);
  const seen = pages.flat();
  const shown = pages[at] || [];
  const everySeen = seen.length >= total && at === pages.length - 1;
  const lastFound = pages[0]?.length || 0;

  const other = async () => {
    if (at < pages.length - 1) { setAt(at + 1); return; }
    setMore(true); setMsg('');
    try {
      const { data } = await api.get(adapter.recsUrl, { params: { ...paramsRef.current, shown: seen.map((m) => m._id).join(',') } });
      if (!data.meals?.length) { setMsg('No more meals to show for this choice.'); return; }
      if (data.restarted) { setPages([data.meals]); setAt(0); } else { setPages([...pages, data.meals]); setAt(pages.length); }
    } catch (e) { setMsg(errorMessage(e)); } finally { setMore(false); }
  };

  // The same add-on is not suggested twice in one day. The customer can still pick it by hand.
  const usedElsewhere = new Set(current.addons.filter((a) => a.target !== step.id).map((a) => a.mealId));
  const sugOf = (m) => (m.addon?.meal && !usedElsewhere.has(m.addon.meal._id) ? m.addon : null);

  const openDetails = (raw) => {
    const meal = { ...raw, addon: sugOf(raw) };
    setView(meal); setMsg('');
    const own = meal._id === currentId ? current.addons.filter((a) => a.target === step.id) : [];
    setAddons(own.length ? own.map((a) => ({ meal: { ...(a.meal || {}), _id: a.mealId, name: a.meal?.name || a.name, imageUrl: a.meal?.imageUrl || a.imageUrl } })) : asList(meal.addon?.meal ? { meal: meal.addon.meal, reason: meal.addon.reason } : null));
  };

  const save = async (meal, chosen) => {
    if (onPick) { onPick(meal, chosen); return; }
    setSaving(true); setMsg('');
    try {
      const picks = { ...current.picks, [step.id]: { _id: meal._id, name: meal.name } };
      const given = chosen.map((a) => ({ mealId: a.meal._id, target: step.id }));
      const keep = current.addons.filter((a) => a.target !== step.id && !given.some((g) => g.mealId === a.mealId));
      await api.put(adapter.dayUrl(date), adapter.saveBody(picks, [...keep, ...given]));
      onSaved(step, meal, chosen.length);
    } catch (e) { setMsg(errorMessage(e)); setSaving(false); }
  };

  const title = view ? view.name : currentId ? `Replace ${step.label.toLowerCase()}` : `Choose ${step.label.toLowerCase()}`;
  const nOf = (m) => m.nutritionPerServing || {};
  let footer = null;
  const ownNow = current.addons.filter((a) => a.target === step.id);
  const unchanged = Boolean(view) && view._id === currentId && addons.length === ownNow.length && addons.every((a) => ownNow.some((c) => c.mealId === a.meal._id));
  if (view) footer = <div className="hx-sheet-act"><button type="button" className="hx-btn primary block" disabled={saving || unchanged} onClick={() => save(view, addons)}>{saving ? 'Saving…' : view._id === currentId ? 'Update this meal' : `Done: add to ${step.label.toLowerCase()}`}</button><button type="button" className="hx-btn ghost block" onClick={() => setView(null)}><ChevronLeft size={15} aria-hidden="true" /> Back to the meals</button></div>;
  else if (phase === 'ready' && shown.length > 0 && !searching) footer = (
    <div className={`hx-sheet-act${at > 0 ? ' two' : ''}`}>
      {at > 0 && <button type="button" className="hx-btn ghost block" onClick={() => setAt(at - 1)}>Previous {size}</button>}
      <button type="button" className="hx-btn primary block" onClick={other} disabled={more || total <= size}><RefreshCw size={15} aria-hidden="true" /> {more ? 'Loading…' : everySeen ? 'Start again' : `Show other ${size}`}</button>
    </div>
  );

  return (
    <Sheet open={open} onClose={view ? () => setView(null) : onClose} title={title} footer={footer} scrollKey={view ? 'view' : 'list'} keepScroll={!view}>
      <div className="hx-sheet">
        {!view && (
          <>
            <label className="hx-search"><Search size={16} aria-hidden="true" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${step.label.toLowerCase()} meals`} aria-label="Search meals" maxLength={50} /></label>
            {prevMissing && <p className="hx-hint"><Info size={15} aria-hidden="true" /> Choose {prevStep} first, so your {step.label.toLowerCase()} suggestions fit the rest of your day.</p>}
            <div className="hx-segs" role="group" aria-label="Food type">
              {[['vegetarian', 'Veg'], ['eggetarian', 'Veg + egg'], ['non-vegetarian', 'Non-veg'], ...(startDiet === 'mixed' ? [['mixed', 'Veg + non-veg']] : [])].map(([k, t]) => <button key={k} type="button" aria-pressed={diet === k} className={diet === k ? 'on' : ''} onClick={() => setDiet(k)}>{t}</button>)}
            </div>
            {cuisineCount > 0 && (
              <CuisineFilter cat={cat} hasMine={hasMine} value={cuisine} onChange={setCuisine} />
            )}
            {currentId && !searching && (
              <div className="hx-now">
                <p className="hx-now-h">Your {step.label.toLowerCase()} now</p>
                <div className="hx-now-row">
                  {ownNow.length > 0 ? <span className="hx-now-pic"><Combo compact items={[{ name: current.picks[step.id].name, image: current.picks[step.id].imageUrl }, ...ownNow.map((a) => ({ name: a.name, image: a.imageUrl }))]} /></span> : <Photo src={current.picks[step.id].imageUrl} alt="" className="hx-pick-pic" iconSize={22} />}
                  <span className="hx-now-txt"><strong>{current.picks[step.id].name}</strong>{ownNow.map((a) => <small key={a.mealId}>+ {a.name}</small>)}</span>
                  {onRemove && <button type="button" className="hx-now-x" onClick={onRemove} aria-label={`Remove ${step.label.toLowerCase()}`}>Remove</button>}
                </div>
                {current.picks[step.id].nutritionPerServing && <NutriRings n={current.picks[step.id].nutritionPerServing} targets={targets} />}
                <p className="hx-fine">Pick one of the suggestions below to replace it.</p>
              </div>
            )}
            {phase === 'ready' && searching && <p className="hx-fine">{lastFound} meals found for "{qd}"{total > lastFound ? ' (showing the best 10)' : ''}</p>}
            {phase === 'ready' && !searching && <p className="hx-fine">{at === 0 ? 'Top picks for you' : `More ideas, set ${at + 1}`} · {Math.min(seen.length, total)} of {total} seen</p>}
            {msg && <p className="hx-warn" role="alert">{msg}</p>}
            {phase === 'loading' && <div className="hx-skel" aria-busy="true"><i /><i /><i /></div>}
            {phase === 'error' && <button type="button" className="hx-btn outline block" onClick={load}>Try again</button>}
            {phase === 'locked' && <p className="hx-text">Your plan has ended. Choose a plan to pick meals.</p>}
            {phase === 'ready' && shown.length === 0 && <p className="hx-empty">No meals found. Try other words, another cuisine or the other food type.</p>}
            <div ref={listRef} className="hx-listtop" />
            {phase === 'ready' && (
              <ul className="hx-card-list">
                {shown.map((m) => {
                  const n = nOf(m); const add = sugOf(m)?.meal; const isCurrent = m._id === currentId;
                  return (
                    <li key={m._id} className={`hx-pick${isCurrent ? ' cur' : ''}`}>
                      <button type="button" className="hx-pick-top" onClick={() => openDetails(m)} aria-label={`Details for ${m.name}`}>
                        <Photo src={m.imageUrl} alt="" className="hx-pick-pic" iconSize={22} />
                        <span className="hx-pick-txt"><strong>{m.name}</strong><small>{[cuisineLabel(m), m.recommendation?.fit].filter(Boolean).join(' · ')}</small>{add && <small>With add-on: {add.name}</small>}</span>
                      </button>
                      <NutriRings n={n} targets={targets} />
                      {mealTags(n).length > 0 && <ul className="dp-tags">{mealTags(n).map((t) => <li key={t.text} title={t.why}>{t.text}</li>)}</ul>}
                      {m.recommendation?.reason && <p className="hx-why">{m.recommendation.reason}</p>}
                      <div className="hx-pick-act">
                        <button type="button" className="hx-btn outline sm" onClick={() => openDetails(m)}><Info size={15} aria-hidden="true" /> Details</button>
                        {isCurrent && !draft ? <span className="hx-btn ghost sm" aria-label="Current meal"><Check size={15} aria-hidden="true" /> Current</span>
                          : <button type="button" className="hx-btn primary sm" disabled={saving} onClick={() => save(m, add ? [{ meal: add }] : [])} aria-label={`Choose ${m.name}`}>{saving ? 'Saving…' : 'Choose'}</button>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="hx-fine">Nutrition is an estimate for your portion, shown against your daily target. Not medical advice.</p>
          </>
        )}
        {view && <MealChoice eaten={eaten} used={usedElsewhere} meal={view} addons={addons} setAddons={setAddons} kind={kind} step={step} diet={diet} targets={targets} images={images} plate={current.picks[step.id]?._id === view._id ? current : null} msg={msg} />}
      </div>
    </Sheet>
  );
}

// Full details of a meal that is not chosen yet, with the add-on choice. Nothing is saved until "Choose" is pressed.
function MealChoice({ eaten, used, meal, addons, setAddons, kind, step, diet, targets, msg }) {
  const rec = meal.recommendation;
  const n = addons.reduce((s, a) => combineNutrition(s, a.meal.nutritionPerServing), meal.nutritionPerServing || {});
  const [opts, setOpts] = useState(null);
  useEffect(() => {
    if (kind !== 'basic') { setOpts([]); return undefined; }
    let off = false; setOpts(null);
    api.get('/meals/addon-options', { params: { slot: step.id, mealId: meal._id, dietType: diet } }).then((r) => { if (!off) setOpts(r.data.options || []); }).catch(() => { if (!off) setOpts([]); });
    return () => { off = true; };
  }, [kind, step.id, meal._id, diet]);
  const sugg = meal.addon?.meal ? [{ meal: meal.addon.meal, combined: null }] : [];
  const have = addons.filter((a) => !sugg.some((g) => g.meal._id === a.meal._id)).map((a) => ({ meal: a.meal, combined: null }));
  const list = kind === 'basic' ? (opts || []).filter((o) => !used.has(o.meal._id) || addons.some((a) => a.meal._id === o.meal._id)) : [...have, ...sugg];
  const chosen = new Set(addons.map((a) => a.meal._id));
  const toggle = (o) => setAddons(chosen.has(o.meal._id) ? addons.filter((a) => a.meal._id !== o.meal._id) : kind === 'basic' ? [{ meal: o.meal }] : [...addons, { meal: o.meal }]);
  const asPlate = (m) => ({ mealId: m._id, mealName: m.name, components: m.components || [], portionText: m.portionText, servingSize: m.servingSize, portionFactor: m.portion?.factor });
  const groups = plateGroups([meal, ...addons.map((a) => a.meal)].map(asPlate));
  const portion = meal.portion;
  return (
    <>
      {msg && <p className="hx-warn" role="alert">{msg}</p>}
      <div className="pd-head">
        <span className="pd-pic">
{addons.length > 0 ? <Combo compact items={[{ name: meal.name, image: meal.imageUrl }, ...addons.map((a) => ({ name: a.meal.name, image: a.meal.imageUrl }))]} /> : <Photo src={meal.imageUrl} alt={meal.name} className="pd-photo" iconSize={30} />}
        </span>
        <div className="pd-txt">
          <h4 className="pd-name">{[meal.name, ...addons.map((a) => a.meal.name)].join(' + ')}</h4>
      <div className="hx-chips">
        {rec?.fit && <span className="hx-chip fit">{rec.fit}</span>}{cuisineLabel(meal) && <span className="hx-chip">{cuisineLabel(meal)}</span>}
        {meal.digestiveProfile?.digestiveLoad && <span className="hx-chip">{meal.digestiveProfile.digestiveLoad} to digest</span>}
        {meal.madeInLast3Days && <span className="hx-chip">Made in the last 3 days</span>}
        {(meal.healthLabels || []).map((l) => <span key={l.disease} className="hx-chip">{l.verdict === 'good' ? '✓' : '✕'} {l.text}</span>)}
      </div>
        </div>
      </div>
      {(list.length > 0 || kind === 'basic') && (
        <>
          <h5>Add-on (optional)</h5>
          {opts === null && kind === 'basic' ? <div className="hx-skel"><i style={{ height: 80 }} /></div> : list.length === 0 ? <p className="hx-empty">No add-on is available for this meal right now.</p> : (
            <div className="hx-addon-opts">
              {list.map((o) => (
                <button key={o.meal._id} type="button" className={`hx-addon-opt${chosen.has(o.meal._id) ? ' on' : ''}`} aria-pressed={chosen.has(o.meal._id)} onClick={() => toggle(o)}>
                  <Photo src={o.meal.imageUrl} alt="" className="hx-combo-pic" iconSize={20} />
                  <strong>{o.meal.name}</strong>
                  <small>{Math.round(o.meal.nutritionPerServing?.calories || 0)} kcal{o.combined ? ` · together ${Math.round(o.combined.calories)}` : ''}</small>
                  <small>{chosen.has(o.meal._id) ? 'Added. Tap to remove' : 'Tap to add'}</small>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <MealReport factor={portion && portion.percentChange ? 1 + portion.percentChange / 100 : 1} mealId={meal._id} slot={step.id} n={n} targets={targets} eaten={eaten} kind={kind} groups={groups} plate={[meal, ...addons.map((a) => a.meal)].map((m) => ({ mealId: m._id, name: m.name }))} portionNote={portion && portion.percentChange !== 0 ? `Adjusted for your age, goal, height and weight: ${portion.percentChange > 0 ? '+' : ''}${portion.percentChange}% compared with ${portion.referenceLabel || `a ${portion.referenceWeightKg} kg person`}.` : ''} rec={rec} hasAddon={addons.length > 0} />
      <p className="hx-fine">Estimates from the ingredients, not medical advice. Check ingredients for allergies yourself.</p>
    </>
  );
}