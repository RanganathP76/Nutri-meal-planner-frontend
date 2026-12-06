import { useEffect, useState } from 'react';
import api, { errorMessage } from '../api/client';

// Basic plan: the same meal for every age group (the first row is the amount shown on the plan card), so the customer can see what to serve. Loaded when the details open.
export default function AgePortions({ mealId }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [sex, setSex] = useState('male');
  useEffect(() => {
    let off = false;
    api.get('/meals/age-portions', { params: { mealId } }).then((r) => { if (!off) setData(r.data); }).catch((e) => { if (!off) setErr(errorMessage(e)); });
    return () => { off = true; };
  }, [mealId]);
  if (err) return <p className="hx-warn">{err}</p>;
  if (!data) return <div className="hx-skel"><i style={{ height: 120 }} /></div>;
  return (
    <>
      <div className="hx-segs" role="group" aria-label="Portions for">
        <button type="button" className={sex === 'male' ? 'on' : ''} onClick={() => setSex('male')}>Boys and men</button>
        <button type="button" className={sex === 'female' ? 'on' : ''} onClick={() => setSex('female')}>Girls and women</button>
      </div>
      <table className="hx-agetable"><thead><tr><th>Age</th><th>What to serve</th><th>kcal</th></tr></thead><tbody>
        {data.plan && <tr className="hx-plan-row"><td>Plan card</td><td>{data.plan.portionText}</td><td>{data.plan.nutrition.calories}</td></tr>}
        {data[sex].map((b) => <tr key={b.id}><td>{b.ageFrom}{b.ageTo ? `-${b.ageTo}` : '+'} yrs</td><td>{b.portionText}</td><td>{b.nutrition.calories}</td></tr>)}
      </tbody></table>
      <p className="hx-fine">{data.note}</p>
    </>
  );
}
