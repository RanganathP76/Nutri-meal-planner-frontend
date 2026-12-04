import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';

// Everything Home needs for one day, loaded in one go. Each piece can fail on its own without blanking the page.
//  status: loading | ready | locked (no active plan) | error
export function useHomeData({ custom, base, today, free = false }) {
  // A customer without a plan starts on the locked preview straight away, so they never wait on a loading screen
  const [state, setState] = useState({ status: free ? 'locked' : 'loading' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setState((o) => (o.status === 'ready' || free ? o : { status: 'loading' }));
    Promise.allSettled([
      api.get(custom ? `${base}/day/${today}` : `/planner/day/${today}`),
      api.get('/wallet/my-wallet'),
      api.get(custom ? `${base}/profile` : '/meals/targets'),
      api.get(custom ? `${base}/calendar-window` : '/planner/calendar-window')
    ]).then(([d, w, t, c]) => {
      if (!live) return;
      const balance = w.status === 'fulfilled' ? w.value.data.balance : null;
      const code = [d, t, c].map((r) => (r.status === 'rejected' ? r.reason?.response?.data?.code : null));
      if (code.includes('SUBSCRIPTION_REQUIRED')) { setState({ status: 'locked', balance }); return; }
      if (d.status === 'rejected' && t.status === 'rejected') { if (free) { setState({ status: 'locked', balance }); return; } setState({ status: 'error', message: errorMessage(d.reason) }); return; }
      const meta = t.status === 'fulfilled' ? t.value.data : {};
      setState({
        status: 'ready',
        forDate: today,
        balance,
        dayFailed: d.status === 'rejected',
        day: d.status === 'fulfilled' ? d.value.data : null,
        meta,                                   // custom plans: the whole profile response. Basic: { targets }
        plans: c.status === 'fulfilled' ? c.value.data.plans.filter((p) => p.items?.length) : [],
        saved: c.status === 'fulfilled' ? new Set(c.value.data.plans.filter((p) => p.items?.length).map((p) => p.dateKey)) : new Set()
      });
    });
    return () => { live = false; };
  }, [custom, base, today, tick, free]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const patchMeta = useCallback((next) => setState((o) => ({ ...o, meta: { ...o.meta, ...next } })), []);
  return { ...state, reload, patchMeta };
}

export const NO_TOTALS = { calories: 0, protein: 0, carbohydrates: 0, fat: 0, fiber: 0 };
export const CORE = [['protein', 'Protein'], ['carbohydrates', 'Carbohydrates'], ['fat', 'Fat'], ['fiber', 'Fibre']];

export const stepOf = (it) => it.stepId || it.slot;
export const addonStep = (it) => it.addedTo || it.slot;

// Splits a day's items into the main meal of each step and the add-ons that go with it
export function splitItems(day) {
  const all = day?.plan?.items || [];
  const mains = all.filter((i) => !i.addon);
  const addons = all.filter((i) => i.addon);
  return {
    all, mains, addons,
    mainOf: (id) => mains.find((i) => stepOf(i) === id) || null,
    addonsOf: (id) => addons.filter((i) => addonStep(i) === id),
    extras: addons.filter((i) => addonStep(i) === 'extra')
  };
}

export const kcal = (items) => Math.round(items.reduce((s, i) => s + (Number(i?.nutrition?.calories) || 0), 0));

export const fmt = (n) => (n == null ? '' : Math.abs(n) < 10 ? String(Math.round(n * 10) / 10) : Math.round(n).toLocaleString('en-IN'));

// A vitamin or mineral against its "aim for" number. Going above is fine (the upper limit is a separate row), so there is no "High".
export function coverage(got, aim) {
  if (got == null) return { tone: 'na', label: 'Not entered', ratio: null };
  const r = got / aim;
  if (!(r > 0)) return { tone: 'low', label: 'None yet', ratio: 0 };
  if (r < 0.5) return { tone: 'low', label: 'Low', ratio: r };
  if (r < 0.8) return { tone: 'fair', label: 'Fair', ratio: r };
  if (r < 0.95) return { tone: 'good', label: 'Good', ratio: r };
  return { tone: 'great', label: 'Covered', ratio: r };
}

// Plain words for one nutrient. Calories and carbohydrate/fat can be too much; protein and fibre going above the target is
// usually harmless, so they say "Above target" in a calm colour and explain, never a red "High".
export function macroStatus(kind, eaten, target) {
  const r = target > 0 ? (Number(eaten) || 0) / target : 0;
  const mk = (tone, label, hint = null) => ({ tone, label, ratio: r, hint });
  if (!(r > 0)) return mk('none', 'Not planned');
  if (r < 0.5) return mk('low', 'Low');
  if (r < 0.8) return mk('fair', 'Fair');
  if (r < 0.95) return mk('good', 'Good');
  if (kind === 'protein' || kind === 'fiber') {
    if (r <= 1.15) return mk('great', 'On target');
    if (kind === 'protein') return mk('info', 'Above target', 'Protein is above your target. That is fine for most healthy people. There is no need to add more.');
    return r <= 1.5
      ? mk('info', 'Above target', 'Fibre is a little above your target. That is fine.')
      : mk('info', 'Well above target', 'Fibre is well above your target. It is not harmful for most people, but a lot of fibre can cause gas or loose motions. Drink water and do not add more fibre today.');
  }
  if (r <= 1.15) return mk('great', 'On target');
  const name = kind === 'fat' ? 'Fat' : 'Carbohydrate';
  return r <= 1.4
    ? mk('high', 'A bit high', `${name} is a little above your target. Choose a lighter option for your next meal.`)
    : mk('high', 'High', `${name} is well above your target. Choose a lighter option next, or skip an add-on.`);
}

export const SUMMARY = {
  none: ['Nothing planned yet', 'Pick a meal and we will show how balanced your day is.'],
  low: ['A light day so far', 'There is room for more food. Add a meal or an add-on.'],
  fair: ['Getting there', 'Your day is partly covered. One or two more picks will balance it.'],
  good: ['A good day', 'Well covered. You do not need to hit every number exactly.'],
  great: ['A great day', 'Your plan fits your targets closely.'],
  high: ['A little over', 'Your plan has more than your targets. Swap a meal for a lighter one if you like.']
};

export const daysLeft = (iso) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
export const longDate = (d = new Date()) => d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

// Colour of a coverage bar. Words are never used for this: green is covered, orange is on the way, red is far from it.
export const coverTone = (ratio) => (ratio == null ? 'na' : ratio < 0.5 ? 'red' : ratio < 0.8 ? 'orange' : 'green');

const wdShort = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dayName = (key) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });

// One plain sentence and one button about what to plan next: today, then tomorrow, then the day after, and so on.
// `saved` holds the dates that already have meals. Today is judged by its own steps, so a half-planned day is finished first.
export function planAhead({ today, saved, steps, split, addDays }) {
  const planned = steps.filter((s) => split.mainOf(s.id)).length;
  if (!steps.length || planned === 0) return { sentence: "Let's plan today's meals.", cta: { label: "Plan today's meals", to: '/planner' } };
  if (planned < steps.length) {
    const next = steps.find((s) => !split.mainOf(s.id));
    return { sentence: `Today is partly planned. Let's add ${next.label.toLowerCase()}.`, cta: { label: `Plan ${next.label.toLowerCase()}`, to: `/planner?step=${next.id}` } };
  }
  for (let i = 1; i <= 5; i += 1) {
    const d = addDays(today, i);
    if (saved.has(d)) continue;
    const done = i === 1 ? 'Today is planned.' : i === 2 ? 'Today and tomorrow are planned.' : `The next ${i} days are planned.`;
    const target = i === 1 ? 'tomorrow' : i === 2 ? `the day after tomorrow (${wdShort(d)})` : wdShort(d);
    const button = i === 1 ? "Plan tomorrow's meals" : i === 2 ? `Plan ${dayName(d)}'s meals` : `Plan ${wdShort(d)}`;
    return { sentence: `${done} Let's plan ${i === 1 ? "tomorrow's meals" : `meals for ${target}`}.`, cta: { label: button, to: `/planner?date=${d}` } };
  }
  return { sentence: "Everything is planned for the next 6 days. You're all set.", cta: { label: 'Open calendar', to: '/calendar' } };
}

// Five vitamins and minerals worth showing first. Falls back to whatever the server sent.
const FIRST_FIVE = ['iron', 'calcium', 'vitaminD', 'vitaminB12', 'vitaminC', 'folate', 'vitaminB9', 'zinc', 'magnesium', 'potassium', 'vitaminA'];
export function microList(micro) {
  const all = Object.entries(micro || {}).flatMap(([g, list]) => Object.entries(list).map(([key, v]) => ({ path: `${g}.${key}`, group: g, key, ...v })));
  const withNeed = all.filter((r) => r.min != null);
  const picked = FIRST_FIVE.map((k) => withNeed.find((r) => r.key === k)).filter(Boolean);
  const rest = withNeed.filter((r) => !picked.includes(r));
  return { all, five: [...picked, ...rest].slice(0, 5) };
}
