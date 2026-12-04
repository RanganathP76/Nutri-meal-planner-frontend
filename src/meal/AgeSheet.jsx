import { Sheet } from '../ui/Kit';
import AgePortions from './AgePortions';

// Basic plan: what to serve for each age group. Opens from the "Portions by age" button on a meal.
export default function AgeSheet({ open, onClose, items }) {
  return (
    <Sheet open={open} onClose={onClose} title="Portions by age">
      <div className="hx-sheet">
        <p className="hx-text">Pick the age group to see how much of each food to serve. The amounts are estimates for a healthy person of that age.</p>
        {items.map((it, i) => (
          <div key={it.mealId} className="as-block">
            {items.length > 1 && <h5 className="as-title">{i === 0 ? 'Main meal' : 'Add-on'}: {it.name}</h5>}
            <AgePortions mealId={it.mealId} />
          </div>
        ))}
      </div>
    </Sheet>
  );
}
