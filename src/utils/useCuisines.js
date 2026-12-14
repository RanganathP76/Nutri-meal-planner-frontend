import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

// Cuisines the customer can choose from, grouped by state: { states: [{ state, cuisines: [{ name, mealCount }] }], general: [...], prefs }.
// start = the choice the meal screens open with: 'mine' when the customer has saved a primary food style, otherwise 'All'.
export function useCuisines(enabled = true) {
  const { user } = useAuth();
  const [cat, setCat] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let off = false;
    api.get('/meals/cuisines').then(({ data }) => { if (!off) setCat(data); }).catch(() => {});
    return () => { off = true; };
  }, [enabled]);
  const hasMine = (user?.cuisinePrefs?.primary?.length || 0) > 0;
  const count = cat ? cat.states.reduce((n, s) => n + s.cuisines.length, 0) + (cat.general || []).length : 0;
  return { cat, count, hasMine, start: hasMine ? 'mine' : 'All' };
}

// The cuisines of a meal as short text: the first two, then "+N". A meal can belong to several cuisines (old meals have one).
export function cuisineLabel(meal) {
  const list = meal?.cuisines?.length ? meal.cuisines : meal?.cuisine ? [meal.cuisine] : [];
  return list.length > 2 ? `${list.slice(0, 2).join(', ')} +${list.length - 2}` : list.join(', ');
}
