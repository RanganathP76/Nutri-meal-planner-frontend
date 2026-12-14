import { useState } from 'react';
import { Card } from '../ui/Kit';
import { groupsOf, OTHER } from './CuisineFilter';
import './FoodStyle.css';

// "What food do you eat?" Two questions: your primary food (a state, then the food types in it) and, if you like, a second one.
// value = { all, primaryState, primary: [names], secondaryState, secondary: [names] }. The page that uses this saves it.
export const emptyFood = () => ({ all: false, primaryState: '', primary: [], secondaryState: '', secondary: [] });

export const foodFromPrefs = (p) => ({
  all: Boolean(p?.completed) && !(p?.primary || []).length,
  primaryState: p?.primaryState || '', primary: p?.primary || [], secondaryState: p?.secondaryState || '', secondary: p?.secondary || []
});

export const foodProblem = (v) => (v.all || v.primary.length ? '' : 'Choose your primary food, or tick "I eat all kinds of food".');

export const foodBody = (v) => (v.all
  ? { skip: true }
  : { primaryState: v.primaryState, primary: v.primary, secondaryState: v.secondary.length ? v.secondaryState : '', secondary: v.secondary });

export const foodSummary = (v) => (v.all ? 'All kinds' : [v.primary.join(', '), v.secondary.length ? `then ${v.secondary.join(', ')}` : ''].filter(Boolean).join(', ') || 'Not chosen yet');

const TIERS = [
  ['primary', 'Your primary food', 'Which state’s food do you eat most at home?', 'Which type of food?'],
  ['secondary', 'Your second food (optional)', 'Which state’s food do you also like?', 'Which type of food?']
];

export default function FoodStyle({ cat, value, onChange }) {
  const groups = groupsOf(cat);
  // The state shown in each question. "Other styles" are cuisines that belong to no state.
  const scopeOf = (t) => value[`${t}State`] || (value[t].length ? OTHER : groups.length === 1 ? groups[0].key : '');
  const [scope, setScope] = useState({ primary: scopeOf('primary'), secondary: scopeOf('secondary') });

  const other = (t) => (t === 'primary' ? 'secondary' : 'primary');
  const stateValue = (key) => (key === OTHER ? '' : key);
  const chooseState = (t, key) => {
    setScope((s) => ({ ...s, [t]: key }));
    const g = groups.find((x) => x.key === key);
    const keep = value[t].filter((n) => g?.names.includes(n));
    onChange({ ...value, [t]: keep, [`${t}State`]: keep.length ? stateValue(key) : '' });
  };
  const toggle = (t, name) => {
    const on = value[t].includes(name);
    const list = on ? value[t].filter((n) => n !== name) : [...value[t], name];
    onChange({ ...value, [t]: list, [`${t}State`]: list.length ? stateValue(scope[t]) : '' });
  };

  if (!groups.length) return <p className="ui-muted">No food styles are set up yet. You will see every meal for now.</p>;

  return (
    <div className="fs">
      <label className="fs-all">
        <input type="checkbox" checked={value.all} onChange={(e) => onChange({ ...value, all: e.target.checked })} />
        <span>I eat all kinds of food. Show me everything.</span>
      </label>
      {!value.all && TIERS.map(([t, title, askState, askType]) => {
        if (t === 'secondary' && !value.primary.length) return null;
        const g = groups.find((x) => x.key === scope[t]);
        return (
          <Card key={t} className="fs-card">
            <h3>{title}</h3>
            <label className="fs-state">
              <span>{askState}</span>
              <select value={scope[t]} onChange={(e) => chooseState(t, e.target.value)}>
                <option value="">Choose a state...</option>
                {groups.map((x) => <option key={x.key} value={x.key}>{x.key}</option>)}
              </select>
            </label>
            {g && (
              <>
                <p className="fs-q">{askType} <small>Tap all that you eat.</small></p>
                <div className="fs-chips" role="group" aria-label={`${title}: ${g.key}`}>
                  {g.names.map((n) => {
                    const taken = value[other(t)].includes(n);
                    const on = value[t].includes(n);
                    return <button key={n} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={taken} title={taken ? 'Already chosen in your other food' : undefined} onClick={() => toggle(t, n)}>{g.label[n]}</button>;
                  })}
                </div>
              </>
            )}
          </Card>
        );
      })}
      {!value.all && value.primary.length > 0 && !value.secondary.length && <p className="fs-note">No second food? Then we show only your primary food.</p>}
    </div>
  );
}
