import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSite } from '../context/SiteContext';
import { Photo } from '../ui/Kit';
import './Landing.css';

// Placeholder photography. Replace with your own food photo before launch.
const HERO = 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80';

// One screen: a photo, one line about what the app does, and Get started. Sign-in and sign-up (Google) are on the next screen.
export default function Landing() {
  const site = useSite();
  const { user, loading } = useAuth();
  if (!loading && user) return <Navigate to="/" replace />;

  return (
    <div className="land">
      <div className="land-top">
        <span className="land-brand"><span className="brand-mark" aria-hidden="true"><Leaf size={18} /></span><span>{site.appName}</span></span>
      </div>
      <div className="land-stage">
        <h1>Plan less.<br /><em>Eat better.</em></h1>
        <div className="land-bowl">
          <Photo src={HERO} alt="A balanced Indian meal" className="land-photo" iconSize={64} />
          <span className="land-tag t1">Protein</span>
          <span className="land-tag t2">Carbs</span>
          <span className="land-tag t3">Fibre</span>
        </div>
      </div>
      <div className="land-bottom">
        <p className="land-sub">Daily Indian meals with portions made for you. See the nutrition of every plate before you eat.</p>
        <Link to="/login" className="land-go">Get started <ArrowRight size={18} aria-hidden="true" /></Link>
        <p className="land-fine">Sign in with Google. No password. Numbers are estimates, not medical advice.</p>
      </div>
    </div>
  );
}
