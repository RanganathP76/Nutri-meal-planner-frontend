import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Info, Lock, RefreshCw, Sparkles, X } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { APP_SEED } from '../utils/seed';
import { addDays, todayKey } from '../utils/date';
import { makeAdapter, stepIcon } from '../planner/adapters';
import { Button, Card, ChoiceChips, Photo, Skeleton, useFeedback } from '../ui/Kit';
import { Combo } from '../meal/parts';
import { MacroDonut, NutriRings } from '../meal/Nutri';
import DateStrip from './home/DateStrip';
import ReplaceSheet from './home/ReplaceSheet';
import PlanDetailsSheet from './home/PlanDetailsSheet';
import './Ai.css';

const KEYS = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber'];
const OPT_CLS = ['o1', 'o2', 'o3'];
const SLOT_CLS = { breakfast: 's-morning', lunch: 's-noon', dinner: 's-night' };
const asItem = (m) => ({ mealId: m._id, mealName: m.name, nutrition: m.nutritionPerServing || {}, components: m.components || [], portionText: m.portionText, regionalCategory: m.cuisine, dietType: m.dietType, portionFactor: m.portion?.factor, servingSize: m.servingSize });
const sum = (metas) => Object.fromEntries(KEYS.map((k) => [k, Math.round(metas.reduce((t, m) => t + (Number(m?.nutritionPerServing?.[k]) || 0), 0) * 10) / 10]));

// The AI day planner: three full-day options for the chosen date. Every meal has Details and Replace, so an option can be changed
// before it is used. The server decides every meal and every number when the day is saved. This page only sends the chosen meal ids.
export default function Ai() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify, confirm } = useFeedback();
  const plan = user.activePlan;
  const kind = plan?.isActive ? plan.planType : 'basic';
  const adapter = useMemo(() => makeAdapter(kind), [kind]);
  const today = todayKey();
  const [date, setDate] = useState(today);
  const [diet, setDiet] = useState(kind === 'basic' ? 'vegetarian' : 'profile'); // 'profile' = the food type saved in the person's profile
  const [cuisine, setCuisine] = useState('All');
  const [cuisines, setCuisines] = useState(['All']);
  const [seed, setSeed] = useState(APP_SEED);
  const [data, setData] = useState(null);
  const [drafts, setDrafts] = useState([]);       // one editable copy of each option: { items: [{ stepId, label, meal }], addons: [{ meal, target }] }
  const [phase, setPhase] = useState('loading');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState('');
  const [sheet, setSheet] = useState(null);       // { type: 'replace' | 'details', opt, stepId }

  useEffect(() => { api.get('/meals/categories').then(({ data: d }) => setCuisines(['All', ...(d.cuisines || [])])).catch(() => {}); }, []);

  const load = useCallback(() => {
    let off = false;
    setPhase('loading'); setMsg('');
    const params = { cuisine, date, seed };
    if (diet !== 'profile') params.dietType = diet;
    api.get(adapter.fullDayUrl, { params })
      .then(({ data: d }) => {
        if (off) return;
        setData(d);
        setDrafts((d.days || []).map((o) => ({
          items: o.items.map((x) => ({ stepId: x.stepId, label: x.label, meal: x.meal })),
          addons: o.addon ? [{ meal: o.addon, target: kind === 'basic' ? (o.items.some((x) => x.stepId === o.addon.addon?.bestTarget) ? o.addon.addon.bestTarget : o.items[0]?.stepId) : o.addon.addon?.bestTarget || 'extra' }] : []
        })));
        setPhase('ready');
      })
      .catch((e) => { if (!off) { setData(null); setMsg(errorMessage(e)); setPhase(e.response?.data?.code === 'SUBSCRIPTION_REQUIRED' ? 'locked' : 'error'); } });
    return () => { off = true; };
  }, [adapter, kind, diet, cuisine, date, seed]);
  useEffect(() => load(), [load]);

  const patch = (i, fn) => setDrafts((all) => all.map((d, k) => (k === i ? fn(d) : d)));
  const removeAddon = (i, mealId) => patch(i, (d) => ({ ...d, addons: d.addons.filter((a) => a.meal._id !== mealId) }));

  const use = async (i) => {
    const d = drafts[i];
    setSaving(String(i)); setMsg('');
    try {
      const { data: cur } = await api.get(adapter.dayUrl(date));
      if (cur.plan?.items?.length && !(await confirm({ title: 'Replace this day?', text: 'This day already has meals. Using this plan will replace them.', okLabel: 'Replace', danger: true }))) { setSaving(''); return; }
      const picks = Object.fromEntries(d.items.map((x) => [x.stepId, { _id: x.meal._id, name: x.meal.name }]));
      const addons = d.addons.filter((a) => (kind === 'basic' ? picks[a.target] : true)).map((a) => ({ mealId: a.meal._id, target: a.target }));
      await api.put(adapter.dayUrl(date), adapter.saveBody(picks, addons));
      notify('Your day is planned');
      navigate(`/?date=${date}`);
    } catch (e) { setMsg(errorMessage(e)); } finally { setSaving(''); }
  };

  const days = data?.days || [];
  const t = data?.targets;
  const open = sheet ? drafts[sheet.opt] : null;
  const step = sheet && open ? open.items.find((x) => x.stepId === sheet.stepId) : null;
  const stepObj = step ? { id: step.stepId, label: step.label, slot: step.stepId } : null;
  const draftFor = (d) => ({ picks: Object.fromEntries(d.items.map((x) => [x.stepId, { _id: x.meal._id, name: x.meal.name, imageUrl: x.meal.imageUrl, nutritionPerServing: x.meal.nutritionPerServing }])), addons: d.addons.map((a) => ({ mealId: a.meal._id, name: a.meal.name, imageUrl: a.meal.imageUrl, target: a.target, meal: a.meal })) });

  return (
    <div className="ai">
      <header className="ai-head">
        <span className="ai-badge"><Sparkles size={22} aria-hidden="true" /></span>
        <div><h1>AI day planner</h1><p>Three full-day plans for you. Change any meal you do not like, then use the plan.</p></div>
      </header>

      <DateStrip today={today} value={date} onChange={setDate} futureOnly />
      <ChoiceChips value={diet} onChange={setDiet} label="Food type" options={[...(kind === 'basic' ? [] : [['profile', 'My diet']]), ['vegetarian', 'Veg'], ['eggetarian', 'Veg + egg'], ['non-vegetarian', 'Non-veg'], ['mixed', 'Veg + non-veg']]} />
      {diet === 'mixed' && <p className="ai-note"><Info size={14} aria-hidden="true" /> Mixes veg and non-veg meals. A day has one non-veg meal for every three meals, so you are never on non-veg all day.</p>}
      <ChoiceChips value={cuisine} onChange={setCuisine} label="Cuisine" options={cuisines.map((c) => [c, c === 'All' ? 'All cuisines' : c])} />

      {msg && phase !== 'locked' && <p className="error-text" role="alert">{msg}</p>}
      {phase === 'loading' && <div className="stack"><Skeleton height={240} /><Skeleton height={240} /></div>}
      {phase === 'locked' && <Card className="lock-card"><Lock size={22} aria-hidden="true" /><h3>Plans unlock the AI planner</h3><p className="ui-muted">Choose a plan to get full-day suggestions made for you.</p><Link to="/plans" className="ui-btn primary block">See plans</Link></Card>}
      {phase === 'error' && <Button variant="soft" block onClick={load}>Try again</Button>}
      {phase === 'ready' && days.length === 0 && <p className="center-note">No full-day plan for this choice yet. Try another cuisine, or choose meals yourself.</p>}

      {phase === 'ready' && drafts.map((d, i) => {
        const gaps = drafts.map((x) => { const m = sum([...x.items.map((y) => y.meal), ...x.addons.map((y) => y.meal)]); return t?.calories ? Math.abs(m.calories / t.calories - 1) + (t.protein ? Math.abs(m.protein / t.protein - 1) : 0) : 0; });
        const best = drafts.length > 1 && t?.calories && gaps[i] === Math.min(...gaps);
        const metas = [...d.items.map((x) => x.meal), ...d.addons.map((a) => a.meal)];
        const tot = sum(metas);
        const pct = t?.calories ? Math.round((tot.calories / t.calories) * 100) : null;
        return (
          <Card key={i} className={`ai-opt ${OPT_CLS[i % 3]}`}>
            <div className="ai-opt-top">
              <span className="ai-num">{i + 1}</span>
              <div><h2>{days[i]?.label || `Option ${i + 1}`}</h2><small>{Math.round(tot.calories)} kcal{pct != null ? ` · ${pct}% of your day` : ''}</small></div>
              {best && <span className="ai-best"><Check size={12} aria-hidden="true" /> Closest to your targets</span>}
            </div>
            {t?.protein > 0 && <p className="ai-why">Energy {pct}% and protein {Math.round((tot.protein / t.protein) * 100)}% of your daily target.{best ? ' Of the three, this one is nearest to both.' : ''}</p>}
            <ul className="ai-items">
              {d.items.map((x) => {
                const adds = d.addons.filter((a) => a.target === x.stepId);
                const Icon = stepIcon(x.stepId);
                const portion = kind !== 'basic' ? [x.meal.portionText, ...adds.map((a) => (a.meal.portionText ? `+ ${a.meal.portionText}` : ''))].filter(Boolean).join(' ') : '';
                return (
                  <li key={x.stepId} className={SLOT_CLS[x.stepId] || 's-extra'}>
                    <div className="ai-row">
                      {adds.length ? <span className="ai-pic wide"><Combo compact items={[x.meal, ...adds.map((a) => a.meal)].map((m) => ({ name: m.name, image: m.imageUrl }))} /></span> : <Photo src={x.meal.imageUrl} alt="" className="ai-pic" iconSize={22} />}
                      <span className="ai-txt"><small><Icon size={12} aria-hidden="true" /> {x.label}</small><strong>{x.meal.name}</strong>
                        {adds.map((a) => <em key={a.meal._id}>+ {a.meal.name} <button type="button" onClick={() => removeAddon(i, a.meal._id)} aria-label={`Remove ${a.meal.name}`}><X size={11} aria-hidden="true" /></button></em>)}
                        {portion && <span className="ai-portion">{portion}</span>}
                      </span>
                    </div>
                    <NutriRings n={sum([x.meal, ...adds.map((a) => a.meal)])} targets={t} />
                    <div className="ai-act">
                      <button type="button" onClick={() => setSheet({ type: 'replace', opt: i, stepId: x.stepId })}><RefreshCw size={14} aria-hidden="true" /> Replace</button>
                      <button type="button" onClick={() => setSheet({ type: 'details', opt: i, stepId: x.stepId })}><Info size={14} aria-hidden="true" /> Details</button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="ai-day">
              <p className="ai-day-h">The whole day</p>
              <NutriRings n={tot} targets={t} size="lg" label="of your day" />
              <MacroDonut n={tot} size={92} />
            </div>
            <p className="ui-muted ai-totals">Totals are estimates and update when you replace a meal. The exact numbers are worked out again when the day is saved. Not medical advice.</p>
            <Button block onClick={() => use(i)} disabled={Boolean(saving)}>{saving === String(i) ? 'Saving…' : <><Check size={17} aria-hidden="true" /> Use this plan for {date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : 'this day'}</>}</Button>
          </Card>
        );
      })}

      {phase === 'ready' && days.length > 0 && <Button variant="ghost" block onClick={() => setSeed(Math.random().toString(36).slice(2, 8))}><RefreshCw size={16} aria-hidden="true" /> Show me other plans</Button>}
      <Link to={`/planner?date=${date}`} className="ui-btn ghost block">Choose meal by meal instead</Link>

      {sheet?.type === 'replace' && stepObj && (
        <ReplaceSheet open onClose={() => setSheet(null)} kind={kind} step={stepObj} day={null} draft={draftFor(open)} date={date} dietType={diet === 'profile' ? undefined : diet} targets={t} images={{}}
          onPick={(meal, chosen) => { patch(sheet.opt, (d) => ({ items: d.items.map((x) => (x.stepId === sheet.stepId ? { ...x, meal } : x)), addons: [...d.addons.filter((a) => a.target !== sheet.stepId), ...chosen.map((c) => ({ meal: c.meal, target: sheet.stepId }))] })); setSheet(null); notify(`${stepObj.label} changed`); }} />
      )}
      {sheet?.type === 'details' && stepObj && (
        <PlanDetailsSheet open onClose={() => setSheet(null)} step={stepObj} item={asItem(step.meal)} addons={open.addons.filter((a) => a.target === sheet.stepId).map((a) => asItem(a.meal))}
          images={Object.fromEntries([step.meal, ...open.addons.map((a) => a.meal)].map((m) => [m._id, m.imageUrl]))} targets={t} eaten={sum([...open.items.map((x) => x.meal), ...open.addons.map((a) => a.meal)])} kind={kind} rec={step.meal.recommendation || null}
          onReplace={() => setSheet({ type: 'replace', opt: sheet.opt, stepId: sheet.stepId })} />
      )}
    </div>
  );
}
