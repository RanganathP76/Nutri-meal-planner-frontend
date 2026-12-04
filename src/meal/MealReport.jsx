import { useEffect, useState } from 'react';
import { Check, Info, TriangleAlert } from 'lucide-react';
import api from '../api/client';
import { fmt } from '../pages/home/homeData';
import AgePortions from './AgePortions';
import { FIVE, MacroDonut, NutriRings } from './Nutri';
import { mealTags, mealVerdict } from './insights';
import './report.css';

const PART_LABEL = { cal: 'Energy fit', protein: 'Protein fit', carb: 'Carbs fit', fat: 'Fat fit', fiber: 'Fibre fit', digest: 'Easy to digest' };
const PART_CLS = { cal: 'n-energy', protein: 'n-protein', carb: 'n-carb', fat: 'n-fat', fiber: 'n-fibre', digest: 'n-digest' };
const GROUP_LABEL = { vitamins: 'Vitamins', minerals: 'Minerals', additional: 'Other factors' };
const VERDICT = { good: 'Good choice', moderate: 'Fine in moderation', avoid: 'Better to avoid', none: 'Not reviewed' };

// The full story of one meal, in the order a customer wants it:
// what it gives -> how it fits the day -> what to eat (portions) -> why it was picked -> the checks we ran -> health conditions -> every nutrient.
// n is what the whole plate gives (meal plus add-on). rec is the engine's note for a suggested meal and is missing for a meal already planned.
export default function MealReport({ mealId, slot, n, targets, eaten, kind, comps = [], portionNote = '', rec = null, hasAddon = false, showAge = true }) {
  const [info, setInfo] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState('overview');
  useEffect(() => {
    let off = false;
    setInfo(null); setFailed(false);
    if (!mealId) return undefined;
    api.get(`/meals/explain/${mealId}`, { params: { slot } }).then((r) => { if (!off) setInfo(r.data); }).catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [mealId, slot]);

  const share = (k) => (targets?.[k] > 0 ? Math.round(((n?.[k] || 0) / targets[k]) * 100) : null);
  const dayPct = (k) => (eaten && targets?.[k] > 0 ? Math.round(((eaten[k] || 0) / targets[k]) * 100) : null);
  const d = rec?.details;
  const verdict = mealVerdict(n, targets, eaten);
  const tags = mealTags(n);
  const tabs = [['overview', 'Overview'], ...(rec ? [['why', 'Why this']] : []), ...(info ? [['checks', 'Checks'], ['health', 'Health'], ['all', 'Nutrients']] : [])];
  const at = tabs.some(([k]) => k === tab) ? tab : 'overview';

  return (
    <div className="mr">
      {verdict && (
        <section className={`mr-verdict ${verdict.tone}`}>
          <b>{verdict.title}</b>
          <p>{verdict.text}</p>
          {tags.length > 0 && <ul className="mr-tags">{tags.map((t) => <li key={t.text} title={t.why}><Check size={12} aria-hidden="true" /> {t.text} <small>{t.why}</small></li>)}</ul>}
        </section>
      )}
      <div className="mr-tabs" role="tablist" aria-label="Meal details">
        {tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={at === k} className={at === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </div>
      {at === 'overview' && (<>
      <section>
        <h5>{hasAddon ? 'Together, this plate gives' : 'This meal gives'} <small>estimate</small></h5>
        <NutriRings n={n} targets={targets} size="lg" label="of your day" />
        <div className="mr-donut"><MacroDonut n={n} /></div>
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

      {(comps.length > 0 || kind === 'basic') && (
        <section>
          <h5>What to eat (portion)</h5>
          {kind === 'basic' ? (showAge && mealId ? <AgePortions mealId={mealId} /> : null) : (
            <>
              <ul className="mr-plate">{comps.map((c, i) => <li key={i}><span>{c.name}</span><b>{c.quantityText ?? c.quantity} {c.unit}</b></li>)}</ul>
              {portionNote && <p className="mr-note">{portionNote}</p>}
            </>
          )}
        </section>
      )}

      </>)}

      {at === 'why' && rec && (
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
      )}

      {info && (
        <>
          {at === 'checks' && <section>
            <h5>Checks we ran</h5>
            <ul className="mr-checks">
              {info.checks.map((c) => (
                <li key={c.title} className={c.info ? 'info' : c.ok ? 'ok' : 'warn'}>
                  <span className="ico">{c.info ? <Info size={14} /> : c.ok ? <Check size={14} /> : <TriangleAlert size={14} />}</span>
                  <span><b>{c.title}</b><small>{c.text}</small></span>
                </li>
              ))}
            </ul>
          </section>}

          {at === 'health' && <section>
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
          </section>}

          {at === 'health' && info.dietitianNote && <p className="mr-note strong">Dietitian note: {info.dietitianNote}</p>}

          {at === 'all' && <section>
            <h5>Every nutrient <small>{info.known} of {info.total} extra values entered</small></h5>
            {info.groups.map((g) => (
              <details key={g.group} className="mr-fold">
                <summary>{GROUP_LABEL[g.group] || g.group} <small>{g.items.filter((i) => i.value != null).length} of {g.items.length}</small></summary>
                <ul className="mr-all">{g.items.map((i) => <li key={i.key} className={i.value == null ? 'na' : ''}><span>{i.label}</span><b>{i.value == null ? 'NA' : `${fmt(i.value)} ${i.unit}`}</b></li>)}</ul>
              </details>
            ))}
            <p className="mr-note">NA means our team has not entered that value yet. It is never counted as zero. Values are estimates from standard Indian food composition tables ({info.source}).</p>
          </section>}
        </>
      )}
      {!info && !failed && mealId && <div className="mr-skel" aria-busy="true"><i /><i /></div>}
      {failed && <p className="mr-note">The extra details could not be loaded. The numbers above are still correct.</p>}
    </div>
  );
}
