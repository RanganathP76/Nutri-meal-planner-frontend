import { fmt } from '../pages/home/homeData';
import './nutri.css';

// The five main nutrients, each with its own colour everywhere in the app.
export const FIVE = [
  { k: 'calories', name: 'Energy', short: 'Energy', unit: 'kcal', cls: 'n-energy' },
  { k: 'protein', name: 'Protein', short: 'Protein', unit: 'g', cls: 'n-protein' },
  { k: 'carbohydrates', name: 'Carbs', short: 'Carbs', unit: 'g', cls: 'n-carb' },
  { k: 'fat', name: 'Fat', short: 'Fat', unit: 'g', cls: 'n-fat' },
  { k: 'fiber', name: 'Fibre', short: 'Fibre', unit: 'g', cls: 'n-fibre' }
];

function Ring({ pct, size, stroke, cls, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct ?? 0));
  return (
    <span className={`nr-ring ${cls}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="nr-track" />
        {pct != null && p > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" className="nr-val" strokeDasharray={`${(c * p) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      </svg>
      <span className="nr-in">{children}</span>
    </span>
  );
}

// The five main nutrients as ONE line: five coloured segments, each filled to its share of the day's target.
// size 'sm' (lists, sheets) is the single line with the amounts under it. size 'lg' (details page) is five rings with percentages.
export function NutriRings({ n, targets, size = 'sm', label = 'of your day' }) {
  if (size !== 'lg') return <NutriBar n={n} targets={targets} label={label} />;
  const d = 58;
  return (
    <ul className="nr nr-lg" aria-label="Main nutrients">
      {FIVE.map(({ k, name, short, unit, cls }) => {
        const v = Number(n?.[k]);
        const has = Number.isFinite(v);
        const pct = has && targets?.[k] > 0 ? Math.round((v / targets[k]) * 100) : null;
        return (
          <li key={k} title={`${name}: ${has ? fmt(v) : 'not entered'} ${unit}${pct != null ? `, ${pct}% ${label}` : ''}`}>
            <Ring pct={pct == null ? (has ? 100 : 0) : Math.min(100, pct)} size={d} stroke={6} cls={`${cls}${pct == null ? ' flat' : ''}`}><b>{has ? fmt(v) : 'NA'}</b></Ring>
            <small>{short}</small>
            <em>{pct != null ? `${pct}%` : unit}</em>
          </li>
        );
      })}
    </ul>
  );
}

// The five main nutrients as ONE line. Above it, a thin bar of five coloured segments, each filled to its share of the day's
// target. Under it, one row: a coloured dot, the name and the amount, for example "Fibre 7.6 g". The percentage is in the tooltip.
export function NutriBar({ n, targets, label = 'of your day' }) {
  const rows = FIVE.map(({ k, name, short, unit, cls }) => {
    const v = Number(n?.[k]);
    const has = Number.isFinite(v);
    const pct = has && targets?.[k] > 0 ? Math.round((v / targets[k]) * 100) : null;
    return { k, name, short, unit, cls, v, has, pct };
  });
  // One merged bar: each nutrient takes a part as wide as its share of the day's target, so a small protein amount is a small
  // slice, and the bar always fills the full width. Without targets the five parts are equal.
  const w = rows.map((r) => (r.pct != null ? Math.max(r.pct, 4) : 1));
  return (
    <div className="nl" role="group" aria-label="Main nutrients">
      <div className="nl-bar" aria-hidden="true">
        {rows.map((r, i) => <i key={r.k} className={r.cls} style={{ flexGrow: w[i] }} title={`${r.name}: ${r.has ? fmt(r.v) : 'not entered'} ${r.unit}${r.pct != null ? `, ${r.pct}% ${label}` : ''}`} />)}
      </div>
      <ul className="nl-row">
        {rows.map((r) => (
          <li key={r.k} className={r.cls} title={`${r.name}: ${r.has ? fmt(r.v) : 'not entered'} ${r.unit}${r.pct != null ? `, ${r.pct}% ${label}` : ''}`}>
            <span>{r.short}</span>
            <b>{r.has ? fmt(r.v) : 'NA'}{r.k === 'calories' ? '' : <small>g</small>}</b>
            {r.pct != null && <em>{r.pct}%</em>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Where the energy comes from: protein, carbs and fat as a donut, with the share of each.
export function MacroDonut({ n, size = 96 }) {
  const parts = [['Protein', (Number(n?.protein) || 0) * 4, 'n-protein'], ['Carbs', (Number(n?.carbohydrates) || 0) * 4, 'n-carb'], ['Fat', (Number(n?.fat) || 0) * 9, 'n-fat']];
  const sum = parts.reduce((s, p) => s + p[1], 0);
  const r = size / 2 - 9; const c = 2 * Math.PI * r;
  let off = 0;
  if (!sum) return <p className="nr-empty">Add a meal to see where your energy comes from.</p>;
  return (
    <div className="md">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={parts.map(([nm, v]) => `${nm} ${Math.round((v / sum) * 100)}%`).join(', ')}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="14" className="nr-track" />
        {parts.map(([nm, v, cls]) => { const len = (v / sum) * c; const el = <circle key={nm} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="14" className={`md-arc ${cls}`} strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />; off += len; return el; })}
        <text x="50%" y="48%" textAnchor="middle" className="md-big">{fmt(n?.calories || 0)}</text>
        <text x="50%" y="64%" textAnchor="middle" className="md-small">kcal</text>
      </svg>
      <ul>{parts.map(([nm, v, cls]) => <li key={nm}><i className={cls} /> {nm} <b>{Math.round((v / sum) * 100)}%</b></li>)}</ul>
    </div>
  );
}
