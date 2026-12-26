import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SERVICE_PRICING, priceOf } from '../../functions/service-pricing.js';
import { submitLead } from '../lib/leads';
import { trackEvent } from '../lib/analytics';
import { priceTabs } from './PriceList';
import { quotePresets } from '../content/quote-presets';
import '../project-intake.css';

const LABEL = 'Get my exact quote';
const NOT_SURE = 'Not sure yet';
// The lead record knows three services; anything else is kept as readable text.
const leadService = { web: 'web_development', receptionist: 'ai_automation', growth: 'Local Growth', social: 'social_media_management' };

export default function QuoteForm({ choice, setChoice, headingRef }) {
  const { service, plan } = choice;
  const serviceLabel = priceTabs.find(([key]) => key === service)?.[1];
  const navigate = useNavigate();
  const [values, setValues] = useState({ businessName: '', details: '', name: '', email: '', phone: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const started = useRef(false);
  const formRef = useRef(null);

  const update = event => {
    const { name, value } = event.target;
    if (!started.current) { started.current = true; trackEvent('form_start', { label: LABEL }); }
    setValues(current => ({ ...current, [name]: value }));
    setError('');
  };
  // A preset adds its line to the box, or takes it back out. The visitor can still edit the text.
  const togglePreset = line => setValues(current => {
    const lines = current.details.split('\n');
    const next = lines.includes(line) ? lines.filter(item => item !== line) : [...lines.filter((item, i) => item.trim() || i < lines.length - 1), line];
    return { ...current, details: next.join('\n') };
  });
  const fail = (message, field) => {
    setError(message);
    formRef.current?.querySelector(`[name="${field}"]`)?.focus();
    trackEvent('form_error', { label: LABEL, step: 'quote', reason: 'validation' });
  };

  async function submit(event) {
    event.preventDefault();
    if (sendingRef.current) return;
    if (!values.businessName.trim()) return fail('Add your business name so we know who the quote is for.', 'businessName');
    if (!values.name.trim()) return fail('Add your name.', 'name');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) return fail('Add an email address we can send the quote to.', 'email');
    sendingRef.current = true;
    setSending(true);
    setError('');
    const price = priceOf(plan);
    try {
      const leadId = await submitLead({
        ...values,
        services: [leadService[service] || NOT_SURE],
        businessSize: 'Not asked (quote form)',
        projectDetails: `Quote request: ${plan || (serviceLabel ? `${serviceLabel}, wants help picking a package` : NOT_SURE)}${price ? ` (listed ${price})` : ''}\n\n${values.details.trim() || 'No extra details given.'}`,
        preferredContactMethod: 'email'
      }, 'intake_form');
      trackEvent('lead_created', { label: LABEL, leadId, source: 'intake_form' });
      trackEvent('form_submit', { label: LABEL, leadId, source: 'intake_form' });
      navigate('/thank-you?source=quote');
    } catch (problem) {
      trackEvent('form_error', { label: LABEL, step: 'submit', reason: 'submission_failed' });
      setError(problem.message || 'That didn’t send. Your answers are still here, so please try again.');
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const input = (name, label, props = {}) => <label className="project-field"><span>{label}{!props.required && <small>Optional</small>}</span><input name={name} value={values[name]} onChange={update} maxLength={160} {...props} /></label>;

  return <form className="quote-form" id="quote" ref={formRef} onSubmit={submit} noValidate aria-busy={sending}>
    <div className="quote-intro">
      <h2 ref={headingRef} tabIndex={-1}>Get your <i>exact quote.</i></h2>
      <p>Tell us what you need and we’ll email you a price for your business. Asking doesn’t commit you to anything.</p>
    </div>
    <fieldset disabled={sending}>
      <legend className="sr-only">Quote details</legend>
      <div className="quote-wide quote-pick" role="group" aria-labelledby="quote-service"><p id="quote-service">What are you looking for?</p>
        <div className="pick-row">{[...priceTabs, ['', NOT_SURE]].map(([key, label]) => <button type="button" className="pick" key={label} aria-pressed={service === key} onClick={() => setChoice({ service: key, plan: '' })}>{label}</button>)}</div>
      </div>
      {service && <div className="quote-wide quote-pick" role="radiogroup" aria-labelledby="quote-plan"><p id="quote-plan">Package</p>
        <div className="plan-picks">{[...SERVICE_PRICING[service].map(([name, , price]) => [name, name, price]), ['', 'Help me pick', 'We’ll suggest one']].map(([value, name, price]) => <label key={name}><input type="radio" name="plan" value={value} checked={plan === value} onChange={() => setChoice({ service, plan: value })} /><span><strong>{name}</strong>{price}</span></label>)}</div>
      </div>}
      <div className="quote-wide quote-pick"><label className="project-field" htmlFor="quote-details"><span>What do you need? <small>Optional</small></span></label>
        <div className="pick-row pick-row--small" role="group" aria-label="Quick answers">{quotePresets[service].map(([label, line]) => <button type="button" className="pick" key={label} aria-pressed={values.details.split('\n').includes(line)} onClick={() => togglePreset(line)}>{label}</button>)}</div>
        <div className="project-field"><textarea id="quote-details" name="details" rows={4} maxLength={4000} value={values.details} onChange={update} placeholder="Tap what fits, or write it your way." /></div>
      </div>
      {input('businessName', 'Business name', { required: true, autoComplete: 'organization' })}
      {input('name', 'Your name', { required: true, autoComplete: 'name', maxLength: 120 })}
      {input('email', 'Email', { required: true, type: 'email', autoComplete: 'email', maxLength: 200 })}
      {input('phone', 'Phone', { type: 'tel', autoComplete: 'tel', maxLength: 40 })}
      <div className="quote-send">
        <button className="btn" type="submit">{sending ? 'Sending…' : 'Send my quote request'}</button>
        <a className="tl" href="/privacy">Privacy policy</a>
      </div>
      {error && <p className="quote-error" role="alert">{error}</p>}
    </fieldset>
  </form>;
}
