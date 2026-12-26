// The role-play demo in a real browser with a stand-in for ElevenLabs, so it is
// free and offline:  npm run test:front-desk-browser [SCREENSHOT_DIR]
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out = process.argv[2];
if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const errors = [];

const FAKE = `
  window.calls = [];
  export class Conversation {
    static async startSession(options) {
      const call = { options, sent: [], notes: [], ended: false };
      window.calls.push(call);
      const session = {
        sendUserMessage: text => call.sent.push(text),
        sendContextualUpdate: text => call.notes.push(text),
        endSession: async () => { call.ended = true; }
      };
      if (!options.textOnly) setTimeout(() => {
        options.onModeChange?.({ mode: 'speaking' });
        options.onMessage?.({ role: 'agent', message: options.dynamicVariables.opening });
        setTimeout(() => options.onModeChange?.({ mode: 'listening' }), 150);
      }, 50);
      return session;
    }
  }`;

async function open(viewport) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (/elevenlabs_client/.test(url.pathname)) return route.fulfill({ contentType: 'application/javascript', body: FAKE });
    if (url.pathname === '/api/byte-session') return route.fulfill({ json: { signedUrl: 'wss://stub.test', sessionId: 's', sessionToken: 't', mode: route.request().postDataJSON().mode || 'byte' } });
    if (url.hostname === '127.0.0.1' && !url.pathname.startsWith('/api/')) return route.continue();
    return /fonts\.g/.test(url.hostname) ? route.continue() : route.abort();
  });
  await page.goto(`${base}agents`);
  await page.locator('.ab-live').waitFor();
  return page;
}
const shot = (page, name) => (out ? page.waitForTimeout(900).then(() => page.screenshot({ path: `${out}/${name}.png` })) : null);

try {
  const page = await open({ width: 1360, height: 860 });

  // The roles are on the page before anything is pressed.
  assert.match(await page.locator('.ab-call .ab-roles').innerText(), /Byte plays[\s\S]*The receptionist[\s\S]*You play[\s\S]*A customer/);
  await page.locator('[data-pick="1"]').click();
  assert.match(await page.locator('.ab-call .ab-roles').innerText(), /dental office[\s\S]*A patient/);
  assert.equal(await page.locator('.ab-live').innerText(), 'Call the dental office');

  // Call it: right desk, right opening, roles still there.
  await page.locator('.ab-live').click();
  await page.waitForFunction(() => window.calls?.length === 1);
  const vars = await page.evaluate(() => window.calls[0].options.dynamicVariables);
  assert.equal(vars.desk, 'dental');
  assert.match(vars.opening, /^Thanks for calling the dental office! This is Byte, the AI receptionist/);
  await page.locator('.desk-call.is-listening').waitFor();
  assert.match(await page.locator('.desk-roles').innerText(), /The front desk[\s\S]*A patient/);
  await shot(page, 'call');
  await page.locator('.desk-call .voice-agent-prompts button').first().click();
  assert.deepEqual(await page.evaluate(() => window.calls[0].sent), ['I chipped a tooth. How soon can you see me?']);

  // The note appears, she says goodbye, and then she is herself and knows what happened.
  await page.evaluate(() => {
    const { options } = window.calls[0];
    options.clientTools.take_down({ kind: 'Urgent visit', who: 'Dana', what: 'chipped tooth', when: 'Monday, 8:00 AM', language: 'en' });
  });
  assert.match(await page.locator('.desk-note').innerText(), /What the owner gets[\s\S]*Urgent visit[\s\S]*Dana, chipped tooth[\s\S]*Monday, 8:00 AM/);
  await shot(page, 'note');
  await page.evaluate(() => {
    const { options } = window.calls[0];
    options.clientTools.finish_call({});
    options.onModeChange({ mode: 'speaking' });
    options.onModeChange({ mode: 'listening' });
  });
  await page.waitForFunction(() => window.calls.length === 2);
  const after = await page.evaluate(() => ({ first: window.calls[0].ended, opening: window.calls[1].options.dynamicVariables.opening }));
  assert.equal(after.first, true, 'the pretend call has hung up');
  assert.match(after.opening, /out of character/);
  await page.waitForFunction(() => window.calls[1].notes.length > 0);
  assert.match(await page.evaluate(() => window.calls[1].notes[0]), /made-up dental office[\s\S]*Dana, chipped tooth/);
  assert.equal(await page.locator('.after-desk .desk-note').count(), 1);
  await shot(page, 'after');
  await page.close();

  // Your business: a name is needed, markup is stripped, and hanging up without a word just closes.
  const phone = await open({ width: 390, height: 844 });
  await phone.locator('[data-pick="5"]').click();
  assert.equal(await phone.locator('.ab-play').isVisible(), false, 'no example call for their own business');
  await phone.locator('.ab-live').click();
  await phone.getByText('Type your business name first.').waitFor();
  await phone.locator('.ab-own [name=name]').fill('Rosa’s {{Bakery}}');
  await phone.locator('.ab-own [name=trade]').fill('Bakery');
  assert.equal(await phone.locator('.ab-live').innerText(), 'Call Rosa’s Bakery');
  await phone.locator('.ab-live').click();
  await phone.locator('.desk-call.is-listening').waitFor();
  assert.deepEqual(await phone.evaluate(() => { const { desk, business, trade } = window.calls[0].options.dynamicVariables; return [desk, business, trade]; }), ['own', 'Rosa’s Bakery', 'Bakery']);
  assert.ok(await phone.evaluate(() => document.querySelector('.desk-call').scrollWidth <= innerWidth), 'call fits a phone');
  await shot(phone, 'phone-call');
  await phone.locator('.voice-agent-call').click();
  await phone.locator('.desk-call').waitFor({ state: 'detached' });
  assert.equal(await phone.evaluate(() => window.calls.length), 1, 'a silent call does not start a sales chat');

  // Bit takes over the chat as that business's assistant.
  await phone.locator('.ab-ask input').fill('do you do birthday cakes?');
  await phone.locator('.ab-ask button').click();
  await phone.waitForFunction(() => window.calls[1]?.sent.length === 1);
  await phone.evaluate(() => { const { options } = window.calls[1]; options.onMessage({ role: 'agent', message: 'We can ask the team! What day is it for?' }); options.clientTools.take_down({ kind: 'Question', what: 'birthday cake' }); });
  assert.equal(await phone.evaluate(() => window.calls[1].options.textOnly), true);
  await phone.locator('.ab-chat').getByText('What day is it for?').waitFor();
  assert.match(await phone.locator('.ab-chat .ab-land').innerText(), /birthday cake/);
  await phone.locator('.ab-chat').scrollIntoViewIfNeeded();
  await shot(phone, 'phone-chat');

  assert.deepEqual(errors, []);
  console.log('Front desk passed: roles, call, owner note, hand-off to Byte, own business, silent hang-up and chat.');
} finally {
  await browser.close();
  await server.close();
}
