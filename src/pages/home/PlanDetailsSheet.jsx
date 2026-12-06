import { Sheet, Photo } from '../../ui/Kit';
import { Combo } from '../../meal/parts';
import MealReport from '../../meal/MealReport';
import { plateSum } from './DetailSheets';

const KEYS = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber'];

// Full details of a meal that is in the plan (or in an AI option): the plate, every number, why, checks, health conditions.
// readOnly is true for days that have passed. Then there is only Close.
export default function PlanDetailsSheet({ open, onClose, step, item, addons = [], images, targets, eaten, kind, rec = null, readOnly = false, onReplace, onRemove }) {
  if (!item) return null;
  const plate = [item, ...addons];
  const n = Object.fromEntries(KEYS.map((k) => [k, plateSum(plate, k) ?? 0]));
  const pct = item.portionFactor ? Math.round((item.portionFactor - 1) * 100) : 0;
  const note = kind !== 'basic' && pct !== 0 ? `Your amounts are ${pct > 0 ? `${pct}% more` : `${Math.abs(pct)}% less`} than for the reference person, adjusted for your age, goal, height and weight.` : '';
  return (
    <Sheet open={open} onClose={onClose} title={step.label}
      footer={(
        <div className={`hx-sheet-act${readOnly ? '' : ' two'}`}>
          {!readOnly && onReplace && <button type="button" className="hx-btn primary block" onClick={onReplace}>Replace</button>}
          {!readOnly && onRemove && <button type="button" className="hx-btn ghost block" onClick={onRemove}>Remove</button>}
          {readOnly && <button type="button" className="hx-btn ghost block" onClick={onClose}>Close</button>}
        </div>
      )}>
      <div className="hx-sheet">
        {readOnly && <p className="hx-hint">This day has passed, so it is shown for you to look at. It cannot be changed.</p>}
        <div className="pd-head">
          <span className="pd-pic">
            {addons.length > 0
              ? <Combo compact items={plate.map((p) => ({ name: p.mealName, image: images?.[p.mealId] || null }))} />
              : <Photo src={images?.[item.mealId] || null} alt={item.mealName} className="pd-photo" iconSize={30} />}
          </span>
          <div className="pd-txt">
            <h4 className="pd-name">{plate.map((p) => p.mealName).join(' + ')}</h4>
            <div className="hx-chips">
              {item.regionalCategory && <span className="hx-chip">{item.regionalCategory}</span>}
              {item.dietType && <span className="hx-chip">{item.dietType === 'non-vegetarian' ? 'Non-veg' : item.dietType === 'eggetarian' ? 'Egg' : 'Veg'}</span>}
              {addons.length > 0 && <span className="hx-chip fit">With add-on</span>}
            </div>
          </div>
        </div>
        <MealReport factor={Number(item.portionFactor) > 0 ? Number(item.portionFactor) : 1} mealId={item.mealId} slot={step.slot || step.id} n={n} targets={targets} eaten={eaten} kind={kind} comps={(item.components || []).filter((c) => c.name)} portionNote={note} rec={rec} hasAddon={addons.length > 0} plate={plate.map((p) => ({ mealId: p.mealId, name: p.mealName }))} />
        {addons.length > 0 && addons.map((a) => <p key={a.mealId} className="mr-note">Add-on: {a.mealName}{a.portionText ? ` (${a.portionText})` : ''}</p>)}
      </div>
    </Sheet>
  );
}
