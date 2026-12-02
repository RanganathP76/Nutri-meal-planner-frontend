import { Plus } from 'lucide-react';
import './meal.css';
import { Photo } from '../ui/Kit';
import { fmt } from '../pages/home/homeData';

// Five main nutrients, each in its own colour: the amount, and how much of the day's target it is.
const ROWS = [['calories', 'Energy', 'kcal', 'c-energy'], ['protein', 'Protein', 'g', 'c-protein'], ['carbohydrates', 'Carbs', 'g', 'c-carb'], ['fat', 'Fat', 'g', 'c-fat'], ['fiber', 'Fibre', 'g', 'c-fibre']];
export function NutrientMap({ n, targets, label = 'of your day' }) {
  return (
    <ul className="hx-nmap" aria-label="Main nutrients">
      {ROWS.map(([k, name, unit, cls]) => {
        const v = Number(n?.[k]);
        const has = Number.isFinite(v);
        const pct = has && targets?.[k] > 0 ? Math.round((v / targets[k]) * 100) : null;
        return (
          <li key={k} className={pct == null ? 'no-t' : ''}>
            <span>{name}</span>
            {pct != null && <div className="hx-track" role="img" aria-label={`${name} ${has ? fmt(v) : 'not entered'} ${unit}${pct != null ? `, ${pct}% ${label}` : ''}`}><span className={cls} style={{ width: `${Math.min(100, pct)}%` }} /></div>}
            <b>{has ? fmt(v) : 'NA'} <small>{unit}{pct != null ? ` · ${pct}%` : ''}</small></b>
          </li>
        );
      })}
    </ul>
  );
}

// A meal and its add-on side by side, with a plus between them: the customer sees one plate made of two foods.
export function Combo({ items, compact = false }) {
  return (
    <div className={`hx-combo${compact ? ' compact' : ''}`} role="group" aria-label="This plate">
      {items.map((it, i) => (
        <span key={`${it.name}-${i}`} style={{ display: 'contents' }}>
          {i > 0 && <span className="hx-plus" aria-hidden="true"><Plus size={14} strokeWidth={3} /></span>}
          <span className="hx-combo-item"><Photo src={it.image} alt="" className="hx-combo-pic" iconSize={24} /><strong>{it.name}</strong></span>
        </span>
      ))}
    </div>
  );
}

