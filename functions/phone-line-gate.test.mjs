// Plays whole phone calls through the main line against the Firestore emulator:
//   npm run test:phone-gate
// Twilio and ElevenLabs are stubbed at fetch, so nothing here dials, rings or costs anything.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { twilioFormSignature } from './hybrid-twilio-signature.js';

Object.assign(process.env, {
  GCLOUD_PROJECT: 'demo-bitesites', TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'token', ELEVENLABS_API_KEY: 'key',
  BYTE_PHONE_TOOLS_SECRET: 'test-secret-at-least-24-characters', BYTE_MAIN_LINE_FORWARD: '', MISSED_CALL_SMS: 'disabled'
});
const { initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
initializeApp();
const db = getFirestore();
const { byteMainLine, bytePhoneTools, LINE_URL } = await import('./byte-phone-line.js');
const { checkCaller, judgeCaller, pickKey, BLOCK_DAYS, PASS_DAYS } = await import('./phone-line-gate.js');

const LINE = '+12018093049';
const TEAM = '+12015550111,+12015550122';
let rung = []; let toByte = 0; let calls = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url).includes('api.twilio.com')) {
    const to = new URLSearchParams(options.body).get('To');
    if (to) rung.push(to);
    return new Response(JSON.stringify({ sid: `CAleg${rung.length}` }), { status: 201 });
  }
  if (String(url).includes('register-call')) { toByte += 1; return new Response('<?xml version="1.0"?><Response><Connect/></Response>'); }
  return realFetch(url, options);
};

const run = (handler, req) => new Promise((resolve, reject) => {
  let code = 200;
  const res = { set: () => res, type: () => res, status: value => { code = value; return res; }, on: () => res, end: () => resolve({ code, body: '' }), send: body => resolve({ code, body }), json: body => resolve({ code, body }) };
  Promise.resolve(handler({ method: 'POST', headers: {}, ...req }, res)).catch(reject);
});

/** Twilio asking our webhook what to do next. */
const webhook = async (query, body) => {
  const signature = twilioFormSignature(`${LINE_URL}${query}`, body, 'token');
  return (await run(byteMainLine, { originalUrl: `/${query}`, query: Object.fromEntries(new URLSearchParams(query)), body, get: name => (name === 'x-twilio-signature' ? signature : '') })).body;
};

/** One phone call. `press(key)` is what the caller does when asked for a key: return a digit, or '' for nothing. */
async function dial(from, { press = key => key, stirVerstat } = {}) {
  const sid = `CA${String(calls += 1).padStart(6, '0')}`;
  const body = { CallSid: sid, From: from, To: LINE, ...(stirVerstat ? { StirVerstat: stirVerstat } : {}) };
  let xml = await webhook('', body); let asked = 0;
  while (xml.includes('step=gate_result')) {
    asked += 1;
    const query = /action="[^"]*(\?[^"]*)"/.exec(xml)[1].replaceAll('&amp;', '&');
    const spoken = /press (\d)\./.exec(xml)[1];
    xml = await webhook(query, { ...body, Digits: String(press(spoken)) });
  }
  const id = `line_${sid}`;
  await webhook('?step=status', { ...body, CallStatus: 'completed', CallDuration: '20' });
  const record = (await db.doc(`phoneLineCalls/${id}`).get()).data();
  const outcome = xml.includes('<Reject') ? 'refused' : xml.includes('<Conference') ? 'rings the team' : xml.includes('<Connect') ? 'Byte' : 'hung up';
  return { id, asked, outcome, record, from };
}

const leads = async () => (await db.collection('leads').get()).size;
/** Byte using one of her tools during a call. */
const tool = async (call, name, args = {}) => {
  await db.doc(`phoneVoiceSessions/${call.id}`).set({ status: 'live' }, { merge: true });
  return (await run(bytePhoneTools, { query: { tool: name }, body: { ...args, session: call.id }, get: () => process.env.BYTE_PHONE_TOOLS_SECRET })).body;
};

beforeEach(async () => {
  for (const name of ['leads', 'phoneLineCalls', 'phoneLineCallers', 'phoneVoiceSessions']) await db.recursiveDelete(db.collection(name));
  rung = []; toByte = 0; process.env.BYTE_MAIN_LINE_FORWARD = '';
});

test('200 robocalls that press nothing, or always the same wrong key: nobody rings, no Byte, no leads', async () => {
  process.env.BYTE_MAIN_LINE_FORWARD = TEAM;
  for (let i = 0; i < 200; i += 1) {
    const call = await dial(`+1201555${String(1000 + i)}`, { press: () => (i % 2 ? '1' : '') });
    assert.equal(call.outcome, 'hung up'); assert.equal(call.record.status, 'screened_out');
  }
  assert.deepEqual([rung.length, toByte, await leads()], [0, 0, 0]);
});

test('the key changes between calls and is never 1 or 0', () => {
  const keys = new Set(Array.from({ length: 500 }, () => pickKey()));
  assert.deepEqual([...keys].sort(), [2, 3, 4, 5, 6, 7, 8, 9]);
});

test('a new customer presses the key and reaches Byte, and is filed as a lead', async () => {
  const call = await dial('+12015550200');
  assert.deepEqual([call.asked, call.outcome, call.record.gate, await leads()], [1, 'Byte', 'new_caller', 1]);
});

test('a slip on the keypad gets a second try', async () => {
  let tries = 0;
  const call = await dial('+12015550201', { press: key => ((tries += 1) === 1 ? '#' : key) });
  assert.deepEqual([call.asked, call.outcome], [2, 'Byte']);
});

test('in ring hours the team rings only after the key press', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-28T17:00:00Z') });
  process.env.BYTE_MAIN_LINE_FORWARD = TEAM;
  const call = await dial('+12015550202');
  assert.equal(call.outcome, 'rings the team'); assert.deepEqual(rung.sort(), TEAM.split(',')); assert.equal(await leads(), 0);
});

test('a known caller goes straight in, but not if the carrier says the number is faked', async () => {
  await dial('+12015550203');
  const again = await dial('+12015550203');
  assert.deepEqual([again.asked, again.outcome, again.record.gate], [0, 'Byte', 'known_caller']);
  const faked = await dial('+12015550203', { stirVerstat: 'TN-Validation-Failed-A', press: () => '' });
  assert.deepEqual([faked.outcome, faked.record.gate], ['hung up', 'number_may_be_faked']);
});

test('hidden numbers are always asked', async () => {
  for (let i = 0; i < 5; i += 1) assert.equal((await dial('anonymous')).asked, 1);
});

test('the fourth call in an hour from a stranger gets a busy tone; an hour later they can call again', async () => {
  for (let i = 0; i < 3; i += 1) assert.equal((await dial('+12015550204', { press: () => '' })).outcome, 'hung up');
  assert.equal((await dial('+12015550204')).outcome, 'refused');
  const later = await checkCaller(db, { from: '+12015550204', now: Date.now() + 3_700_000 });
  assert.equal(later.action, 'ask');
});

test('Byte reports a recording: the lead goes, the call stays on record, and the second time blocks the number', async () => {
  const first = await dial('+12015550205');
  assert.equal(await leads(), 1);
  assert.deepEqual(await tool(first, 'report_unwanted_call', { kind: 'recording' }), { ok: true, note: 'Noted. Use end_call now.' });
  assert.equal(await leads(), 0);
  const record = (await db.doc(`phoneLineCalls/${first.id}`).get()).data();
  assert.deepEqual([record.unwanted, record.blocked, record.leadId], ['recording', false, '']);
  await tool(first, 'report_unwanted_call', { kind: 'recording' }); // said twice in one call is still one strike
  const second = await dial('+12015550205');
  assert.equal(second.asked, 1, 'the number lost its pass');
  await tool(second, 'report_unwanted_call', { kind: 'sales_pitch' });
  const third = await dial('+12015550205');
  assert.deepEqual([third.outcome, third.record.gate], ['refused', 'blocked']);
});

test('a caller who left details cannot be reported away', async () => {
  const call = await dial('+12015550206');
  await tool(call, 'save_contact_details', { name: 'Dana Brooks', email: 'dana@example.com' });
  const answer = await tool(call, 'report_unwanted_call', { kind: 'sales_pitch' });
  assert.equal(answer.error, 'caller_gave_details'); assert.equal(await leads(), 1);
  assert.equal((await dial('+12015550206')).outcome, 'Byte');
});

test('PHONE_GATE=disabled puts the old behaviour back', async () => {
  process.env.PHONE_GATE = 'disabled';
  const call = await dial('+12015550207'); delete process.env.PHONE_GATE;
  assert.deepEqual([call.asked, call.outcome], [0, 'Byte']);
});

test('a database problem asks for the key instead of turning people away', async () => {
  const broken = { doc: () => ({}), runTransaction: async () => { throw new Error('down'); } };
  assert.deepEqual(await checkCaller(broken, { from: '+12015550208' }), { action: 'ask', reason: 'check_failed' });
});

test('passes and blocks run out', () => {
  const now = Date.now(); const days = 86_400_000;
  assert.equal(judgeCaller({ passedAtMs: now - (PASS_DAYS + 1) * days, recent: [now] }, { now }).action, 'ask');
  assert.equal(judgeCaller({ blockedUntilMs: now + BLOCK_DAYS * days, recent: [now] }, { now }).action, 'refuse');
  assert.equal(judgeCaller({ blockedUntilMs: now - 1, recent: [now] }, { now }).action, 'ask');
});
