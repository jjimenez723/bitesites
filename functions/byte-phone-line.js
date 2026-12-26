// BiteSites' main line: ring the owner first, then Byte.
//
// (201) 809-3049 points its voice webhook at `byteMainLine`. Every call:
//
//   0. the caller presses one key, so recordings never get further
//      (phone-line-gate.js); known callers skip this.
//   1. inside ring hours (9am–9pm New York, every day) the caller hears
//      ringing while every number in BYTE_MAIN_LINE_FORWARD is called at once
//      for RING_SECONDS, from the line's own number. Whoever answers hears
//      who is calling and "press 1 to take it"; the first to press 1 is
//      bridged to the caller and the other phones stop ringing. A carrier
//      voicemail cannot press 1, and because each phone is its own call
//      (not a simultaneous <Dial>, where the first pickup — often a
//      voicemail — cancels the rest) one phone's voicemail never stops the
//      other phone ringing.
//   2. if nobody pressed 1 — or it is outside ring hours — the call goes to
//      Byte, an ElevenLabs agent registered for this one call, with a
//      per-call session id so its webhook tools (`bytePhoneTools`) act on
//      the right caller. If ElevenLabs is unreachable the caller gets a
//      voicemail box instead of silence.
//   3. a caller nobody picked up gets one text back, at most once a day per
//      number, never to a suppressed number — and only once
//      MISSED_CALL_SMS=enabled, because US carriers filter business texts
//      from numbers without an approved A2P 10DLC registration.
//
//   4. when the call ends (the number's status callback, step=status), a
//      Byte call is marked for its transcript; `byteMainLineTranscripts`
//      pulls it from ElevenLabs a few minutes later and files the summary on
//      the caller's lead.
//
// Every route checks Twilio's signature. Config lives in the untracked
// functions/.env.<project> file: BYTE_MAIN_LINE_FORWARD (team cells, E.164, comma separated)
// and MISSED_CALL_SMS (enabled|disabled). See BYTE_MAIN_LINE.md.

import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { twilioFormSignature } from './hybrid-twilio-signature.js';
import { checkCaller, pickKey, rememberCaller, strikeCaller, UNWANTED_KINDS } from './phone-line-gate.js';
import { hashKey, normalizePhone } from './prospect-normalization.js';
import { isSuppressed, suppressNumber } from './inbound-compliance.js';
import { BYTE_CORE_KNOWLEDGE, PHONE_TOOL_NAMES } from './byte-persona.js';
import {
  bookMeeting, checkAvailability, holdSessionSlot, lookupApprovedPricing, lookupCoreKnowledge,
  recordInterestSignal, requestHumanFollowup, saveContactDetails, text, upsertLead, webCalendarClient
} from './web-agent-tools.js';
import { WEB_AGENT_IDS } from './web-agent-ids.js';
import { BYTE_PHONE_SESSION_VARIABLE } from './web-agents.js';

const TWILIO_ACCOUNT_SID = defineSecret('TWILIO_ACCOUNT_SID');
const TWILIO_AUTH_TOKEN = defineSecret('TWILIO_AUTH_TOKEN');
const ELEVENLABS_API_KEY = defineSecret('ELEVENLABS_API_KEY');
const GOOGLE_CALENDAR_CREDENTIALS = defineSecret('GOOGLE_CALENDAR_CREDENTIALS');
const BYTE_PHONE_TOOLS_SECRET = defineSecret('BYTE_PHONE_TOOLS_SECRET');
const BYTE_MAIN_LINE_FORWARD = defineString('BYTE_MAIN_LINE_FORWARD', { default: '' });
const MISSED_CALL_SMS = defineString('MISSED_CALL_SMS', { default: 'disabled' });
const PHONE_GATE = defineString('PHONE_GATE', { default: 'enabled' });

export const LINE_URL = 'https://us-central1-bitesites-org.cloudfunctions.net/byteMainLine';
export const RING_SECONDS = 20;
export const RING_HOURS = Object.freeze({ timeZone: 'America/New_York', start: 9, end: 21 });
export const SESSION_TTL_MS = 15 * 60_000;
const MAX_TOOL_CALLS = 40;
// The caller's own wait loop doubles as a watchdog: if no phone has taken the
// call this long after it started, it goes to Byte even if a leg's status
// callback never arrived.
export const WATCHDOG_MS = (RING_SECONDS + 22) * 1000;
const RINGBACK = (() => { try { return readFileSync(new URL('./assets/ringback.mp3', import.meta.url)); } catch { return null; } })();
const FINAL_STATUSES = new Set(['completed', 'busy', 'no-answer', 'failed', 'canceled']);
export const MISSED_CALL_TEXT = 'Hi, it’s BiteSites. Sorry we missed your call! Reply here and we’ll get right back to you, or book a time: https://bitesites.org/book. Reply STOP to opt out.';

/** Lead/session identity for phone callers, in web-agent-tools' shape. */
export const BYTE_PHONE_AGENT = Object.freeze({
  source: 'byte_voice',
  lifecycleKey: 'byte_inbound',
  fallbackName: 'Caller',
  channelKey: 'voice',
  refKey: 'callId',
  sessionRefField: 'callId',
  conversationCollection: 'phoneLineCalls',
  provider: 'elevenlabs_phone',
  providerRefPrefix: 'phone_',
  agentId: 'byte-phone',
  agentName: 'Byte',
  clientName: 'Bite Sites',
  logTag: '[byte-phone]',
  ratingNote: ''
});

const secretValue = secret => { try { return secret.value() || ''; } catch { return ''; } };

export const xml = value => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export const callIdFor = callSid => {
  const sid = String(callSid || '').replace(/[^A-Za-z0-9]/g, '');
  return sid ? `line_${sid}` : '';
};

const stepUrl = (step, callId) => `${LINE_URL}?step=${encodeURIComponent(step)}&call=${encodeURIComponent(callId)}`;

/** True between start and end o'clock, local to the line's time zone. */
export function withinRingHours(now = new Date(), hours = RING_HOURS) {
  const hour = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: hours.timeZone, hour: 'numeric', hourCycle: 'h23'
  }).format(now));
  return hour >= hours.start && hour < hours.end;
}

/** Team numbers to ring, E.164, de-duplicated; at most five. */
export function forwardNumbers(raw) {
  return [...new Set(String(raw || '').split(/[\s,;]+/).map(value => normalizePhone(value)).filter(Boolean))].slice(0, 5);
}

/** "9 7 3, 5 5 5, 1 2 3 4" — a US number the way a person reads it out. */
export function spokenNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  if (digits.length !== 10) return 'a blocked or unknown number';
  const spaced = part => part.split('').join(' ');
  return `${spaced(digits.slice(0, 3))}, ${spaced(digits.slice(3, 6))}, ${spaced(digits.slice(6))}`;
}

const say = line => `<Say voice="Polly.Joanna">${xml(line)}</Say>`;
const twiml = inner => `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`;

/** The caller waits, hearing ringback, in a conference only they are in yet. */
export function holdCallerTwiml(callId) {
  return twiml(`<Dial><Conference startConferenceOnEnter="false" endConferenceOnExit="true" beep="false" waitUrl="${xml(stepUrl('wait', callId))}" waitMethod="POST">${xml(callId)}</Conference></Dial>`);
}

/** The teammate who pressed 1 joins and the call starts. */
export function joinCallerTwiml(callId) {
  return twiml(`<Dial><Conference startConferenceOnEnter="true" endConferenceOnExit="true" beep="false">${xml(callId)}</Conference></Dial>`);
}

/** One ringback cycle; Twilio asks for the next one, which is the watchdog tick. */
export const waitTwiml = () => twiml(`<Play>${xml(`${LINE_URL}?step=ringback_audio`)}</Play>`);

export function screenTwiml(callId, from) {
  return twiml(`<Gather numDigits="1" timeout="8" action="${xml(stepUrl('screen_result', callId))}" method="POST">`
    + say(`BiteSites line. Call from ${spokenNumber(from)}. Press 1 to take it.`)
    + '</Gather><Hangup/>');
}

/**
 * "Press 4 to connect", said twice at most. The key travels in the action URL, which Twilio signs and the caller never
 * sees, so checking it needs no lookup.
 */
export function gateTwiml(callId, key, attempt = 1) {
  const ask = attempt === 1 ? `Thanks for calling BiteSites. To connect, press ${key}.` : `To connect, press ${key}.`;
  const action = `${stepUrl('gate_result', callId)}&key=${key}&attempt=${attempt}`;
  return twiml(`<Gather numDigits="1" timeout="6" actionOnEmptyResult="true" action="${xml(action)}" method="POST">${say(ask)}</Gather>`);
}

/** First verb in the reply, so Twilio never answers the call and never bills it. */
export const refuseTwiml = () => twiml('<Reject reason="busy"/>');

export const sayHangupTwiml = line => twiml(`${say(line)}<Hangup/>`);

export function voicemailTwiml(callId) {
  return '<?xml version="1.0" encoding="UTF-8"?><Response>'
    + '<Say voice="Polly.Joanna">Thanks for calling BiteSites. We can’t take your call right now. Please leave your name, number and what you need after the tone, and we’ll call you back.</Say>'
    + `<Record maxLength="120" playBeep="true" action="${xml(stepUrl('voicemail_done', callId))}" method="POST"/>`
    + '</Response>';
}

export const emptyTwiml = () => '<?xml version="1.0" encoding="UTF-8"?><Response/>';
export const hangupTwiml = () => '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>';

/** Twilio signs the exact URL it called; ours is the function URL plus query. */
export function validTwilioSignature({ signature, body, authToken, originalUrl }) {
  if (!signature || !authToken) return false;
  const query = String(originalUrl || '').includes('?') ? String(originalUrl).slice(String(originalUrl).indexOf('?')) : '';
  const candidates = [`${LINE_URL}${query}`, `${LINE_URL}/${query}`];
  return candidates.some(url => {
    const expected = Buffer.from(twilioFormSignature(url, body, authToken));
    const provided = Buffer.from(String(signature));
    return expected.length === provided.length && timingSafeEqual(expected, provided);
  });
}

async function registerWithByte({ apiKey, callId, from, to }) {
  const response = await fetch('https://api.elevenlabs.io/v1/convai/twilio/register-call', {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agent_id: WEB_AGENT_IDS.bytePhone,
      from_number: from,
      to_number: to,
      direction: 'inbound',
      conversation_initiation_client_data: { dynamic_variables: { [BYTE_PHONE_SESSION_VARIABLE]: callId } }
    }),
    signal: AbortSignal.timeout(6000)
  });
  const body = await response.text();
  if (!response.ok || !body.includes('<Response')) throw new Error(`register-call HTTP ${response.status}`);
  return body;
}

async function sendMissedCallText(db, { callId, from, to }) {
  if (String(MISSED_CALL_SMS.value()).trim() !== 'enabled') return { sent: false, reason: 'sms_disabled' };
  const e164 = normalizePhone(from);
  if (!e164) return { sent: false, reason: 'no_valid_number' };
  if (await isSuppressed(db, e164)) return { sent: false, reason: 'suppressed' };
  // One text per number per day: a caller who rings three times in a row
  // should not get three texts.
  const guard = db.doc(`phoneLineTexts/${hashKey(e164)}`);
  const day = new Date().toISOString().slice(0, 10);
  const claimed = await db.runTransaction(async tx => {
    const snap = await tx.get(guard);
    if (snap.exists && snap.get('day') === day) return false;
    tx.set(guard, { day, lastCallId: callId, updatedAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return { sent: false, reason: 'already_texted_today' };
  const sid = secretValue(TWILIO_ACCOUNT_SID);
  const token = secretValue(TWILIO_AUTH_TOKEN);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ From: to, To: e164, Body: MISSED_CALL_TEXT }),
    signal: AbortSignal.timeout(6000)
  });
  const payload = await response.json().catch(() => ({}));
  return response.ok ? { sent: true, messageSid: text(payload.sid, 60) } : { sent: false, reason: `twilio_${response.status}`, code: payload.code || null };
}

async function twilioRest(path, params) {
  const sid = secretValue(TWILIO_ACCOUNT_SID);
  const token = secretValue(TWILIO_AUTH_TOKEN);
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(6000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Twilio ${path} HTTP ${response.status} ${payload.code || ''}`.trim());
  return payload;
}

// "completed" hangs up a ringing call as well as a live one.
const hangUpLeg = sid => twilioRest(`/Calls/${sid}.json`, { Status: 'completed' })
  .catch(error => console.warn('[byte-phone] leg hangup failed', sid, error?.message));

const openLegs = call => Object.entries(call?.legs || {})
  .filter(([, leg]) => !FINAL_STATUSES.has(leg?.status)).map(([sid]) => sid);

/**
 * Nobody took the call: move the caller to Byte, stop any phone still ringing
 * or sitting on the prompt, and send the text-back. Runs once per call — leg
 * callbacks and the watchdog can both get here, and the first one wins.
 */
async function sendToByteAfterRing(db, callId, reason) {
  const callRef = db.doc(`phoneLineCalls/${callId}`);
  const call = await db.runTransaction(async tx => {
    const current = (await tx.get(callRef)).data() || {};
    if (current.status !== 'ringing_owner' || current.acceptedLeg) return null;
    tx.set(callRef, { status: 'missed_by_owner', missedReason: reason, missedAt: FieldValue.serverTimestamp() }, { merge: true });
    return current;
  });
  if (!call) return false;
  try {
    await twilioRest(`/Calls/${call.callSid}.json`, { Url: stepUrl('to_byte', callId), Method: 'POST' });
  } catch (error) {
    console.warn('[byte-phone] caller redirect failed', callId, error?.message);
    await callRef.set({ redirectError: text(error?.message, 300) }, { merge: true });
  }
  await Promise.all(openLegs(call).map(hangUpLeg));
  const sms = await sendMissedCallText(db, { callId, from: call.from, to: call.to })
    .catch(error => ({ sent: false, reason: text(error?.message, 200) }));
  await callRef.set({ text: sms }, { merge: true });
  return true;
}

/** Hand the caller to Byte, or to voicemail if Byte cannot be reached. */
async function toByte(db, { callId, from, to, reason }) {
  await db.doc(`phoneVoiceSessions/${callId}`).set({
    status: 'live', callId, from, to, reason,
    tools: [...PHONE_TOOL_NAMES], toolCalls: 0, leadId: '',
    captured: { phone: normalizePhone(from) || text(from, 40) },
    path: 'Main line (201) 809-3049',
    startedAt: FieldValue.serverTimestamp(),
    expiresAtMs: Date.now() + SESSION_TTL_MS
  }, { merge: true });
  // A caller nobody picked up is a lead already: their number is the one
  // thing the team needs to call back. Byte's tools merge into this lead.
  await upsertLead(db, db.doc(`phoneVoiceSessions/${callId}`), { phone: normalizePhone(from) || text(from, 40) }, {}, BYTE_PHONE_AGENT)
    .then(leadId => db.doc(`phoneLineCalls/${callId}`).set({ leadId }, { merge: true }))
    .catch(error => console.warn('[byte-phone] lead not filed', error?.message));
  try {
    const twiml = await registerWithByte({ apiKey: secretValue(ELEVENLABS_API_KEY), callId, from, to });
    await db.doc(`phoneLineCalls/${callId}`).set({ routedTo: 'byte', routedAt: FieldValue.serverTimestamp() }, { merge: true });
    return twiml;
  } catch (error) {
    console.error('[byte-phone] Byte unavailable, sending to voicemail', error?.message);
    await db.doc(`phoneLineCalls/${callId}`).set({
      routedTo: 'voicemail', byteError: text(error?.message, 300), routedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return voicemailTwiml(callId);
  }
}

/** Ring the team, or go straight to Byte outside ring hours. Returns the caller's TwiML. */
async function connectCaller(db, { callId, callSid, from, to }) {
  const callRef = db.doc(`phoneLineCalls/${callId}`);
  const forwards = forwardNumbers(BYTE_MAIN_LINE_FORWARD.value());
  const ring = forwards.length > 0 && withinRingHours(new Date());
  await callRef.set({
    callSid, from, to, ringOwner: ring, forwards,
    status: ring ? 'ringing_owner' : 'after_hours', ringStartedMs: Date.now()
  }, { merge: true });
  if (ring) {
    const created = await Promise.allSettled(forwards.map(number => twilioRest('/Calls.json', {
      To: number, From: to, Timeout: String(RING_SECONDS),
      Url: stepUrl('screen', callId), Method: 'POST',
      StatusCallback: stepUrl('leg_status', callId), StatusCallbackMethod: 'POST'
    })));
    const legs = {};
    created.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value?.sid) legs[result.value.sid] = { to: forwards[index] };
      else console.warn('[byte-phone] could not ring', forwards[index], result.reason?.message);
    });
    if (Object.keys(legs).length) {
      // Merge, never overwrite: a leg's status callback can land first.
      await callRef.set({ legs, legCount: Object.keys(legs).length }, { merge: true });
      return holdCallerTwiml(callId);
    }
    await callRef.set({ status: 'missed_by_owner', missedReason: 'ring_failed' }, { merge: true });
  }
  const sms = await sendMissedCallText(db, { callId, from, to }).catch(error => ({ sent: false, reason: text(error?.message, 200) }));
  await callRef.set({ text: sms }, { merge: true });
  return toByte(db, { callId, from, to, reason: ring ? 'ring_failed' : 'after_hours' });
}

export const byteMainLine = onRequest(
  { secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, ELEVENLABS_API_KEY], maxInstances: 10, timeoutSeconds: 30 },
  async (req, res) => {
    // The ringback tone is a public, static file Twilio fetches with <Play>.
    if (req.query?.step === 'ringback_audio') {
      if (!RINGBACK) { res.status(404).end(); return; }
      res.set('Cache-Control', 'public, max-age=86400').type('audio/mpeg').send(RINGBACK); return;
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (!validTwilioSignature({
      signature: req.get('x-twilio-signature'), body,
      authToken: secretValue(TWILIO_AUTH_TOKEN), originalUrl: req.originalUrl
    })) {
      res.status(403).send('forbidden'); return;
    }
    res.type('text/xml');
    const db = getFirestore();
    const step = text(req.query?.step, 30) || 'incoming';
    const callId = step === 'incoming' || step === 'status' ? callIdFor(body.CallSid) : text(req.query?.call, 80);
    if (!/^line_[A-Za-z0-9]+$/.test(callId)) { res.send(hangupTwiml()); return; }
    const callRef = db.doc(`phoneLineCalls/${callId}`);

    try {
      if (step === 'incoming') {
        const caller = { callId, callSid: text(body.CallSid, 64), from: text(body.From, 40), to: text(body.To, 40) };
        const verdict = String(PHONE_GATE.value()).trim() === 'disabled' ? { action: 'connect', reason: 'gate_off' }
          : await checkCaller(db, { from: caller.from, stirVerstat: text(body.StirVerstat, 60) });
        await callRef.set({
          callSid: caller.callSid, from: caller.from, to: caller.to, gate: verdict.reason,
          status: verdict.action === 'refuse' ? 'refused' : 'gate', createdAt: FieldValue.serverTimestamp()
        }, { merge: true });
        res.send(verdict.action === 'refuse' ? refuseTwiml()
          : verdict.action === 'ask' ? gateTwiml(callId, pickKey())
            : await connectCaller(db, caller));
        return;
      }

      if (step === 'gate_result') {
        const key = text(req.query?.key, 2);
        const attempt = Number(req.query?.attempt) || 1;
        const call = (await callRef.get()).data() || {};
        if (call.status !== 'gate') { res.send(hangupTwiml()); return; }
        if (/^[2-9]$/.test(key) && text(body.Digits, 4) === key) {
          const from = text(body.From, 40) || call.from;
          await rememberCaller(db, from).catch(error => console.warn('[phone-gate] pass not saved', error?.message));
          res.send(await connectCaller(db, { callId, callSid: text(body.CallSid, 64), from, to: text(body.To, 40) || call.to }));
          return;
        }
        if (attempt < 2) { res.send(gateTwiml(callId, pickKey(), 2)); return; }
        await callRef.set({ status: 'screened_out' }, { merge: true });
        res.send(sayHangupTwiml('Sorry, that did not go through. You can also reach us at bitesites dot org. Goodbye.')); return;
      }

      if (step === 'wait') {
        const call = (await callRef.get()).data() || {};
        if (call.status === 'ringing_owner' && !call.acceptedLeg && Date.now() - (call.ringStartedMs || 0) > WATCHDOG_MS) {
          await sendToByteAfterRing(db, callId, 'watchdog');
        }
        res.send(waitTwiml()); return;
      }

      if (step === 'screen') {
        const call = (await callRef.get()).data() || {};
        if (call.status !== 'ringing_owner') {
          res.send(sayHangupTwiml(call.status === 'caller_hung_up' ? 'The caller hung up.' : 'This call was already picked up.')); return;
        }
        res.send(screenTwiml(callId, call.from)); return;
      }

      if (step === 'screen_result') {
        if (text(body.Digits, 4) !== '1') { res.send(hangupTwiml()); return; }
        const legSid = text(body.CallSid, 64);
        const outcome = await db.runTransaction(async tx => {
          const call = (await tx.get(callRef)).data() || {};
          if (call.status !== 'ringing_owner' || call.acceptedLeg) return { won: false, call };
          tx.set(callRef, {
            status: 'answered_by_owner', acceptedLeg: legSid, answeredBy: text(call.legs?.[legSid]?.to, 40),
            answeredAt: FieldValue.serverTimestamp()
          }, { merge: true });
          return { won: true, call };
        });
        if (!outcome.won) {
          const status = outcome.call.status;
          res.send(sayHangupTwiml(status === 'caller_hung_up' ? 'The caller hung up.'
            : status === 'missed_by_owner' ? 'This call already went to Byte.' : 'Someone else picked this one up.'));
          return;
        }
        await Promise.all(openLegs(outcome.call).filter(sid => sid !== legSid).map(hangUpLeg));
        res.send(joinCallerTwiml(callId)); return;
      }

      if (step === 'leg_status') {
        const legSid = text(body.CallSid, 64);
        const legStatus = text(body.CallStatus, 30);
        if (legSid) await callRef.set({ legs: { [legSid]: { status: legStatus } } }, { merge: true });
        if (FINAL_STATUSES.has(legStatus)) {
          const call = (await callRef.get()).data() || {};
          const finished = Object.values(call.legs || {}).filter(leg => FINAL_STATUSES.has(leg?.status)).length;
          if (call.legCount && finished >= call.legCount && !call.acceptedLeg) await sendToByteAfterRing(db, callId, 'no_answer');
        }
        res.send(emptyTwiml()); return;
      }

      if (step === 'to_byte') {
        const call = (await callRef.get()).data() || {};
        res.send(await toByte(db, { callId, from: text(call.from, 40), to: text(call.to, 40), reason: text(call.missedReason, 40) || 'no_answer' }));
        return;
      }

      if (step === 'status') {
        const callStatus = text(body.CallStatus, 30);
        if (FINAL_STATUSES.has(callStatus)) {
          const call = (await callRef.get()).data() || {};
          await callRef.set({
            callStatus, durationSeconds: Number(body.CallDuration) || 0, endedAt: FieldValue.serverTimestamp(),
            ...(call.routedTo === 'byte' ? { transcriptStatus: 'pending' } : {})
          }, { merge: true });
          await db.doc(`phoneVoiceSessions/${callId}`).set({ status: 'ended' }, { merge: true }).catch(() => {});
          // Hung up while the team's phones were still ringing: stop them.
          const abandoned = await db.runTransaction(async tx => {
            const current = (await tx.get(callRef)).data() || {};
            if (current.status === 'gate') { tx.set(callRef, { status: 'screened_out' }, { merge: true }); return null; }
            if (current.status !== 'ringing_owner' || current.acceptedLeg) return null;
            tx.set(callRef, { status: 'caller_hung_up' }, { merge: true });
            return current;
          });
          if (abandoned) await Promise.all(openLegs(abandoned).map(hangUpLeg));
        }
        res.send(emptyTwiml()); return;
      }

      if (step === 'voicemail_done') {
        await callRef.set({
          voicemail: { url: text(body.RecordingUrl, 400), seconds: Number(body.RecordingDuration) || 0 },
          status: 'voicemail', endedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        res.send(hangupTwiml()); return;
      }

      res.send(hangupTwiml());
    } catch (error) {
      console.error('[byte-phone] step failed', step, error);
      res.send(['screen', 'screen_result'].includes(step) ? hangupTwiml()
        : ['status', 'leg_status'].includes(step) ? emptyTwiml()
          : step === 'wait' ? waitTwiml() : voicemailTwiml(callId));
    }
  }
);

// ------------------------------------------------------------------ tools

const secretMatches = (expected, provided) => {
  const a = Buffer.from(String(expected || ''));
  const b = Buffer.from(String(provided || ''));
  return a.length >= 24 && a.length === b.length && timingSafeEqual(a, b);
};

export const bytePhoneTools = onRequest(
  { secrets: [BYTE_PHONE_TOOLS_SECRET, GOOGLE_CALENDAR_CREDENTIALS], maxInstances: 10, timeoutSeconds: 30 },
  async (req, res) => {
    if (req.method !== 'POST') { res.set('Allow', 'POST').status(405).json({ error: 'method-not-allowed' }); return; }
    if (!secretMatches(secretValue(BYTE_PHONE_TOOLS_SECRET), req.get('x-byte-phone-secret'))) {
      res.status(401).json({ error: 'unauthorized' }); return;
    }
    const db = getFirestore();
    const args = req.body && typeof req.body === 'object' ? { ...req.body } : {};
    const sessionId = text(args.session, 80);
    delete args.session;
    if (!/^line_[A-Za-z0-9]+$/.test(sessionId)) { res.json({ ok: false, error: 'session_required' }); return; }
    const sessionRef = db.doc(`phoneVoiceSessions/${sessionId}`);
    const snapshot = await sessionRef.get();
    if (!snapshot.exists) { res.json({ ok: false, error: 'unknown_session' }); return; }
    const session = { id: snapshot.id, ...snapshot.data() };
    if (session.status !== 'live' || Date.now() > (session.expiresAtMs || 0)) {
      res.json({ ok: false, error: 'session_over', note: 'Wrap up with what you already know and say goodbye.' }); return;
    }
    if ((session.toolCalls || 0) >= MAX_TOOL_CALLS) {
      res.json({ ok: false, error: 'tool_budget_exhausted', note: 'No more tool calls this call. Wrap up with what you know.' }); return;
    }
    await sessionRef.set({ toolCalls: FieldValue.increment(1) }, { merge: true });

    const tool = text(req.query?.tool, 80);
    if (!(session.tools || []).includes(tool)) { res.json({ ok: false, error: 'tool_not_permitted' }); return; }
    const calendar = () => webCalendarClient(db, secretValue(GOOGLE_CALENDAR_CREDENTIALS)).catch(() => null);
    const agent = BYTE_PHONE_AGENT;
    let result;
    try {
      switch (tool) {
        case 'lookup_knowledge': result = lookupCoreKnowledge(args, BYTE_CORE_KNOWLEDGE); break;
        case 'lookup_approved_pricing': result = await lookupApprovedPricing(db, args); break;
        case 'check_availability': result = await checkAvailability(db, { args, google: await calendar() }); break;
        case 'hold_slot': result = await holdSessionSlot(db, { session, args, agent }); break;
        case 'book_meeting': result = await bookMeeting(db, { sessionRef, session, args, agent, google: await calendar() }); break;
        case 'save_contact_details':
          // The caller's number is already known; keep it unless they give another.
          result = await saveContactDetails(db, { sessionRef, session, args: { phone: session.captured?.phone, ...args }, agent });
          break;
        case 'request_human_followup': result = await requestHumanFollowup(db, { sessionRef, session, args, agent }); break;
        case 'record_interest_signal': result = await recordInterestSignal(db, { sessionRef, session, args }); break;
        case 'mark_do_not_call': {
          const outcome = await suppressNumber(db, session.from, {
            actor: 'byte-phone', reason: text(args.reason, 120) || 'inbound_request',
            source: 'main_line', callId: sessionId, FieldValue
          });
          result = outcome.ok
            ? { ok: true, note: 'Done — they will not be called or texted again. Confirm that in one sentence and say goodbye.' }
            : { ok: false, error: outcome.reason };
          break;
        }
        case 'report_unwanted_call': {
          const kind = text(args.kind, 20);
          if (!UNWANTED_KINDS.includes(kind)) { result = { ok: false, error: 'unknown_kind' }; break; }
          // Someone who booked, asked for a call back or left their details is a customer, whatever it sounded like.
          const fresh = (await sessionRef.get()).data() || {};
          const { phone: _phone, ...details } = fresh.captured || {};
          const lead = fresh.leadId ? (await db.doc(`leads/${fresh.leadId}`).get()).data() || {} : {};
          if (Object.values(details).some(Boolean) || lead.followupRequested || lead.voice?.appointment) {
            result = { ok: false, error: 'caller_gave_details', note: 'They left real details, so this stays a lead. Finish the call normally.' }; break;
          }
          const { blocked } = await strikeCaller(db, session.from, { kind, callId: sessionId });
          await db.doc(`phoneLineCalls/${sessionId}`).set({ unwanted: kind, blocked, leadId: '' }, { merge: true });
          // The lead was only the caller's number, filed when the call reached Byte. The call itself stays on record.
          if (fresh.leadId) await db.doc(`leads/${fresh.leadId}`).delete();
          await sessionRef.set({ leadId: '' }, { merge: true });
          result = { ok: true, note: 'Noted. Use end_call now.' };
          break;
        }
        default: result = { ok: false, error: 'unknown_tool' };
      }
    } catch (error) {
      console.error('[byte-phone] tool failed', tool, error);
      result = { ok: false, error: 'server_action_failed' };
    }
    res.json(result);
  }
);

// ------------------------------------------------------------- transcripts
//
// ElevenLabs finishes a conversation's transcript and summary a little after
// the caller hangs up, so this runs on a timer instead of inside Twilio's
// status callback. It finds the conversation by the session id the call was
// registered with, and gives up on a call after a day.

const ELEVENLABS = 'https://api.elevenlabs.io/v1/convai';

async function elevenJson(path, apiKey) {
  const response = await fetch(`${ELEVENLABS}${path}`, { headers: { 'xi-api-key': apiKey }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`ElevenLabs ${path.split('?')[0]} HTTP ${response.status}`);
  return response.json();
}

export function transcriptLines(conversation) {
  return (Array.isArray(conversation?.transcript) ? conversation.transcript : [])
    .filter(turn => text(turn?.message, 2000))
    .slice(0, 200)
    .map(turn => ({ role: turn.role === 'agent' ? 'Byte' : 'Caller', text: text(turn.message, 2000), at: Number(turn.time_in_call_secs) || 0 }));
}

export async function findPhoneConversation({ apiKey, callId, aroundSecs }) {
  const params = new URLSearchParams({
    agent_id: WEB_AGENT_IDS.bytePhone, page_size: '20',
    call_start_after_unix: String(aroundSecs - 300), call_start_before_unix: String(aroundSecs + 900)
  });
  const { conversations = [] } = await elevenJson(`/conversations?${params}`, apiKey);
  for (const summary of conversations) {
    const detail = await elevenJson(`/conversations/${encodeURIComponent(summary.conversation_id)}`, apiKey);
    if (detail?.conversation_initiation_client_data?.dynamic_variables?.[BYTE_PHONE_SESSION_VARIABLE] === callId) return detail;
  }
  return null;
}

export const byteMainLineTranscripts = onSchedule(
  { schedule: 'every 10 minutes', timeZone: 'America/New_York', secrets: [ELEVENLABS_API_KEY], timeoutSeconds: 120 },
  async () => {
    const db = getFirestore();
    const apiKey = secretValue(ELEVENLABS_API_KEY);
    const pending = await db.collection('phoneLineCalls').where('transcriptStatus', '==', 'pending').limit(10).get();
    for (const snapshot of pending.docs) {
      const call = snapshot.data();
      const routedMs = call.routedAt?.toMillis?.() || 0;
      if (!routedMs) { await snapshot.ref.set({ transcriptStatus: 'missing' }, { merge: true }); continue; }
      try {
        const conversation = await findPhoneConversation({ apiKey, callId: snapshot.id, aroundSecs: Math.floor(routedMs / 1000) });
        if (!conversation || !['done', 'failed'].includes(conversation.status)) {
          if (Date.now() - routedMs > 24 * 3600_000) await snapshot.ref.set({ transcriptStatus: 'missing' }, { merge: true });
          continue;
        }
        const transcript = transcriptLines(conversation);
        const summary = text(conversation.analysis?.transcript_summary, 2000);
        await snapshot.ref.set({
          transcriptStatus: 'done', conversationId: text(conversation.conversation_id, 120),
          transcript, summary, transcriptAt: FieldValue.serverTimestamp()
        }, { merge: true });
        if (call.leadId) {
          const leadRef = db.doc(`leads/${call.leadId}`);
          const lead = (await leadRef.get()).data() || {};
          await leadRef.set({
            voice: { conversationId: text(conversation.conversation_id, 120), summary, transcript },
            // projectDetails is what the Leads screen already shows.
            ...(!lead.projectDetails && summary ? { projectDetails: `Phone call with Byte: ${summary}` } : {}),
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });
        }
      } catch (error) {
        console.warn('[byte-phone] transcript fetch failed', snapshot.id, error?.message);
      }
    }
  }
);
