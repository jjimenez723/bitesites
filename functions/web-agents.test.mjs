// Bit and Byte's ElevenLabs agents must stay locked and match the code that serves them.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { BIT_TOOL_NAMES } from './bit-persona.js';
import { WEB_TOOL_NAMES } from './byte-persona.js';
import { PAGE_TOOL_NAMES, buildByteWebPrompt, BYTE_GREETINGS } from './byte-web-prompt.js';
import { SITE_PAGES, SITE_TOURS } from './byte-site-map.js';
import { WEB_AGENT_IDS } from './web-agent-ids.js';
import { bitAgentConfig, bitToolConfigs, byteAgentConfig, byteToolConfigs, frontDeskAgentConfig, frontDeskToolConfigs } from './web-agents.js';
import { DESK_KEYS, FRONT_DESK_VARIABLES } from './front-desk.js';
import { cleanName } from './byte-openings.js';
import { SCENES } from '../src/site/demo/scenes.js';
import { BIT_HISTORY_VARIABLE, runAgentTurn } from './bit-agent-turn.js';

test('both agents need a server link, allow no overrides and keep no audio or transcript', () => {
  for (const config of [bitAgentConfig(), byteAgentConfig()]) {
    assert.equal(config.platform_settings.auth.enable_auth, true);
    assert.deepEqual(config.platform_settings.overrides, {});
    assert.equal(config.platform_settings.privacy.record_voice, false);
    assert.equal(config.platform_settings.privacy.retention_days, 0);
  }
});

test('Bit is text only and reads the stored history; Byte keeps the crisis rule', () => {
  const bit = bitAgentConfig().conversation_config;
  assert.equal(bit.conversation.text_only, true);
  assert.match(bit.agent.prompt.prompt, new RegExp(`\\{\\{${BIT_HISTORY_VARIABLE}\\}\\}`));
  assert.match(byteAgentConfig().conversation_config.agent.prompt.prompt, /988/);
});

test('agent tools match the tools each server grants, and every one is recorded', () => {
  assert.deepEqual(bitToolConfigs().map(entry => entry.tool_config.name), [...BIT_TOOL_NAMES]);
  const byteTools = [...WEB_TOOL_NAMES.filter(name => name !== 'record_interest_signal'), ...PAGE_TOOL_NAMES];
  assert.deepEqual(byteToolConfigs().map(entry => entry.tool_config.name), byteTools);
  assert.deepEqual(Object.keys(WEB_AGENT_IDS.bitTools), [...BIT_TOOL_NAMES]);
  // The live Byte gets her page tools when setup-web-agents.mjs next runs for real; until then the preview has them.
  for (const name of WEB_TOOL_NAMES) assert.ok(WEB_AGENT_IDS.byteTools[name], `${name} is not recorded for the live agent`);
  if (WEB_AGENT_IDS.bytePreviewTools) assert.deepEqual(Object.keys(WEB_AGENT_IDS.bytePreviewTools), byteTools);
  for (const entry of [...bitToolConfigs(), ...byteToolConfigs()]) {
    assert.equal(entry.tool_config.type, 'client');
    assert.equal(entry.tool_config.expects_response, true);
  }
});

test('the browser relays exactly the tools Byte is granted', () => {
  const source = readFileSync(new URL('../src/lib/byte-voice.js', import.meta.url), 'utf8');
  const list = source.match(/const TOOL_NAMES = \[([\s\S]*?)\];/)[1].match(/'[a-z_]+'/g).map(name => name.slice(1, -1));
  assert.deepEqual(list, [...WEB_TOOL_NAMES]);
});

test('the page tools stay in the browser: the page runs every one, and the server grants none', () => {
  const tour = readFileSync(new URL('../src/lib/byte-tour.js', import.meta.url), 'utf8');
  const voice = readFileSync(new URL('../src/lib/byte-voice.js', import.meta.url), 'utf8');
  for (const name of PAGE_TOOL_NAMES) {
    assert.ok(!WEB_TOOL_NAMES.includes(name), `${name} must not be granted on the server`);
    assert.ok(new RegExp(`\\b${name}\\b`).test(tour + voice), `${name} has no code behind it`);
  }
});

test('every page Byte can open is a page the site has', () => {
  const routes = ['main.jsx', 'content/revenue.js', 'content/local.js', 'content/work.js'].map(file => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n');
  for (const [key, { path }] of Object.entries(SITE_PAGES)) {
    const slug = path.split('/').pop();
    assert.ok(path === '/' || routes.includes(`'${path}'`) || routes.includes(`"${path}"`) || routes.includes(`slug: '${slug}'`), `${key} points at ${path}, which has no route`);
  }
  for (const stops of Object.values(SITE_TOURS)) for (const [page] of stops) assert.ok(SITE_PAGES[page], `a tour stops at ${page}`);
});

test('Byte admits she is an AI, performs only the sounds we tested, and can switch language', () => {
  const prompt = buildByteWebPrompt();
  assert.equal(prompt, buildByteWebPrompt());
  assert.match(prompt, /say yes, you are an AI/);
  assert.deepEqual([...new Set(prompt.match(/\[[a-z ]+\]/g))].sort(), ['[chuckles]', '[inhales]', '[laughs]', '[sighs]']);
  assert.doesNotMatch(prompt, /mark_do_not_call|telephone call|handoff phrase/);
  const { agent, tts, language_presets: presets } = byteAgentConfig().conversation_config;
  assert.equal(tts.model_id, 'eleven_v4_turbo');
  assert.ok(agent.prompt.built_in_tools.language_detection);
  assert.deepEqual(Object.keys(presets), Object.keys(BYTE_GREETINGS));
});

test('the preview agent is limited to its own address and a daily number of calls', () => {
  const { platform_settings: open } = byteAgentConfig({ preview: { hosts: ['preview.example'] } });
  assert.deepEqual(open.auth, { enable_auth: false, allowlist: [{ hostname: 'preview.example' }], require_origin_header: true });
  assert.ok(open.call_limits.daily_limit <= 100);
});

test('the role-play agents can only write a note on the screen, and get no real tool', () => {
  assert.deepEqual(frontDeskToolConfigs('voice').map(entry => entry.tool_config.name), ['take_down', 'finish_call']);
  assert.deepEqual(frontDeskToolConfigs('chat').map(entry => entry.tool_config.name), ['take_down']);
  for (const channel of ['voice', 'chat']) {
    const config = frontDeskAgentConfig({ channel });
    const { prompt } = config.conversation_config.agent.prompt;
    assert.equal(config.platform_settings.auth.enable_auth, true);
    assert.match(prompt, /988/);
    assert.match(prompt, /only a demo/);
    assert.match(prompt, /Never give legal advice/);
    for (const [, name] of prompt.matchAll(/\{\{(\w+)\}\}/g)) assert.ok(name in FRONT_DESK_VARIABLES, `${name} is never sent`);
  }
  assert.ok(frontDeskAgentConfig({ channel: 'voice' }).conversation_config.conversation.max_duration_seconds <= 180);
});

test('every business on the page has a desk behind it, and typed names are made safe', () => {
  assert.deepEqual(SCENES.map(scene => scene.id), [...DESK_KEYS]);
  for (const scene of SCENES) assert.ok(scene.reason && scene.byte.length === 2 && scene.you.length === 2 && scene.say.length === 3, scene.id);
  assert.equal(cleanName('  Rosa’s <b>Bakery</b> {{x}} & Café  '), 'Rosa’s bBakeryb x & Café');
  assert.ok(cleanName('x'.repeat(90)).length <= 40);
});

class FakeSocket {
  static script = [];
  constructor() { this.sent = []; setTimeout(() => this.onopen(), 0); }
  send(raw) {
    const data = JSON.parse(raw);
    this.sent.push(data);
    if (data.type === 'user_message' || data.type === 'client_tool_result') {
      const next = FakeSocket.script.shift();
      if (next) setTimeout(() => this.onmessage({ data: JSON.stringify(next) }), 0);
    }
  }
  close() {}
}
const linkFetch = async () => ({ ok: true, json: async () => ({ signed_url: 'wss://stub.test' }) });
const toolCall = name => ({ type: 'client_tool_call', client_tool_call: { tool_name: name, tool_call_id: 't1', parameters: { a: 1 } } });
const reply = text => ({ type: 'agent_response', agent_response_event: { agent_response: text } });
const turn = onTool => runAgentTurn({ apiKey: 'k', agentId: 'a', message: 'hi', onTool, fetchImpl: linkFetch, WebSocketImpl: FakeSocket, timeoutMs: 200 });

test('a turn runs its tools on the server and returns the last reply', async () => {
  FakeSocket.script = [toolCall('lookup_knowledge'), reply('Done.')];
  const seen = [];
  assert.equal(await turn(async (name, args) => { seen.push([name, args]); return { ok: true }; }), 'Done.');
  assert.deepEqual(seen, [['lookup_knowledge', { a: 1 }]]);
});

test('a failed tool still answers the agent, and silence is an error', async () => {
  FakeSocket.script = [toolCall('book_meeting'), reply('That did not go through.')];
  assert.match(await turn(async () => { throw new Error('boom'); }), /did not go through/);
  FakeSocket.script = [];
  await assert.rejects(turn(async () => ({})), /timed out/);
});
