import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import logoMark from '../site/mark.webp';
import Book from './Book';
import '../site/site.css';
import '../thank-you.css';

// Where the audit form, Bit and Byte send people when they finish. The calendar is right here, because someone who
// just asked for help is the likeliest person on the site to book. Byte books inside the call, so after Byte it is
// only a link.
const confirmations = {
  byte: {
    eyebrow: 'Conversation complete',
    title: 'Thanks for talking with Byte.',
    message: 'If you booked a time, the details are in your email. If you didn’t, you can still pick one.'
  },
  bit: {
    eyebrow: 'Message received',
    title: 'Thanks for chatting with Bit.',
    message: 'Your notes made it to our team. Want to talk it through? Pick a time below.',
    calendar: true
  },
  form: {
    eyebrow: 'Audit request received',
    title: 'We’ve got it. Now pick a time.',
    message: 'We’ll review what you sent either way. Book a free call and we’ll walk you through what we found.',
    calendar: true
  },
  quote: {
    eyebrow: 'Quote request received',
    title: 'We’ve got it. Your quote is next.',
    message: 'We’ll email you a price for your business. Want to talk it through first? Pick a time below.',
    calendar: true
  },
  default: {
    eyebrow: 'Thank you',
    title: 'We’re glad you reached out.',
    message: 'Your message is with the BiteSites team. Want to talk it through? Pick a time below.',
    calendar: true
  }
};

export default function ThankYou() {
  const [searchParams] = useSearchParams();
  const confirmation = confirmations[searchParams.get('source')?.toLowerCase()] || confirmations.default;

  useEffect(() => {
    document.title = 'Thank You | BiteSites';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="site thank-you-page">
      <Link className="thank-you-brand" to="/" aria-label="BiteSites home">
        <img src={logoMark} alt="" width="500" height="500" />
        <span>BiteSites</span>
      </Link>

      <section className="thank-you-card" aria-labelledby="thank-you-title">
        <p className="thank-you-eyebrow"><span aria-hidden="true">✓</span> {confirmation.eyebrow}</p>
        <h1 id="thank-you-title">{confirmation.title}</h1>
        <p className="thank-you-message">{confirmation.message}</p>
        {!confirmation.calendar && <Link className="thank-you-home-button" to="/book">Pick a time <b aria-hidden="true">→</b></Link>}
      </section>

      {confirmation.calendar && <div className="thank-you-calendar"><Book /></div>}

      <p className="thank-you-footnote"><Link to="/">Back to the homepage</Link></p>
    </div>
  );
}
