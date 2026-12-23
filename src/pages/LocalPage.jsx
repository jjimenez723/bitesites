import React from 'react';
import { Link } from 'react-router-dom';
import { revenueServices } from '../content/revenue';
import { localPages } from '../content/local';
import Layout, { AUDIT_LABEL } from '../site/Layout';
import { serviceBite } from './ServicePage';

// One buyer question per page (see src/content/local.js), in the same design as
// the service pages. Plain links and native <details> only, so the pre-rendered
// HTML is the whole page: an AI crawler that never runs JavaScript reads the
// same answer a visitor does. Every page has four sections: what you get, who it
// is for, the proof, and how it runs.
const To = ({ href, ...props }) => href.includes('#') ? <a href={href} {...props} /> : <Link to={href} {...props} />;
// The first thought is set large; a list after a colon, or the next sentence, reads as body text.
const lead = text => {
  const cut = text.search(/: |\. /);
  if (cut < 0) return [text, ''];
  const rest = text.slice(cut + 2);
  return [`${text.slice(0, cut)}.`, rest[0].toUpperCase() + rest.slice(1)];
};

function Block({ section: [heading, text, bullets, link], bite }) {
  return <div className={bite ? 'bite-panel bitten yellow' : undefined}>
    {bite ? <h2>{heading}</h2> : <h3>{heading}</h3>}
    <p>{text}</p>
    {bullets && <ul className="ticks">{bullets.map(item => <li key={item}>{item}</li>)}</ul>}
    {link && <p><To className="tl" href={link[1]}>{link[0]}</To></p>}
  </div>;
}

export default function LocalPage({ page }) {
  const service = revenueServices.find(item => item.slug === page.service);
  const audit = `/audit?service=${page.formKey}`;
  // Closest pages first: the ones selling the same core service, then the rest.
  const others = localPages.filter(item => item.path !== page.path);
  const siblings = [...others.filter(item => item.service === page.service), ...others.filter(item => item.service !== page.service)].slice(0, page.hub ? others.length : 4);
  const [offer, audience, proof, how] = page.sections;
  const [first, rest] = lead(audience[1]);
  return <Layout>
    <div className="wrap site-head">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/services">Services</Link><span aria-hidden="true">/</span><span>{page.label}</span></nav>
      <p className="bite-tag">{serviceBite[service.key]}</p>
      <h1 className="local-h1">{page.h1}</h1>
      <p className="lead">{page.answer}</p>
      <div className="site-actions"><Link className="btn" to={audit}>{AUDIT_LABEL} →</Link><Link className="btn ghost" to="/book">Book a call</Link></div>
    </div>
    <section className="site-section tint"><div className="wrap cols">
      <div><h2 className="local-h2">{offer[0]}</h2><p>{offer[1]}</p>{offer[3] && <p><To className="tl" href={offer[3][1]}>{offer[3][0]}</To></p>}</div>
      <ul className="ticks">{(offer[2] || []).map(item => <li key={item}>{item}</li>)}</ul>
    </div></section>
    <section className="site-section"><div className="wrap cols">
      <Block section={proof} bite />
      <div><p className="cap">{audience[0]}</p><h3 className="local-who">{first}</h3>{rest && <p>{rest}</p>}</div>
    </div></section>
    <section className="site-section ink"><div className="wrap cols local-how"><h2 className="local-h2">{how[0]}</h2><p className="lead">{how[1]}</p></div></section>
    <section className="site-section"><div className="wrap faq-layout">
      <div><h2 className="local-h2" id="local-faq-heading">Common <i>questions.</i></h2><p style={{ marginTop: 18 }}><Link className="tl" to="/faq">Read the full FAQ</Link></p></div>
      <div className="faq-group local-faq" aria-labelledby="local-faq-heading">{page.faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary>{question}<span aria-hidden="true">+</span></summary><div className="faq-answer"><p>{answer}</p></div></details>)}</div>
    </div></section>
    <section className="site-section tint"><div className="wrap">
      <div className="sh"><h2>Take the next <i>bite.</i></h2></div>
      <div className="area-links">
        <Link to={`/services/${service.slug}`}><strong>{service.label}</strong><span>{service.description}</span></Link>
        {siblings.map(item => <Link key={item.path} to={item.path}><strong>{item.label}</strong><span>{item.description}</span></Link>)}
      </div>
    </div></section>
  </Layout>;
}
