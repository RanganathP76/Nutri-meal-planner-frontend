import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Lock, RefreshCw, Sparkles } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { APP_SEED } from '../utils/seed';
import { addDays, todayKey } from '../utils/date';
import { makeAdapter } from '../planner/adapters';
import { Button, Card, ChoiceChips, Photo, Segmented, Skeleton, useFeedback } from '../ui/Kit';
import DateStrip from './home/DateStrip';
import './Ai.css';

// The AI day planner: three full-day options for the chosen date. Pick one with a tap, or go and choose meal by meal.
// The server decides every meal and every number. This page only sends the chosen meal ids.
export default function Ai() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify, confirm } = useFeedback();
  const plan = user.activePlan;
  const kind = plan?.isActive ? plan.planType : 'basic';
  const adapter = useMemo(() => makeAdapter(kind), [kind]);
  const today = todayKey();
  const [date, setDate] = useState(today);
  const [diet, setDiet] = useState('vegetarian');
  const [cuisine, setCuisine] = useState('All');
  const [cuisines, setCuisines] = useState(['All']);
  const [seed, setSeed] = useState(APP_SEED);
  const [data, setData] = useState(null);
  const [phase, setPhase] = useState('loading');
  const [msg, setMsg] = useState('');
  const [withAddon, setWithAddon] = useState({});
  const [saving, setSaving] = useState('');

  useEffect(() => { api.get('/meals/categories').then(({ data: d }) => setCuisines(['All', ...(d.cuisines || [])])).catch(() => {}); }, []);

  const load = useCallback(() => {
    let off = false;
    setPhase('loading'); setMsg('');
    const params = { cuisine, date, seed };
    if (kind === 'basic') params.dietType = diet;
    api.get(adapter.fullDayUrl, { params })
      .then(({ data: d }) => { if (!off) { setData(d); setPhase('ready'); } })
      .catch((e) => { if (!off) { setData(null); setMsg(errorMessage(e)); setPhase(e.response?.data?.code === 'SUBSCRIPTION_REQUIRED' ? 'locked' : 'error'); } });
    return () => { off = true; };
  }, [adapter, kind, diet, cuisine, date, seed]);
  useEffect(() => load(), [load]);

  const use = async (opt, i) => {
    setSaving(String(i)); setMsg('');
    try {
      const { data: cur } = await api.get(adapter.dayUrl(date));
      if (cur.plan?.items?.length && !(await confirm({ title: 'Replace this day?', text: 'This day already has meals. Using this plan will replace them.', okLabel: 'Replace', danger: true }))) { setSaving(''); return; }
      const picks = Object.fromEntries(opt.items.map((x) => [x.stepId, x.meal]));
      const addons = [];
      if (opt.addon && withAddon[i] !== false) {
        const best = opt.addon.addon?.bestTarget;
        const target = kind === 'basic' ? (picks[best] ? best : opt.items[0]?.stepId) : best || 'extra';
        addons.push({ mealId: opt.addon._id, target });
      }
      await api.put(adapter.dayUrl(date), adapter.saveBody(picks, addons));
      notify('Your day is planned');
      navigate(`/?date=${date}`, { replace: false });
    } catch (e) { setMsg(errorMessage(e)); } finally { setSaving(''); }
  };

  const days = data?.days || [];
  const t = data?.targets;

  return (
    <div className="ai">
      <header className="ai-head">
        <span className="ai-badge"><Sparkles size={20} aria-hidden="true" /></span>
        <div><h1>AI day planner</h1><p>Pick one of three full-day plans, or choose meal by meal.</p></div>
      </header>

      <DateStrip today={today} value={date} onChange={setDate} />
      {kind === 'basic' && <Segmented value={diet} onChange={setDiet} label="Food type" options={[['vegetarian', 'Veg'], ['non-vegetarian', 'Non-veg']]} />}
      <ChoiceChips value={cuisine} onChange={setCuisine} label="Cuisine" options={cuisines.map((c) => [c, c === 'All' ? 'All cuisines' : c])} />

      {msg && phase !== 'locked' && <p className="error-text" role="alert">{msg}</p>}
      {phase === 'loading' && <div className="stack"><Skeleton height={200} /><Skeleton height={200} /></div>}
      {phase === 'locked' && <Card className="lock-card"><Lock size={22} aria-hidden="true" /><h3>Plans unlock the AI planner</h3><p className="ui-muted">Choose a plan to get full-day suggestions made for you.</p><Link to="/plans" className="ui-btn primary block">See plans</Link></Card>}
      {phase === 'error' && <Button variant="soft" block onClick={load}>Try again</Button>}
      {phase === 'ready' && days.length === 0 && <p className="center-note">No full-day plan for this choice yet. Try another cuisine, or choose meals yourself.</p>}

      {phase === 'ready' && days.map((d, i) => (
        <Card key={d.label || i} className="ai-opt">
          <div className="ai-opt-top"><h2>{d.label || `Option ${i + 1}`}</h2><span>{Math.round(d.totals.calories)} kcal{t?.calories ? ` · ${d.percentOfTarget.calories}% of your day` : ''}</span></div>
          <ul className="ai-items">
            {d.items.map((x) => (
              <li key={x.stepId}>
                <Photo src={x.meal.imageUrl} alt="" className="ai-pic" iconSize={20} />
                <span><small>{x.label}</small><strong>{x.meal.name}</strong><em>{Math.round(x.meal.nutritionPerServing?.calories || 0)} kcal</em></span>
              </li>
            ))}
            {d.addon && (
              <li className="ai-add">
                <Photo src={d.addon.imageUrl} alt="" className="ai-pic" iconSize={20} />
                <span><small>Add-on</small><strong>{d.addon.name}</strong>
                  <label><input type="checkbox" checked={withAddon[i] !== false} onChange={(e) => setWithAddon({ ...withAddon, [i]: e.target.checked })} /> Include it</label></span>
              </li>
            )}
          </ul>
          <p className="ui-muted ai-totals">Protein {d.totals.protein} g ({d.percentOfTarget.protein}%) · Fibre {d.totals.fiber} g ({d.percentOfTarget.fiber}%). Estimates, not medical advice.</p>
          <Button block onClick={() => use(d, i)} disabled={Boolean(saving)}>{saving === String(i) ? 'Saving…' : <><Check size={17} aria-hidden="true" /> Use this plan for {date === today ? 'today' : date === addDays(today, 1) ? 'tomorrow' : 'this day'}</>}</Button>
        </Card>
      ))}

      {phase === 'ready' && days.length > 0 && <Button variant="ghost" block onClick={() => setSeed(Math.random().toString(36).slice(2, 8))}><RefreshCw size={16} aria-hidden="true" /> Show me other plans</Button>}
      <Link to={`/planner?date=${date}`} className="ui-btn ghost block">Choose meal by meal instead</Link>
    </div>
  );
}
