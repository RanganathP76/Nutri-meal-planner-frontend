import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button, Card, Sheet } from '../../ui/Kit';
import { NUTRIENT_GROUP_TITLES } from '../../utils/health';
import './needs.css';

// "Your daily vitamin and mineral needs": the numbers for this person, like the targets page. It never says how much of a need
// has been eaten. Basic uses the default adult; Gym and Individual use the person's own age, sex, body and goal.
const KEY = [['vitamins', 'vitaminA'], ['vitamins', 'vitaminC'], ['vitamins', 'vitaminD'], ['vitamins', 'vitaminB12'], ['minerals', 'iron'], ['minerals', 'calcium'], ['minerals', 'zinc'], ['minerals', 'magnesium']];
const cell = (v, unit) => (v == null ? <span className="na">–</span> : `${v} ${unit}`);

export default function DailyNeeds({ micro, custom }) {
  const [open, setOpen] = useState(false);
  if (!micro) return null;
  const first = Object.values(micro).flatMap((g) => Object.values(g))[0];
  const picks = KEY.map(([g, k]) => micro[g]?.[k]).filter((v) => v && v.min != null);
  return (
    <section aria-label="Your daily vitamin and mineral needs" className="hm-needs">
      <div className="hm-sec"><h2>Your daily vitamin and mineral needs</h2></div>
      <Card className="dn">
        <p className="dn-lead">{custom ? 'Worked out for your age, sex, height, weight, activity and goal.' : 'Worked out for the default adult on the Basic plan.'}{first?.band ? ` Reference: ${first.band}.` : ''}</p>
        <ul className="dn-grid">
          {picks.map((v) => <li key={v.label}><span>{v.label}</span><b>{v.min} <small>{v.unit}</small></b></li>)}
        </ul>
        <Button variant="ghost" block onClick={() => setOpen(true)}>All daily needs <ChevronRight size={16} aria-hidden="true" /></Button>
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} title="Your daily vitamin and mineral needs">
        <p className="dn-note">Based on ICMR-NIN 2020 (Nutrient Requirements for Indians) and your calorie target. "Aim for" is the RDA, or the AI where there is not enough evidence for an RDA. "Stay under" is a public-health limit, or a stricter one for your health condition. "Upper limit" is the highest safe daily intake; where it says "supplements only", it is about tablets and fortified food, not normal meals. A dash means no standard is set. General guidance only, not medical advice.</p>
        {Object.entries(micro).map(([group, list]) => (
          <div key={group} className="dn-group">
            <h3>{NUTRIENT_GROUP_TITLES[group] || group}</h3>
            <table className="dn-table">
              <thead><tr><th align="left">Nutrient</th><th>Aim for</th><th>Stay under</th><th>Upper limit</th></tr></thead>
              <tbody>
                {Object.entries(list).map(([key, v]) => (
                  <tr key={key}>
                    <td>{v.label}</td>
                    <td>{cell(v.min, v.unit)}{v.min != null && v.minKind && <small> {v.minKind}</small>}</td>
                    <td>{cell(v.max, v.unit)}</td>
                    <td>{cell(v.ul, v.unit)}{v.ul != null && v.ulScope === 'supplement' && <small> supplements only</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </Sheet>
    </section>
  );
}
