import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

// The cuisine choices for the plan screens: "My food style" first (when the customer has picked one), then "All cuisines",
// then every cuisine that has meals. start = the choice to open with.
export function useCuisines(enabled = true) {
  const { user } = useAuth();
  const [names, setNames] = useState([]);
  useEffect(() => {
    if (!enabled) return undefined;
    let off = false;
    api.get('/meals/cuisines')
      .then(({ data }) => { if (!off) setNames([...(data.states || []).flatMap((s) => s.cuisines), ...(data.general || [])].map((c) => c.name)); })
      .catch(() => {});
    return () => { off = true; };
  }, [enabled]);
  const hasMine = (user?.cuisinePrefs?.primary?.length || 0) > 0;
  const options = [...(hasMine ? [['mine', 'My food style']] : []), ['All', 'All cuisines'], ...names.map((n) => [n, n])];
  return { options, count: names.length, start: hasMine ? 'mine' : 'All' };
}
