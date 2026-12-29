import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { startAnalytics, trackEvent } from '../lib/analytics';
import { warmBooking } from '../lib/warm-booking';
import { BitChat } from '../components/BitChat';
import { socialProfiles } from '../content/social';
import { socialIcons } from '../content/social-icons';
import Logo from './Logo';
import { startBites } from './bites';
import { startLogo } from './logo-morph';
import { startMenu } from './menu';
import './site.css';
import './foot.css';
import './menu.css';
import '../bit.css';
import '../agent-duo.css';
import '../conversation-rating.css';
import '../voice-receptionist.css';

export const AUDIT_LABEL = 'Get my free revenue audit';
const links = [['Services', '/services'], ['Pricing', '/pricing'], ['Byte & Bit', '/agents'], ['FAQ', '/faq'], ['Book a call', '/book']];

function Chat() {
  const [open, setOpen] = useState(false);
  const origin = useRef(null);
  const navigate = useNavigate();
  return <>
    {open && <BitChat origin={origin.current} initialAnswer={null} onNavigate={navigate} onClose={() => setOpen(false)} />}
    {!open && <button className="site-chat btn sm" type="button" onClick={event => { const box = event.currentTarget.getBoundingClientRect(); origin.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 }; trackEvent('chat_open', { label: 'Bit launcher' }); setOpen(true); }}>Chat with Bit</button>}
  </>;
}

function FootLinks({ social, legal, email = false }) {
  return <>
    <nav className={social} aria-label="BiteSites on social media">{socialProfiles.map(({ key, label, url }) => <a className="soc" key={key} href={url} target="_blank" rel="me noopener"><svg className="soc-i" viewBox="0 0 24 24" aria-hidden="true"><path d={socialIcons[key]} /></svg>{label}</a>)}</nav>
    <div className={legal}>
      <span><span className="foot-line">© 2026 BiteSites · <Link to="/new-york-new-jersey">Based in New Jersey</Link>, serving businesses nationwide</span><a href="tel:+12018093049">(201) 809-3049</a>{email && <a href="mailto:jensy@bitesites.org">jensy@bitesites.org</a>}</span>
      <span><a href="/#work">Work</a><a href="/#team">Team</a><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></span>
    </div>
  </>;
}

export default function Layout({ children, close = true, chat = true }) {
  const { pathname } = useLocation();
  const main = useRef(null);
  const brand = useRef(null);
  const nav = useRef(null);
  const navigate = useNavigate();
  useEffect(() => startAnalytics(), []);
  useEffect(() => warmBooking(), []);
  useEffect(() => startBites(main.current), []);
  useEffect(() => startLogo({ brand: brand.current }), []);
  useEffect(() => startMenu({ nav: nav.current, go: navigate }), []);
  return <div className="site">
    <header className="site-nav" ref={nav}>
      <button className="menu-open" type="button" aria-label="Open menu" aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 4H23V7H1ZM1 10.5H23V13.5H1ZM1 17H23V20H1Z"/></svg></button>
      <nav aria-label="Main">{links.map(([label, to]) => <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>{label}</Link>)}</nav>
      <a className="site-brand" ref={brand} href="/" aria-label="BiteSites home"><Logo /></a>
      <Link className="btn sm site-cta" to="/audit"><span>{AUDIT_LABEL}</span></Link>
    </header>
    <main className="site-main" ref={main}>{children}</main>
    {close ? <footer className="foot-scene">
      <div className="foot-panel">
        <div className="foot-mark" aria-hidden="true" />
        <div className="foot-body">
          <p className="cap">Is something biting at your business?</p>
          <h2>Now it’s time to <i>bite back.</i></h2>
          <Link className="btn" to="/audit">{AUDIT_LABEL} <span aria-hidden="true">→</span></Link>
          <FootLinks social="foot-links" legal="foot-legal" email />
        </div>
      </div>
    </footer> : <footer className="site-close"><div className="wrap"><FootLinks social="site-social" legal="site-foot" /></div></footer>}
    {chat && <Chat />}
  </div>;
}
