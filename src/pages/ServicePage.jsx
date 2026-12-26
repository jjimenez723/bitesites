import React from 'react';
import { Link } from 'react-router-dom';
import { revenueServices } from '../content/revenue';
import { localPagesForService } from '../content/local';
import Layout, { AUDIT_LABEL } from '../site/Layout';
import { MoreProof, Proof } from '../site/proof/Proof';
import jensy from '../assets/team/jensy-jimenez.webp';
import jonathan from '../assets/team/jonathan-arroyo.webp';

export const serviceBite = {
  recovery: 'Take a bite out of missed leads',
  web: 'Take a bite out of being invisible',
  ai: 'Take a bite out of missed calls',
  followup: 'Take a bite out of follow-up',
  tracking: 'Take a bite out of guesswork',
  consulting: 'Take a bite out of AI'
};
const CALL_LABEL = 'Book a free 20-min call';

// Show it, then explain it: the headline, a working piece of proof, the problem, the call, then the questions.
// The keyword line and the headline share one <h1>, so search engines still read what the service is.
export default function ServicePage({ service }) {
  const audit = `/audit?service=${service.key}`;
  const [problem, ...more] = service.problem;
  const local = localPagesForService(service.slug);
  return <Layout chat={service.key !== 'ai'}>
    <div className="wrap site-head sv-head">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/services">Services</Link><span aria-hidden="true">/</span><span>{service.label}</span></nav>
      <h1><span className="sv-kw">{service.heading}</span> {service.hook[0]} <em>{service.hook[1]}</em></h1>
      <div className="sv-intro"><p className="lead">{service.show}</p>
        <div className="site-actions"><Link className="btn" to="/book">{CALL_LABEL} →</Link><Link className="btn ghost" to={audit}>Free audit</Link></div></div>
    </div>
    <div className="wrap sv-proof"><Proof service={service} /></div>
    <section className="site-section tint">
      <div className="wrap cols">
        <div className="bite-panel bitten"><p className="cap">What’s biting</p><h2>{problem}</h2>{more.map(text => <p key={text}>{text}</p>)}</div>
        <div><p className="cap">How we bite back</p><p>{service.approach}</p><ul className="ticks">{service.bullets.map(item => <li key={item}>{item}</li>)}</ul></div>
      </div>
    </section>
    <MoreProof service={service} />
    <section className="site-section sv-call"><div className="wrap cl">
      <div><h2>Twenty minutes on <i>your business.</i></h2>
        <ol><li>Tell us what’s biting. No prep needed.</li><li>We bring a recommendation, not a pitch deck.</li><li>You decide what happens next. There’s nothing to buy on the call.</li></ol>
        <div className="site-actions"><Link className="btn" to="/book">{CALL_LABEL} →</Link><Link className="btn ghost" to={audit}>{AUDIT_LABEL}</Link></div></div>
      <div className="cl-who"><figure><img src={jonathan} alt="Jonathan Arroyo" loading="lazy" width="480" height="270" /><figcaption>Jonathan Arroyo<small>Co-Founder &amp; AI Architect</small></figcaption></figure>
        <figure><img src={jensy} alt="Jensy Jimenez" loading="lazy" width="480" height="270" /><figcaption>Jensy Jimenez<small>CEO &amp; Founder</small></figcaption></figure></div>
    </div></section>
    <section className="site-section"><div className="wrap faq-layout">
      <div><h2 className="local-h2" id="service-faq">Straight <i>answers.</i></h2><p style={{ marginTop: 18 }}><Link className="tl" to="/faq">Read the full FAQ</Link></p></div>
      <div className="faq-group local-faq" aria-labelledby="service-faq">{service.faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary>{question}<span aria-hidden="true">+</span></summary><div className="faq-answer"><p>{answer}</p></div></details>)}</div>
    </div></section>
    <section className="site-section tint">
      <div className="wrap">
        <div className="sh"><h2>Take the next <i>bite.</i></h2></div>
        <div className="bites">{service.related.concat('ai-consulting').filter((slug, i, all) => slug !== service.slug && all.indexOf(slug) === i).map(slug => {
          const item = revenueServices.find(entry => entry.slug === slug);
          return <Link className="bite-card bitten" key={slug} to={`/services/${slug}`}><small>{serviceBite[item.key]}</small><div><strong>{item.label}</strong><span>{item.description}</span></div><b>Bite back →</b></Link>;
        })}</div>
        {local.length > 0 && <div className="area-links" style={{ marginTop: 56 }}>{local.map(page => <Link key={page.path} to={page.path}><strong>{page.label}</strong><span>{page.description}</span></Link>)}</div>}
      </div>
    </section>
  </Layout>;
}
