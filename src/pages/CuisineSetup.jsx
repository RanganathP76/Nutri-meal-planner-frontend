import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, UtensilsCrossed } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Header, Skeleton, useFeedback } from '../ui/Kit';
import './CuisineSetup.css';

const TIERS = [['primary', '1st', 'First choice'], ['secondary', '2nd', 'Second choice'], ['tertiary', '3rd', 'Third choice']];

// "Which food do you like?" Cuisines are grouped by state. Each cuisine can be set as a 1st, 2nd or 3rd choice (or left out),
// and more than one cuisine can share a level. First choices are shown first in every plan, then second, then third.
export default function CuisineSetup() {
  const { user, refreshUser } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/planner';
  const [cat, setCat] = useState(null);       // { states, general, prefs }
  const [picks, setPicks] = useState({});     // cuisine name -> 'primary' | 'secondary' | 'tertiary'
  const [state, setState] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/meals/cuisines').then(({ data }) => {
      setCat(data);
      const next = {};
      for (const [k] of TIERS) for (const n of data.prefs?.[k] || []) next[n] = k;
      setPicks(next);
      setState(data.prefs?.state && data.states.some((s) => s.state === data.prefs.state) ? data.prefs.state : data.states[0]?.state || '');
    }).catch((e) => setMsg(errorMessage(e)));
  }, []);

  const shown = useMemo(() => cat?.states.find((s) => s.state === state)?.cuisines || [], [cat, state]);
  const general = cat?.general || [];
  const chosen = (k) => Object.entries(picks).filter(([, t]) => t === k).map(([n]) => n);
  const set = (name, tier) => setPicks((p) => { const n = { ...p }; if (n[name] === tier) delete n[name]; else n[name] = tier; return n; });

  const save = async (body) => {
    setBusy(true); setMsg('');
    try {
      await api.put('/users/cuisine-prefs', body);
      await refreshUser();
      notify(body.skip ? 'Showing every cuisine' : 'Your food style is saved');
      navigate(from === '/cuisine' ? '/planner' : from, { replace: true });
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(false); }
  };

  const row = (c) => (
    <li key={c.name} className="cs-row">
      <span className="cs-name"><strong>{c.name}</strong><small>{c.mealCount} {c.mealCount === 1 ? 'meal' : 'meals'}</small></span>
      <span className="cs-tiers" role="group" aria-label={`Level for ${c.name}`}>
        {TIERS.map(([k, short, long]) => (
          <button key={k} type="button" className={picks[c.name] === k ? `on ${k}` : ''} aria-pressed={picks[c.name] === k} aria-label={long} onClick={() => set(c.name, k)}>{short}</button>
        ))}
      </span>
    </li>
  );

  const nothing = cat && !cat.states.length && !general.length;
  const first = chosen('primary');

  return (
    <div className="cs stack">
      <Header eyebrow={user.cuisinePrefs?.completed ? 'Food style' : 'One quick question'} title="What food do you like?" sub="Choose the cuisines you eat at home. We plan your meals from these first. You can change this any time in Account." />
      {msg && <p className="error-text" role="alert">{msg}</p>}
      {!cat && !msg && <><Skeleton height={64} /><Skeleton height={64} /><Skeleton height={64} /></>}
      {nothing && <Card><p className="ui-muted">No food styles are set up yet. You will see every meal for now.</p><Button block onClick={() => save({ skip: true })} disabled={busy}>Continue</Button></Card>}

      {cat && !nothing && (
        <>
          <p className="cs-how"><UtensilsCrossed size={15} aria-hidden="true" /> <span>Tap <b>1st</b> for the food you eat most, <b>2nd</b> and <b>3rd</b> for the rest. You can pick several in each level.</span></p>
          {cat.states.length > 1 && (
            <div className="ui-chips" role="group" aria-label="State">
              {cat.states.map((s) => <button key={s.state} type="button" aria-pressed={state === s.state} onClick={() => setState(s.state)}>{s.state}</button>)}
            </div>
          )}
          {shown.length > 0 && (
            <Card className="cs-card">
              <h3>{state || 'Cuisines'}</h3>
              <ul className="cs-list">{shown.map(row)}</ul>
            </Card>
          )}
          {general.length > 0 && (
            <Card className="cs-card">
              <h3>{shown.length ? 'Other styles' : 'Cuisines'}</h3>
              <ul className="cs-list">{general.map(row)}</ul>
            </Card>
          )}
          <Card cream className="cs-sum" aria-live="polite">
            {TIERS.map(([k, , long]) => (
              <p key={k}><b>{long}:</b> {chosen(k).length ? chosen(k).join(', ') : <span className="ui-muted">{k === 'primary' ? 'pick at least one' : 'none'}</span>}</p>
            ))}
          </Card>
          <Button block disabled={busy || !first.length} onClick={() => save({ state, primary: first, secondary: chosen('secondary'), tertiary: chosen('tertiary') })}>
            <Check size={16} aria-hidden="true" /> Save my food style
          </Button>
          <Button block variant="soft" disabled={busy} onClick={() => save({ skip: true })}>Show me everything</Button>
        </>
      )}
    </div>
  );
}
