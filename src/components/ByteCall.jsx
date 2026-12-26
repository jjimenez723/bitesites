// A role-play call, then Byte as herself.
//
// First she is the receptionist at whatever business the visitor picked and they
// are its customer, with both roles on screen the whole time. When that call
// ends they see what the owner would have received, and she comes back out of
// character in the ordinary call panel (VoiceAIReceptionist), knowing how it went.

import { useEffect, useRef, useState } from 'react';
import { callFrontDesk, handoffFrom } from '../lib/front-desk';
import { trackEvent } from '../lib/analytics';
import { ByteAvatar, CloseIcon, VoiceAIReceptionist, VoiceWaveform, formatTime } from './VoiceAIReceptionist';
import { inByteTour } from '../lib/byte-tour';

const STATUS = { connecting: 'Ringing', listening: 'Your turn, just talk', speaking: 'Byte is talking', ended: 'Hung up' };

export function OwnerNote({ note }) {
  return <div className="desk-note" aria-live="polite">
    <p>What the owner gets</p>
    <div><span className="desk-note-app" aria-hidden="true">&lt;&gt;</span><span><small>{note.kind}<i>now</i></small><strong>{note.what}</strong><span>{note.when}</span></span></div>
  </div>;
}

function DeskCall({ desk, origin, onDone, onClose }) {
  const [state, setState] = useState('connecting');
  const [lines, setLines] = useState([]);
  const [note, setNote] = useState(null);
  const [error, setError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [asked, setAsked] = useState([]);
  const [attempt, setAttempt] = useState(0);
  const shell = useRef(null);
  const call = useRef(null);
  const all = useRef([]);
  const done = useRef(onDone);
  done.current = onDone;
  const connected = state === 'listening' || state === 'speaking';

  useEffect(() => {
    let current = true;
    all.current = [];
    setError('');
    setLines([]);
    setElapsed(0);
    // On a timer so a remount in development cannot place two calls.
    const timer = window.setTimeout(() => {
      trackEvent('call_state', { step: 'role_play_started', label: desk.id });
      call.current = callFrontDesk(desk, {
        state: next => { if (current) setState(next); },
        line: said => { if (!current) return; all.current.push(said); setLines(all.current.slice(-2)); },
        note: taken => { if (current) setNote(taken); },
        failed: message => { if (current) { setState('ended'); setError(message); } },
        ended: ({ spoke, note: taken }) => {
          if (!current) return;
          trackEvent('call_state', { step: 'role_play_ended', label: desk.id, outcome: taken ? 'note_taken' : spoke ? 'talked' : 'silent' });
          done.current({ spoke, note: taken, lines: all.current });
        }
      });
    }, 320);
    return () => { current = false; window.clearTimeout(timer); call.current?.hangUp(); };
  }, [desk, attempt]);

  useEffect(() => {
    if (!connected) return undefined;
    const timer = window.setInterval(() => setElapsed(seconds => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [connected]);

  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    document.body.classList.add('voice-agent-open');
    document.addEventListener('keydown', onKey);
    window.requestAnimationFrame(() => shell.current?.focus({ preventScroll: true }));
    return () => { document.body.classList.remove('voice-agent-open'); document.removeEventListener('keydown', onKey); };
  }, [onClose]);

  const say = text => { if (call.current?.say(text)) setAsked(current => [...current, text]); };
  const tryLines = desk.say.filter(text => !asked.includes(text));

  return <aside className={`voice-agent-shell desk-call is-${state}`} ref={shell} role="dialog" aria-modal="true" aria-labelledby="desk-call-title" tabIndex="-1"
    style={origin ? { '--from-x': `${origin.x}px`, '--from-y': `${origin.y}px` } : undefined}>
    <h2 id="desk-call-title" className="sr-only">Demo call. Byte plays {desk.byte.join(' ')}. You play {desk.you.join(' ')}.</h2>
    <button className="voice-agent-close" type="button" onClick={onClose} aria-label="Close the demo call"><CloseIcon /></button>
    <div className={`voice-agent-center is-${state}`}>
      <div className="desk-roles">
        <p><small>Byte plays</small><b>{desk.byte[0]}</b><span>{desk.byte[1]}</span></p>
        <i aria-hidden="true" />
        <p><small>You play</small><b>{desk.you[0]}</b><span>{desk.you[1]}</span></p>
      </div>
      <span className="voice-agent-portrait">
        <span className="voice-agent-halo" /><span className="voice-agent-halo" /><span className="voice-agent-halo" />
        <ByteAvatar state={state === 'speaking' ? 'speaking' : connected ? 'listening' : 'idle'} decorative={false} />
      </span>
      <VoiceWaveform intensity={state === 'speaking' ? 1 : state === 'listening' ? .45 : .2} />
      <p className="voice-agent-status" aria-live="polite">{error ? 'Call not connected' : STATUS[state]}{connected && <time dateTime={`PT${elapsed}S`}>{formatTime(elapsed)}</time>}</p>
      <div className="voice-agent-captions" aria-live="polite">
        {lines.map((said, index) => <p key={`${said.role}-${said.text}`} className={`${said.role}${index === lines.length - 1 ? ' latest' : ''}`}>{said.text}</p>)}
        {!lines.length && !error && <p className="latest">Calling {desk.business}…</p>}
        {error && <p className="voice-agent-error">{error}</p>}
      </div>
      {note
        ? <OwnerNote note={note} />
        : <div className="voice-agent-prompts" aria-label="Things to say as the customer">{connected && tryLines.slice(0, 3).map(text => <button type="button" key={text} onClick={() => say(text)}>{text}</button>)}</div>}
      <button className="voice-agent-call" type="button" aria-pressed={connected} onClick={() => (error ? setAttempt(count => count + 1) : call.current?.hangUp())}>
        <span className="voice-agent-mic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 14.500c-.6-1-.5-2.400.4-3.200 4.600-3.900 11.600-3.900 16.200 0 .9.800 1 2.200.4 3.200l-.9 1.400c-.3.500-.9.700-1.500.5l-2.600-.9c-.5-.2-.9-.7-.9-1.300v-1.700a9.500 9.500 0 0 0-5.200 0v1.700c0 .6-.4 1.100-.9 1.300l-2.600.9c-.6.200-1.200 0-1.500-.5z" /></svg></span>
        <strong>{error ? 'Try again' : 'Hang up'}</strong>
      </button>
      <p className="desk-fine">Just a demo. Nothing really gets booked.</p>
    </div>
  </aside>;
}

export function ByteCall({ desk = null, origin, onClose, onBook, onComplete }) {
  const [after, setAfter] = useState(null);
  // Inside a tour Byte is already talking to them.
  if (inByteTour()) return null;
  if (desk && !after) {
    return <DeskCall desk={desk} origin={origin} onClose={onClose}
      // Nobody spoke, so there is nothing to talk about: do not start a second call at them.
      onDone={({ spoke, note, lines }) => (spoke ? setAfter({ note, ...handoffFrom(desk, note, lines) }) : onClose())} />;
  }
  return <VoiceAIReceptionist open autoStart handoff={after} origin={origin} onClose={onClose} onBook={onBook} onComplete={onComplete} />;
}
