import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Info, ArrowRight, ChevronRight, Check, Share2, TrendingDown, TrendingUp, Wallet as WalletIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { todayKey } from '../utils/date';
import { GOAL_LABEL } from '../utils/health';
import { PLAN_NAMES } from '../utils/plans';
import { balanceOf } from '../utils/balance';
import { BASIC_STEPS } from '../planner/adapters';
import { Button, Card, Chip, ErrorState, Quality, Ring, Sheet, Skeleton, useFeedback } from '../ui/Kit';
import { useSite } from '../context/SiteContext';
import { dayInsights } from '../meal/insights';
import CheckinCard from '../components/CheckinCard';
import { CORE, NO_TOTALS, daysLeft, fmt, greeting, longDate, splitItems, useHomeData } from './home/homeData';
import { FreeHome } from './home/FreePreview';
import DateStrip from './home/DateStrip';
import DayPlan from './home/DayPlan';
import { EnergyCard, EngineCard, StreakCard, WaterCard, WeekChart } from './home/Extras';
import { NutriRings } from '../meal/Nutri';
import { PlanSheet, TrustSheet, macroView } from './home/DetailSheets';
import DailyNeeds from './home/DailyNeeds';
import DayCoverage from './home/DayCoverage';
import './Home.css';

// Home: the day at a glance (ring and bars), today's plate to swipe through, your targets and goal, and the week.
// Everything that is a number can be tapped to see the reason behind it. Every number is an estimate, not medical advice.

const NCLS = { protein: 'n-protein', carbohydrates: 'n-carb', fat: 'n-fat', fiber: 'n-fibre' };
const BARS = [['protein', 'Protein'], ['carbohydrates', 'Carbs'], ['fat', 'Fat'], ['fiber', 'Fibre']];

// One plain sentence for a nutrient that is clearly off its target: is it a problem, and what to do
const flagNote = (k, pct) => {
  if (pct < 75) return k === 'protein' ? 'A bit low so far. A dal, egg, curd or paneer would help.' : 'A bit low so far. This is only what you planned until now.';
  if (k === 'fiber') return 'This is fine for most people. Drink enough water through the day.';
  if (k === 'protein') return 'Slightly more is fine for most people.';
  return 'A little above. Keep the other meals lighter on this.';
};

const SUMMARY = {
  none: ['Nothing planned yet', 'Pick your first meal and we will show how balanced your day is.'],
  low: ['A light day so far', 'There is room for more food. Add a meal or an add-on.'],
  fair: ['Getting there', 'Your day is partly covered. One or two more picks will balance it.'],
  good: ['A good day', 'Well covered. You do not need to hit every number exactly.'],
  great: ['A great day', 'Your plan fits your targets closely.'],
  high: ['A little over', 'Your plan has more than your targets. Swap a meal for a lighter one if you like.']
};

function useWhyRows({ eaten, targets, steps, split, diet }) {
  const left = steps.filter((s) => !split.mainOf(s.id)).map((s) => s.label.toLowerCase());
  const sumK = (items, k) => items.reduce((t, i) => t + (Number(i?.nutrition?.[k]) || 0), 0);
  const contrib = (k) => [
    ...steps.map((s) => ({ label: s.label, v: sumK([split.mainOf(s.id), ...split.addonsOf(s.id)].filter(Boolean), k) })),
    ...(split.extras.length ? [{ label: 'Extra snack', v: sumK(split.extras, k) }] : [])
  ];
  return [['calories', 'Energy'], ...CORE].map(([k]) => ({ k, v: macroView(k, eaten[k] || 0, targets[k], contrib(k), left, diet) }));
}

// One row per main nutrient: the amount, the bar, the plain word (low, on target, a bit high) and the reason for it.
function WhyList({ rows, eaten, targets, hasMeals }) {
  return (
    <ul className="dx-whylist">
      {rows.map(({ k, v }) => (
        <li key={k}>
          <div className="dx-row-top"><b>{v.name}</b><span><strong>{fmt(eaten[k] || 0)}</strong> / {fmt(targets[k])} {v.unit}{hasMeals ? <em className={v.tone}> {v.pct}%</em> : null}</span></div>
          <span className="dx-bar" role="img" aria-label={`${v.name} ${v.pct}% of target`}><span className={`dx-fill ${v.tone}`} style={{ width: `${Math.min(100, v.pct)}%` }} /></span>
          <span className={`dx-word small ${v.tone}`}>{v.word}</span>
          <p className="dx-note">{v.why}</p>
          {v.parts.length > 0 && <ul className="dx-from">{v.parts.map((p) => <li key={p.label}><span>{p.label}</span><b>{fmt(p.v)} {v.unit}</b></li>)}</ul>}
        </li>
      ))}
    </ul>
  );
}

// Why each main nutrient reads the way it does, with where it comes from. Opens from the bars on the card above.
function WhySheet({ open, onClose, eaten, targets, steps, split, diet, hasMeals }) {
  const rows = useWhyRows({ eaten, targets, steps, split, diet });
  return (
    <Sheet open={open} onClose={onClose} title="Why your day looks like this" footer={<Button variant="ghost" block onClick={onClose}>Close</Button>}>
      <div className="dx-sheet">
        <p className="dx-note">Each bar compares your planned meals with your daily target. Nobody needs to hit 100% exactly. Between 80% and 115% is on target.</p>
        <WhyList rows={rows} eaten={eaten} targets={targets} hasMeals={hasMeals} />
        <p className="dx-fine">Estimates from standard food values, not medical advice.</p>
      </div>
    </Sheet>
  );
}

export default function Home() {
  const { user } = useAuth();
  const site = useSite();
  const { notify } = useFeedback();
  const plan = user.activePlan;
  const active = Boolean(plan?.isActive);
  const planType = active ? plan.planType : 'basic';
  const custom = planType === 'gym' || planType === 'individual';
  const base = `/${planType}`;
  const today = todayKey();
  const [params, setParams] = useSearchParams();
  const want = params.get('date');
  const [date, setDate] = useState(want && /^\d{4}-\d{2}-\d{2}$/.test(want) && want >= today ? want : today);
  const data = useHomeData({ custom, base, today: date, free: !active });
  // A date in the link (from "Open planner", or after saving a day) is used once, then removed, so a reload opens on today
  useEffect(() => { if (params.has('date')) setParams({}, { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sheet, setSheet] = useState(null); // 'why' | 'plan' | 'trust'
  const close = () => setSheet(null);
  const first = (user.fullName || 'there').split(' ')[0];
  const loading = data.status === 'loading' || (data.status === 'ready' && data.forDate !== date);
  const locked = data.status === 'locked';

  const day = data.day;
  const meta = data.meta || {};
  const needsSetup = custom && data.status === 'ready' && !meta.profile;
  const steps = custom ? meta.steps || [] : BASIC_STEPS;
  const targets = meta.targets || null;
  const split = useMemo(() => splitItems(day), [day]);
  const eaten = day?.plan?.totals || NO_TOTALS;
  const hasMeals = split.all.length > 0;
  const diet = meta.profile?.dietType || 'vegetarian';
  const missing = steps.filter((s) => !split.mainOf(s.id)).map((s) => s.label.toLowerCase());
  const isToday = date === today;
  const whyRows = useWhyRows({ eaten, targets: targets || NO_TOTALS, steps, split, diet });

  const overall = balanceOf(eaten.calories, targets?.calories);
  const [title, line] = SUMMARY[overall.tone];
  // The nutrient furthest from its target, shown as one line with See why?. Only when it is clearly low (under 75%) or high (over 115%).
  const flag = hasMeals && targets ? whyRows.filter(({ k }) => k !== 'calories').filter(({ v }) => v.pct < 75 || v.pct > 115).sort((a, b) => Math.abs(b.v.pct - 100) - Math.abs(a.v.pct - 100))[0] || null : null;
  const energy = targets ? macroView('calories', eaten.calories, targets.calories, [], [], diet) : null;
  const sharePlan = async () => {
    const lines = steps.filter((st) => split.mainOf(st.id)).map((st) => `${st.label}: ${[split.mainOf(st.id), ...split.addonsOf(st.id)].map((i) => i.mealName).join(' + ')}`);
    const text = `My ${site.appName} plan, ${longDate(new Date(`${date}T00:00:00`))}\n${lines.join('\n')}`;
    try {
      if (navigator.share) await navigator.share({ title: `${site.appName} plan`, text });
      else { await navigator.clipboard.writeText(text); notify('Plan copied. Paste it anywhere to share.'); }
    } catch (e) { if (e?.name !== 'AbortError') notify('Could not share. Try again.', 'bad'); }
  };
  const insights = targets && hasMeals ? dayInsights(whyRows) : [];
  const list = (arr) => arr.length < 2 ? arr[0] : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`;

  // No plan yet: blurred analytics and rows of meals to look at. Customers with a plan never see this.
  if (!active && data.status !== 'ready') {
    return (
      <div className="home">
        <header className="hm-greet">
          <div><small>{greeting()}</small><h1>{first}</h1></div>
          <Link to="/wallet" className="hm-wallet" aria-label="Referral earnings"><WalletIcon size={15} aria-hidden="true" />₹{data.balance ?? 0}</Link>
        </header>
        <FreeHome />
      </div>
    );
  }

  return (
    <div className="home">
      <header className="hm-greet">
        <div><small>{greeting()}</small><h1>{first}</h1></div>
        <Link to="/wallet" className="hm-wallet" aria-label="Referral earnings"><WalletIcon size={15} aria-hidden="true" />₹{data.balance ?? 0}</Link>
      </header>

      <DateStrip today={today} value={date} onChange={setDate} saved={data.saved} />

      {data.status === 'error' && <ErrorState title="We could not load your day" text={data.message} onRetry={data.reload} />}

      <div className="hm-body">
        <div className="hm-col hm-main">
      {!locked && data.status !== 'error' && (
        <section aria-label="Meals">
          <div className="hm-sec"><h2>{isToday ? "Today's meals" : 'Meals for this day'}</h2><span className="hm-sec-act">{hasMeals && <button type="button" className="hm-share" onClick={sharePlan}><Share2 size={14} aria-hidden="true" /> Share</button>}<Link to={`/planner?date=${date}`}>Open planner</Link></span></div>
          <DayPlan data={data} date={date} today={today} planType={planType} onChanged={data.reload} />
        </section>
      )}
      {locked && <DayPlan data={data} date={date} today={today} planType={planType} onChanged={data.reload} />}

      {!locked && !needsSetup && data.status === 'ready' && meta.micro && <DailyNeeds micro={meta.micro} custom={custom} />}

      {!locked && !needsSetup && data.status === 'ready' && (
        <section aria-label="More about your day" className="hm-more">
          <div className="hm-sec"><h2>More about your day</h2></div>
          <WeekChart plans={data.plans} today={today} target={targets?.calories} date={date} onPick={setDate} />
          {hasMeals && <EnergyCard eaten={eaten} />}
          <StreakCard saved={data.saved} today={today} />
          <WaterCard date={date} />
          <EngineCard onMore={() => setSheet('trust')} />
        </section>
      )}

        </div>
        <div className="hm-col hm-side">
      {locked ? (
        <Card hero className="hm-hero">
          <Chip tone="accent">Free to browse</Chip>
          <h2>{plan?.expiresAt && !plan?.isActive ? 'Your plan has ended' : 'Look through our meals'}</h2>
          <p className="ui-muted">A plan unlocks portions, nutrients and daily picks that fit you.</p>
          <div className="two-btn"><Link to="/planner" className="ui-btn accent">Browse meals</Link><Link to="/plans" className="ui-btn ghost">See plans</Link></div>
        </Card>
      ) : data.status !== 'error' && (
        <Card hero className="hm-hero">
          {loading ? <Skeleton height={170} /> : needsSetup ? (
            <>
              <Chip tone="accent">One quick step</Chip>
              <h2>Set up your profile</h2>
              <p className="ui-muted">A few questions so your targets and portions fit your body.</p>
              <Link to={`${base}/setup`} className="ui-btn accent">Start <ArrowRight size={18} aria-hidden="true" /></Link>
            </>
          ) : (
            <>
              <div className="hm-main">
                <span className="hm-ring"><Ring value={Math.min(100, overall.percent)} size={104} stroke={11} label={overall.tone === 'none' ? '–' : overall.label} sub={isToday ? 'today' : 'this day'} labelSize={overall.label.length > 6 ? 15 : 19} /></span>
                <div className="hm-score">
                  <h2>{title}</h2>
                  <p>{line}</p>
                  {overall.percent > 0 && <Quality b={overall} />}
                </div>
              </div>
              {missing.length > 0 && date >= today && <Link to={`/planner?date=${date}`} className="ui-btn accent block hm-plan">{!hasMeals ? 'Plan your day' : missing.length === 1 ? `Plan your ${missing[0]}` : 'Plan your remaining meals'} <ArrowRight size={18} aria-hidden="true" /></Link>}
              {hasMeals && missing.length > 0 && (
                <p className="hm-missing" role="status"><Info size={15} aria-hidden="true" /><span>These numbers cover only the meals you planned. <b>{list(missing).replace(/^./, (c) => c.toUpperCase())}</b> {missing.length > 1 ? 'are' : 'is'} not planned yet, so the day looks lower than it will be.</span></p>
              )}
              {targets && (
                <ul className="hm-macros" aria-label="Main nutrients against your targets">
                  {BARS.map(([k, label]) => {
                    const b = balanceOf(eaten[k], targets[k]);
                    return (
                      <li key={k} className={NCLS[k]}>
                        <button type="button" onClick={() => setSheet('why')} aria-label={`${label}: ${fmt(eaten[k] || 0)} of ${fmt(targets[k])} g, ${b.label}. Tap for the reason`}>
                          <span className="m-top"><b>{label}</b><span className="m-g">{fmt(eaten[k] || 0)} <small>/ {fmt(targets[k])} g</small></span></span>
                          <span className="m-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, b.percent)}%` }} /></span>
                          <span className={`m-word tone-${b.tone}`}>{b.label}{b.percent > 0 ? ` · ${b.percent}%` : ''}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {flag && <p className={`hm-flag2 tone-${flag.v.tone}`} role="status"><b>{flag.v.name} is at {flag.v.pct}% of your target.</b> {flagNote(flag.k, flag.v.pct)} <button type="button" className="hm-link" onClick={() => setSheet('why')}>See why?</button></p>}
              {energy && hasMeals && <p className="hm-why">{energy.why}</p>}
              <p className="hm-trust"><Check size={13} aria-hidden="true" /> Estimates from Indian food composition tables. Not medical advice.</p>
              <p className="hm-small">{needsSetup ? '' : 'Tap a nutrient to see the reason.'} <button type="button" className="hm-link" onClick={() => setSheet('why')}>Why these numbers?</button></p>
            </>
          )}
        </Card>
      )}

      {!locked && !needsSetup && data.status === 'ready' && (
        <section aria-label="Your goal">
          <div className="hm-sec"><h2>Your targets</h2>{custom && <Link to={`${base}/setup`}>Edit</Link>}</div>
          <Card className="hm-goal">
            {custom && meta.profile && (
              <div className="gl">
                <p className="hm-goalname">{GOAL_LABEL[meta.profile.goal] || 'Your goal'}</p>
                <div className="gl-trip">
                  <div><small>Weight now</small><b>{fmt(meta.body?.currentWeightKg ?? meta.profile.weightKg)}<i> kg</i></b></div>
                  <span className="gl-arrow" aria-hidden="true">{(meta.body?.targetWeightKg ?? meta.profile.targetWeightKg ?? meta.profile.weightKg) >= (meta.body?.currentWeightKg ?? meta.profile.weightKg) ? <TrendingUp size={20} /> : <TrendingDown size={20} />}</span>
                  <div><small>Target</small><b>{fmt(meta.body?.targetWeightKg ?? meta.profile.targetWeightKg ?? meta.profile.weightKg)}<i> kg</i></b></div>
                  <div className="gl-time"><small>{meta.body?.weeks ? 'Estimated time' : 'Plan'}</small><b>{meta.body?.weeks ? `about ${meta.body.weeks} weeks` : 'Hold weight'}</b></div>
                </div>
                <p className="dx-fine">Time is an estimate. Real progress is different for every person.</p>
                <CheckinCard base={base} checkin={meta.checkin} weightKg={meta.profile.weightKg} onDone={data.patchMeta} />
              </div>
            )}
            {targets && (
              <div className="gl-day">
                <p className="dp-label">Your daily targets <small>{hasMeals ? 'rings show what is planned' : 'for a full day'}</small></p>
                <NutriRings n={eaten} targets={targets} size="lg" label="of the day's target" />
                <ul className="hm-targets">
                  {[['calories', 'Energy', 'kcal', 'n-energy'], ['protein', 'Protein', 'g', 'n-protein'], ['carbohydrates', 'Carbs', 'g', 'n-carb'], ['fat', 'Fat', 'g', 'n-fat'], ['fiber', 'Fibre', 'g', 'n-fibre']].map(([k, label, u, cls]) => (
                    <li key={k} className={cls}><span>{label}</span><b>{fmt(targets[k])}</b><small>{u}</small><i>{hasMeals ? `planned ${fmt(eaten[k] || 0)}` : 'a day'}</i></li>
                  ))}
                </ul>
              </div>
            )}
            {!(custom && meta.profile) && targets && (
              <>
                <p className="ui-muted">Basic uses standard targets for an average adult. Portions are shown for each age group on every meal.</p>
                <Link className="ui-btn ghost" to="/plans">Targets made for your body: Gym and Individual</Link>
              </>
            )}
          </Card>
        </section>
      )}

      {!locked && !needsSetup && data.status === 'ready' && targets && hasMeals && (
        <section aria-label="Why your numbers look like this" className="hm-whycard">
          <div className="hm-sec"><h2>Why your numbers look like this</h2></div>
          <Card><WhyList rows={whyRows} eaten={eaten} targets={targets} hasMeals={hasMeals} /></Card>
        </section>
      )}
      {!locked && !needsSetup && data.status === 'ready' && (
        <Card className="hm-insight">
          <h3>{hasMeals ? 'What to adjust, and why' : 'Where to start'}</h3>
          {!hasMeals && <p className="hm-ins-ok">Start with lunch. It is the biggest meal, so it sets up the rest of your day.</p>}
          {hasMeals && insights.length === 0 && <p className="hm-ins-ok"><Check size={16} aria-hidden="true" /> Your picks cover the main nutrients well. Add a small add-on if you want to round the day off.</p>}
          {insights.length > 0 && (
            <ul className="hm-ins">
              {insights.map((i) => (
                <li key={i.k} className={i.tone}>
                  <span className="ico">{i.tone === 'red' ? <TrendingDown size={16} aria-hidden="true" /> : <TrendingUp size={16} aria-hidden="true" />}</span>
                  <span><b>{i.title}</b><small>{i.text}</small></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

        </div>
      </div>

      {!locked && !needsSetup && data.status === 'ready' && hasMeals && missing.length === 0 && meta.micro && day?.nutrients && <DayCoverage micro={meta.micro} nutrients={day.nutrients} dayOpen={false} />}

      {active ? (
        <Card as="button" type="button" onClick={() => setSheet('plan')} className="hm-planchip">
          <span><b>{PLAN_NAMES[plan.planType] || plan.planType}</b><small>{daysLeft(plan.expiresAt)} days left</small></span>
          <Chip tone="dark">{planType === 'basic' ? 'Basic' : planType === 'gym' ? 'Gym' : 'Individual'}</Chip>
        </Card>
      ) : (
        <Card as={Link} to="/plans" className="hm-planchip"><span><b>Start with a plan</b><small>Unlock daily picks</small></span><Button small variant="primary" tabIndex={-1}>See plans</Button></Card>
      )}
      <p className="hm-note">Numbers are estimates to guide you, not medical advice. <button type="button" className="hm-link" onClick={() => setSheet('trust')}>How we calculate</button> <ChevronRight size={11} aria-hidden="true" /></p>
      <p className="hm-note"><Link to="/calendar" className="hm-link">See past days in the calendar</Link></p>

      {targets && <WhySheet open={sheet === 'why'} onClose={close} eaten={eaten} targets={targets} steps={steps} split={split} diet={diet} hasMeals={hasMeals} />}
      <PlanSheet open={sheet === 'plan'} onClose={close} plan={plan} />
      <TrustSheet open={sheet === 'trust'} onClose={close} custom={custom} />
    </div>
  );
}
