import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BitChat } from '../components/BitChat';
import { trackInteraction } from '../lib/analytics';
import { deskChatWith, startDemo } from '../site/demo/demo';
import Layout from '../site/Layout';
import '../site/demo/demo.css';

const loadByte = () => import('../components/ByteCall');
const Byte = lazy(() => loadByte().then(module => ({ default: module.ByteCall })));
const frontDesk = () => import('../lib/front-desk');
const centre = element => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };

export default function Agents() {
  const navigate = useNavigate();
  const [voice, setVoice] = useState(null);
  const [chat, setChat] = useState(null);
  const demo = useRef(null);
  useEffect(() => startDemo(demo.current, {
    onCall: ({ desk, from }) => setVoice({ desk, origin: centre(from) }),
    onTalk: ({ from }) => setVoice({ origin: centre(from) }),
    onChat: ({ from, text }) => setChat({ origin: centre(from), answer: text ? { label: text } : null }),
    onDeskChat: deskChatWith(frontDesk),
    onWarm: who => { if (who !== 'bit') { loadByte(); frontDesk().then(({ warmFrontDesk }) => warmFrontDesk()); } },
    onUse: trackInteraction
  }), []);
  return <Layout chat={false}>
    <div className="wrap site-head">
      <p className="bite-tag">Byte and Bit, our AI receptionists</p>
      <h1>Hear it answer <em>your phone.</em></h1>
      <p className="lead">Pick a business and call it. Byte plays the receptionist, you play the customer, and you see exactly what the owner gets.</p>
    </div>
    <div className="wrap agents-demo"><div className="ab" ref={demo} /></div>
    <section className="site-section"><div className="wrap cols">
      <div><h3>What can a voice AI receptionist do?</h3><p>Answer inbound calls, respond to common questions, qualify leads, book appointments and route callers.</p></div>
      <div><h3>What does an AI chat agent handle?</h3><p>Greet website visitors, answer service questions, capture contact details and route leads to your team.</p></div>
      <div><h3>Can they work with my calendar and CRM?</h3><p>Yes. We can connect a custom agent with business calendars, qualification rules and CRM follow-up.</p></div>
      <div><h3>Are the agents trained for my business?</h3><p>Yes. Each agent can be set up around your services, common questions, appointment process and human handoff rules.</p></div>
      <div className="site-actions"><Link className="btn" to="/book">Get one for my business →</Link></div>
    </div></section>
    {voice && <Suspense fallback={null}><Byte desk={voice.desk} origin={voice.origin} onClose={() => setVoice(null)} onBook={() => navigate('/book')} onComplete={() => navigate('/thank-you?source=byte', { replace: true })} /></Suspense>}
    {chat && <BitChat origin={chat.origin} initialAnswer={chat.answer} onNavigate={navigate} onClose={() => setChat(null)} />}
  </Layout>;
}
