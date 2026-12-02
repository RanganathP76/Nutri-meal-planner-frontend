import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays } from '../../utils/date';

const SPAN = 5; // today and the five days after it
const label = (key, today) => {
  if (key === today) return 'Today';
  if (key === addDays(today, 1)) return 'Tomorrow';
  return new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
};
const long = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayShort = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });

// "‹ Today, 2 Dec ›" with a row of days under it. The arrows go to tomorrow, the day after, and back.
export default function DateStrip({ today, value, onChange, saved }) {
  const days = Array.from({ length: SPAN + 1 }, (_, i) => addDays(today, i));
  const i = days.indexOf(value);
  return (
    <div className="ds">
      <div className="ds-head">
        <button type="button" onClick={() => onChange(days[i - 1])} disabled={i <= 0} aria-label="Previous day"><ChevronLeft size={20} aria-hidden="true" /></button>
        <h2 aria-live="polite">{label(value, today)}, {long(value)}</h2>
        <button type="button" onClick={() => onChange(days[i + 1])} disabled={i >= SPAN} aria-label="Next day"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
      <div className="ds-row" role="group" aria-label="Pick a day">
        {days.map((d) => (
          <button key={d} type="button" className={`${d === value ? 'on' : ''}${saved?.has(d) ? ' has' : ''}`} onClick={() => onChange(d)} aria-pressed={d === value} aria-label={`${long(d)}${saved?.has(d) ? ', has meals' : ''}`}>
            <small>{dayShort(d)}</small><b>{Number(d.slice(8))}</b><i />
          </button>
        ))}
      </div>
    </div>
  );
}
