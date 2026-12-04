import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays } from '../../utils/date';

export const BACK = 10;   // days we keep and can look at
export const AHEAD = 6;   // today plus six more days: a full week you can plan

const dt = (key, o) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { ...o, timeZone: 'UTC' });
const label = (key, today) => (key === today ? 'Today' : key === addDays(today, 1) ? 'Tomorrow' : key === addDays(today, -1) ? 'Yesterday' : dt(key, { weekday: 'long' }));

// "‹ Today, 2 Dec ›" and a row of days. Ten days back (view only, dimmed) and a week ahead.
export default function DateStrip({ today, value, onChange, saved, futureOnly = false }) {
  const back = futureOnly ? 0 : BACK;
  const days = Array.from({ length: back + AHEAD + 1 }, (_, i) => addDays(today, i - back));
  const i = days.indexOf(value);
  const refs = useRef({});
  useEffect(() => { refs.current[value]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [value]);
  const past = value < today;
  return (
    <div className="ds">
      <div className="ds-head">
        <button type="button" onClick={() => onChange(days[i - 1])} disabled={i <= 0} aria-label="Previous day"><ChevronLeft size={20} aria-hidden="true" /></button>
        <h2 aria-live="polite">{label(value, today)}, {dt(value, { day: 'numeric', month: 'short' })}{past && <em>View only</em>}</h2>
        <button type="button" onClick={() => onChange(days[i + 1])} disabled={i >= days.length - 1} aria-label="Next day"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
      <div className="ds-row" role="group" aria-label="Pick a day">
        {days.map((d) => (
          <button key={d} type="button" ref={(el) => { refs.current[d] = el; }} className={`${d === value ? 'on' : ''}${saved?.has(d) ? ' has' : ''}${d < today ? ' past' : ''}${d === today ? ' now' : ''}`} onClick={() => onChange(d)} aria-pressed={d === value} aria-label={`${dt(d, { day: 'numeric', month: 'short' })}${saved?.has(d) ? ', has meals' : ''}${d < today ? ', past day' : ''}`}>
            <small>{dt(d, { weekday: 'short' })}</small><b>{Number(d.slice(8))}</b><i />
          </button>
        ))}
      </div>
    </div>
  );
}
