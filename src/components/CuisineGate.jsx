import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// A customer with an active plan is asked once for their food style (cuisines) before the meal screens open.
// Plans, payment, account and profile setup stay open so nobody is stuck.
const OPEN = ['/cuisine', '/plans', '/account', '/wallet', '/gym/setup', '/individual/setup'];

export default function CuisineGate() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const ask = Boolean(user?.activePlan?.isActive) && !user?.cuisinePrefs?.completed && !OPEN.includes(pathname) && !pathname.startsWith('/payment');
  return ask ? <Navigate to="/cuisine" replace state={{ from: pathname }} /> : <Outlet />;
}
