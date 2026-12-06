import { useMemo, useState } from 'react';
import { ChevronRight, CircleHelp } from 'lucide-react';
import { Sheet } from '../../ui/Kit';
import { NUTRIENT_GROUP_TITLES } from '../../utils/health';
import { fmt } from './homeData';
import './coverage.css';

// All 38 vitamins, minerals and other factors against what the planned day gives.
// A meal with no value entered is never counted as zero: the row says which meals have none and whether the nutrient may still be covered.
const STATE = {
  covered: { label: 'Covered', cls: 'ok' },
  within: { label: 'Within the limit', cls: 'ok' },
  partly: { label: 'Partly covered', cls: 'mid' },
  short: { label: 'Still to cover', cls: 'bad' },
  maybe: { label: 'May or may not be covered', cls: 'mid' },
  over: { label: 'Over the limit', cls: 'bad' },
  unknown: { label: 'Not known yet', cls: 'na' },
  info: { label: 'No daily standard', cls: 'plain' }
};
const names = (list) => (list.length <= 3 ? list.join(', ') : `${list.slice(0, 3).join(', ')} and ${list.length - 3} more`);

function rowOf(path, n, m) {
  const [group, key] = path.split('.');
  const r = m?.[group]?.[key] || {};
  const row = { path, group, key, label: r.label || key, unit: r.unit || '', min: r.min ?? null, max: r.max ?? null };
  const miss = n?.missing || [];
  if (!n || n.counted === 0) {
    return { ...row, state: 'unknown', got: null, why: `None of today's meals${miss.length ? ` (${names(miss)})` : ''} has a value for ${row.label}. We cannot say if it is covered, so it may or may not be. It is never counted as zero.` };
  }
  const got = n.value; const partial = !n.complete;
  const note = partial ? ` ${names(miss)} ${miss.length > 1 ? 'have' : 'has'} no value entered, so the real amount is at least this much.` : '';
  if (row.min != null) {
    const ratio = got / row.min; const left = Math.max(0, row.min - got);
    if (row.max != null && got > row.max) return { ...row, state: 'over', got, ratio, why: `Today's meals give ${fmt(got)} ${row.unit}, above the ${fmt(row.max)} ${row.unit} limit.${note}` };
    if (ratio >= 1) return { ...row, state: 'covered', got, ratio, why: `Today's meals give ${fmt(got)} of the ${fmt(row.min)} ${row.unit} you need.${partial ? `${note} The meals that have a value already cover it, so it is covered.` : ''}` };
    if (partial) return { ...row, state: 'maybe', got, ratio, left, why: `The meals with a value give ${fmt(got)} of ${fmt(row.min)} ${row.unit}.${note} They may add more, so this may or may not be covered. ${fmt(left)} ${row.unit} is not yet shown.` };
    if (ratio >= 0.5) return { ...row, state: 'partly', got, ratio, left, why: `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${Math.round(ratio * 100)}%). About ${fmt(left)} ${row.unit} more would cover it.` };
    return { ...row, state: 'short', got, ratio, left, why: `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${Math.round(ratio * 100)}%). About ${fmt(left)} ${row.unit} is still to cover.` };
  }
  if (row.max != null) {
    const ratio = got / row.max;
    if (got > row.max) return { ...row, state: 'over', got, ratio, why: `Today's meals give ${fmt(got)} ${row.unit}, above the ${fmt(row.max)} ${row.unit} limit.${note}` };
    return { ...row, state: 'within', got, ratio, why: `Today's meals give ${fmt(got)} of the ${fmt(row.max)} ${row.unit} limit.${partial ? `${note} It could go over if those meals have some.` : ''}` };
  }
  return { ...row, state: 'info', got, ratio: null, why: `Today's meals give ${fmt(got)} ${row.unit}. There is no standard daily amount to compare with.${note}` };
}

export default function DayCoverage({ micro, nutrients, dayOpen }) {
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState('all');
  const rows = useMemo(() => Object.keys(nutrients || {}).map((p) => rowOf(p, nutrients[p], micro)), [micro, nutrients]);
  if (!rows.length) return null;
  const count = (...s) => rows.filter((r) => s.includes(r.state)).length;
  const covered = count('covered', 'within'); const left = count('partly', 'short', 'maybe'); const over = count('over'); const unknown = count('unknown'); const info = count('info');
  const todo = rows.filter((r) => ['short', 'partly', 'maybe'].includes(r.state)).sort((a, b) => a.ratio - b.ratio).slice(0, 5);
  const unknownMeals = [...new Set(rows.filter((r) => r.state === 'unknown').flatMap((r) => nutrients[r.path]?.missing || []))];
  const seg = [['ok', covered], ['mid', left], ['bad', over], ['na', unknown], ['plain', info]];
  const filters = [['all', 'All'], ['ok', 'Covered'], ['todo', 'Still to cover'], ['na', 'Not known']];
  const pass = (r) => show === 'all' || (show === 'ok' && (r.state === 'covered' || r.state === 'within')) || (show === 'todo' && ['partly', 'short', 'maybe', 'over'].includes(r.state)) || (show === 'na' && r.state === 'unknown');
  const ORBS = ['A', 'C', 'D', 'E', 'Fe', 'Ca', 'Zn', 'B12', 'Mg', 'K'];
  return (
    <section aria-label="All nutrient values" className="hm-cov">
      <button type="button" className="cv-teaser" onClick={() => setOpen(true)}>
        <span className="cv-orbs" aria-hidden="true">{ORBS.map((o, k) => <i key={o} style={{ '--k': k }}>{o}</i>)}</span>
        <span className="cv-t"><b>See all nutrient values</b><small>{rows.length} vitamins, minerals and more. {covered} covered, {left + over} still to cover{unknown ? `, ${unknown} not known yet` : ''}.</small></span>
        <ChevronRight size={20} aria-hidden="true" className="cv-go" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="All nutrient values">
        <p className="cv-lead">{dayOpen ? 'What your planned meals give so far against your daily needs. Meals you plan next will add more.' : 'What your planned meals give against your daily needs.'}</p>
        <div className="cv-bar" role="img" aria-label={`${covered} covered, ${left} still to cover, ${over} over the limit, ${unknown} not known, ${info} without a standard`}>{seg.map(([c, n]) => n > 0 && <i key={c} className={c} style={{ flex: n }} />)}</div>
        <ul className="cv-stats">
          <li className="ok"><b>{covered}</b><span>Covered</span></li>
          <li className="mid"><b>{left + over}</b><span>Still to cover</span></li>
          <li className="na"><b>{unknown}</b><span>Not known yet</span></li>
        </ul>
        {todo.length > 0 && (
          <div className="cv-todo"><p className="cv-h">Still to cover</p>
            <ul>{todo.map((r) => <li key={r.path}><span>{r.label}</span><b>{r.state === 'maybe' ? 'may or may not be covered' : `${fmt(r.left)} ${r.unit} more`}</b></li>)}</ul>
          </div>
        )}
        {unknown > 0 && (
          <p className="cv-why"><CircleHelp size={15} aria-hidden="true" /> {unknown} nutrient{unknown > 1 ? 's have' : ' has'} no value in {unknownMeals.length ? `your meals (${names(unknownMeals)})` : 'your meals'} yet. We cannot say if {unknown > 1 ? 'they are' : 'it is'} covered. {unknown > 1 ? 'They' : 'It'} may or may not be, and we never count a missing value as zero.</p>
        )}
        <div className="cv-filter" role="group" aria-label="Show">{filters.map(([k, l]) => <button key={k} type="button" className={show === k ? 'on' : ''} onClick={() => setShow(k)}>{l}</button>)}</div>
        {['vitamins', 'minerals', 'additional'].map((g) => {
          const list = rows.filter((r) => r.group === g && pass(r));
          if (!list.length) return null;
          return (
            <div key={g} className="cv-group">
              <h3>{NUTRIENT_GROUP_TITLES[g] || g} <small>{rows.filter((r) => r.group === g).length}</small></h3>
              <ul className="cv-rows">
                {list.map((r) => (
                  <li key={r.path} className={STATE[r.state].cls}>
                    <div className="cv-top"><b>{r.label}</b><span className="cv-chip">{STATE[r.state].label}</span></div>
                    <div className="cv-amt">{r.got == null ? 'No value' : `${fmt(r.got)} ${r.unit}`}{r.min != null ? <small> of {fmt(r.min)} {r.unit} needed</small> : r.max != null ? <small> of {fmt(r.max)} {r.unit} limit</small> : null}</div>
                    {r.ratio != null && r.state !== 'info' && <div className="cv-track" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round(r.ratio * 100))}%` }} /></div>}
                    <p>{r.why}</p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        <p className="cv-note">Amounts are estimates from standard Indian food composition tables. A value our team has not entered is never counted as zero. Needs follow ICMR-NIN 2020 for your profile. General guidance, not medical advice.</p>
      </Sheet>
    </section>
  );
}
