import React from 'react';
import Layout from '../site/Layout';
import { socialProfiles } from '../content/social.js';

// Destination for social profiles that are not live yet. Not indexed.
export default function ComingSoon() {
  const from = typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('from');
  const network = socialProfiles.find(profile => profile.key === from)?.label;
  return <Layout><div className="wrap site-head">
    <p className="bite-tag">Coming soon</p>
    <h1>{network ? `Our ${network} is almost ready.` : 'We’re working on it.'}</h1>
    <p className="lead">We’re setting this up now. It will be ready soon.</p>
    <p>In the meantime, get a free audit of how your business wins and loses leads.</p>
    <div className="site-actions"><a className="btn" href="/audit">Get my free revenue audit</a><a className="btn ghost" href="/">Back to BiteSites</a></div>
  </div></Layout>;
}
