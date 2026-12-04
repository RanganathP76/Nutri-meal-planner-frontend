import { fmt } from '../pages/home/homeData';

// Plain facts about one plate, worked out from its own numbers. Nothing here is a medical claim:
// every tag says the number it comes from, and the limits are written next to it.
export function mealTags(n) {
  const cal = Number(n?.calories) || 0;
  if (!cal) return [];
  const p = Number(n?.protein) || 0;
  const f = Number(n?.fiber) || 0;
  const fat = Number(n?.fat) || 0;
  const c = Number(n?.carbohydrates) || 0;
  const out = [];
  if (p >= 20) out.push({ text: 'High protein', why: `${fmt(p)} g protein (20 g or more)` });
  else if (p >= 12) out.push({ text: 'Good protein', why: `${fmt(p)} g protein (12 g or more)` });
  if (f >= 6) out.push({ text: 'High fibre', why: `${fmt(f)} g fibre (6 g or more)` });
  else if (f >= 3) out.push({ text: 'Some fibre', why: `${fmt(f)} g fibre (3 g or more)` });
  if (cal <= 350) out.push({ text: 'Light', why: `${fmt(cal)} kcal (350 kcal or less)` });
  else if (cal >= 650) out.push({ text: 'Hearty', why: `${fmt(cal)} kcal (650 kcal or more)` });
  if (fat > 0 && fat <= 8) out.push({ text: 'Low fat', why: `${fmt(fat)} g fat (8 g or less)` });
  if ((c * 4) / cal >= 0.65) out.push({ text: 'Carb-rich', why: `${Math.round(((c * 4) / cal) * 100)}% of its energy is carbohydrate` });
  return out.slice(0, 3);
}

// One headline for a plate: how much of the day it takes, and how the day looks with it.
// `eaten` is the whole day including this plate (or null when we do not know it).
export function mealVerdict(n, targets, eaten) {
  const t = targets?.calories;
  if (!t || !(Number(n?.calories) > 0)) return null;
  const share = (k) => (targets[k] > 0 ? Math.round(((Number(n?.[k]) || 0) / targets[k]) * 100) : null);
  const day = eaten && eaten.calories != null ? Math.round((eaten.calories / t) * 100) : null;
  const lead = `Takes ${share('calories')}% of your day's energy and ${share('protein')}% of your protein.`;
  if (day == null) return { tone: 'plain', title: 'What this plate gives', text: lead };
  if (day > 115) return { tone: 'warn', title: 'A bit heavy for your day', text: `${lead} With your other meals the day reaches ${day}% of your energy target. A lighter pick or a smaller portion keeps it closer to 100%.` };
  if (day >= 80) return { tone: 'good', title: 'Fits your day well', text: `${lead} With your other meals the day reaches ${day}% of your energy target, which is on track.` };
  return { tone: 'plain', title: 'Leaves room for more', text: `${lead} With your other meals the day is at ${day}% of your energy target, so there is room for another meal or an add-on.` };
}

// The few things worth telling the customer about their day, most important first, each with its reason.
export function dayInsights(rows) {
  const order = { red: 0, blue: 3, orange: 1 };
  const list = rows
    .filter(({ v }) => v.tone === 'red' || v.tone === 'orange')
    .sort((a, b) => (order[a.v.tone] - order[b.v.tone]) || (a.v.pct - b.v.pct))
    .slice(0, 3)
    .map(({ k, v }) => ({ k, tone: v.tone, title: `${v.name}: ${v.word.toLowerCase()}`, text: v.why }));
  return list;
}
