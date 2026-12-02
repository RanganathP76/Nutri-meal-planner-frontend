import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronRight } from 'lucide-react';
import { Photo, Sheet } from '../../ui/Kit';
import { useSite } from '../../context/SiteContext';
import { NUTRIENT_GROUP_TITLES } from '../../utils/health';
import { PLAN_NAMES } from '../../utils/plans';
import { daysLeft, fmt, kcal, shortDate } from './homeData';
import AgePortions from '../../meal/AgePortions';
import { Combo, NutrientMap } from '../../meal/parts';
import './details.css';

// Reasoning and detail sheets shared by Home. What every nutrient does, which foods give it, why a bar is low or high, and the full meal details.

// Food tags: v plant food, d dairy, e egg, n meat or fish. A vegetarian is never shown egg, meat or fish.
const ALLOW = { vegan: 'v', vegetarian: 'vd', eggetarian: 'vde', 'non-vegetarian': 'vden' };
const F = (list) => list.map((s) => { const [t, n] = s.split(':'); return { t, n }; });
const KNOW = {
  'minerals.iron': { does: 'carries oxygen in your blood', foods: F(['v:spinach and other leafy greens', 'v:rajma, chana and lentils', 'v:ragi and bajra', 'v:jaggery and dates', 'e:eggs', 'n:chicken liver, mutton and fish']), tip: 'Add vitamin C (lemon, amla, guava) in the same meal, it helps the body use plant iron. Tea or coffee right after a meal works against it.' },
  'minerals.calcium': { does: 'builds bones and teeth and helps muscles work', foods: F(['d:milk, curd and paneer', 'v:ragi', 'v:sesame (til) and almonds', 'v:green leafy vegetables', 'n:small fish eaten with bones']) },
  'minerals.zinc': { does: 'supports immunity and healing', foods: F(['v:pulses, chana and rajma', 'v:pumpkin and sesame seeds', 'v:cashews and almonds', 'd:curd and milk', 'n:chicken and fish']) },
  'minerals.magnesium': { does: 'helps muscles, nerves and sleep', foods: F(['v:nuts and seeds', 'v:whole grains, ragi and oats', 'v:leafy greens', 'v:banana', 'v:dals']) },
  'minerals.potassium': { does: 'helps the heart, muscles and blood pressure', foods: F(['v:banana', 'v:potato and sweet potato', 'v:coconut water', 'v:beans and lentils', 'v:tomato and spinach']) },
  'minerals.sodium': { does: 'is needed in small amounts for fluid balance, but most Indian diets have too much', foods: F(['v:pickles and papad', 'v:chutney and sauces', 'v:packaged snacks and instant noodles', 'v:ready masala mixes']), limit: true, tip: 'Cook with a little less salt, avoid extra salt at the table, and keep pickle and papad small.' },
  'minerals.phosphorus': { does: 'works with calcium for bones', foods: F(['d:milk and paneer', 'v:dals and nuts', 'v:whole grains']) },
  'minerals.iodine': { does: 'is needed for the thyroid', foods: F(['v:iodised salt in normal amounts', 'd:milk and curd', 'e:eggs', 'n:fish']) },
  'minerals.selenium': { does: 'is an antioxidant mineral', foods: F(['v:whole grains', 'v:sunflower seeds', 'e:eggs', 'n:fish']) },
  'vitamins.vitaminA': { does: 'looks after eyes, skin and immunity', foods: F(['v:carrot, pumpkin and sweet potato', 'v:spinach and other greens', 'v:papaya and mango', 'd:milk and ghee in small amounts', 'e:eggs']) },
  'vitamins.vitaminB12': { does: 'keeps nerves and blood healthy. Plants hardly have it', foods: F(['d:milk, curd and paneer', 'e:eggs', 'n:fish and chicken']), tip: 'Few foods have B12 for people who avoid meat. If you eat no animal foods at all, ask a doctor about a supplement.' },
  'vitamins.vitaminC': { does: 'helps healing and the use of iron', foods: F(['v:lemon, amla and guava', 'v:oranges and sweet lime', 'v:capsicum and tomato', 'v:raw or lightly cooked vegetables']), tip: 'Heat and long cooking destroy vitamin C. Add lemon or raw salad at the end.' },
  'vitamins.vitaminD': { does: 'helps the body use calcium and keeps bones strong', foods: F(['d:fortified milk', 'e:egg yolk', 'n:fish like sardine and salmon', 'v:mushrooms kept in sunlight']), tip: 'Sunlight on your skin is the main source. Food gives only a small part, so many people have less than they need.' },
  'vitamins.vitaminE': { does: 'is an antioxidant that protects cells', foods: F(['v:almonds and sunflower seeds', 'v:groundnut and its oil', 'v:green leafy vegetables']) },
  'vitamins.vitaminK': { does: 'helps blood clot and bones stay strong', foods: F(['v:spinach, methi and other greens', 'v:cabbage and broccoli', 'v:mustard and soybean oil']) },
  'vitamins.vitaminB9': { does: 'is needed for new cells. Important before and during pregnancy', foods: F(['v:leafy greens', 'v:dals and chana', 'v:beetroot', 'v:oranges']) },
  'vitamins.vitaminB1': { does: 'helps turn food into energy', foods: F(['v:whole grains', 'v:dals and peas', 'v:groundnuts', 'v:sesame']) },
  'vitamins.vitaminB2': { does: 'helps turn food into energy', foods: F(['d:milk and curd', 'v:almonds', 'v:green vegetables', 'e:eggs']) },
  'vitamins.vitaminB3': { does: 'helps turn food into energy', foods: F(['v:groundnuts', 'v:whole grains', 'v:mushrooms', 'n:chicken and fish']) },
  'vitamins.vitaminB5': { does: 'helps turn food into energy', foods: F(['v:whole grains', 'd:curd and milk', 'v:mushrooms', 'e:eggs']) },
  'vitamins.vitaminB6': { does: 'helps the body use protein', foods: F(['v:banana', 'v:potato', 'v:chana', 'n:chicken and fish']) },
  'vitamins.vitaminB7': { does: 'helps turn food into energy', foods: F(['e:eggs', 'v:nuts', 'v:sweet potato']) }
};
KNOW['additional.addedSugar'] = { does: 'has no nutrients of its own, it only adds energy', foods: F(['v:sweets and mithai', 'v:sweet drinks and juice', 'v:biscuits and cakes', 'v:sugar in tea and coffee']), limit: true, tip: 'Fruit and milk have natural sugar, which is not counted as added sugar.' };
KNOW['additional.saturatedFat'] = { does: 'raises LDL cholesterol when you have a lot of it', foods: F(['v:ghee and butter', 'v:coconut oil and cream', 'v:fried snacks', 'n:red meat']), limit: true };
KNOW['additional.transFat'] = { does: 'raises LDL and lowers HDL cholesterol', foods: F(['v:vanaspati and bakery fat', 'v:deep-fried packaged snacks']), limit: true };
KNOW['additional.ala'] = { does: 'is a plant omega-3 fat that is good for the heart', foods: F(['v:flax and chia seeds', 'v:walnuts', 'v:mustard oil']) };

const MACRO = {
  calories: { name: 'Energy', unit: 'kcal', foods: { v: 'one more meal or a snack, or a slightly bigger plate' }, over: 'Choose a lighter option for your next meal, or skip an add-on.' },
  protein: { name: 'Protein', unit: 'g', foods: F(['v:dal, sprouts, rajma or chana', 'd:paneer, curd or milk', 'e:eggs', 'n:chicken or fish', 'v:soya chunks and nuts']) },
  carbohydrates: { name: 'Carbohydrates', unit: 'g', foods: F(['v:rice, roti or millets', 'v:poha, upma or idli', 'v:fruit', 'v:potato or sweet potato']), over: 'Pick a plate with more vegetables and dal and less rice or bread next.' },
  fat: { name: 'Fat', unit: 'g', foods: F(['v:nuts and seeds', 'v:a little ghee or cold-pressed oil', 'd:curd and paneer', 'e:eggs']), over: 'Choose a steamed or grilled option next, and skip fried add-ons.' },
  fiber: { name: 'Fibre', unit: 'g', foods: F(['v:vegetables and salad', 'v:dal and legumes', 'v:whole grains and millets', 'v:fruit with the skin']) }
};

const foodsFor = (list, diet, n = 3) => {
  const ok = ALLOW[diet] || 'vd';
  return (list || []).filter((f) => ok.includes(f.t)).slice(0, n).map((f) => f.n);
};
const joinList = (a) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

/* ---------- reasoning ---------- */

// Colour and plain words for one main nutrient, with the reason. `parts` is what each planned meal gives, `left` the parts of the day not planned yet.
function macroView(k, eaten, target, parts, left, diet) {
  const m = MACRO[k];
  const r = target > 0 ? eaten / target : 0;
  const pct = Math.round(r * 100);
  const gap = Math.max(0, target - eaten);
  const unit = m.unit;
  const top = [...parts].sort((a, b) => b.v - a.v)[0];
  const soft = k === 'protein' || k === 'fiber';
  const asked = k === 'calories' ? joinList(m.foods.v ? [m.foods.v] : []) : joinList(foodsFor(m.foods, diet));
  const more = left.length ? `Planning ${joinList(left)} will add more.` : (!asked ? '' : k === 'calories' ? `You could add ${asked}.` : `Choose a meal or add-on with more of it, for example ${asked}.`);
  const out = { r, pct, gap, unit, name: m.name, parts: parts.filter((p) => p.v > 0) };
  if (!(eaten > 0)) return { ...out, tone: 'none', word: 'Nothing planned', why: `Nothing is planned yet. Your day needs about ${fmt(target)} ${unit}.` };
  if (left.length && r < 0.8) return { ...out, tone: 'orange', word: 'Still planning', why: `Your plan gives ${fmt(eaten)} of ${fmt(target)} ${unit} (${pct}%) so far. ${cap(joinList(left))} ${left.length > 1 ? 'are' : 'is'} not planned yet, so this will rise. About ${fmt(gap)} ${unit} is still to plan.${asked && k !== 'calories' ? ` Meals with ${asked} help.` : ''}` };
  if (r < 0.5) return { ...out, tone: 'red', word: 'Below target', why: `Your plan gives ${fmt(eaten)} of ${fmt(target)} ${unit} (${pct}%). About ${fmt(gap)} ${unit} is still missing. ${more}` };
  if (r < 0.8) return { ...out, tone: 'orange', word: 'Getting close', why: `Your plan gives ${fmt(eaten)} of ${fmt(target)} ${unit} (${pct}%). About ${fmt(gap)} ${unit} more would complete it. ${more}` };
  if (r <= 1.15) return { ...out, tone: 'green', word: 'On target', why: `Your plan gives ${fmt(eaten)} of ${fmt(target)} ${unit} (${pct}%). That covers what you need today.` };
  const topLine = top ? ` ${top.label} adds the most (${fmt(top.v)} ${unit}).` : '';
  if (k === 'protein') return { ...out, tone: 'blue', word: 'Above target. Fine for most people', why: `Your plan gives ${fmt(eaten)} ${unit}, which is ${pct}% of your target.${topLine} For most healthy people this is fine and there is no need to add more protein. If a doctor has told you to limit protein, for example for kidney disease, follow that advice.` };
  if (k === 'fiber') {
    return { ...out, tone: 'blue', word: 'Above target. Fine for most people', why: r <= 1.5
      ? `Your plan gives ${fmt(eaten)} ${unit} of fibre, ${pct}% of your target.${topLine} This is fine.`
      : `Your plan gives ${fmt(eaten)} ${unit} of fibre, ${pct}% of your target.${topLine} Dal, whole grains and vegetables are naturally rich in fibre, so this is common with Indian meals. It is not harmful for most people. A big rise can cause gas or loose motions, so drink enough water and do not add more fibre today.` };
  }
  const word = r <= 1.4 ? 'A little above target' : 'Well above target';
  return { ...out, tone: r <= 1.4 ? 'orange' : 'red', word, why: `Your plan gives ${fmt(eaten)} of ${fmt(target)} ${unit} (${pct}%).${topLine} ${soft ? '' : m.over}` };
}

// Colour and reason for one vitamin, mineral or other factor.
//   got     what the day's meals add up to (null = no meal has a value). partial = only some meals have a value.
function microView(row, n, hasMeals, diet, dayOpen) {
  const know = KNOW[row.path] || {};
  const base = { know, row };
  if (!hasMeals) {
    return { ...base, tone: 'plain', right: row.min != null ? `${fmt(row.min)} ${row.unit} a day` : `under ${fmt(row.max)} ${row.unit}`, short: row.min != null ? 'Your daily need' : 'Daily limit', why: row.min != null ? `You need about ${fmt(row.min)} ${row.unit} of ${row.label} each day. Plan your meals and this shows how much they cover.` : `Try to stay under ${fmt(row.max)} ${row.unit} of ${row.label} each day.` };
  }
  const got = n?.value ?? null;
  const partial = got != null && n && !n.complete;
  const part = partial ? ` This counts only ${n.counted} of ${n.of} planned meals, because the rest have no value entered, so the real amount is at least this much.` : '';
  if (got == null) return { ...base, tone: 'na', ratio: null, right: 'Not entered', short: 'No value yet', why: `None of today's meals has a value for ${row.label} yet. It is not counted as zero, so we cannot say how much you get.` };
  const foods = foodsFor(know.foods, diet, 4);
  if (row.min == null) { // a limit only
    const r = got / row.max;
    const tone = r > 1 ? 'red' : r > 0.8 ? 'orange' : 'green';
    const why = r > 1
      ? `Today's meals have ${fmt(got)} ${row.unit}, which is over the ${fmt(row.max)} ${row.unit} limit${row.maxKind === 'condition limit' ? ' set for your health condition' : ''}.${part} ${know.foods ? `Most of it usually comes from ${joinList(foodsFor(know.foods, 'non-vegetarian', 3))}.` : ''} ${know.tip || ''}`
      : r > 0.8 ? `Today's meals have ${fmt(got)} of the ${fmt(row.max)} ${row.unit} limit, so you are close to it.${part} ${know.tip || ''}`
        : `Today's meals have ${fmt(got)} of the ${fmt(row.max)} ${row.unit} limit. That is within it.${part}`;
    return { ...base, tone, ratio: r, got, partial, limit: true, right: `${fmt(got)} of ${fmt(row.max)} ${row.unit} limit`, short: r > 1 ? 'Over the limit' : r > 0.8 ? 'Close to the limit' : 'Within the limit', why: why.replace(/\s+/g, ' ').trim() };
  }
  const r = got / row.min;
  const pct = Math.round(r * 100);
  const over = row.max != null && got > row.max;
  const gap = Math.max(0, row.min - got);
  const tail = foods.length ? ` Foods rich in it: ${joinList(foods)}.` : '';
  let tone; let short; let why;
  if (over) { tone = 'red'; short = 'Over the limit'; why = `Today's meals have ${fmt(got)} ${row.unit}, above the ${fmt(row.max)} ${row.unit} limit for ${row.label}.${part}`; }
  else if (dayOpen && r < 0.8) { tone = 'orange'; short = 'Still planning'; why = `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${pct}%) so far. Some meals are not planned yet, so this can still rise. About ${fmt(gap)} ${row.unit} is still to cover.${part}${tail}`; }
  else if (r < 0.5) { tone = 'red'; short = 'Far from your need'; why = `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${pct}%). About ${fmt(gap)} ${row.unit} is missing.${part}${tail} ${know.tip || ''}`; }
  else if (r < 0.8) { tone = 'orange'; short = 'On the way'; why = `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${pct}%). About ${fmt(gap)} ${row.unit} more would cover it.${part}${tail}`; }
  else { tone = 'green'; short = r >= 1 ? 'Covered' : 'Almost covered'; why = `Today's meals give ${fmt(got)} of ${fmt(row.min)} ${row.unit} (${pct}%). ${r >= 1 ? 'That covers your daily need.' : 'That is close to your daily need.'}${part}`; }
  return { ...base, tone, ratio: r, got, partial, right: `${pct}%`, short, why: why.replace(/\s+/g, ' ').trim() };
}

// Every vitamin, mineral and other factor that has a daily need or a limit, ready to show.
function buildMicro(micro, nutrients, hasMeals, diet, dayOpen) {
  const rows = Object.entries(micro || {}).flatMap(([g, list]) => Object.entries(list).map(([key, v]) => ({ path: `${g}.${key}`, group: g, key, ...v })))
    .filter((r) => r.min != null || r.max != null);
  return rows.map((r) => microView(r, nutrients?.[r.path], hasMeals, diet, dayOpen));
}

// The five worth showing first when nothing is planned
const FIRST = ['minerals.iron', 'minerals.calcium', 'vitamins.vitaminD', 'vitamins.vitaminB12', 'vitamins.vitaminC', 'vitamins.vitaminB9', 'minerals.zinc', 'minerals.magnesium', 'minerals.potassium', 'vitamins.vitaminA'];
const ORDER = { red: 0, orange: 1, green: 2, na: 3, plain: 4 };

/* ---------- small pieces ---------- */

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// A bar from 0 to the target. The target is marked, so going past it is easy to see and does not look like a problem by itself.
function Bar({ ratio, tone, label }) {
  const r = Math.max(0, ratio || 0);
  const scale = Math.max(1, Math.min(r, 2));
  return (
    <span className="dx-bar" role="img" aria-label={label}>
      <span className={`dx-fill ${tone}`} style={{ width: `${(Math.min(r, scale) / scale) * 100}%` }} />
      {scale > 1 && <span className="dx-mark" style={{ left: `${(1 / scale) * 100}%` }} />}
    </span>
  );
}

const Colors = () => (
  <p className="dx-key" aria-label="What the colours mean">
    <span><i className="green" />covered</span><span><i className="orange" />on the way</span><span><i className="red" />far from it</span><span><i className="blue" />above target</span><span><i className="na" />no value</span>
  </p>
);



/* ---------- 1. today's meals ---------- */

const plateSum = (items, k) => {
  const vals = items.map((i) => i?.nutrition?.[k]).filter((v) => v != null);
  return vals.length ? Math.round(vals.reduce((t, v) => t + Number(v), 0) * 10) / 10 : null;
};

/* ---------- 3. vitamins and minerals ---------- */

function MicroRow({ m, onOpen }) {
  const { row } = m;
  return (
    <li>
      <button type="button" className="dx-mrow" onClick={() => onOpen(m)}>
        <span className="dx-row-top"><b>{row.label}</b><span className={`dx-pct ${m.tone}`}>{m.right}</span></span>
        {m.tone !== 'plain' && m.tone !== 'na' && <Bar ratio={m.ratio} tone={m.tone} label={`${row.label} ${m.right}`} />}
        {m.tone === 'plain' && <span className="dx-bar plain" aria-hidden="true"><span className="dx-fill plain" style={{ width: '100%' }} /></span>}
        {m.tone === 'na' && <span className="dx-bar" aria-hidden="true" />}
        <span className="dx-msub">
          <span className={`dx-word small ${m.tone}`}>{m.short}</span>
          {m.got != null && !m.limit && <small>{fmt(m.got)} of {fmt(row.min)} {row.unit}{m.partial ? ' at least' : ''}</small>}
        </span>
        <span className="dx-msay">{m.why.split('. ')[0].replace(/\.$/, '')}.</span>
        <span className="dx-more">Why, and what to eat <ChevronRight size={13} aria-hidden="true" /></span>
      </button>
    </li>
  );
}

function Vitamins({ micro, nutrients, hasMeals, diet, dayOpen, onOpen, onAll }) {
  const all = useMemo(() => buildMicro(micro, nutrients, hasMeals, diet, dayOpen), [micro, nutrients, hasMeals, diet, dayOpen]);
  if (!micro) return <p className="dx-empty-note">Your daily vitamin and mineral needs could not be loaded.</p>;
  if (!all.length) return <p className="dx-empty-note">No vitamin or mineral targets are set up yet.</p>;
  const tally = (t) => all.filter((m) => m.tone === t).length;
  if (!hasMeals) {
    const five = FIRST.map((p) => all.find((m) => m.row.path === p)).filter(Boolean).slice(0, 5);
    return (
      <>
        <p className="dx-lead">Plan a meal and this section shows how much of each need your day covers. Until then, here is what you need every day. Tap any row to learn what it does and which foods give it.</p>
        <ul className="dx-mlist">{five.map((m) => <MicroRow key={m.row.path} m={m} onOpen={onOpen} />)}</ul>
        <button type="button" className="dx-btn outline block" onClick={onAll}>See all {all.length} vitamins, minerals and others <ArrowRight size={15} aria-hidden="true" /></button>
      </>
    );
  }
  const needs = all.filter((m) => m.tone === 'red' || m.tone === 'orange').sort((a, b) => (ORDER[a.tone] - ORDER[b.tone]) || ((a.ratio ?? 0) - (b.ratio ?? 0)));
  const shown = needs.slice(0, 5);
  const covered = all.filter((m) => m.tone === 'green');
  return (
    <>
      <p className="dx-lead">Each bar compares today's meals with what you need in a day. A full bar up to the marker means 100% of the need.</p>
      <ul className="dx-tally" aria-label="Summary">
        <li className="green"><b>{tally('green')}</b><span>covered</span></li>
        <li className="orange"><b>{tally('orange')}</b><span>on the way</span></li>
        <li className="red"><b>{tally('red')}</b><span>far from need</span></li>
        <li className="na"><b>{tally('na')}</b><span>no value yet</span></li>
      </ul>
      {shown.length > 0 ? (
        <>
          <h3 className="dx-sub">Needs your attention first</h3>
          <ul className="dx-mlist">{shown.map((m) => <MicroRow key={m.row.path} m={m} onOpen={onOpen} />)}</ul>
          {needs.length > shown.length && <p className="dx-fine">{plural(needs.length - shown.length, 'more')} below their need. See them all below.</p>}
        </>
      ) : <p className="dx-good"><Check size={16} aria-hidden="true" /> Nothing needs attention. Everything with a value is close to its daily need.</p>}
      {covered.length > 0 && <p className="dx-covered"><b>Covered:</b> {covered.slice(0, 6).map((m) => m.row.label.replace(/ \(.*\)/, '')).join(', ')}{covered.length > 6 ? ` and ${covered.length - 6} more` : ''}.</p>}
      <Colors />
      <button type="button" className="dx-btn outline block" onClick={onAll}>See all {all.length} vitamins, minerals and others <ArrowRight size={15} aria-hidden="true" /></button>
    </>
  );
}

/* ---------- 4. your goal ---------- */

/* ---------- sheets ---------- */

const KEYS5 = ['calories', 'protein', 'carbohydrates', 'fat', 'fiber'];

// Everything about one planned meal: the plate, the five main nutrients, how they fit the day, salt, sugar and minerals, what is on the plate,
// anything worth knowing (with the reason), and how it was worked out.
function MealDetails({ open, onClose, step, item, addons, images, targets, eaten, micro, kind, onReplace }) {
  if (!item) return null;
  const plate = [item, ...addons];
  const n = Object.fromEntries(KEYS5.map((k) => [k, plateSum(plate, k) ?? 0]));
  const share = (k) => (targets?.[k] > 0 ? Math.round((n[k] / targets[k]) * 100) : null);
  const dayPct = (k) => (targets?.[k] > 0 ? Math.round(((eaten?.[k] || 0) / targets[k]) * 100) : null);
  const parts = (item.components || []).filter((c) => c.name);
  const pct = item.portionFactor ? Math.round((item.portionFactor - 1) * 100) : 0;
  const lim = (path) => micro?.[path.split('.')[0]]?.[path.split('.')[1]] || null;
  const sodium = plateSum(plate, 'sodium');
  const extra = [['sodium', 'Sodium', 'mg'], ['sugar', 'Sugar', 'g'], ['calcium', 'Calcium', 'mg'], ['iron', 'Iron', 'mg'], ['potassium', 'Potassium', 'mg']].map(([k, label, unit]) => {
    const v = plateSum(plate, k);
    const ref = k === 'sugar' ? null : lim(`minerals.${k}`);
    let note = '';
    if (k === 'sugar') note = 'Includes natural sugar from fruit and milk, not only added sugar.';
    else if (v != null && ref) note = k === 'sodium' ? (ref.max ? `${Math.round((v / ref.max) * 100)}% of your daily limit (${fmt(ref.max)} ${unit})` : '') : (ref.min ? `${Math.round((v / ref.min) * 100)}% of your daily need` : '');
    return { k, label, unit, v, note };
  });
  const know = [];
  if (share('protein') >= 35) know.push(`Good protein: this plate gives ${share('protein')}% of your protein for the day.`);
  if (share('calories') >= 45) know.push(`A big share of the day: it gives ${share('calories')}% of your energy. Plan the other meals a little lighter if you want to stay near your target.`);
  if (share('fiber') >= 50) know.push(`Rich in fibre: ${share('fiber')}% of your fibre for the day in one plate. Drink enough water.`);
  const sodiumRef = lim('minerals.sodium');
  if (sodium != null && sodiumRef?.max && sodium / sodiumRef.max >= 0.35) know.push(`Salty: about ${Math.round((sodium / sodiumRef.max) * 100)}% of the day's sodium limit. Keep the other meals lower in salt, and skip pickle and papad with this one.`);
  if (share('fat') >= 45) know.push(`Fat is ${share('fat')}% of your day's target in this plate. Choose a lighter option for another meal.`);
  if (!know.length) know.push('Nothing stands out. This plate is a balanced share of your day.');
  return (
    <Sheet open={open} onClose={onClose} title={step.label}
      footer={<div className="dx-sheet-act"><button type="button" className="dx-btn solid block" onClick={onReplace}>Replace this meal</button><button type="button" className="dx-btn ghost block" onClick={onClose}>Close</button></div>}>
      <div className="dx-sheet">
        {addons.length > 0
          ? <Combo items={plate.map((p) => ({ name: p.mealName, image: images?.[p.mealId] || null }))} />
          : <Photo src={images?.[item.mealId] || null} alt={item.mealName} className="dx-sheet-pic" iconSize={40} />}
        <h4>{plate.map((p) => p.mealName).join(' + ')}</h4>
        <div className="dx-chips">{item.regionalCategory && <span>{item.regionalCategory}</span>}{item.dietType && <span>{item.dietType === 'non-vegetarian' ? 'Non-veg' : item.dietType === 'eggetarian' ? 'Egg' : 'Veg'}</span>}{addons.length > 0 && <span className="fit">Meal and add-on together</span>}</div>

        <h5>{addons.length ? 'Together, this plate gives' : 'This meal gives'} (estimate)</h5>
        <NutrientMap n={n} targets={targets} />

        <h5>How it fits your day</h5>
        <ul className="dx-fit">
          {KEYS5.map((k) => {
            const m = MACRO[k];
            const s = share(k); const d = dayPct(k);
            return <li key={k}><span>{m.name}</span><b>{fmt(n[k])} {m.unit}</b><small>{s != null ? `${s}% of your day. Whole day so far: ${d}%.` : ''}</small></li>;
          })}
        </ul>

        <h5>Also in this plate</h5>
        <ul className="dx-fit">
          {extra.map((e) => <li key={e.k}><span>{e.label}</span><b>{e.v == null ? 'Not entered' : `${fmt(e.v)} ${e.unit}`}</b><small>{e.v == null ? 'This meal has no value for it. It is not counted as zero.' : e.note}</small></li>)}
        </ul>

        <h5>Worth knowing</h5>
        <ul className="dx-know">{know.map((t) => <li key={t}>{t}</li>)}</ul>

        {kind === 'basic' ? (
          <>
            <h5>What's on your plate, by age</h5>
            <AgePortions mealId={item.mealId} />
          </>
        ) : parts.length > 0 && (
          <>
            <h5>What's on your plate</h5>
            <ul className="hx-plate">{parts.map((c, i) => <li key={i}><span>{c.name}</span><b>{c.quantity} {c.unit}</b></li>)}</ul>
            {pct !== 0 && <p className="dx-note">Your amounts are <b>{pct > 0 ? `${pct}% more` : `${Math.abs(pct)}% less`}</b> than for the reference person, adjusted for your age, goal, height and weight.</p>}
          </>
        )}

        {addons.length > 0 && (
          <>
            <h5>Add-ons with this meal</h5>
            <ul className="hx-plate">{addons.map((a, i) => <li key={i}><span>{a.mealName}{a.portionText && <small className="dx-sub2">{a.portionText}</small>}</span><b>{fmt(kcal([a]))} kcal · {fmt(a.nutrition?.protein ?? 0)} g protein</b></li>)}</ul>
          </>
        )}

        <details className="hx-fold"><summary>How this is calculated</summary><div>
          <p className="dx-note">Each food's nutrition is estimated from standard Indian food composition values. {kind === 'basic' ? 'Basic shows one portion for the default adult. The table above shows the same meal for every age.' : 'Your amounts are scaled from a reference portion using your age, height, weight, activity and goal.'} A meal and its add-on are added together to make one plate. "Of your day" compares with your daily target. Estimates, not lab results or medical advice.</p>
        </div></details>
      </div>
    </Sheet>
  );
}

// One vitamin, mineral or other factor: the number, the reason and what to eat.
function NutrientDetails({ m, onClose, diet }) {
  if (!m) return null;
  const { row, know } = m;
  const foods = foodsFor(know.foods, diet, 6);
  return (
    <Sheet open onClose={onClose} title={row.label} footer={<button type="button" className="dx-btn ghost block" onClick={onClose}>Close</button>}>
      <div className="dx-sheet">
        <div className="dx-big"><strong className={m.tone}>{m.tone === 'plain' ? (row.min != null ? `${fmt(row.min)} ${row.unit}` : `under ${fmt(row.max)} ${row.unit}`) : m.right}</strong><span>{m.short}</span></div>
        {m.tone !== 'plain' && m.tone !== 'na' && <Bar ratio={m.ratio} tone={m.tone} label={`${row.label} ${m.right}`} />}
        <h5>Why it shows like this</h5>
        <p className="dx-note">{m.why}</p>
        {know.does && <><h5>What it does</h5><p className="dx-note">{cap(row.label.replace(/ \(.*\)/, ''))} {know.does}.</p></>}
        {foods.length > 0 && <><h5>{know.limit ? 'Where it mostly comes from' : 'Foods that give it'}</h5><p className="dx-note">{cap(joinList(foods))}.</p></>}
        {know.tip && <p className="dx-note">{know.tip}</p>}
        <h5>Your numbers</h5>
        <ul className="dx-fit">
          {row.min != null && <li><span>Daily need</span><b>{fmt(row.min)} {row.unit}</b><small>{row.band ? `For ${row.band}. ` : ''}Based on ICMR-NIN 2020.</small></li>}
          {row.max != null && <li><span>Daily limit</span><b>{fmt(row.max)} {row.unit}</b><small>{row.maxKind === 'condition limit' ? 'Lower because of your health condition.' : row.maxKind === 'set by admin' ? 'Set by the team.' : 'A public-health limit.'}</small></li>}
          {row.ul != null && row.ulScope === 'supplement' && <li><span>Safe upper level</span><b>{fmt(row.ul)} {row.unit}</b><small>This is about supplements and fortified food. Normal food does not reach it.</small></li>}
        </ul>
        {row.note && <p className="dx-note">{row.note}</p>}
        <p className="dx-fine">Estimates, not medical advice. Ask a doctor or dietitian about your own needs.</p>
      </div>
    </Sheet>
  );
}

function AllNutrients({ open, onClose, micro, nutrients, hasMeals, diet, dayOpen, onPick }) {
  const [group, setGroup] = useState('vitamins');
  const all = useMemo(() => buildMicro(micro, nutrients, hasMeals, diet, dayOpen), [micro, nutrients, hasMeals, diet, dayOpen]);
  const groups = ['vitamins', 'minerals', 'additional'].filter((g) => all.some((m) => m.row.group === g));
  const list = all.filter((m) => m.row.group === group).sort((a, b) => (hasMeals ? (ORDER[a.tone] - ORDER[b.tone]) || ((a.ratio ?? 9) - (b.ratio ?? 9)) : 0));
  return (
    <Sheet open={open} onClose={onClose} title="Vitamins and minerals" footer={<button type="button" className="dx-btn ghost block" onClick={onClose}>Close</button>}>
      <div className="dx-sheet">
        <div className="dx-tabs" role="tablist">
          {groups.map((g) => <button key={g} type="button" role="tab" aria-selected={group === g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>{NUTRIENT_GROUP_TITLES[g] || g} <small>{all.filter((m) => m.row.group === g).length}</small></button>)}
        </div>
        <p className="dx-note">{hasMeals ? 'Sorted with the ones that need attention first. Tap any row for the reason and the foods that give it.' : 'What you need each day. Plan meals to see how much your day covers.'}</p>
        <ul className="dx-mlist">{list.map((m) => <MicroRow key={m.row.path} m={m} onOpen={onPick} />)}</ul>
        <Colors />
        <p className="dx-fine">"No value yet" means a meal has no number for it. It is never counted as zero. Where only some meals have a number, the total is "at least" that much. Needs follow ICMR-NIN 2020. Estimates, not medical advice.</p>
      </div>
    </Sheet>
  );
}

function PlanSheet({ open, onClose, plan }) {
  const on = plan?.isActive;
  return (
    <Sheet open={open} onClose={onClose} title="Your plan" footer={<Link className="dx-btn solid block" to="/plans" onClick={onClose}>{on ? 'Manage or change plan' : 'See plans'}</Link>}>
      <div className="dx-sheet">
        {on ? (
          <>
            <h4>{PLAN_NAMES[plan.planType] || plan.planType}</h4>
            <dl className="dx-stats"><div><dt>Days left</dt><dd>{daysLeft(plan.expiresAt)}</dd></div><div><dt>Ends on</dt><dd>{shortDate(plan.expiresAt)}</dd></div></dl>
            <p className="dx-note">Upgrading costs only the price difference and keeps your end date. Switching to a lower or equal plan is free.</p>
          </>
        ) : (
          <>
            <h4>No active plan</h4>
            <p className="dx-note">{plan?.expiresAt ? `Your last plan ended on ${shortDate(plan.expiresAt)}.` : 'You have not chosen a plan yet.'} A plan unlocks portions, nutrition and daily picks.</p>
          </>
        )}
      </div>
    </Sheet>
  );
}

function TrustSheet({ open, onClose, custom }) {
  const site = useSite();
  return (
    <Sheet open={open} onClose={onClose} title="How we calculate" footer={<button type="button" className="dx-btn ghost block" onClick={onClose}>Close</button>}>
      <div className="dx-sheet">
        <h5>Meals</h5>
        <p className="dx-note">Each meal's nutrition is estimated from standard Indian food composition values. Real food differs by recipe, cooking method and portion. A value we do not have is shown as not entered, never as zero.</p>
        <h5>Your targets</h5>
        <p className="dx-note">{custom ? 'Daily calories and nutrients are worked out from your age, sex, height, weight, activity and goal. Vitamin and mineral needs follow the ICMR-NIN 2020 tables for Indians.' : 'Basic uses standard targets for an average adult, and shows portions for each age group.'}</p>
        <h5>What the colours mean</h5>
        <p className="dx-note">Green: covered, 80% or more of the need. Orange: 50 to 80%, on the way, or a little over a limit. Red: under 50%, or over a limit. Blue: above the target for protein or fibre, which is fine for most people. Grey: no value entered.</p>
        <h5>What this is not</h5>
        <p className="dx-note">These are guides, not medical advice. Check allergies on the food yourself, and talk to a doctor or dietitian about any health condition.</p>
        <p className="dx-note"><Link to="/disclaimer" onClick={onClose}>Health and estimates</Link> · <Link to="/privacy" onClick={onClose}>Privacy</Link> · <Link to="/terms" onClick={onClose}>Terms</Link> · <Link to="/refund-policy" onClick={onClose}>Refunds</Link></p>
        {(site.supportEmail || site.supportPhone) && <p className="dx-note">Questions? {site.supportEmail && <a href={`mailto:${site.supportEmail}`}>{site.supportEmail}</a>}{site.supportEmail && site.supportPhone && ' · '}{site.supportPhone && <a href={`tel:${site.supportPhone.replace(/[^+\d]/g, '')}`}>{site.supportPhone}</a>}</p>}
      </div>
    </Sheet>
  );
}

/* ---------- page states ---------- */

export { macroView, MACRO, buildMicro, MicroRow, Vitamins, MealDetails, NutrientDetails, AllNutrients, PlanSheet, TrustSheet, Colors, Bar, plateSum, FIRST, ORDER, foodsFor, joinList, cap };
