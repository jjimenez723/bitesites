import React from 'react';
import { Link } from 'react-router-dom';
import { industries, positioning, revenueServices, revenueSteps } from '../content/revenue';
import { localPages } from '../content/local';
import Layout, { AUDIT_LABEL } from '../site/Layout';
import BiteBack from '../site/BiteBack';
import { serviceBite } from './ServicePage';

export default function ServicesOverview() {
  return <Layout>
    <div className="wrap site-head">
      <p className="bite-tag">Services</p>
      <h1>Take a bite out of what’s <em>holding you back.</em></h1>
      <p className="lead">{positioning.description}</p>
      <div className="site-actions"><Link className="btn" to="/audit">{AUDIT_LABEL} →</Link><Link className="btn ghost" to="/book">Book a call</Link></div>
    </div>
    <div className="site-section tint"><div className="wrap">
      <div className="bites">{revenueServices.map(service => <Link className="bite-card bitten" key={service.slug} to={`/services/${service.slug}`}>
        <small>{serviceBite[service.key]}</small><div><strong>{service.label}</strong><span>{service.description}</span></div><b>See how →</b>
      </Link>)}</div>
      <p className="lead" style={{ marginTop: 28 }}>Something more specific? We also <Link className="tl" to="/audit?service=custom">build custom AI tools</Link> and <Link className="tl" to="/audit?service=social">manage social media</Link>.</p>
    </div></div>
    <BiteBack />
    <section className="site-section tint"><div className="wrap">
      <div className="sh"><h2>Six places a customer <i>gets bitten.</i></h2></div>
      <div className="rows">{revenueSteps.map(([title, short, detail], i) => <div className="row" key={title}><b>0{i + 1}</b><h3>{title}</h3><p><strong>{short}</strong> {detail}</p></div>)}</div>
    </div></section>
    <section className="site-section"><div className="wrap">
      <div className="sh"><h2>For <i>New Jersey</i> and New York businesses.</h2></div>
      <div className="area-links">{localPages.map(page => <Link key={page.path} to={page.path}><strong>{page.label}</strong><span>{page.description}</span></Link>)}</div>
    </div></section>
    <section className="site-section tint"><div className="wrap">
      <div className="sh"><h2>Built for <i>high-value leads.</i></h2></div>
      <ul className="chips">{industries.map(item => <li key={item}>{item}</li>)}</ul>
    </div></section>
  </Layout>;
}
