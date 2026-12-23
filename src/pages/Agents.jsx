import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { VoiceAIReceptionist, VoiceReceptionistPreview, ByteAvatar } from '../components/VoiceAIReceptionist';
import { BitChatPreview } from '../components/BitChatPreview';
import { BitChat } from '../components/BitChat';
import { BitMascot } from '../components/BitMascot';
import Layout from '../site/Layout';
import '../agent-duo.css';
import '../voice-receptionist.css';

export default function Agents() {
  const navigate = useNavigate();
  const [voice, setVoice] = useState(false);
  const [chat, setChat] = useState(null);
  const origin = useRef(null);
  const openChat = (event, answer = null) => {
    const box = event?.currentTarget?.getBoundingClientRect();
    origin.current = box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
    setChat({ answer });
  };
  return <Layout chat={false}>
    <div className="wrap site-head">
      <p className="bite-tag">Take a bite out of missed calls</p>
      <h1>Meet <em>Byte</em> and <em>Bit.</em></h1>
      <p className="lead">Byte handles voice. Bit handles chat. These are the AI receptionists we built for BiteSites: ask a service question, explore an idea, or book a conversation.</p>
    </div>
    <div className="wrap agents-grid">
      <article className="agent-panel yellow bitten">
        <div className="agent-head"><ByteAvatar /><span><strong>Byte</strong><small>Voice AI receptionist</small></span></div>
        <VoiceReceptionistPreview onOpen={() => setVoice(true)} />
        <p>Ask how an AI phone agent answers calls, qualifies leads, books appointments and follows up, then hear it happen live.</p>
        <button className="btn ghost" type="button" onClick={() => setVoice(true)}>Talk to Byte →</button>
      </article>
      <article className="agent-panel bitten">
        <div className="agent-head"><span className="agent-avatar-bit"><BitMascot /></span><span><strong>Bit</strong><small>AI chat receptionist</small></span></div>
        <BitChatPreview onOpen={openChat} />
        <p>Ask what we build, what drives the cost, or whether an agent like this would help your business. Bit can book your call in the chat.</p>
        <button className="btn" type="button" onClick={openChat}>Chat with Bit →</button>
      </article>
    </div>
    <section className="site-section"><div className="wrap cols">
      <div><h3>What can a voice AI receptionist do?</h3><p>Answer inbound calls, respond to common questions, qualify leads, book appointments and route callers.</p></div>
      <div><h3>What does an AI chat agent handle?</h3><p>Greet website visitors, answer service questions, capture contact details and route leads to your team.</p></div>
      <div><h3>Can they work with my calendar and CRM?</h3><p>Yes. We can connect a custom agent with business calendars, qualification rules and CRM follow-up.</p></div>
      <div><h3>Are the agents trained for my business?</h3><p>Yes. Each agent can be set up around your services, common questions, appointment process and human handoff rules.</p></div>
    </div></section>
    <VoiceAIReceptionist open={voice} onClose={() => setVoice(false)} onComplete={() => navigate('/thank-you?source=byte', { replace: true })} />
    {chat && <BitChat origin={origin.current} initialAnswer={chat.answer} onClose={() => setChat(null)} />}
  </Layout>;
}
