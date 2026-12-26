// Calling, or chatting with, a pretend business: Byte or Bit plays its front desk
// and the visitor plays a customer (functions/front-desk.js).
//
// Nothing here talks to /api/byte-tools. The only things these agents can do are
// put a note on this screen and hang up.

import { byteHandoff, cleanName } from '../../functions/byte-openings.js';
import { deliveryCoach } from './byte-delivery';
import { spokenText } from './byte-voice';
import { readyTyping, stopTyping, typing, typingUnderVoice } from './byte-typing';

const PREVIEW = { voice: import.meta.env.VITE_BYTE_PREVIEW_DESK || '', chat: import.meta.env.VITE_BYTE_PREVIEW_DESK_CHAT || '' };
const WRAP_UP_MS = 100_000;
const LONGEST_MS = 135_000;
const MAX_CHAT_MESSAGES = 14;

const client = () => import('@elevenlabs/client');
export const warmFrontDesk = () => client().catch(() => {});

/** The live site asks the server for a one-use link. A preview build has its own open test agents. */
async function door(channel) {
  if (PREVIEW[channel]) return { agentId: PREVIEW[channel] };
  const response = await fetch('/api/byte-session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: channel === 'voice' ? 'front_desk' : 'front_desk_chat', path: window.location.pathname }) });
  const { signedUrl } = await response.json().catch(() => ({}));
  if (!response.ok || !signedUrl) throw new Error(response.status === 429 ? 'Byte is on a few calls at once right now. Give it a minute and try again.' : 'The demo could not start. Please try again in a moment.');
  return { signedUrl };
}

const variables = desk => ({
  desk: desk.id,
  business: desk.business,
  trade: desk.trade,
  today: new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }),
  opening: `Thanks for calling ${desk.business}! This is Byte, the AI ${desk.id === 'restaurant' ? 'host' : 'receptionist'}. ${desk.hello || 'How can I help?'}`
});

const noteFrom = args => {
  const field = (value, size) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, size);
  const who = field(args.who, 40);
  return { kind: field(args.kind, 30) || 'New message', what: [who, field(args.what, 70)].filter(Boolean).join(', '), when: field(args.when, 50) || (/question|message/i.test(args.kind) ? 'Needs a reply' : 'Time to be confirmed'), who, language: field(args.language, 2).toLowerCase() || 'en' };
};

/** A phone ringing somewhere else: the North American ringback tone, quietly. */
function ringing() {
  let audio;
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { return () => {}; }
  const gain = audio.createGain();
  gain.gain.value = 0;
  gain.connect(audio.destination);
  const tones = [440, 480].map(pitch => { const tone = audio.createOscillator(); tone.frequency.value = pitch; tone.connect(gain); tone.start(); return tone; });
  const now = audio.currentTime;
  for (let ring = 0; ring < 4; ring += 1) {
    gain.gain.setTargetAtTime(0.035, now + 0.1 + ring * 3.2, 0.02);
    gain.gain.setTargetAtTime(0, now + 1.5 + ring * 3.2, 0.03);
  }
  return () => {
    try { gain.gain.cancelScheduledValues(0); gain.gain.setTargetAtTime(0, audio.currentTime, 0.03); tones.forEach(tone => tone.stop(audio.currentTime + 0.2)); setTimeout(() => audio.close().catch(() => {}), 400); } catch { /* already stopped */ }
  };
}

/**
 * Call the desk. `on` gets state ('connecting' | 'listening' | 'speaking' |
 * 'ended'), line({ role, text }), note(note), and ended({ spoke, note }) once.
 */
export function callFrontDesk(desk, on) {
  let conversation = null;
  let over = false;
  let spoke = false;
  let note = null;
  let mode = 'listening';
  let leaving = false;
  let saidBye = false;
  let lastToSpeak = '';
  const timers = [];
  const coach = deliveryCoach();
  readyTyping();
  const stopRinging = ringing();

  const end = () => {
    if (over) return;
    over = true;
    timers.forEach(clearTimeout);
    stopRinging();
    stopTyping();
    conversation?.endSession().catch(() => {});
    on.state('ended');
    on.ended({ spoke: spoke || Boolean(note), note });
  };
  const tell = text => { if (!over) conversation?.sendContextualUpdate(text); };

  const tools = {
    take_down: args => {
      const done = typing();
      note = noteFrom(args || {});
      on.note(note);
      timers.push(setTimeout(done, 700));
      return JSON.stringify({ ok: true, note: 'Written down. Stay in role and confirm it to them in one short sentence.' });
    },
    finish_call: () => {
      leaving = true;
      saidBye = mode === 'speaking';
      timers.push(setTimeout(() => { if (mode !== 'speaking') end(); else timers.push(setTimeout(end, 9000)); }, lastToSpeak === 'user' ? 5000 : 2500));
      // One goodbye. If she has already answered them, that was it.
      return JSON.stringify({ ok: true, note: lastToSpeak === 'user' ? 'They have not heard a goodbye yet. Say one short one now, then stop.' : 'You have said goodbye. Say nothing more.' });
    }
  };

  const started = (async () => {
    on.state('connecting');
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphone.getTracks().forEach(track => track.stop());
      const [entry, { Conversation }] = await Promise.all([door('voice'), client()]);
      if (over) return;
      conversation = await Conversation.startSession({
        ...entry,
        connectionType: 'websocket',
        dynamicVariables: variables(desk),
        clientTools: tools,
        onMessage: ({ role, message }) => {
          const text = role === 'user' ? String(message || '').trim() : spokenText(message);
          if (!text) return;
          lastToSpeak = role;
          if (role === 'user') spoke = true;
          else if (!leaving) { const advice = coach(String(message || '')); if (advice) tell(advice); }
          on.line({ role: role === 'user' ? 'visitor' : 'byte', text });
        },
        onModeChange: ({ mode: next }) => {
          mode = next === 'speaking' ? 'speaking' : 'listening';
          stopRinging();
          typingUnderVoice(mode === 'speaking');
          if (over) return;
          if (leaving && mode === 'speaking') saidBye = true;
          if (leaving && mode === 'listening' && saidBye) { end(); return; }
          on.state(mode);
        },
        onDisconnect: end,
        onError: end
      });
      if (over) { conversation.endSession().catch(() => {}); return; }
      stopRinging();
      on.state(mode);
      timers.push(setTimeout(() => tell('Delivery: time to wrap up. If you have not called take_down yet, do it now with what you have. Then confirm and say goodbye.'), WRAP_UP_MS));
      timers.push(setTimeout(end, LONGEST_MS));
    } catch (error) {
      if (over) return;
      over = true;
      stopRinging();
      on.failed(/denied|permission|notallowed/i.test(`${error?.name} ${error?.message}`) ? 'Byte needs your microphone. Allow it in your browser, then try again.' : error?.message || 'The call did not connect. Please try again.');
    }
  })();

  return {
    started,
    hangUp: end,
    say(text) {
      if (over || !conversation) return false;
      spoke = true;
      lastToSpeak = 'user';
      conversation.sendUserMessage(text);
      on.line({ role: 'visitor', text });
      return true;
    }
  };
}

/** Chat with the desk inside the demo card. Connects on the first message. */
export function chatFrontDesk(desk, { onReply, onNote, onFailed }) {
  let conversation = null;
  let closed = false;
  let sent = 0;
  let last = '';
  const connect = async () => {
    const [entry, { Conversation }] = await Promise.all([door('chat'), client()]);
    conversation = await Conversation.startSession({
      ...entry,
      textOnly: true,
      dynamicVariables: variables(desk),
      clientTools: { take_down: args => { onNote(noteFrom(args || {})); return JSON.stringify({ ok: true, note: 'Written down. Stay in role and confirm it to them in one short sentence.' }); } },
      onMessage: ({ role, message }) => {
        const text = spokenText(message);
        if (closed || role === 'user' || !text || text === last) return;
        last = text;
        onReply(text);
      },
      onDisconnect: () => { conversation = null; }
    });
    if (closed) conversation.endSession().catch(() => {});
  };
  return {
    async send(text) {
      sent += 1;
      if (sent > MAX_CHAT_MESSAGES) { onReply('That’s as far as this demo goes. Want one that knows your business? Book a call and we’ll set it up.'); return; }
      try {
        if (!conversation) await connect();
        conversation.sendUserMessage(text);
      } catch (error) { console.warn('[front desk] chat failed', error); if (!closed) onFailed(); }
    },
    close() { closed = true; conversation?.endSession().catch(() => {}); }
  };
}

/** What Byte is told, and says first, when she steps out of the role. */
export function handoffFrom(desk, note, lines) {
  const named = desk.id === 'own';
  const said = lines.slice(-14).map(({ role, text }) => `${role === 'visitor' ? 'Customer' : 'You'}: ${text}`).join(' / ').slice(0, 1800);
  return {
    opening: byteHandoff(named ? desk.business : 'tu negocio', note?.language),
    context: [
      `They have just tried you as a receptionist. You played the front desk of ${named ? `their own business, "${desk.business}"${desk.trade ? ` (${desk.trade})` : ''}` : `a made-up ${desk.trade}`}, and they played a customer. That is over: you are BiteSites' own Byte again, and nothing from it was real.`,
      named ? 'You know their business now. Use it.' : 'They have not said what business they are in, so find out.',
      note ? `Their screen shows the note the owner would have got: ${note.kind}, ${note.what}, ${note.when}. Point to it once if it helps.` : '',
      note?.language && note.language !== 'en' ? `They were speaking "${note.language}". Carry on in that language.` : '',
      `The pretend call, for reference only: ${said}`
    ].filter(Boolean).join(' ')
  };
}

export { cleanName };
