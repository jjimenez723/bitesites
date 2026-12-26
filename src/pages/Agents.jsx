import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BitChat } from '../components/BitChat';
import { trackInteraction } from '../lib/analytics';
import { startDemo } from '../site/demo/demo';
import Layout from '../site/Layout';
import '../site/demo/demo.css';

const loadByte = () => import('../components/VoiceAIReceptionist');
const Byte = lazy(() => loadByte().then(module => ({ default: module.VoiceAIReceptionist })));
const centre = element => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };

export default function Agents() {
  const navigate = useNavigate();
  const [voice, setVoice] = useState(null);
  const [chat, setChat] = useState(null);
  const demo = useRef(null);
  useEffect(() => startDemo(demo.current, {
    onTalk: ({ scene, from }) => setVoice({ scene, origin: centre(from) }),
    onChat: ({ scene, from, text }) => setChat({ scene, origin: centre(from), answer: text ? { label: text } : null }),
    onWarm: who => { if (who === 'byte') { loadByte(); import('../lib/byte-voice').then(({ loadVoiceAgent }) => loadVoiceAgent()); } },
    onUse: trackInteraction
  }), []);
  return <Layout chat={false}>
    <div className="wrap site-head">
      <p className="bite-tag">Byte and Bit, our AI receptionists</p>
      <h1>Hear it answer <em>your phone.</em></h1>
      <p className="lead">Pick your kind of business. Byte takes the call, Bit takes the chat, and you see what lands on your phone. Then talk to them yourself.</p>
    </div>
    <div className="wrap agents-demo"><div className="ab" ref={demo} /></div>
    <section className="site-section"><div className="wrap cols">
      <div><h3>What can a voice AI receptionist do?</h3><p>Answer inbound calls, respond to common questions, qualify leads, book appointments and route callers.</p></div>
      <div><h3>What does an AI chat agent handle?</h3><p>Greet website visitors, answer service questions, capture contact details and route leads to your team.</p></div>
      <div><h3>Can they work with my calendar and CRM?</h3><p>Yes. We can connect a custom agent with business calendars, qualification rules and CRM follow-up.</p></div>
      <div><h3>Are the agents trained for my business?</h3><p>Yes. Each agent can be set up around your services, common questions, appointment process and human handoff rules.</p></div>
      <div className="site-actions"><Link className="btn" to="/book">Get one for my business →</Link></div>
    </div></section>
    {voice && <Suspense fallback={null}><Byte open autoStart scene={voice.scene} origin={voice.origin} onClose={() => setVoice(null)} onBook={() => navigate('/book')} onComplete={() => navigate('/thank-you?source=byte', { replace: true })} /></Suspense>}
    {chat && <BitChat scene={chat.scene} origin={chat.origin} initialAnswer={chat.answer} onNavigate={navigate} onClose={() => setChat(null)} />}
  </Layout>;
}
