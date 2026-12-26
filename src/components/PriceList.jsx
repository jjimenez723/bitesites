import React, { useEffect, useRef } from 'react';
import { SERVICE_PRICING } from '../../functions/service-pricing.js';
import { trackEvent } from '../lib/analytics';

export const priceTabs = [['web', 'Websites'], ['receptionist', 'AI Receptionist'], ['growth', 'Local Growth'], ['social', 'Social']];

// "From $1,500 setup + $300/mo" reads as a small "From", a big number, then the rest.
function Price({ price }) {
  const [, amount, rest] = price.match(/^From (\$[\d,]+)(.*)$/) || [];
  if (!amount) return <p className="plan-price"><strong>{price}</strong></p>;
  return <p className="plan-price"><span>From </span><strong>{amount}</strong><span>{rest}</span></p>;
}

export default function PriceList({ tab, setTab, onQuote }) {
  const tabRefs = useRef({});
  useEffect(() => { trackEvent('pricing_view', { service: tab, step: 'packages_visible' }); }, [tab]);

  const move = event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const at = priceTabs.findIndex(([key]) => key === tab);
    const next = priceTabs[(at + step + priceTabs.length) % priceTabs.length][0];
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  return <div className="price-list">
    <div className="price-tabs" role="tablist" aria-label="Services" onKeyDown={move}>
      {priceTabs.map(([key, label]) => <button key={key} type="button" role="tab" id={`tab-${key}`} aria-controls={`prices-${key}`} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} ref={node => { tabRefs.current[key] = node; }} onClick={() => setTab(key)}>{label}</button>)}
    </div>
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
