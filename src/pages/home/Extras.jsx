import { useEffect, useMemo, useState } from 'react';
import { Droplets, Flame, ShieldCheck, CalendarDays } from 'lucide-react';
import { addDays } from '../../utils/date';
import { Card } from '../../ui/Kit';
import { MacroDonut } from '../../meal/Nutri';
import { fmt } from './homeData';
import './extras.css';

const dayName = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'narrow', timeZone: 'UTC' });
const dayNum = (key) => Number(key.slice(8));

// Seven days around today: how much energy each planned day gives, against your daily target.
export function WeekChart({ plans, today, target, date, onPick }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 3));
  const by = new Map((plans || []).map((p) => [p.dateKey, p]));
  const vals = days.map((d) => Math.round(by.get(d)?.totals?.calories || 0));
  const top = Math.max(target || 0, ...vals, 1) * 1.08;
  return (
    <Card className="ex-card">
      <div className="ex-head"><span className="ex-ico c1"><CalendarDays size={16} aria-hidden="true" /></span><div><h3>Your week</h3><p>Energy planned each day{target ? `, target ${fmt(target)} kcal` : ''}. Tap a day to open it.</p></div></div>
      <div className="wk" role="group" aria-label="Energy planned for seven days">
        {target > 0 && <i className="wk-line" style={{ bottom: `${(target / top) * 100}%` }} aria-hidden="true"><span>target</span></i>}
        {days.map((d, i) => (
          <button key={d} type="button" className={`wk-col${d === date ? ' on' : ''}${d < today ? ' past' : d === today ? ' now' : ' next'}`} onClick={() => onPick(d)} aria-label={`${d}: ${vals[i] ? `${vals[i]} kcal planned` : 'nothing planned'}`}>
            <em>{vals[i] ? fmt(vals[i]) : ''}</em>
            <span className="wk-bar"><i style={{ height: `${vals[i] ? Math.max(6, (vals[i] / top) * 100) : 0}%` }} /></span>
            <b>{dayName(d)}</b><small>{dayNum(d)}</small>
          </button>
        ))}
      </div>
    </Card>
  );
}

export function EnergyCard({ eaten }) {
  return (
    <Card className="ex-card">
      <div className="ex-head"><span className="ex-ico c2"><Flame size={16} aria-hidden="true" /></span><div><h3>Where your energy comes from</h3><p>The share of protein, carbs and fat in the meals you planned.</p></div></div>
      <MacroDonut n={eaten} size={112} />
    </Card>
  );
}

// Days in a row, counted back from today (or yesterday if today is still empty), that have at least one planned meal.
export function StreakCard({ saved, today }) {
  const { streak, week } = useMemo(() => {
    let d = saved?.has(today) ? today : addDays(today, -1); let n = 0;
    while (saved?.has(d) && n < 60) { n += 1; d = addDays(d, -1); }
    let w = 0; for (let i = 0; i < 7; i += 1) if (saved?.has(addDays(today, i))) w += 1;
    return { streak: n, week: w };
  }, [saved, today]);
  return (
    <div className="ex-two">
      <Card className="ex-stat s1"><b>{streak}</b><span>{streak === 1 ? 'day' : 'days'} in a row</span><small>with a planned meal</small></Card>
      <Card className="ex-stat s2"><b>{week}<small>/7</small></b><span>days planned</span><small>this coming week</small></Card>
    </div>
  );
}

// Glasses of water for the day. It is kept on this device only, and says so.
const readWater = (key) => { try { return Math.max(0, Math.min(12, Number(localStorage.getItem(key)) || 0)); } catch { return 0; } };
export function WaterCard({ date }) {
  const key = `water:${date}`;
  const [n, setN] = useState(() => readWater(key));
  useEffect(() => { setN(readWater(key)); }, [key]);
  const set = (v) => { setN(v); try { localStorage.setItem(key, String(v)); } catch { /* private mode: it just will not be remembered */ } };
  return (
    <Card className="ex-card">
      <div className="ex-head"><span className="ex-ico c3"><Droplets size={16} aria-hidden="true" /></span><div><h3>Water</h3><p>{n} of 8 glasses. A glass is about 250 ml.</p></div></div>
      <div className="wt" role="group" aria-label="Glasses of water">
        {Array.from({ length: 8 }, (_, i) => <button key={i} type="button" className={i < n ? 'on' : ''} onClick={() => set(i + 1 === n ? i : i + 1)} aria-label={`${i + 1} glass${i ? 'es' : ''}`} aria-pressed={i < n}><Droplets size={18} aria-hidden="true" /></button>)}
      </div>
      <p className="ex-fine">Kept on this phone only. Needs differ by person, so use it as a simple reminder.</p>
    </Card>
  );
}

// What happens behind every suggestion, in plain words.
export function EngineCard({ onMore }) {
  const rows = [
    ['Safe for you', 'Meals with an allergy you saved are never shown.'],
    ['Fits your day', 'Each meal is scored on energy, protein, carbs, fat, fibre and how easy it is to digest.'],
    ['Health conditions', 'Every meal is rated by our team for 7 conditions. A meal marked "not suitable" is hidden.'],
    ['Fresh and varied', 'Meals you had in the last 3 days, and the same main food twice in a day, are ranked lower.']
  ];
  return (
    <Card className="ex-card ex-engine">
      <div className="ex-head"><span className="ex-ico c4"><ShieldCheck size={16} aria-hidden="true" /></span><div><h3>How every meal is checked</h3><p>You can open Details on any meal to see its checks.</p></div></div>
      <ol>{rows.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><b>{t}</b><small>{d}</small></div></li>)}</ol>
      <button type="button" className="ex-link" onClick={onMore}>How we calculate</button>
    </Card>
  );
}
