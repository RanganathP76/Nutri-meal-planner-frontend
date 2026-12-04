import React, { useState, useCallback } from 'react';
import ReactDOM from 'react-dom/client';

import './index.css';
import './styles/legacy.css';

import App from './App';
import { SiteProvider } from './context/SiteContext';
import NutriGapSplash from './components/NutriGapSplash';
import './styles/theme.css'; // after App so it overrides every component stylesheet: layout and sizes
import './styles/glass.css'; // the glass skin: colours, frosted cards, gradients
import { captureReferral } from './utils/referral';

captureReferral();

// The logo mark in headers is cut from the logo file; the address is set here so it also works when the app is served from a sub-folder
document.documentElement.style.setProperty('--logo-url', `url(${process.env.PUBLIC_URL}/nutri-gap-logo.png)`);

function AppEntry() {
  const [showSplash, setShowSplash] = useState(true);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  if (showSplash) {
    return (
      <SiteProvider><NutriGapSplash onComplete={handleSplashComplete} /></SiteProvider>
    );
  }

  return <SiteProvider><App /></SiteProvider>;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppEntry />
  </React.StrictMode>
);