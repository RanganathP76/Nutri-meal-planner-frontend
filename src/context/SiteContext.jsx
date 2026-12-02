import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { SITE_NAME, SITE_SLOGAN, SITE_DESCRIPTION } from '../config/site';

// The app name, contact details and tagline come from the server (set in the admin panel).
// The values below are only what shows for the first moment, or if the server cannot be reached.
const FALLBACK = { appName: SITE_NAME, tagline: SITE_SLOGAN, description: SITE_DESCRIPTION, supportEmail: '', supportPhone: '', legalName: '', address: '', city: '', grievanceOfficer: '' };

const SiteContext = createContext({ site: FALLBACK, ready: false });

export function SiteProvider({ children }) {
  const [site, setSite] = useState(FALLBACK);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    api.get('/site').then(({ data }) => { if (live) setSite({ ...FALLBACK, ...data.site }); }).catch(() => {}).finally(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);

  useEffect(() => { document.title = site.tagline ? `${site.appName} | ${site.tagline}` : site.appName; }, [site]);

  const value = useMemo(() => ({ site, ready }), [site, ready]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext).site;
export const useSiteReady = () => useContext(SiteContext).ready;
