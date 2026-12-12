import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Button, Card, Header, Skeleton, useFeedback } from '../ui/Kit';
import FoodStyle, { emptyFood, foodBody, foodFromPrefs, foodProblem } from '../components/FoodStyle';
import './CuisineSetup.css';

// "What food do you eat?" Step 1: the state and food types you eat most (primary). Step 2, optional: a second food.
// Meals are suggested from the primary food first (3 meals), then 1 meal from the second food.
export default function CuisineSetup() {
  const { user, refreshUser } = useAuth();
  const { notify } = useFeedback();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/planner';
  const [cat, setCat] = useState(null);
  const [food, setFood] = useState(emptyFood);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/meals/cuisines').then(({ data }) => {
      setCat(data);
      setFood(data.prefs?.completed ? foodFromPrefs(data.prefs) : emptyFood());
    }).catch((e) => setMsg(errorMessage(e)));
  }, []);

  const none = cat && !cat.states.length && !(cat.general || []).length;
  const save = async (body) => {
    setBusy(true); setMsg('');
    try {
      await api.put('/users/cuisine-prefs', body);
      await refreshUser();
      notify(body.skip ? 'Showing every cuisine' : 'Your food style is saved');
      navigate(from === '/cuisine' ? '/planner' : from, { replace: true });
    } catch (e) { setMsg(errorMessage(e)); } finally { setBusy(false); }
  };
  const problem = foodProblem(food);

  return (
    <div className="cs stack">
      <Header eyebrow={user.cuisinePrefs?.completed ? 'Food style' : 'One quick question'} title="What food do you eat?" sub="First your primary food: the state and the type of food you eat most. You can add a second food too. You can change this any time." />
      {msg && <p className="error-text" role="alert">{msg}</p>}
      {!cat && !msg && <><Skeleton height={64} /><Skeleton height={64} /></>}
      {none && <Card><p className="ui-muted">No food styles are set up yet. You will see every meal for now.</p><Button block onClick={() => save({ skip: true })} disabled={busy}>Continue</Button></Card>}
      {cat && !none && (
        <>
          <FoodStyle cat={cat} value={food} onChange={setFood} />
          <Button block disabled={busy || Boolean(problem)} onClick={() => save(foodBody(food))}>
            <Check size={16} aria-hidden="true" /> Save my food style
          </Button>
        </>
      )}
    </div>
  );
}
