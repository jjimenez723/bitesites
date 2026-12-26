import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SERVICE_PRICING, priceOf } from '../../functions/service-pricing.js';
import { submitLead } from '../lib/leads';
import { trackEvent } from '../lib/analytics';
import { priceTabs } from './PriceList';
import '../project-intake.css';

const LABEL = 'Get my exact quote';
const NOT_SURE = 'Not sure yet';
// The lead record knows three services; anything else is kept as readable text.
const leadService = { web: 'web_development', receptionist: 'ai_automation', growth: 'Local Growth', social: 'social_media_management' };
const tabOf = plan => priceTabs.find(([key]) => SERVICE_PRICING[key].some(([name]) => name === plan))?.[0];

export default function QuoteForm({ plan, setPlan, headingRef }) {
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
        services: [leadService[tabOf(plan)] || NOT_SURE],
        businessSize: 'Not asked (quote form)',
        projectDetails: `Quote request: ${plan}${price ? ` (listed ${price})` : ''}\n\n${values.details.trim() || 'No extra details given.'}`,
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
      <label className="project-field"><span>Package</span>
        <select value={plan} onChange={event => setPlan(event.target.value)}>
          <option>{NOT_SURE}</option>
          {priceTabs.map(([key, label]) => <optgroup label={label} key={key}>{SERVICE_PRICING[key].map(([name]) => <option key={name}>{name}</option>)}</optgroup>)}
        </select>
      </label>
      {input('businessName', 'Business name', { required: true, autoComplete: 'organization' })}
      <label className="project-field quote-wide"><span>What do you need? <small>Optional</small></span><textarea name="details" rows={4} maxLength={4000} value={values.details} onChange={update} placeholder="A new site with online booking, someone to answer calls after 5…" /></label>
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
