import React from 'react';
import { Link } from 'react-router-dom';
import Layout from '../site/Layout';

// Pre-rendered to dist/404.html. Firebase Hosting serves that file with a real 404
// status for any address without a page, a rewrite or a redirect.
export default function NotFound() {
  return <Layout close={false}><div className="wrap site-head">
    <p className="bite-tag">Page not found</p>
    <h1>Something took a bite out of this page.</h1>
    <p className="lead">The address may be old or mistyped. These will get you back on track.</p>
    <div className="site-actions"><a className="btn" href="/">Go to the home page</a><Link className="btn ghost" to="/services">See our services</Link><Link className="btn ghost" to="/book">Book a call</Link></div>
  </div></Layout>;
}
