import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ProtectedPricing from '../components/ProtectedPricing';
import Layout, { AUDIT_LABEL } from '../site/Layout';

export default function Pricing() {
  const [tab, setTab] = useState('web');
  return <Layout>
    <div className="wrap site-head">
      <p className="bite-tag">Take a bite out of guessing what it costs</p>
      <h1>Invest where your business is losing <em>opportunities.</em></h1>
      <p className="lead">Start with the most urgent issue: visibility, a weak website, missed inquiries, or slow follow-up. Expand the system as your business needs it.</p>
      <p className="lead">Sign in or create a free account to view current packages. Custom systems and ongoing services are quoted after we review the scope.</p>
    </div>
    <div className="wrap pricing-slot"><ProtectedPricing tab={tab} setTab={setTab} /></div>
    <section className="site-section"><div className="wrap cols">
      <div className="bite-panel yellow bitten"><p className="cap">More than a website?</p><h2>Scoped around <i>your business.</i></h2><p>Lead recovery, local visibility, AI receptionists, CRM workflows and ongoing optimization. Start with the most urgent gap, then build from there.</p><Link className="btn ghost" to="/audit">{AUDIT_LABEL} →</Link></div>
      <div><h3>A scope you can review before committing.</h3><p>We confirm deliverables, responsibilities, recurring costs, and timing in your proposal. The free revenue leak audit is an introductory review. Detailed automation audits and implementation have their own scope and pricing. Requesting a review or creating a pricing account does not purchase a service.</p><p><a className="tl" href="/faq#cost">Read pricing questions</a></p></div>
    </div></section>
  </Layout>;
}
