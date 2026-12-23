import React from 'react';
import { Link } from 'react-router-dom';
import { revenueServices } from '../content/revenue';
import { localPagesForService } from '../content/local';
import Layout, { AUDIT_LABEL } from '../site/Layout';

export const serviceBite = {
  recovery: 'Take a bite out of missed leads',
  web: 'Take a bite out of being invisible',
  ai: 'Take a bite out of missed calls',
  followup: 'Take a bite out of follow-up',
  tracking: 'Take a bite out of guesswork',
  consulting: 'Take a bite out of AI'
};

export default function ServicePage({ service }) {
  return <Layout>
    <div className="wrap site-head">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/services">Services</Link><span aria-hidden="true">/</span><span>{service.label}</span></nav>
      <p className="bite-tag">{serviceBite[service.key]}</p>
      <h1>{service.heading}</h1>
      <p className="lead">{service.description}</p>
      <div className="site-actions">
        <Link className="btn" to="/audit">{AUDIT_LABEL} →</Link>
        <Link className="btn ghost" to={service.key === 'ai' ? '/agents' : '/book'}>{service.key === 'ai' ? 'Try Byte & Bit' : 'Book a call'}</Link>
      </div>
    </div>
    <section className="site-section tint">
      <div className="wrap cols">
        <div className="bite-panel bitten"><p className="cap">What’s biting</p><h2>{service.problem.split('. ')[0]}.</h2><p>{service.problem.slice(service.problem.indexOf('. ') + 2)}</p></div>
        <div><p className="cap">How we bite back</p><p>{service.approach}</p><ul className="ticks">{service.bullets.map(item => <li key={item}>{item}</li>)}</ul></div>
      </div>
    </section>
    <section className="site-section">
      <div className="wrap cols">
        <div><h3>What this looks like in practice</h3><p>{service.example}</p><p><a className="tl" href="/#work">See our work</a></p></div>
        <div><h3>What we scope together</h3><p>{service.scope}</p><p><Link className="tl" to="/pricing">How pricing works</Link></p></div>
      </div>
    </section>
    {localPagesForService(service.slug).length > 0 && <section className="site-section"><div className="wrap">
      <div className="sh"><h2>In <i>New Jersey</i> and nearby.</h2></div>
      <div className="area-links">{localPagesForService(service.slug).map(page => <Link key={page.path} to={page.path}><strong>{page.label}</strong><span>{page.description}</span></Link>)}</div>
    </div></section>}
    <section className="site-section tint">
      <div className="wrap">
        <div className="sh"><h2>Take the next <i>bite.</i></h2></div>
        <div className="bites">{service.related.concat('ai-consulting').filter((slug, i, all) => slug !== service.slug && all.indexOf(slug) === i).map(slug => {
          const item = revenueServices.find(entry => entry.slug === slug);
          return <Link className="bite-card bitten" key={slug} to={`/services/${slug}`}><small>{serviceBite[item.key]}</small><div><strong>{item.label}</strong><span>{item.description}</span></div><b>Bite back →</b></Link>;
        })}</div>
      </div>
    </section>
  </Layout>;
}
