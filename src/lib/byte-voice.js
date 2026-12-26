// Native browser transport for Byte, the homepage voice agent.
//
// The server mints a single-use link to Byte's locked ElevenLabs agent, and the
// browser opens the voice session with it. Every tool the agent asks for is
// relayed to /api/byte-tools, where the server decides and acts. No API key, no
// persona text, and no tool authority ever exist in this bundle.
//
// The exported surface: load/start/end, an observed state machine ('idle' |
// 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended' |
// 'unavailable'), a transcript feed of { role: 'visitor' | 'byte', text }, and
// whether a page is open behind the call.
//
// Tools come in two kinds. The server's (TOOL_NAMES) are relayed. The page's
// own (PAGE_TOOLS in byte-tour.js) move the visitor's screen and never leave it.
// The booking tools are both: the server decides, and the calendar on screen
// follows what it said.

import { sessionId } from './analytics';
import { CALENDAR, PAGE_TOOLS, onTour, tourPath } from './byte-tour';
import { BYTE_HELLO } from '../../functions/byte-openings.js';
import { deliveryCoach } from './byte-delivery';
import { readyTyping, stopTyping, typing, typingUnderVoice } from './byte-typing';

// Keep in step with the tools Byte is granted in functions/byte-persona.js.
const TOOL_NAMES = [
  'lookup_knowledge', 'lookup_approved_pricing', 'check_availability', 'hold_slot', 'book_meeting',
  'save_contact_details', 'request_human_followup', 'record_interest_signal', 'request_rating', 'end_call'
];

// Set only in a preview build: a separate test agent that needs no signed link.
const PREVIEW_AGENT = import.meta.env.VITE_BYTE_PREVIEW_AGENT || '';

/** Tools you would hear a person type for. */
const TYPED_TOOLS = new Set(['lookup_knowledge', 'lookup_approved_pricing', 'check_availability', 'hold_slot', 'book_meeting', 'save_contact_details', 'request_human_followup', 'fill_booking_form']);
/** Tools that put a page behind the call. */
const OPENS_PAGE = new Set(['show_page', 'show_work']);
const MAX_PAGE_TOOLS = 80;

/** Her performance notes, [chuckles] and the like, are for the voice. Nobody should read them. */
export const spokenText = text => String(text || '').replace(/\[[^\]\n]{1,40}\]/g, ' ').replace(/\s+([,.!?…])/g, '$1').replace(/\s+/g, ' ').trim();

const LIVE_STATES = ['connecting', 'listening', 'thinking', 'speaking'];
export const isLiveState = state => LIVE_STATES.includes(state);

let state = 'idle';
const stateListeners = new Set();
const transcriptListeners = new Set();
const tourListeners = new Set();
let touring = false;
let booked = false;
let activeCall = null;
// Set when Byte calls request_rating. A form cannot go over a live call, so
// the request is held here until the widget tears the call screen down.
let ratingRequested = false;

function setState(next) {
  if (state === next) return;
  state = next;
  stateListeners.forEach(listener => { try { listener(state); } catch { /* listener error */ } });
}

export function readVoiceState() {
  return state;
}

export function observeVoiceState(listener) {
  stateListeners.add(listener);
  try { listener(state); } catch { /* listener error */ }
  return () => stateListeners.delete(listener);
}

/**
 * Did Byte ask for the rating on this call? Read synchronously as the call
 * closes — no listener, because nothing renders from it directly: it only
 * decides whether the widget reveals its post-call rating screen.
 */
export function voiceRatingRequested() {
  return ratingRequested;
}

function setTouring(next) {
  if (touring === next) return;
  touring = next;
  tourListeners.forEach(listener => { try { listener(touring); } catch { /* listener error */ } });
}

/** Is a page open behind the call? The panel shrinks to a corner while one is. */
export function observeTour(listener) {
  tourListeners.add(listener);
  listener(touring);
  return () => tourListeners.delete(listener);
}
export const closeTour = () => setTouring(false);

/** Where to leave the visitor when the call is over: the page they were on, unless they just booked. */
export const tourExit = () => (touring && !booked ? tourPath() : '');

export function observeVoiceTranscript(listener) {
  transcriptListeners.add(listener);
  return () => transcriptListeners.delete(listener);
}

const emitTranscript = line => {
  transcriptListeners.forEach(listener => { try { listener(line); } catch { /* listener error */ } });
};

const loadVoiceClient = () => import('@elevenlabs/client');

/** Fetch the voice code early, when a visitor shows intent, so the call opens faster. */
export function loadVoiceAgent() {
  return loadVoiceClient().catch(() => {});
}

async function postJson(url, body, { keepalive = false } = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive
  });
  let payload = {};
  try { payload = await response.json(); } catch { /* handled by status */ }
  return { ok: response.ok, status: response.status, payload };
}

/**
 * One flaky fetch must not read as "the booking system is down" mid-call, so
 * tool relays retry transient failures — a thrown fetch, a 5xx, or an empty
 * body — with a short backoff before the model is told anything went wrong.
 */
async function postJsonWithRetry(url, body, attempts = 3) {
  let last = null;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await postJson(url, body);
      const payload = response.payload && typeof response.payload === 'object' ? response.payload : {};
      if (Object.keys(payload).length && (response.ok || response.status < 500)) return response;
      last = response;
    } catch { last = null; }
    if (attempt < attempts - 1) {
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  return last;
}

/** Say something to Byte by tapping instead of talking. She answers out loud. Returns false when no call is live. */
export function sayToByte(text) {
  return activeCall?.say(text) ?? false;
}

/** Ends whichever call is active. Safe to call at any time, from any path. */
export function endVoiceCall() {
  const call = activeCall;
  if (!call) return;
  activeCall = null;
  call.stop('ended', 'client_ended');
}

export async function startVoiceCall({ callId = '', context = '', opening = '' } = {}) {
  if (activeCall) endVoiceCall();
  ratingRequested = false;
  booked = false;
  setTouring(false);
  readyTyping();
  if (!navigator?.mediaDevices?.getUserMedia) throw new Error('This browser cannot access a microphone.');

  setState('connecting');

  let conversation = null;
  let stopped = false;
  let sessionTimer = null;
  let goodbyeTimer = null;
  let finalized = false;
  let sessionInfo = null;
  // Set when a tool result says the call is over: Byte says goodbye, and the
  // call hangs up once that audio has finished.
  let windingDown = false;
  let spokeGoodbye = false;
  let spokeSinceBooking = true;
  const coach = deliveryCoach();
  let mode = 'listening';
  const startedMs = Date.now();
  // Tool relays in flight. While one is pending the visible state is
  // 'thinking', so a calendar lookup reads as work rather than dead air.
  let pendingTools = 0;

  const finalize = reason => {
    if (finalized || !sessionInfo) return;
    finalized = true;
    // keepalive so the record closes even when the page is being torn down.
    postJson('/api/byte-tools', {
      sessionId: sessionInfo.sessionId,
      sessionToken: sessionInfo.sessionToken,
      action: 'finalize',
      reason,
      durationSec: Math.round((Date.now() - startedMs) / 1000)
    }, { keepalive: true }).catch(() => {});
  };

  const call = {
    say(text) {
      if (stopped || !conversation) return false;
      conversation.sendUserMessage(text);
      emitTranscript({ role: 'visitor', text });
      return true;
    },
    /** Something the visitor did with a tap, said for them, so Byte answers it. */
    note(text) {
      if (!stopped) conversation?.sendUserMessage(`On screen: ${text}`);
    },
    stop(finalState = 'ended', reason = 'client_ended') {
      if (stopped) return;
      stopped = true;
      if (sessionTimer) clearTimeout(sessionTimer);
      if (goodbyeTimer) clearTimeout(goodbyeTimer);
      window.removeEventListener('pagehide', onPageHide);
      finalize(reason);
      stopTyping();
      onTour({ moved: null });
      CALENDAR.events(null);
      conversation?.endSession().catch(() => {});
      if (activeCall === call) activeCall = null;
      setState(finalState);
    }
  };

  const onPageHide = () => finalize('page_closed');
  window.addEventListener('pagehide', onPageHide);

  /** Forward one tool to the server with the session token, and hand back whatever it said. */
  const askServer = async (tool, args) => {
    try {
      const response = await postJsonWithRetry('/api/byte-tools', {
        sessionId: sessionInfo.sessionId,
        sessionToken: sessionInfo.sessionToken,
        action: 'tool',
        tool,
        args: args && typeof args === 'object' ? args : {}
      });
      if (response?.payload && typeof response.payload === 'object' && Object.keys(response.payload).length) return response.payload;
    } catch { /* reported below */ }
    return {
      ok: false, error: 'relay_failed',
      note: 'The request did not reach the server even after retries. Say the action did not go through — never claim it did — then continue the conversation and try again if the visitor wants.'
    };
  };

  const tell = note => { if (!stopped) conversation?.sendContextualUpdate(`On screen: ${note}`); };

  // ---------------------------------------------------- booking on screen
  //
  // The server's answer always decides. The calendar only shows it, so if the
  // page cannot open the booking still goes through by voice.
  const booking = { onScreen: true, timezone: '', minutes: 20, slotId: '', holdId: '' };
  const watching = () => booking.onScreen && touring && CALENDAR.isOpen();

  const confirmBooking = async args => {
    const shown = watching() ? CALENDAR.read() : null;
    const details = { ...args };
    // What the visitor can see is what gets booked, including anything they typed over.
    for (const key of ['name', 'email', 'company', 'notes']) if (shown?.[key]) details[key] = shown[key];
    const result = await askServer('book_meeting', details);
    if (!result.ok) return result;
    booked = true;
    spokeSinceBooking = false;
    booking.holdId = '';
    if (shown) CALENDAR.confirm({ ...result, durationMinutes: booking.minutes, email: details.email });
    return shown
      ? { ...result, booked_for: details.name, sent_to: details.email, note: 'Booked, and the confirmation is on their screen with the reference. Say the day and time once and that the email is on its way.' }
      : result;
  };

  const bookingTools = {
    async check_availability({ on_screen, ...args }) {
      booking.onScreen = on_screen !== false;
      const [result] = await Promise.all([askServer('check_availability', args), booking.onScreen ? PAGE_TOOLS.show_page({ page: 'booking' }).then(page => { if (page.ok) setTouring(true); }) : null]);
      if (!result.ok || !result.found) return result;
      booking.timezone = result.timezone || '';
      booking.minutes = result.durationMinutes || 20;
      if (booking.onScreen && touring && !await CALENDAR.offer(result.slots, booking.timezone)) booking.onScreen = false;
      return { ...result, on_screen: watching() };
    },
    async hold_slot(args) {
      // Asking twice for a slot she already holds would come back as taken, by herself.
      if (booking.holdId && booking.slotId === args.slotId) return { ok: true, holdId: booking.holdId, note: 'You already hold this time for them. Carry on.' };
      const result = await askServer('hold_slot', args);
      if (!result.ok) return result;
      Object.assign(booking, { slotId: args.slotId, holdId: result.holdId });
      if (watching()) await CALENDAR.choose(args.slotId);
      return watching()
        ? { ...result, on_screen: true, note: 'Held, and picked on their screen. Ask for their name and email now, then call fill_booking_form. Nothing is booked yet.' }
        : result;
    },
    async fill_booking_form(details) {
      if (!watching()) return { ok: true, on_screen: false, note: 'The form is not on screen. Read the email back once, and when they say it is right call book_meeting.' };
      const form = await CALENDAR.fill(details);
      return { ok: true, on_screen: true, form, note: 'They can see it. Ask if the spelling is right, and wait for a yes before book_meeting.' };
    },
    book_meeting: confirmBooking,
    async end_call(args) {
      // Hanging up on someone the second they book is the worst possible goodbye.
      if (booked && !spokeSinceBooking) return { ok: false, error: 'say_it_first', note: 'They have not heard that they are booked. Say the day, the time and that the email is on its way, then let them answer before you end the call.' };
      const result = await askServer('end_call', args);
      return result.ok ? { ...result, note: 'If they have not heard you say goodbye yet, say it now, out loud: one short, warm sentence, mentioning the quick rating if you asked for one. Then stop.' } : result;
    }
  };

  // What the visitor does to the calendar themselves.
  CALENDAR.events({
    holds: slotId => Boolean(booking.holdId) && booking.slotId === slotId,
    submit: async form => {
      const result = await confirmBooking({ ...form, holdId: booking.holdId });
      if (result.ok) call.note('I pressed Confirm on the screen and it says booked.');
      return result;
    },
    picked: ({ slotId, host, label }) => {
      booking.slotId = '';
      booking.holdId = '';
      call.note(slotId ? `I tapped ${label} on the calendar. (slotId ${slotId})` : `I tapped ${label} with ${host} on the calendar. I will finish this one on the form myself.`);
    },
    edited: form => tell(`the visitor changed the booking form. It now says ${JSON.stringify(form)}.`),
    booked: ({ label }) => { booked = true; call.note(`I booked ${label} myself on the screen.`); }
  });
  onTour({ moved: (path, title) => { if (touring) tell(`the visitor opened ${title || path} (${path}).`); } });

  let pageToolsUsed = 0;
  const pageTool = async (tool, args) => {
    pageToolsUsed += 1;
    if (pageToolsUsed > MAX_PAGE_TOOLS) return { ok: false, error: 'tool_budget_exhausted', note: 'No more page moves this call. Carry on by voice.' };
    if (tool === 'hide_page') { setTouring(false); return { ok: true }; }
    if (tool === 'read_screen' && !touring) return { ok: true, page_open: false, note: 'They only see the call.' };
    if (tool === 'point_at' && !touring) return { ok: false, error: 'no_page_open', note: 'No page is open. Use show_page first.' };
    const result = await PAGE_TOOLS[tool](args);
    if (result.ok && OPENS_PAGE.has(tool)) setTouring(true);
    return result;
  };

  /**
   * The agent asked for a tool. When the result ends the call, arm the wind-down
   * so Byte's goodbye finishes first.
   */
  const runTool = async (tool, input) => {
    const args = input && typeof input === 'object' ? input : {};
    const doneTyping = TYPED_TOOLS.has(tool) ? typing() : null;
    pendingTools += 1;
    if (!stopped && !windingDown && state !== 'speaking') setState('thinking');

    let result;
    try {
      result = await (bookingTools[tool] ? bookingTools[tool](args) : TOOL_NAMES.includes(tool) ? askServer(tool, args) : pageTool(tool, args));
    } catch (error) {
      console.warn('[byte] tool failed', tool, error);
      result = { ok: false, error: 'tool_failed', note: 'That did not work. Say so lightly and carry on by voice.' };
    }

    doneTyping?.();
    pendingTools = Math.max(0, pendingTools - 1);
    if (!stopped && !windingDown && state === 'thinking' && !pendingTools) setState(mode);
    if (result.showsRating === true) ratingRequested = true;
    if (result.endsCall === true && !windingDown) {
      windingDown = true;
      // She may already be saying it: goodbye first, then the tool, is the natural order.
      spokeGoodbye = mode === 'speaking';
      // If no goodbye comes, or it never finishes, hang up anyway rather than
      // leaving a dead session looking live.
      goodbyeTimer = setTimeout(() => {
        if (mode !== 'speaking') call.stop('ended', 'agent_ended');
        else goodbyeTimer = setTimeout(() => call.stop('ended', 'agent_ended'), 14000);
      }, 7000);
    }
    return JSON.stringify(result);
  };

  try {
    // Ask for the mic first, so a blocked mic doesn't use up a session.
    const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
    microphone.getTracks().forEach(track => track.stop());

    const [mint, { Conversation }] = await Promise.all([
      postJson('/api/byte-session', { callId, sid: sessionId(), path: window.location?.pathname || '/' }),
      loadVoiceClient()
    ]);
    if (!mint.ok || !mint.payload?.signedUrl) {
      throw new Error(mint.status === 429
        ? 'Byte is talking with a few people at once right now. Give it a minute and try again.'
        : 'The voice agent could not start. Please try again in a moment.');
    }
    sessionInfo = mint.payload;
    if (stopped) throw new Error('The call was stopped.');

    activeCall = call;
    conversation = await Conversation.startSession({
      ...(PREVIEW_AGENT ? { agentId: PREVIEW_AGENT } : { signedUrl: sessionInfo.signedUrl }),
      connectionType: 'websocket',
      dynamicVariables: { opening: opening || BYTE_HELLO },
      clientTools: Object.fromEntries([...TOOL_NAMES, ...Object.keys(PAGE_TOOLS), 'fill_booking_form', 'hide_page'].map(name => [name, args => runTool(name, args)])),
      onMessage: ({ role, message }) => {
        if (role !== 'user' && !windingDown) {
          const note = coach(String(message || ''), { careful: Boolean(booking.holdId) });
          if (note) conversation?.sendContextualUpdate(note);
        }
        const text = role === 'user' ? String(message || '').trim() : spokenText(message);
        if (text && !(role === 'user' && text.startsWith('On screen:'))) emitTranscript({ role: role === 'user' ? 'visitor' : 'byte', text });
      },
      onModeChange: ({ mode: next }) => {
        mode = next === 'speaking' ? 'speaking' : 'listening';
        typingUnderVoice(mode === 'speaking');
        if (stopped) return;
        if (mode === 'speaking') { spokeGoodbye = windingDown; spokeSinceBooking = true; }
        if (mode === 'listening' && windingDown && spokeGoodbye) {
          call.stop('ended', 'agent_ended');
          return;
        }
        setState(mode === 'listening' && pendingTools > 0 ? 'thinking' : mode);
      },
      onDisconnect: () => call.stop('ended', 'remote_ended'),
      onError: () => call.stop('ended', 'connection_lost')
    });
    if (stopped) {
      conversation.endSession().catch(() => {});
      throw new Error('The call was stopped.');
    }
    if (state === 'connecting') setState('listening');
    // What the visitor was looking at, as background. It carries no instructions and no authority.
    if (context) conversation.sendContextualUpdate(context);
    const language = String(navigator.language || '');
    if (language && !/^en/i.test(language)) tell(`their browser is set to ${language}. Greet them in English, and offer to switch if it seems easier for them.`);

    sessionTimer = setTimeout(
      () => call.stop('ended', 'time_limit'),
      Number(sessionInfo.maxSessionMs) || 10 * 60_000
    );

    return call;
  } catch (error) {
    call.stop('idle', 'start_failed');
    throw error;
  }
}
