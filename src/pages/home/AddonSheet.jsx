import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Sheet, Photo } from '../../ui/Kit';
import { makeAdapter } from '../../planner/adapters';

// "Add a small add-on" for one planned meal. The same add-on is not offered twice in a day, unless it is already on this meal.
// Nothing is saved until the customer taps one.
export default function AddonSheet({ open, onClose, kind, step, day, date, dietType, onSaved }) {
  const adapter = useMemo(() => makeAdapter(kind), [kind]);
  const current = useMemo(() => (day?.plan ? adapter.parseDay(day) : { picks: {}, addons: [] }), [adapter, day]);
  const mealId = current.picks[step.id]?._id;
  const mine = current.addons.filter((a) => a.target === step.id);
  const used = useMemo(() => new Set(current.addons.filter((a) => a.target !== step.id).map((a) => a.mealId)), [current, step.id]);
  const [list, setList] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !mealId) return undefined;
    let off = false;
    setList(null); setMsg('');
    const req = kind === 'basic'
      ? api.get('/meals/addon-options', { params: { slot: step.id, mealId, dietType } }).then((r) => (r.data.options || []).map((o) => ({ meal: o.meal, note: `${Math.round(o.combined?.calories || 0)} kcal together` })))
      : api.get(`/${kind}/addons`, { params: { date, dietType, picks: Object.entries(current.picks).map(([k, m]) => `${k}:${m._id}`).join(',') } })
        .then((r) => (r.data.addons || []).map((m) => ({ meal: m, note: m.addon?.reason || '' })));
    req.then((l) => { if (!off) setList(l); }).catch((e) => { if (!off) { setList([]); setMsg(errorMessage(e)); } });
    return () => { off = true; };
  }, [open, kind, step.id, mealId, dietType, date, current]);

  const save = async (meal, remove) => {
    setSaving(true); setMsg('');
    try {
      const others = current.addons.filter((a) => a.mealId !== meal._id);
      const own = kind === 'basic' ? [] : others.filter((a) => a.target === step.id);
      const rest = others.filter((a) => a.target !== step.id);
      const next = remove ? [...rest, ...others.filter((a) => a.target === step.id)] : [...rest, ...own, { mealId: meal._id, target: step.id }];
      await api.put(adapter.dayUrl(date), adapter.saveBody(current.picks, next));
      onSaved(remove ? null : meal);
    } catch (e) { setMsg(errorMessage(e)); setSaving(false); }
  };

  const shown = (list || []).filter((o) => !used.has(o.meal._id));
  const hidden = (list || []).length - shown.length;
  const have = new Set(mine.map((a) => a.mealId));

  return (
    <Sheet open={open} onClose={onClose} title={`Add-on for ${step.label.toLowerCase()}`}>
      <div className="hx-sheet">
        <p className="hx-text">A small extra that goes with your meal. Tap one to add it. The combined nutrition is worked out for you.</p>
        {msg && <p className="hx-warn" role="alert">{msg}</p>}
        {list === null && <div className="hx-skel" aria-busy="true"><i /><i /></div>}
        {list && shown.length === 0 && <p className="hx-empty">No add-on is available for this meal right now.</p>}
        {shown.length > 0 && (
          <div className="hx-addon-opts">
            {shown.map(({ meal, note }) => (
              <button key={meal._id} type="button" className={`hx-addon-opt${have.has(meal._id) ? ' on' : ''}`} disabled={saving} onClick={() => save(meal, have.has(meal._id))} aria-pressed={have.has(meal._id)}>
                <Photo src={meal.imageUrl} alt="" className="hx-combo-pic" iconSize={20} />
                <strong>{meal.name}</strong>
                <small>{Math.round(meal.nutritionPerServing?.calories || 0)} kcal{note && kind === 'basic' ? ` · ${note}` : ''}</small>
                <small>{have.has(meal._id) ? <><Check size={11} aria-hidden="true" /> Added. Tap to remove</> : 'Tap to add'}</small>
              </button>
            ))}
          </div>
        )}
        {hidden > 0 && <p className="hx-fine">{hidden} add-on{hidden > 1 ? 's' : ''} already in another meal today {hidden > 1 ? 'are' : 'is'} hidden here.</p>}
      </div>
    </Sheet>
  );
}
