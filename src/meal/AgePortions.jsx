import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

const SHORT = { '4_6': '4-6', '7_9': '7-9', '10_12': '10-12', '13_15': '13-15', '16_18': '16-18', '19_59': '19-59', '60_plus': '60+' };
const sum = (list, k) => list.reduce((t, x) => t + (Number(x.nutrition?.[k]) || 0), 0);
const r1 = (x) => Math.round(x * 10) / 10;

// Basic plan: what to serve, for the person who is eating. It opens on the amount shown on the plan card (the average adult),
// then the customer can pick an age group and boy/man or girl/woman. A plate with an add-on shows both foods and adds them up.
// items: [{ mealId, name }]. Loaded when the details open.
export default function AgePortions({ mealId, items }) {
  const list = items?.length ? items : [{ mealId, name: '' }];
  const ids = list.map((x) => x.mealId).join(',');
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [sex, setSex] = useState('male');
  const [band, setBand] = useState('plan');
  useEffect(() => {
    let off = false;
    setData(null); setErr('');
    Promise.all(ids.split(',').map((id) => api.get('/meals/age-portions', { params: { mealId: id } }).then((r) => r.data)))
      .then((all) => { if (!off) setData(all); }).catch((e) => { if (!off) setErr(errorMessage(e)); });
    return () => { off = true; };
  }, [ids]);
  if (err) return <p className="hx-warn">{err}</p>;
  if (!data) return <div className="hx-skel"><i style={{ height: 140 }} /></div>;

  const rows = (d) => (band === 'plan' ? d.plan : d[sex].find((b) => b.id === band) || d.plan);
  const chosen = data.map(rows);
  const plan = data.map((d) => d.plan);
  const info = band === 'plan' ? null : data[0][sex].find((b) => b.id === band);
  const kcal = Math.round(sum(chosen, 'calories'));
  const base = Math.round(sum(plan, 'calories'));
  const diff = base > 0 ? Math.round(((kcal - base) / base) * 100) : 0;

  return (
    <div className="ap">
      <div className="ap-who" role="group" aria-label="Who is eating">
        <button type="button" className={band === 'plan' ? 'on' : ''} onClick={() => setBand('plan')}>Plan default</button>
        {data[0].male.map((b) => <button key={b.id} type="button" className={band === b.id ? 'on' : ''} onClick={() => setBand(b.id)}>{SHORT[b.id] || b.label}<small> yrs</small></button>)}
      </div>
      {band !== 'plan' && (
        <div className="hx-segs ap-sex" role="group" aria-label="Boy or girl">
          <button type="button" className={sex === 'male' ? 'on' : ''} onClick={() => setSex('male')}>Boys and men</button>
          <button type="button" className={sex === 'female' ? 'on' : ''} onClick={() => setSex('female')}>Girls and women</button>
        </div>
      )}
      <p className="ap-for">{band === 'plan' ? 'The amount on your plan card, for the average adult.' : `For ${info.label.toLowerCase()}, about ${info.heightCm} cm and ${info.weightKg} kg.`}</p>

      {chosen.map((c, i) => (
        <div key={list[i].mealId} className="ap-meal">
          {list.length > 1 && <h6>{list[i].name || data[i].name}</h6>}
          <ul className="ap-list">
            {c.components.length === 0 && <li><span>{c.portionText || 'One plate'}</span></li>}
            {c.components.map((x) => <li key={x.name}><span>{x.name}</span><b>{x.quantityText} {/^piece$/i.test(x.unit) ? '' : x.unit}</b></li>)}
          </ul>
        </div>
      ))}

      <div className="ap-total">
        <div className="ap-kcal"><b>{kcal}</b><span>kcal</span>{band !== 'plan' && diff !== 0 && <em className={diff > 0 ? 'more' : 'less'}>{diff > 0 ? `${diff}% more` : `${Math.abs(diff)}% less`} than the plan card</em>}</div>
        <ul className="ap-macros">
          <li><b>{r1(sum(chosen, 'protein'))} g</b><span>Protein</span></li>
          <li><b>{r1(sum(chosen, 'carbohydrates'))} g</b><span>Carbs</span></li>
          <li><b>{r1(sum(chosen, 'fat'))} g</b><span>Fat</span></li>
          <li><b>{r1(sum(chosen, 'fiber'))} g</b><span>Fibre</span></li>
        </ul>
      </div>
      <p className="hx-fine">{data[0].note} The plan card and your day's totals always use the plan default.</p>
    </div>
  );
}
