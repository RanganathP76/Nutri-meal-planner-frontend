import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Lock, Sparkles } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { Card, Chip, ChoiceChips, Photo, Ring, Segmented, Sheet, Skeleton } from '../../ui/Kit';
import './free.css';

// What a customer without a plan sees. They can look at the meals (name and photo only, as the server sends nothing more).
// Everything else is a blurred picture of what a plan shows, with sample numbers that are clearly marked as a sample.
// None of the numbers here belong to the customer and nothing here is read from their account.
const SLOTS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']];
const DIETS = [['vegetarian', 'Veg'], ['eggetarian', 'Egg'], ['non-vegetarian', 'Non-veg']];
const SAMPLE = [['Protein', 'n-protein', 78], ['Carbs', 'n-carb', 64], ['Fat', 'n-fat', 52], ['Fibre', 'n-fibre', 88]];
const GAIN = ['Calories, protein, carbs, fat and fibre for every meal', 'All 38 nutrients, each with a plain reason', 'Portions that fit you, by age and goal', 'Daily picks, replacements and add-ons', 'Saving your day and planning a week ahead'];

function useMeals(slot, dietType) {
  const [s, setS] = useState({ status: 'loading', meals: [] });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setS((o) => ({ status: 'loading', meals: o.meals }));
    api.get('/meals/browse', { params: { mealType: slot, dietType, page: 1 } })
      .then(({ data }) => { if (live) setS({ status: 'ready', meals: data.meals || [] }); })
      .catch((e) => { if (live) setS({ status: 'error', meals: [], message: errorMessage(e) }); });
    return () => { live = false; };
  }, [slot, dietType, tick]);
  return { ...s, retry: () => setTick((n) => n + 1) };
}

function Lockbar({ title, text, compact }) {
  return (
    <div className={`fp-lock${compact ? ' compact' : ''}`}>
      <span className="fp-lock-ico"><Lock size={compact ? 16 : 20} aria-hidden="true" /></span>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {!compact && <Link to="/plans" className="ui-btn accent">See plans <ArrowRight size={16} aria-hidden="true" /></Link>}
    </div>
  );
}

function SampleBars() {
  return <ul className="fp-bars">{SAMPLE.map(([l, c, v]) => <li key={l} className={c}><span><b>{l}</b><i>{v}%</i></span><em><u style={{ width: `${v}%` }} /></em></li>)}</ul>;
}

// The analytics card, blurred, with sample numbers
export function LockedAnalytics() {
  return (
    <Card className="fp-an">
      <div className="fp-blur" aria-hidden="true">
        <div className="fp-an-top">
          <Ring value={72} size={96} stroke={11} label="72%" sub="of day" />
          <div><h2>A good day</h2><p>Well covered. Your plan fits your targets closely.</p></div>
        </div>
        <SampleBars />
      </div>
      <Chip tone="accent">Sample preview</Chip>
      <Lockbar title="Your daily analytics unlock with a plan" text="See how each meal fits your day, with the reason behind every number." />
    </Card>
  );
}

function MealTile({ m, onOpen }) {
  return (
    <button type="button" className="fp-tile" onClick={() => onOpen(m)}>
      <Photo src={m.imageUrl} alt="" className="fp-pic" iconSize={26} />
      <span className="fp-name">{m.name}</span>
      <span className="fp-tag"><Lock size={11} aria-hidden="true" /> Details with a plan</span>
    </button>
  );
}

function Status({ s, empty }) {
  if (s.status === 'error') return <p className="fp-note" role="alert">{s.message} <button type="button" onClick={s.retry}>Try again</button></p>;
  if (s.status === 'ready' && s.meals.length === 0) return <p className="fp-note">{empty}</p>;
  return null;
}

// One row of meals that swipes from right to left
function Rail({ slot, label, dietType, onOpen }) {
  const s = useMeals(slot, dietType);
  return (
    <section className="fp-rail" aria-label={label}>
      <div className="hm-sec"><h2>{label}</h2><span className="fp-swipe">Swipe <ArrowRight size={13} aria-hidden="true" /></span></div>
      <Status s={s} empty={`No ${label.toLowerCase()} meals for this choice yet.`} />
      <div className="fp-track" tabIndex={0} aria-label={`${label} meals, scroll sideways`}>
        {s.status === 'loading' && s.meals.length === 0 && [0, 1, 2].map((i) => <Skeleton key={i} height={170} />)}
        {s.meals.map((m) => <MealTile key={m._id} m={m} onOpen={onOpen} />)}
      </div>
    </section>
  );
}

// The details of a meal, blurred. The meal's own name and photo are real; the numbers behind the blur are a sample.
export function LockedMeal({ meal, onClose }) {
  return (
    <Sheet open onClose={onClose} title={meal.name}
      footer={<Link to="/plans" className="ui-btn accent block">Buy a plan to get full access</Link>}>
      <div className="fp-det">
        <Photo src={meal.imageUrl} alt={meal.name} className="fp-det-pic" iconSize={34} />
        <div className="fp-det-wrap">
          <div className="fp-blur" aria-hidden="true">
            <div className="fp-det-tabs"><span className="on">Overview</span><span>Nutrients</span><span>Health</span></div>
            <p className="fp-det-v"><b>Good for your day.</b> Balanced protein with steady energy.</p>
            <SampleBars />
            <ul className="fp-rows">{['Iron', 'Calcium', 'Vitamin B12', 'Vitamin C'].map((n) => <li key={n}><span>{n}</span><i /></li>)}</ul>
          </div>
          <Lockbar compact title="Locked: nutrients, health notes and portions" text="A plan shows all 38 nutrients and why each one matters." />
        </div>
      </div>
    </Sheet>
  );
}

function Unlocks() {
  return (
    <Card className="fp-gain">
      <h3><Sparkles size={16} aria-hidden="true" /> What a plan gives you</h3>
      <ul>{GAIN.map((g) => <li key={g}><Check size={14} aria-hidden="true" />{g}</li>)}</ul>
      <Link to="/plans" className="ui-btn primary block">See plans</Link>
      <p className="fp-fine">Nutrition shown is an estimate and not medical advice.</p>
    </Card>
  );
}

// Home for a customer without a plan: blurred analytics, then breakfast, lunch and dinner rows, then what a plan gives
export function FreeHome() {
  const [diet, setDiet] = useState('vegetarian');
  const [open, setOpen] = useState(null);
  return (
    <div className="fp">
      <LockedAnalytics />
      <ChoiceChips label="Food preference" value={diet} onChange={setDiet} options={DIETS} />
      {SLOTS.map(([id, label]) => <Rail key={id + diet} slot={id} label={label} dietType={diet} onOpen={setOpen} />)}
      <Unlocks />
      {open && <LockedMeal meal={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

// Planner for a customer without a plan: meals with a name and a photo, then a blurred picture of the full planner
export function FreePlanner() {
  const [diet, setDiet] = useState('vegetarian');
  const [slot, setSlot] = useState('breakfast');
  const [open, setOpen] = useState(null);
  const s = useMeals(slot, diet);
  return (
    <div className="fp">
      <ChoiceChips label="Food preference" value={diet} onChange={setDiet} options={DIETS} />
      <Segmented label="Meal" value={slot} onChange={setSlot} options={SLOTS} />
      <Status s={s} empty="No meals found for this choice yet." />
      <div className="fp-grid">
        {s.status === 'loading' && s.meals.length === 0 && [0, 1, 2, 3].map((i) => <Skeleton key={i} height={170} />)}
        {s.meals.map((m) => <MealTile key={m._id} m={m} onOpen={setOpen} />)}
      </div>
      <Card className="fp-an fp-day">
        <div className="fp-blur" aria-hidden="true">
          {SLOTS.map(([id, label]) => (
            <div key={id} className="fp-slot"><b>{label}</b><span>420 kcal</span><em><u style={{ width: '70%' }} /></em></div>
          ))}
        </div>
        <Chip tone="accent">Sample preview</Chip>
        <Lockbar title="Plan your day with a plan" text="Choose meals, see portions and nutrients, and save your day." />
      </Card>
      {open && <LockedMeal meal={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
