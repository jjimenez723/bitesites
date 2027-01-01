// Pickup handler warm-up:  npm run test:pickup-warmup
//
// This replaces minInstances: 1 on the two functions that run when a prospect
// answers. The tests cover the ways that swap could hurt: a live session that
// does not warm (dead air on pickup), a ping that breaks the heartbeat carrying
// it, and the pinned instances or the sideband's --min=1 quietly coming back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

delete process.env.FIRESTORE_EMULATOR_HOST;
const { pickupHandlerUrls, warmPickupHandlersForSession } = await import('./hybrid-pickup-warmup.js');

const source = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const urls = ['https://fn.example/a', 'https://fn.example/b'];
const recorder = (answer = async () => ({ ok: false, status: 401 })) => {
  const calls = [];
  const impl = async (url, options) => { calls.push({ url, options }); return answer(url); };
  impl.calls = calls;
  return impl;
};

test('both handlers are addressed in the project the code runs in', () => {
  assert.deepEqual(pickupHandlerUrls('bitesites-org'), [
    'https://us-central1-bitesites-org.cloudfunctions.net/twilioHybridBrowserTwiML',
    'https://us-central1-bitesites-org.cloudfunctions.net/twilioHybridConferenceEvent'
  ]);
  assert.match(pickupHandlerUrls('bitesites-outbound-staging')[0], /bitesites-outbound-staging/);
});

test('an unknown project pings nothing', () => {
  for (const bad of ['', undefined, 'evil.example/x?', 'UPPER']) assert.deepEqual(pickupHandlerUrls(bad ?? ''), []);
});

test('every live session warms both, whoever will speak on the call', async () => {
  for (const session of [{ operatingMode: 'human' }, { operatingMode: 'hybrid' }, { operatingMode: 'ai' }, { mode: 'parallel' }]) {
    const fetchImpl = recorder();
    assert.deepEqual(await warmPickupHandlersForSession(session, { fetchImpl, urls }), { warmed: 2, reason: '' });
    assert.deepEqual(fetchImpl.calls.map(call => call.url), urls);
    for (const { options } of fetchImpl.calls) {
      assert.equal(options.method, 'GET');
      assert.ok(options.signal, 'the ping must be bounded');
    }
  }
});

test('a finished or missing session warms nothing', async () => {
  const fetchImpl = recorder();
  for (const session of [null, undefined, { status: 'ended' }, { status: 'stopped' }]) {
    assert.equal((await warmPickupHandlersForSession(session, { fetchImpl, urls })).warmed, 0);
  }
  assert.equal(fetchImpl.calls.length, 0);
});

test('a failed or slow ping resolves, so it can never break a heartbeat', async () => {
  const oneDown = recorder(async url => { if (url === urls[0]) throw new Error('ECONNREFUSED'); return { status: 401 }; });
  assert.deepEqual(await warmPickupHandlersForSession({}, { fetchImpl: oneDown, urls }), { warmed: 1, reason: 'unanswered' });
  const allDown = recorder(async () => { throw Object.assign(new Error('slow'), { name: 'TimeoutError' }); });
  assert.deepEqual(await warmPickupHandlersForSession({}, { fetchImpl: allDown, urls }), { warmed: 0, reason: 'unanswered' });
});

test('an emulated run never touches the deployed functions', async () => {
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  try {
    const fetchImpl = recorder();
    assert.equal((await warmPickupHandlersForSession({}, { fetchImpl, urls })).reason, 'emulated');
    assert.equal(fetchImpl.calls.length, 0);
  } finally {
    delete process.env.FIRESTORE_EMULATOR_HOST;
  }
});

test('session start and heartbeat both carry the warm-up', () => {
  const api = source('./hybrid-session-api.js');
  const body = name => api.slice(api.indexOf(`export const ${name} `)).split('\n});')[0];
  for (const name of ['startHybridDialerSession', 'heartbeatHybridDialerSession']) {
    assert.match(body(name), /warmPickupHandlersForSession\(/, `${name} must warm the pickup handlers`);
  }
});

// Each of these bills an idle instance around the clock. The sideband's came
// back once already, through a deploy script nobody had updated.
test('nothing on the dialer pins an always-on instance', () => {
  assert.doesNotMatch(source('./hybrid-dialer-api.js'), /minInstances:\s*[1-9]/);
  assert.doesNotMatch(source('../scripts/hybrid.mjs'), /--min=[1-9]/);
});
