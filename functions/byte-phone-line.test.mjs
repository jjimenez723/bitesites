import test from 'node:test';
import assert from 'node:assert/strict';

import {
  LINE_URL, RING_SECONDS, WATCHDOG_MS, callIdFor, forwardNumbers, holdCallerTwiml, joinCallerTwiml,
  sayHangupTwiml, screenTwiml, spokenNumber, transcriptLines, validTwilioSignature, voicemailTwiml,
  waitTwiml, withinRingHours, xml
} from './byte-phone-line.js';
import { twilioFormSignature } from './hybrid-twilio-signature.js';
import { buildBytePhoneRuntime, PHONE_TOOL_NAMES } from './byte-persona.js';
import { BYTE_PHONE_SESSION_VARIABLE, bytePhoneAgentConfig, bytePhoneToolConfigs } from './web-agents.js';

test('ring hours are 9am to 9pm New York, both sides of daylight saving', () => {
  assert.equal(withinRingHours(new Date('2026-12-09T13:59:00Z')), false); // 8:59 EST
  assert.equal(withinRingHours(new Date('2026-12-09T14:00:00Z')), true);  // 9:00 EST
  assert.equal(withinRingHours(new Date('2026-12-10T01:59:00Z')), true);  // 8:59pm EST
  assert.equal(withinRingHours(new Date('2026-12-10T02:00:00Z')), false); // 9:00pm EST
  assert.equal(withinRingHours(new Date('2026-07-01T13:00:00Z')), true);  // 9:00 EDT
  assert.equal(withinRingHours(new Date('2026-07-02T01:00:00Z')), false); // 9:00pm EDT
});

test('every team number rings; the list is cleaned and capped', () => {
  assert.deepEqual(forwardNumbers('+12125550142, 2015550143'), ['+12125550142', '+12015550143']);
  assert.deepEqual(forwardNumbers('212-555-0142;+12125550142 junk'), ['+12125550142']);
  assert.deepEqual(forwardNumbers(''), []);
});

test('the caller waits in their own conference, hearing ringback, until a teammate joins', () => {
  const hold = holdCallerTwiml('line_CA1');
  assert.match(hold, /<Conference startConferenceOnEnter="false" endConferenceOnExit="true" beep="false" waitUrl="[^"]*step=wait&amp;call=line_CA1" waitMethod="POST">line_CA1<\/Conference>/);
  assert.match(joinCallerTwiml('line_CA1'), /<Conference startConferenceOnEnter="true" endConferenceOnExit="true" beep="false">line_CA1<\/Conference>/);
  assert.match(waitTwiml(), /<Play>[^<]*step=ringback_audio<\/Play>/);
  assert.ok(WATCHDOG_MS > (RING_SECONDS + 8) * 1000, 'watchdog must outlast the ring plus the press-1 prompt');
});

test('the press-1 screen says who is calling, and no key press never bridges', () => {
  const screen = screenTwiml('line_CA1', '+19735551234');
  assert.match(screen, /<Gather numDigits="1" timeout="8" action="[^"]*step=screen_result&amp;call=line_CA1"/);
  assert.match(screen, /Call from 9 7 3, 5 5 5, 1 2 3 4\. Press 1 to take it\./);
  assert.match(screen, /<\/Gather><Hangup\/>/);
  assert.equal(spokenNumber('anonymous'), 'a blocked or unknown number');
  assert.match(sayHangupTwiml('Someone else picked this one up.'), /<Say[^>]*>Someone else picked this one up\.<\/Say><Hangup\/>/);
});

test('voicemail fallback records and reports back', () => {
  assert.match(voicemailTwiml('line_CA1'), /<Record maxLength="120"[^>]*step=voicemail_done&amp;call=line_CA1/);
});

test('call ids only come from Twilio call SIDs', () => {
  assert.equal(callIdFor('CA123abc'), 'line_CA123abc');
  assert.equal(callIdFor('CA/../x'), 'line_CAx');
  assert.equal(callIdFor(''), '');
  assert.equal(xml('a&"<b>'), 'a&amp;&quot;&lt;b&gt;');
});

test('Twilio signatures are checked against the public function URL with its query', () => {
  const body = { CallSid: 'CA1', From: '+12015550100', To: '+12018093049' };
  const signature = twilioFormSignature(`${LINE_URL}?step=after_dial&call=line_CA1`, body, 'token');
  assert.equal(validTwilioSignature({ signature, body, authToken: 'token', originalUrl: '/?step=after_dial&call=line_CA1' }), true);
  assert.equal(validTwilioSignature({ signature, body, authToken: 'token', originalUrl: '/?step=screen_result&call=line_CA1' }), false);
  assert.equal(validTwilioSignature({ signature, body: { ...body, From: '+19999999999' }, authToken: 'token', originalUrl: '/?step=after_dial&call=line_CA1' }), false);
  assert.equal(validTwilioSignature({ signature: '', body, authToken: 'token', originalUrl: '/' }), false);
});

test('Byte on the phone gets the phone tools and never screen-only ones', () => {
  const runtime = buildBytePhoneRuntime();
  assert.deepEqual(runtime.tools, [...PHONE_TOOL_NAMES]);
  assert.ok(runtime.toolSchemas.every(Boolean));
  assert.ok(!runtime.tools.includes('request_rating'));
  assert.ok(!runtime.tools.includes('send_page_link'));
  assert.match(runtime.instructions, /PHONE CALL/);
  assert.match(runtime.instructions, /mark_do_not_call/);
});

test('phone tools are webhooks that carry the secret header and the call session', () => {
  const tools = bytePhoneToolConfigs({ url: 'https://example.test/bytePhoneTools', secretId: 'sec_1' });
  assert.equal(tools.length, PHONE_TOOL_NAMES.length);
  for (const { tool_config: tool } of tools) {
    assert.equal(tool.type, 'webhook');
    assert.equal(tool.api_schema.method, 'POST');
    assert.equal(tool.api_schema.url, `https://example.test/bytePhoneTools?tool=${tool.name}`);
    assert.deepEqual(tool.api_schema.request_headers, { 'x-byte-phone-secret': { secret_id: 'sec_1' } });
    const session = tool.api_schema.request_body_schema.properties.session;
    assert.deepEqual(session, { type: 'string', dynamic_variable: BYTE_PHONE_SESSION_VARIABLE });
    assert.ok(tool.api_schema.request_body_schema.required.includes('session'));
  }
  const agent = bytePhoneAgentConfig({ toolIds: ['tool_a'] });
  assert.deepEqual(agent.conversation_config.agent.prompt.tool_ids, ['tool_a']);
  assert.equal(agent.conversation_config.agent.dynamic_variables.dynamic_variable_placeholders[BYTE_PHONE_SESSION_VARIABLE], 'none');
});

test('transcripts keep spoken turns only, labelled for the Leads screen', () => {
  const lines = transcriptLines({ transcript: [
    { role: 'agent', message: 'Hi, you’ve reached BiteSites.', time_in_call_secs: 0 },
    { role: 'user', message: null, time_in_call_secs: 2 },
    { role: 'user', message: 'I need a website.', time_in_call_secs: 4 }
  ] });
  assert.deepEqual(lines.map(line => line.role), ['Byte', 'Caller']);
  assert.equal(lines[1].text, 'I need a website.');
});
