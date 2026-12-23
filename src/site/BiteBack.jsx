import React from 'react';
import { Link } from 'react-router-dom';

export const bites = [
  ['Calls you can’t get to?', 'Take a bite out of missed calls', 'AI that answers and hands off to your team.', '/services/ai-receptionists'],
  ['Ad money vanishing?', 'Take a bite out of ads', 'See which inquiries your spend actually brings in.', '/services/revenue-tracking'],
  ['Posting when you remember?', 'Take a bite out of social media', 'Show up consistently without it eating your week.', '/audit?service=social'],
  ['AI everywhere, no idea where to start?', 'Take a bite out of AI', 'A plain-English plan. No tech background needed.', '/services/ai-consulting'],
  ['Quotes going quiet?', 'Take a bite out of follow-up', 'Reminders and next steps that don’t rely on memory.', '/services/follow-up-automation'],
  ['Customers can’t find you?', 'Take a bite out of being invisible', 'A website and local search built to get the inquiry.', '/services/websites-local-seo']
];

export default function BiteBack() {
  return <section className="site-section">
    <div className="wrap">
      <div className="sh"><h2>Are these things biting at you? <i>Bite back.</i></h2><p className="lead">You don’t need to know tech or AI. Pick what’s bothering you and we’ll show you where to start.</p></div>
      <div className="bites">{bites.map(([pain, title, text, to]) => <Link className="bite-card bitten" key={title} to={to}>
        <small>{pain}</small>
        <div><strong>{title}</strong><span>{text}</span></div>
        <b>Bite back →</b>
      </Link>)}</div>
    </div>
  </section>;
}
