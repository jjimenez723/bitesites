import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SERVICE_PRICING } from '../../functions/service-pricing.js';
import { trackEvent, trackInteraction } from '../lib/analytics';

export const priceTabs = [['web', 'Websites'], ['receptionist', 'AI Receptionist'], ['growth', 'Local Growth'], ['social', 'Social']];

const PriceProof = lazy(() => import('./PriceProof'));
const seeIt = { web: 'View our work', receptionist: 'See it in action', growth: 'See a case study', social: 'See accounts we manage' };

// "From $1,500 setup + $300/mo" reads as a small "From", a big number, then the rest.
function Price({ price }) {
  const [, amount, rest] = price.match(/^From (\$[\d,]+)(.*)$/) || [];
  if (!amount) return <p className="plan-price"><strong>{price}</strong></p>;
  return <p className="plan-price"><span>From </span><strong>{amount}</strong><span>{rest}</span></p>;
}

export default function PriceList({ tab, setTab, onQuote, onProof }) {
  const tabRefs = useRef({});
  const [open, setOpen] = useState(false);
  const showProof = next => { setOpen(next); onProof?.(next); };
  const pick = key => { setTab(key); if (key !== tab) showProof(false); };
  useEffect(() => { trackEvent('pricing_view', { service: tab, step: 'packages_visible' }); }, [tab]);

  const move = event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = priceTabs.findIndex(([key]) => key === tab);
    const next = priceTabs[(at + step + priceTabs.length) % priceTabs.length][0];
    pick(next);
    tabRefs.current[next]?.focus();
  };

  return <div className="price-list">
    <div className="price-bar">
    <div className="price-tabs" role="tablist" aria-label="Services" onKeyDown={move}>
      {priceTabs.map(([key, label]) => <button key={key} type="button" role="tab" id={`tab-${key}`} aria-controls={`prices-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} ref={node => { tabRefs.current[key] = node; }} onClick={() => pick(key)}>{label}</button>)}
    </div>
    <button type="button" className={`btn sm see-it${open ? ' ghost' : ''}`} aria-expanded={open} aria-controls="price-proof" onClick={() => { if (!open) trackInteraction(`Pricing: ${seeIt[tab]}`); showProof(!open); }}>{open ? 'Back to prices' : seeIt[tab]}<span aria-hidden="true">{open ? '×' : '→'}</span></button>
    </div>
    <div id="price-proof" className="price-proof sv-proof" hidden={!open}>{open && <Suspense fallback={<p className="price-proof-wait">Loading…</p>}><PriceProof service={tab} /></Suspense>}</div>
    {/* Every panel is in the HTML, so search engines and AI can read all four. */}
    {priceTabs.map(([key, label]) => {
      const plans = SERVICE_PRICING[key].filter(plan => plan[4] !== 'addon');
      const addons = SERVICE_PRICING[key].filter(plan => plan[4] === 'addon');
      return <div key={key} role="tabpanel" id={`prices-${key}`} aria-labelledby={`tab-${key}`} hidden={tab !== key}>
        <h2 className="sr-only">{label} prices</h2>
        <div className={`plans plans--${plans.length}`}>
          {plans.map(([name, who, price, items, tag]) => <article className={`plan${tag ? ' is-recommended' : ''}`} key={name}>
            <h3>{name}{tag && <small>Recommended</small>}</h3>
            <Price price={price} />
            <p className="plan-who">{who}</p>
            <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
            <button className={`btn${tag ? ' plan-dark' : ' ghost'}`} type="button" onClick={() => onQuote(name, key)}>Get my exact quote<span className="sr-only"> for {name}</span></button>
          </article>)}
        </div>
        {addons.length > 0 && <div className="addons">
          <h3>Add-ons</h3>
          {addons.map(([name, who, price]) => <div className="addon" key={name}>
            <div><strong>{name}</strong><p>{who}</p></div>
            <Price price={price} />
            <button className="btn ghost sm" type="button" onClick={() => onQuote(name, key)}>Get my exact quote<span className="sr-only"> for {name}</span></button>
          </div>)}
        </div>}
      </div>;
    })}
  </div>;
}
