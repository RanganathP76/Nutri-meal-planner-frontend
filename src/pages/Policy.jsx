import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import LegalLinks from '../components/LegalLinks';
import PolicyText from '../components/PolicyText';
import './Legal.css';

// One page for Terms, Privacy, Health disclaimer and Refunds. The text is written in the admin panel (Policy pages).
export default function Policy({ policyKey }) {
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    let live = true;
    setState({ loading: true });
    api.get(`/site/policies/${policyKey}`)
      .then(({ data }) => live && setState({ policy: data.policy }))
      .catch(() => live && setState({ error: true }));
    return () => { live = false; };
  }, [policyKey]);

  const { policy, loading, error } = state;
  return (
    <div className="legal-page">
      <Link className="back" to="/">&larr; Back</Link>
      {loading && <p className="muted">Loading...</p>}
      {error && <p className="muted">This page could not be loaded. Check your connection and try again.</p>}
      {policy && (
        <>
          <h1>{policy.title}</h1>
          {policy.updatedAt && <p className="updated">Last updated: {new Date(policy.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
          <PolicyText body={policy.body} />
        </>
      )}
      <LegalLinks />
    </div>
  );
}
