import './CuisineFilter.css';

// The cuisine filter on the meal screens. Top: choose a state (or "My food style" / "All cuisines").
// Below: the food types of that state, e.g. North, South, Malnad, Coastal.
// value is what the server understands: 'mine', 'All', one cuisine name, or several names joined with '|' (all of a state).
export const OTHER = 'Other styles';

// "South Karnataka (Bengaluru, Mysuru, Mandya...)": the name with its first three districts in brackets.
export const withDistricts = (name, districts) => {
  const list = String(districts || '').split(',').map((d) => d.trim()).filter(Boolean);
  if (!list.length) return name;
  return `${name} (${list.slice(0, 3).join(', ')}${list.length > 3 ? '...' : ''})`;
};

export const groupsOf = (cat) => {
  const grp = (key, list) => ({ key, names: list.map((c) => c.name), label: Object.fromEntries(list.map((c) => [c.name, withDistricts(c.name, c.districts)])) });
  return [
    ...(cat?.states || []).map((s) => grp(s.state, s.cuisines)),
    ...((cat?.general || []).length ? [grp(OTHER, cat.general)] : [])
  ];
};

export default function CuisineFilter({ cat, hasMine, value, onChange }) {
  const groups = groupsOf(cat);
  if (!groups.length) return null;
  const first = typeof value === 'string' ? value.split('|')[0] : '';
  const inGroup = groups.find((g) => g.names.includes(first));
  const scope = value === 'mine' || value === 'All' ? value : inGroup?.key || 'All';
  const group = groups.find((g) => g.key === scope);
  const names = value.split('|');
  const allOfGroup = Boolean(group) && (group.names.length === 1 ? names.length === 1 : names.length === group.names.length);
  const all = (g) => g.names.join('|');

  const pickScope = (k) => {
    if (k === 'mine' || k === 'All') { onChange(k); return; }
    onChange(all(groups.find((g) => g.key === k)));
  };

  return (
    <div className="cf">
      <label className="cf-state">
        <span>State</span>
        <select value={scope} onChange={(e) => pickScope(e.target.value)}>
          {hasMine && <option value="mine">My food style</option>}
          <option value="All">All states</option>
          {groups.map((g) => <option key={g.key} value={g.key}>{g.key}</option>)}
        </select>
      </label>
      {group && group.names.length > 1 && (
        <div className="cf-types" role="group" aria-label={`Food type in ${group.key}`}>
          <button type="button" aria-pressed={allOfGroup} className={allOfGroup ? 'on' : ''} onClick={() => onChange(all(group))}>All of {group.key === OTHER ? 'these' : group.key}</button>
          {group.names.map((n) => {
            const on = !allOfGroup && value === n;
            return <button key={n} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => onChange(n)}>{group.label[n]}</button>;
          })}
        </div>
      )}
    </div>
  );
}
