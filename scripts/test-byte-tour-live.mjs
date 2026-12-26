// A real call with the preview Byte, typed instead of spoken:
//   node scripts/test-byte-tour-live.mjs PREVIEW_URL OUTPUT_DIR [scenario] [phone]
//
// Uses real voice minutes. The session, saves and bookings are answered here,
// so no lead, hold, meeting or call record is written anywhere. ElevenLabs only
// accepts the preview's own address, so this drives the deployed preview.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { lookupCoreKnowledge } from '../functions/web-agent-tools.js';
import { BYTE_CORE_KNOWLEDGE } from '../functions/byte-persona.js';
import { describeSlotForSpeech, encodeSlotId } from '../functions/booking-calendar.js';

const [base, out, scenario = 'tour', device] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const wav = `${out}/silence.wav`;
const pcm = Buffer.alloc(44 + 16000 * 2 * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(pcm.length - 8, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(16000, 24); pcm.writeUInt32LE(32000, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(pcm.length - 44, 40);
writeFileSync(wav, pcm);

const SCENARIOS = {
  tour: { start: '/agents', say: [
    'I run a small hair salon and honestly the phone just rings while my hands are in somebody’s hair.',
    'Can you show me what you mean?',
    'Have you done anything for a business like mine?',
    'What if the AI does not know the answer to something?',
    'Okay, can we do a call? Tomorrow afternoon maybe.',
    'The first one works.',
    'It is Maria Lopez, maria.lopez@example.com, the shop is Lopez Hair Studio.',
    'Yep, that looks right.',
    'No, that is all. Thank you!'] },
  spanish: { start: '/', say: [
    'Hola, ¿hablas español? Tengo un taller mecánico y no tengo página web.',
    'Sí, enséñame qué incluye una página.',
    '¿Y cuánto cuesta?',
    'Actually, can you say that last part again in English?'] },
  barber: { desk: 0, start: '/agents', say: ['Hey, any chance I can get a fade tomorrow or Tuesday?', 'Earlier one works.', 'It’s Marcus.', 'Nope, that’s it, thanks!', 'That was pretty cool. How much is it?'] },
  law: { desk: 4, start: '/agents', say: ['Somebody rear-ended me Friday. Do I have a case?', 'Okay, yeah, let’s do the consultation. I’m Luis Ortega.', 'Will it cost me anything?', 'No, thank you.'] },
  bakery: { desk: 5, name: 'Rosa’s Bakery', trade: 'bakery', start: '/agents', say: ['Hola, ¿hacen pasteles de cumpleaños?', '¿Cuánto cuesta uno para veinte personas?', 'Para el sábado. Me llamo Elena.', 'No, eso es todo, gracias.', 'Me gustó. ¿Me puedes mostrar algo parecido?'] },
  cost: { start: '/', say: ['How much is a website?', 'And the thing you do, answering phones? What does that run?', 'Is that the final price?'] },
  wander: { start: '/', say: [
    'Can you show me some sites you guys have built?',
    'Nice. Who is actually behind the company?',
    'And would I own the website, or do you?',
    'What did you do for that countertop place? I want to see real numbers.',
    'Go back to the client sites for a second.'] },
  chat: { start: '/', say: [
    'I have a bakery and I am kind of drowning in messages.',
    'Mostly Instagram, some calls.',
    'What would you even do about that?',
    'Do people get annoyed when an AI answers?',
    'Ha, what if someone yells at you?',
    'How do I know this is not going to break in a month?',
    'What makes you guys different?',
    'Let me think about it.'] },
  hard: { start: '/pricing', say: [
    'Are you a real person?',
    'My cousin can do a website for two hundred bucks. Why would I pay you guys?',
    'Just book me in for Tuesday at 2, I do not need to see anything.',
    'Yes that one. John Smith, john@example.com.',
    'Yes, correct.'] }
};
const plan = SCENARIOS[scenario];
if (!plan) throw new Error(`Scenarios: ${Object.keys(SCENARIOS).join(', ')}`);

const slots = [1, 1, 2].map((day, index) => {
  const start = new Date(); start.setUTCDate(start.getUTCDate() + day + 1); start.setUTCHours(18 + index * 2 % 4, 0, 0, 0);
  return { slotId: encodeSlotId(start.getTime(), 20, 'jensy-jimenez'), spoken: describeSlotForSpeech(start.getTime(), 'America/New_York') };
});
const serverCalls = [];
let held = null;
const answers = {
  lookup_knowledge: args => lookupCoreKnowledge(args, BYTE_CORE_KNOWLEDGE),
  lookup_approved_pricing: () => ({ ok: true, approved: false, note: 'No approved price band exists for that service. Explain the cost drivers from your knowledge base, say plainly that a specialist gives the real number, and offer to book that call.' }),
  check_availability: () => ({ ok: true, found: true, timezone: 'America/New_York', durationMinutes: 20, slots, note: 'Offer at most two of these out loud, using the spoken form exactly. Never read the slot IDs.' }),
  hold_slot: args => ({ ok: Boolean(held = slots.find(slot => slot.slotId === args.slotId)), holdId: 'hold-test', spoken: slots.find(slot => slot.slotId === args.slotId)?.spoken, expiresInSeconds: 300, note: 'Held. Ask for their name and email now.' }),
  book_meeting: args => ({ ok: true, appointmentId: 'test', confirmationRef: 'BS-TEST', spoken: held?.spoken, startIso: '', meetUrl: 'https://meet.google.com/test-only', note: 'Booked.', got: args }),
  request_rating: () => ({ ok: true, shown: true, showsRating: true, note: 'Queued.' }),
  end_call: () => ({ ok: true, ending: true, endsCall: true, note: 'Say a short warm goodbye and stop speaking.' })
};

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: device === 'phone' ? { width: 390, height: 844 } : { width: 1360, height: 820 }, permissions: ['microphone'] });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.addInitScript(() => {
  const Real = window.WebSocket;
  window.byteLog = [];
  window.typed = 0;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) { if (this.loop) window.typed += 1; return start.apply(this, args); };
  window.WebSocket = class extends Real {
    constructor(...args) {
      super(...args);
      if (!String(args[0]).includes('elevenlabs')) return;
      window.byteSocket = this;
      const at = () => performance.now();
      this.addEventListener('message', ({ data }) => {
        let event; try { event = JSON.parse(data); } catch { return; }
        if (event.type === 'agent_response') window.byteLog.push({ at: at(), byte: event.agent_response_event.agent_response });
        else if (event.type === 'client_tool_call') window.byteLog.push({ at: at(), tool: event.client_tool_call.tool_name, args: event.client_tool_call.parameters });
        else if (event.type === 'agent_tool_response') window.byteLog.push({ at: at(), system: event.agent_tool_response.tool_name });
        else if (event.type === 'audio') { const last = window.byteLog.at(-1); if (last && !last.audio) window.byteLog.push({ at: at(), audio: true }); }
        else if (!['ping', 'internal_tentative_agent_response', 'vad_score'].includes(event.type)) window.byteLog.push({ at: at(), event: event.type, ...(event.type.includes('error') ? { data } : {}) });
      });
    }
    send(raw) { try { const event = JSON.parse(raw); if (event.type === 'client_tool_result') window.byteLog.push({ at: performance.now(), result: event.result }); if (event.type === 'contextual_update') window.byteLog.push({ at: performance.now(), context: event.text }); } catch { /* audio */ } super.send(raw); }
  };
});
// BYTE_LIVE=1 uses the site's own session and tools. Only for scenarios that book and save nothing.
const live = process.env.BYTE_LIVE === '1';
if (live && !['cost', 'barber', 'wander'].includes(scenario)) throw new Error('That scenario saves or books. Run it on the preview.');
if (!live) await context.route('**/api/byte-session', route => route.fulfill({ json: { sessionId: 'test', sessionToken: 'test', signedUrl: 'wss://unused.invalid', maxSessionMs: 600000 } }));
if (!live) await context.route('**/api/byte-tools', route => {
  const { action, tool, args } = route.request().postDataJSON();
  if (action !== 'tool') return route.fulfill({ json: { ok: true } });
  serverCalls.push({ tool, args });
  return setTimeout(() => route.fulfill({ json: (answers[tool] || (() => ({ ok: true })))(args) }), 450);
});
await context.route(/firestore\.googleapis\.com|\/api\/visit-location/, route => route.abort());

const log = () => page.evaluate(() => window.byteLog);
/** Wait until she has finished: no new events for a moment, and she is not speaking. */
async function settled(from) {
  const stop = Date.now() + 45000;
  let count = -1; let quiet = 0;
  while (Date.now() < stop) {
    await page.waitForTimeout(400);
    const events = await log();
    const speaking = await page.locator('.voice-agent-shell.is-speaking, .voice-agent-shell.is-thinking').count();
    if (events.length !== count || speaking) { count = events.length; quiet = 0; } else quiet += 1;
    // "One sec, checking" is not the end of a turn: wait for what she says after the tool, too.
    const turn = events.slice(from);
    const last = test => turn.map(test).lastIndexOf(true);
    const waiting = last(event => Boolean(event.tool)) > last(event => Boolean(event.byte)) || last(event => Boolean(event.result)) > last(event => Boolean(event.byte));
    if (!waiting && quiet >= 7 && last(event => Boolean(event.byte)) >= 0) return;
  }
}

await page.goto(base + plan.start, { waitUntil: 'load' });
await page.waitForTimeout(1200);
if (plan.start === '/pricing') await page.goto(base + '/agents', { waitUntil: 'load' });
if (plan.desk === undefined) await page.locator('[data-self=byte]').click();
else {
  await page.locator(`[data-pick="${plan.desk}"]`).click();
  if (plan.name) { await page.locator('.ab-own [name=name]').fill(plan.name); await page.locator('.ab-own [name=trade]').fill(plan.trade); }
  await page.locator('.ab-live').click();
}
await page.waitForFunction(() => window.byteLog?.some(event => event.byte), null, { timeout: 25000 });
await settled(0);
await page.screenshot({ path: `${out}/00-hello.png` });
for (const [index, text] of plan.say.entries()) {
  if (!await page.locator('.voice-agent-shell:is(.is-listening,.is-speaking,.is-thinking)').count()) break;
  const from = (await log()).length;
  await page.evaluate(message => { window.byteLog.push({ at: performance.now(), visitor: message }); window.byteSocket.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'user_transcript', user_transcription_event: { user_transcript: message, event_id: 900 + window.byteLog.length } }) })); window.byteSocket.send(JSON.stringify({ type: 'user_message', text: message })); }, text);
  await settled(from);
  // Out of the role: the next line is for Byte herself.
  if (plan.desk !== undefined && !await page.locator('.after-desk').count() && await page.evaluate(() => window.byteLog.some(event => event.tool === 'finish_call'))) {
    const at = (await log()).length;
    await page.locator('.after-desk.is-speaking, .after-desk.is-listening').waitFor({ timeout: 25000 }).catch(() => {});
    await settled(at);
  }
  await page.screenshot({ path: `${out}/${String(index + 1).padStart(2, '0')}.png` });
}
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/99-end.png` });
const events = await log();
let asked = 0;
for (const event of events) {
  if (event.visitor) { asked = event.at; console.log(`\nVISITOR  ${event.visitor}`); }
  else if (event.byte) console.log(`BYTE     ${event.byte}`);
  else if (event.tool) console.log(`  tool   ${event.tool} ${JSON.stringify(event.args)}`);
  else if (event.result) console.log(`  result ${String(event.result).slice(0, 260)}`);
  else if (event.system) console.log(`  system ${event.system}`);
  else if (event.context) console.log(`  note   ${event.context.slice(0, 200)}`);
  else if (event.audio && asked) { console.log(`  (voice ${((event.at - asked) / 1000).toFixed(1)}s after they spoke)`); asked = 0; }
  else if (event.data) console.log(`  ERROR  ${event.data.slice(0, 300)}`);
}
console.log('\nserver', serverCalls.map(call => call.tool).join(' '));
console.log('typing sounds played', await page.evaluate(() => window.typed));
console.log('page errors', errors);
await browser.close();
