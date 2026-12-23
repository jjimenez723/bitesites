import React from 'react';
import { revenueServices } from '../content/revenue';
import { localPages } from '../content/local';
import { MarketingShell } from './ServicePage';

// One buyer question per page (see src/content/local.js). Plain links and
// native <details> only, so the pre-rendered HTML is the whole page: an AI
// crawler that never runs JavaScript reads the same answer a visitor does.
export default function LocalPage({ page }) {
  const service = revenueServices.find(item => item.slug === page.service);
  const audit = `/?service=${page.formKey}#start`;
  // Closest pages first: the ones selling the same core service, then the rest.
  const others = localPages.filter(item => item.path !== page.path);
  const siblings = [...others.filter(item => item.service === page.service), ...others.filter(item => item.service !== page.service)].slice(0, page.hub ? others.length : 3);
  return <MarketingShell><main className="wrap service-page-main local-page">
    <nav className="revenue-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/services">Services</a><span aria-hidden="true">/</span><span>{page.label}</span></nav>
    <div className="service-page-hero">
      <p className="eyebrow gradient">{page.area}</p>
      <h1>{page.h1}</h1>
      <p className="lead">{page.answer}</p>
      <div className="hero-actions"><a className="btn btn-ai" href={audit}>Get my free audit</a><a className="btn btn-ghost" href="/book">Book a consultation</a></div>
    </div>
    <div className="service-editorial">{page.sections.map(([heading, text, bullets, link]) => <section key={heading}>
      <h2>{heading}</h2><p>{text}</p>
      {bullets && <ul>{bullets.map(item => <li key={item}>{item}</li>)}</ul>}
      {link && <a className="text-link" href={link[1]}>{link[0]} →</a>}
    </section>)}</div>
    <section className="local-faq" aria-labelledby="local-faq-heading">
      <h2 id="local-faq-heading">Common questions</h2>
      {page.faqs.map(([question, answer]) => <details className="faq-item" key={question}><summary>{question}<span aria-hidden="true">+</span></summary><div className="faq-answer"><p>{answer}</p></div></details>)}
      <a className="text-link" href="/faq">More questions? Read the full FAQ →</a>
    </section>
    <section className="service-related"><h2>Related services</h2><div>
      <a href={`/services/${service.slug}`}><strong>{service.label}</strong><span>{service.description}</span></a>
      {siblings.map(item => <a key={item.path} href={item.path}><strong>{item.label}</strong><span>{item.description}</span></a>)}
    </div></section>
    <section className="faq-cta"><div><p className="eyebrow gradient">Start with a clear next step</p><h2>Find the gap worth fixing first.</h2><p>Tell us how customers reach you today. The audit is free, and requesting it is not a purchase.</p></div><a className="btn btn-ai" href={audit}>Get my free audit</a></section>
  </main></MarketingShell>;
}
