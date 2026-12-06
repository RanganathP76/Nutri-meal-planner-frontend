import { useEffect, useRef, useState } from 'react';
import { Check, Info, TriangleAlert } from 'lucide-react';
import api from '../api/client';
import { fmt } from '../pages/home/homeData';
import AgePortions from './AgePortions';
import { FIVE, NutriRings } from './Nutri';
import { mealTags, mealVerdict } from './insights';
import './report.css';

const PART_LABEL = { cal: 'Energy fit', protein: 'Protein fit', carb: 'Carbs fit', fat: 'Fat fit', fiber: 'Fibre fit', digest: 'Easy to digest' };
const PART_CLS = { cal: 'n-energy', protein: 'n-protein', carb: 'n-carb', fat: 'n-fat', fiber: 'n-fibre', digest: 'n-digest' };
const GROUP_LABEL = { vitamins: 'Vitamins', minerals: 'Minerals', additional: 'Other factors' };
const VERDICT = { good: 'Good choice', moderate: 'Fine in moderation', avoid: 'Better to avoid', none: 'Not reviewed' };

// The full story of one meal, in the order a customer wants it:
// what it gives -> how it fits the day -> what to eat (portions) -> why it was picked -> the checks we ran -> health conditions -> every nutrient.
// n is what the whole plate gives (meal plus add-on). rec is the engine's note for a suggested meal and is missing for a meal already planned.
const sgn = (x) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}`;

// How the vitamin and mineral points of a meal are made, step by step. Everything here is worked out by the server with the
// same rule the ranking uses, so the numbers shown are the numbers used. A nutrient with no value is left out, never counted as zero.
function PointsPage({ points: p }) {
  const counted = (p.rows || []).filter((r) => r.counted).sort((a, b) => b.coverage - a.coverage);
  const skipped = (p.rows || []).filter((r) => !r.counted);
  return (
    <section>
      <h5>How the points are made</h5>
      <p className="mr-text">Needs are for {p.basedOn}. The five main nutrients and digestion score a meal out of 100 first. Vitamins and minerals then add up to {p.max} points, or take away up to {p.penaltyCap}. This is worked out as if this meal were the first you chose for its slot, because the other meals you pick change it.</p>
      <ol className="mr-steps">
        <li><b>1. Needs counted</b><span>{p.entered} <small>of {p.fullAt} for full weight</small></span><em>{p.enough ? 'Only needs this meal has a value for are counted. A missing value is never treated as zero.' : 'Fewer than 3 needs have a value, so there is no bonus. Missing values never take points away.'}</em></li>
        <li><b>2. Average fill</b><span>{Math.round(p.coverage * 100)}%</span><em>On average the meal gives this much of what this slot should supply, which is about {Math.round(p.share * 100)}% of what is left of your day's need.</em></li>
        <li><b>3. Trust in the data</b><span>{Math.round(p.confidence * 100)}%</span><em>{p.entered} values give {Math.round(p.confidence * 100)}%. {p.fullAt} or more give 100%, so a meal with only a few numbers can never jump ahead.</em></li>
        <li className="sum"><b>Bonus</b><span>{p.max} × {Math.round(p.coverage * 100)}% × {Math.round(p.confidence * 100)}% = {sgn(p.bonus)}</span></li>
        <li className="sum"><b>Limits</b><span>{p.cuts.length ? sgn(-p.penalty) : '0'}</span><em>{p.cuts.length ? `Taken off when the day would go over a limit, at most ${p.penaltyCap} in total.` : 'No limit is crossed, so nothing is taken off.'}</em></li>
        <li className="total"><b>Vitamin and mineral points</b><span>{sgn(p.total)}</span></li>
      </ol>
      {p.cuts.length > 0 && <ul className="mr-cuts">{p.cuts.map((c) => <li key={c.label}><b>{c.label}</b> reaches {fmt(c.reaches)} {c.unit} against a limit of {fmt(c.limit)} {c.unit}: {sgn(-c.points)}</li>)}</ul>}
      {counted.length > 0 && (
        <>
          <h5>What counted</h5>
          <p className="mr-note">Each bar is how much of this slot's share of your need the meal fills.</p>
          <ul className="mr-need">
            {counted.map((r) => (
              <li key={r.label}>
                <span>{r.label}</span>
                <b>{Math.round(r.coverage * 100)}%</b>
                <div className="mr-bar" aria-hidden="true"><i className="mr-this" style={{ width: `${Math.round(r.coverage * 100)}%` }} /></div>
                <small>{fmt(r.value)} {r.unit} is {r.pctOfDay}% of {fmt(r.need)} {r.unit} a day</small>
              </li>
            ))}
          </ul>
        </>
      )}
      {skipped.length > 0 && <ul className="mr-skip">{skipped.map((r) => <li key={r.label}><b>{r.label}</b> {r.why}</li>)}</ul>}
      <p className="mr-note">Needs follow ICMR-NIN 2020 for {p.basedOn}. Values are estimates, not medical advice.</p>
    </section>
  );
}

export default function MealReport({ mealId, slot, n, targets, eaten, kind, comps = [], portionNote = '', rec = null, hasAddon = false, showAge = true, factor = 1, plate = null }) {
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const pagesRef = useRef(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    let off = false;
    setInfo(null); setFailed(false);
    if (!mealId) return undefined;
    api.get(`/meals/explain/${mealId}`, { params: { slot, kind, factor: factor !== 1 ? factor : undefined } }).then((r) => { if (!off) setInfo(r.data); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [mealId, slot, kind, factor]);

  const share = (k) => (targets?.[k] > 0 ? Math.round(((n?.[k] || 0) / targets[k]) * 100) : null);
  const dayPct = (k) => (eaten && targets?.[k] > 0 ? Math.round(((eaten[k] || 0) / targets[k]) * 100) : null);
  const d = rec?.details;
  const verdict = mealVerdict(n, targets, eaten);
  const tags = mealTags(n);
  // The sections, one under the other. Scroll down to read on; the tabs jump to a section and follow where you are.
  const hasPortion = kind === 'basic' ? Boolean(showAge && mealId) : comps.length > 0;
  const tabs = [...(hasPortion ? [['portion', 'Portion']] : []), ['nutrition', 'Nutrition'], ...(rec ? [['why', 'Why this']] : []), ...(info?.points ? [['points', 'Points']] : []), ...(info ? [['checks', 'Checks'], ['health', 'Health'], ['all', 'Nutrients']] : [])];
  const go = (i) => { setAt(i); pagesRef.current?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  useEffect(() => {
    const box = pagesRef.current;
    if (!box) return undefined;
    let sc = box.parentElement;
    while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
    if (!sc) return undefined;
    const on = () => {
      const line = sc.getBoundingClientRect().top + 90;
      let i = 0;
      Array.from(box.children).forEach((c, k) => { if (c.getBoundingClientRect().top <= line) i = k; });
      setAt(i);
    };
    sc.addEventListener('scroll', on, { passive: true });
    on();
    return () => sc.removeEventListener('scroll', on);
  }, [tabs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mr">
      <section className="mr-sum" aria-label={hasAddon ? 'Whole plate' : 'This meal'}>
        <div className="mr-kcal"><b>{fmt(n?.calories || 0)}</b><span>kcal{hasAddon ? ' for the plate' : ''}</span></div>
        <ul>{FIVE.filter((f) => f.k !== 'calories').map(({ k, name, unit, cls }) => <li key={k} className={cls}><b>{fmt(n?.[k] || 0)} {unit}</b><span>{name}</span></li>)}</ul>
      </section>
      {verdict && (
        <section className={`mr-verdict ${verdict.tone}`}>
          <b>{verdict.title}</b>
          <p>{verdict.text}</p>
          {tags.length > 0 && <ul className="mr-tags">{tags.map((t) => <li key={t.text} title={t.why}><Check size={12} aria-hidden="true" /> {t.text} <small>{t.why}</small></li>)}</ul>}
        </section>
      )}
      <div className="mr-tabs" role="tablist" aria-label="Meal details sections">
        {tabs.map(([k, label], i) => <button key={k} type="button" role="tab" aria-selected={at === i} className={at === i ? 'on' : ''} onClick={() => go(i)}>{label}</button>)}
      </div>
      <div className="mr-pages" ref={pagesRef}>
      {hasPortion && (
        <div className="mr-page">
          <section>
            <h5>{kind === 'basic' ? 'What to serve' : 'What to eat'}</h5>
            {kind === 'basic' ? <AgePortions mealId={mealId} items={plate} /> : (
              <>
                <ul className="mr-plate">{comps.map((c, i) => <li key={i}><span>{c.name}</span><b>{c.quantityText ?? c.quantity} {c.unit}</b></li>)}</ul>
                {portionNote && <p className="mr-note">{portionNote}</p>}
              </>
            )}
          </section>
        </div>
      )}

      <div className="mr-page">
      <section>
        <h5>{hasAddon ? 'What this plate gives' : 'What this meal gives'} <small>estimate</small></h5>
        <NutriRings n={n} targets={targets} size="lg" label="of your day" />
      </section>

      {targets && (
        <section>
          <h5>How it fits your day</h5>
          <ul className="mr-fit">
            {FIVE.map(({ k, name, unit, cls }) => {
              const s = share(k); const dd = dayPct(k);
              return (
                <li key={k} className={cls}>
                  <span>{name}</span>
                  <div className="mr-bar" aria-hidden="true"><i className="mr-day" style={{ width: `${Math.min(100, dd ?? 0)}%` }} /><i className="mr-this" style={{ width: `${Math.min(100, s ?? 0)}%` }} /></div>
                  <b>{fmt(n?.[k] || 0)} {unit}</b>
                  <small>{s != null ? `${s}% of your day` : ''}{dd != null ? ` · day so far ${dd}%` : ''}</small>
                </li>
              );
            })}
          </ul>
          <p className="mr-key"><i className="k-this" /> this plate <i className="k-day" /> whole day (including this plate)</p>
        </section>
      )}

      </div>

      {rec && (<div className="mr-page">
        <section>
          <h5>Why we suggest it</h5>
          {rec.reason && <p className="mr-text">{rec.reason}</p>}
          {d && (
            <>
              <p className="mr-sub">How the engine scored it (out of 100)</p>
              <ul className="mr-score">
                {Object.keys(d.weights || {}).map((k) => (
                  <li key={k} className={PART_CLS[k] || ''}>
                    <span>{PART_LABEL[k] || k}</span>
                    <div className="mr-bar"><i className="mr-this" style={{ width: `${Math.round((d.scoreParts?.[k] ?? 0) * 100)}%` }} /></div>
                    <b>{d.points?.[k] ?? 0}<small>/{d.weights[k]}</small></b>
                  </li>
                ))}
              </ul>
              <ul className="mr-adj">
                {d.goalPoints > 0 && <li className="up">+{d.goalPoints} matches your goal</li>}
                {d.healthBonus > 0 && <li className="up">+{d.healthBonus} good for your health conditions</li>}
                {d.healthPenalty < 0 && <li className="down">{d.healthPenalty} not ideal for a health condition</li>}
                {d.varietyPenalty < 0 && <li className="down">{d.varietyPenalty} similar to another meal today</li>}
                {d.microAdjust !== 0 && <li className={d.microAdjust > 0 ? 'up' : 'down'}>{d.microAdjust > 0 ? '+' : ''}{d.microAdjust} vitamins, minerals and limits</li>}
                {d.lastEatenDaysAgo != null && d.lastEatenDaysAgo <= 3 && <li className="down">You had this {d.lastEatenDaysAgo === 0 ? 'today' : `${d.lastEatenDaysAgo} day${d.lastEatenDaysAgo > 1 ? 's' : ''} ago`}</li>}
              </ul>
              {d.idealForSlot && <p className="mr-note">Ideal for this meal: about {fmt(d.idealForSlot.calories)} kcal and {fmt(d.idealForSlot.protein)} g protein. This plate: {fmt(n?.calories || 0)} kcal and {fmt(n?.protein || 0)} g.</p>}
            </>
          )}
        </section>
      </div>)}

      {info && (
        <>
          {info.points && <div className="mr-page"><PointsPage points={info.points} /></div>}
          <div className="mr-page"><section>
            <h5>Checks we ran</h5>
            <ul className="mr-checks">
              {info.checks.map((c) => (
                <li key={c.title} className={c.info ? 'info' : c.ok ? 'ok' : 'warn'}>
                  <span className="ico">{c.info ? <Info size={14} /> : c.ok ? <Check size={14} /> : <TriangleAlert size={14} />}</span>
                  <span><b>{c.title}</b><small>{c.text}</small></span>
                </li>
              ))}
            </ul>
          </section></div>

          <div className="mr-page"><section>
            <h5>For health conditions <small>general guide</small></h5>
            <ul className="mr-dis">
              {info.diseases.map((x) => (
                <li key={x.disease} className={x.verdict}>
                  <span><b>{x.name}</b><em>{VERDICT[x.verdict]}</em></span>
                  {x.reason && <small>{x.reason}</small>}
                </li>
              ))}
            </ul>
            <p className="mr-note">Our team rates every meal for these conditions. This is general guidance, not medical advice. Follow your doctor's diet if you have one.</p>
          </section>{info.dietitianNote && <p className="mr-note strong">Dietitian note: {info.dietitianNote}</p>}</div>

          <div className="mr-page"><section>
            <h5>Every nutrient <small>{info.known} of {info.total} extra values entered</small></h5>
            {info.groups.map((g) => (
              <details key={g.group} className="mr-fold">
                <summary>{GROUP_LABEL[g.group] || g.group} <small>{g.items.filter((i) => i.value != null).length} of {g.items.length}</small></summary>
                <ul className="mr-all">{g.items.map((i) => <li key={i.key} className={i.value == null ? 'na' : ''}><span>{i.label}</span><b>{i.value == null ? 'NA' : `${fmt(i.value)} ${i.unit}`}</b></li>)}</ul>
              </details>
            ))}
            <p className="mr-note">NA means our team has not entered that value yet. It is never counted as zero. Values are estimates from standard Indian food composition tables ({info.source}).</p>
          </section></div>
        </>
      )}
      </div>
      {!info && !failed && mealId && <div className="mr-skel" aria-busy="true"><i /><i /></div>}
      {failed && <p className="mr-note">The extra details could not be loaded. The numbers above are still correct.</p>}
    </div>
  );
}
