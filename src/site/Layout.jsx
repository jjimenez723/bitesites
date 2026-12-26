import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { startAnalytics, trackEvent } from '../lib/analytics';
import { BitChat } from '../components/BitChat';
import { socialProfiles } from '../content/social';
import Logo from './Logo';
import { startBites } from './bites';
import './site.css';
import '../bit.css';
import '../agent-duo.css';
import '../conversation-rating.css';
import '../voice-receptionist.css';

export const AUDIT_LABEL = 'Get my free revenue audit';
const links = [['Services', '/services'], ['Pricing', '/pricing'], ['Byte & Bit', '/agents'], ['FAQ', '/faq'], ['Book a call', '/book']];

function Chat() {
  const [open, setOpen] = useState(false);
  const origin = useRef(null);
  return <>
    {open && <BitChat origin={origin.current} initialAnswer={null} onClose={() => setOpen(false)} />}
    {!open && <button className="site-chat btn sm" type="button" onClick={event => { const box = event.currentTarget.getBoundingClientRect(); origin.current = { x: box.left + box.width / 2, y: box.top + box.height / 2 }; trackEvent('chat_open', { label: 'Bit launcher' }); setOpen(true); }}>Chat with Bit</button>}
  </>;
}

export default function Layout({ children, close = true, chat = true }) {
  const { pathname } = useLocation();
  const main = useRef(null);
  useEffect(() => startAnalytics(), []);
  useEffect(() => startBites(main.current), []);
  return <div className="site">
    <header className="site-nav">
      <nav aria-label="Main">{links.map(([label, to]) => <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>{label}</Link>)}</nav>
      <a className="site-brand" href="/" aria-label="BiteSites home"><Logo /></a>
      <Link className="btn sm site-cta" to="/audit"><span>{AUDIT_LABEL}</span></Link>
    </header>
    <main className="site-main" ref={main}>{children}</main>
    <footer className="site-close">
      <div className="wrap">
        {close && <>
          <p className="cap">Is something biting at your business?</p>
          <h2>Now it’s time to <i>bite back.</i></h2>
          <Link className="btn" to="/audit">{AUDIT_LABEL} <span aria-hidden="true">→</span></Link>
          <p style={{ marginTop: 18 }}><a className="tl" href="mailto:jensy@bitesites.org">jensy@bitesites.org</a></p>
        </>}
        <nav className="site-social" aria-label="BiteSites on social media">{socialProfiles.map(({ key, label, url }) => <a className="tl" key={key} href={url} target="_blank" rel="me noopener">{label}</a>)}</nav>
        <div className="site-foot">
          <span><span className="foot-line">© 2026 BiteSites · <Link to="/new-york-new-jersey">Based in New Jersey</Link>, serving businesses nationwide</span><a href="tel:+12018093049">(201) 809-3049</a></span>
          <span><a href="/#work">Work</a><a href="/#team">Team</a><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></span>
        </div>
      </div>
    </footer>
    {chat && <Chat />}
  </div>;
}
