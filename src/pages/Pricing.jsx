import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import PriceList from '../components/PriceList';
import QuoteForm from '../components/QuoteForm';
import Layout, { AUDIT_LABEL } from '../site/Layout';
import { pricingFaqs } from '../content/pricing-faq';
import { setConversionIntent, trackEvent } from '../lib/analytics';
import '../pricing.css';

export default function Pricing() {
  const [tab, setTab] = useState('web');
  const [choice, setChoice] = useState({ service: '', plan: '' });
  const [proof, setProof] = useState(false);
  const quoteHeading = useRef(null);

  const requestQuote = (name, service) => {
    setChoice({ service, plan: name });
    setConversionIntent({ plan: name, service, cta: 'Get my exact quote' });
    trackEvent('plan_select', { plan: name, service, cta: 'Get my exact quote' });
    quoteHeading.current?.focus({ preventScroll: true });
    quoteHeading.current?.closest('form').scrollIntoView({ block: 'start' });
  };

  return <Layout chat={!(proof && tab === 'receptionist')}>
    <div className="wrap site-head pricing-head">
      <h1>Clear prices. <em>No account needed.</em></h1>
      <p className="lead">These are starting prices. Pick the closest fit and we’ll send you an exact quote for your business.</p>
    </div>
    <div className="wrap"><PriceList tab={tab} setTab={setTab} onQuote={requestQuote} onProof={setProof} /></div>
    <section className="site-section"><div className="wrap"><QuoteForm choice={choice} setChoice={setChoice} headingRef={quoteHeading} /></div></section>
    <section className="site-section tint"><div className="wrap pricing-more">
      <div className="bite-panel yellow bitten"><h2>Not sure <i>what you need?</i></h2><p>We’ll look at how customers find you and what happens when they call or write, then show you what to fix first. It’s free.</p><Link className="btn ghost" to="/audit">{AUDIT_LABEL} →</Link></div>
      <div className="pricing-faq">
        <h2>Before you ask</h2>
        {pricingFaqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><div className="faq-answer"><p>{answer}</p></div></details>)}
      </div>
    </div></section>
  </Layout>;
}
