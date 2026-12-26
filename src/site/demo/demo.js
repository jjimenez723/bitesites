// "Who do you want to call?": pick a business, and Byte plays its receptionist while you play the customer. Bit does the
// same in a chat. Each one ends with what the owner gets. Used on the home page and on /agents; no framework.
//
// The live agents are the page's job:
//   onCall({ desk, from })        starts the role-play call
//   onDeskChat(desk, handlers)    returns a chat with that desk, for the box under the example
//   onTalk({ from })              opens Byte as herself, onChat({ from, text }) opens Bit as himself
import { SCENES } from './scenes.js';
import { CALLS } from './calls.js';
import { BYTE_FACE } from '../../lib/byte-face.js';
import { bitMarkup, startBitGaze } from '../../lib/bit-gaze.js';
import { cleanName } from '../../../functions/byte-openings.js';
import { isCrisisMessage } from '../../../functions/crisis-support.js';

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6v14.8c0 .8.9 1.3 1.6.8l11-7.4c.6-.4.6-1.2 0-1.6l-11-7.4C7.900 3.300 7 3.800 7 4.600z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h4v16H7zM14 4h4v16h-4z"/></svg>';
const PHONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.800 3.500 9.300 3l2 4.600-2 1.700a12 12 0 0 0 5.400 5.400l1.700-2 4.600 2-.5 2.500a2.600 2.600 0 0 1-2.700 2.100C10.500 18.800 5.200 13.500 4.700 6.200a2.600 2.600 0 0 1 2.100-2.700z"/></svg>';
const line = path => `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
const ICONS = {
  barber: line('<circle cx="6" cy="6.500" r="2.700"/><circle cx="6" cy="17.500" r="2.700"/><path d="M8.300 8 20 16.500M8.300 16 20 7.500"/>'),
  dental: line('<path d="M12 5.500c-1.600-1.300-3-1.800-4.400-1.800C5 3.700 3.500 5.800 3.500 8.400c0 2.700 1.300 3.900 1.700 6.500.4 2.700.7 5.400 2.300 5.400 1.900 0 1.700-5.300 4.500-5.300s2.600 5.300 4.500 5.300c1.600 0 1.900-2.700 2.300-5.400.4-2.600 1.700-3.800 1.700-6.500 0-2.600-1.500-4.700-4.100-4.700-1.400 0-2.800.5-4.400 1.800z"/>'),
  restaurant: line('<path d="M7 3.500v17M4 3.500v4.700a3 3 0 0 0 6 0V3.500M17 20.500v-7M17 13.500c-2 0-3-2-3-5s1.200-5 3-5z"/>'),
  contractor: line('<path d="M3 11.500 12 4l9 7.500M5.500 9.700V20h13V9.700M10 20v-5.500h4V20"/>'),
  law: line('<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5zM2.500 13a2.500 2.500 0 0 0 5 0M16.500 13a2.500 2.500 0 0 0 5 0"/>'),
  own: line('<path d="M4 10v10h16V10M3 9.500 5 4h14l2 5.500a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>')
};
const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5.500 11.500 12 5l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BARS = 34;

const escape = text => String(text).replace(/[&<>"]/g, mark => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]);
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});
const clock = seconds => `0:${String(Math.max(0, Math.round(seconds))).padStart(2, '0')}`;

const card = ([kind, what, when]) => `<span class="ab-app" aria-hidden="true">&lt;&gt;</span><span><small>${escape(kind)}<i>now</i></small><strong>${escape(what)}</strong><span>${escape(when)}</span></span>`;

const roles = (who, verb) => `
    <div class="ab-roles">
      <p><small>${who} plays</small><b data-role="${verb}-a"></b><span data-role="${verb}-b"></span></p>
      <i aria-hidden="true"></i>
      <p><small data-role="${verb}-you">You play</small><b data-role="${verb}-c"></b><span data-role="${verb}-d"></span></p>
    </div>`;

const markup = () => `
<p class="ab-q" id="ab-q">Who do you want to call?</p>
<div class="ab-picks" role="group" aria-labelledby="ab-q">
  ${SCENES.map((scene, i) => `<button type="button" data-pick="${i}" aria-pressed="${i === 0}">${ICONS[scene.id]}<span><b>${scene.label}</b><small>${scene.reason}</small></span></button>`).join('')}
</div>
<div class="ab-grid">
  <article class="ab-card ab-call" data-state="ringing" aria-label="Byte, on the phone">
    <header><strong>Byte</strong><span>on the phone</span></header>
    ${roles('Byte', 'call')}
    <div class="ab-stage">
      <div class="ab-face"><i></i><i></i><i></i><span class="byte-avatar">${BYTE_FACE}</span></div>
      <div class="ab-bars" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
      <div class="ab-under"><div class="ab-say"><small></small><p></p></div><div class="ab-land" aria-live="polite"></div>
        <form class="ab-own" hidden>
          <label>What’s your business called?<input type="text" name="name" maxlength="40" autocomplete="organization"></label>
          <label>What do you do?<input type="text" name="trade" maxlength="40" autocomplete="off" placeholder="Bakery, gym, auto repair"></label>
          <p aria-live="polite"></p>
        </form>
      </div>
    </div>
    <div class="ab-acts">
      <button type="button" class="ab-live">${PHONE}<span></span></button>
      <button type="button" class="ab-play">${PLAY}<span></span></button>
    </div>
    <p class="ab-fine">Just a demo, so nothing really gets booked. It uses your mic. <button type="button" class="ab-self" data-self="byte">Ask Byte about BiteSites instead</button></p>
  </article>
  <article class="ab-card ab-chat" aria-label="Bit, on a website">
    <header><strong>Bit</strong><span>on the website</span></header>
    ${roles('Bit', 'chat')}
    <div class="ab-stage">
      <span class="ab-bit"><span class="bit-mascot"><span class="bit-mascot-art">${bitMarkup('ab-bit')}</span></span></span>
      <div class="ab-log" aria-live="polite"></div>
    </div>
    <div class="ab-land" aria-live="polite"></div>
    <form class="ab-ask">
      <input type="text" name="message" maxlength="300" autocomplete="off" aria-label="Your message to Bit, as a customer">
      <button type="submit" aria-label="Send to Bit">${SEND}</button>
    </form>
    <p class="ab-fine"><span></span> <button type="button" class="ab-self" data-self="bit">Ask Bit about BiteSites instead</button></p>
  </article>
</div>`;

/** A desk chat that can be typed into straight away, while the code for it is still loading. */
export const deskChatWith = load => (desk, handlers) => {
  const chat = load().then(({ chatFrontDesk }) => chatFrontDesk(desk, handlers));
  return {
    send: text => chat.then(ready => ready.send(text)).catch(() => handlers.onFailed()),
    close: () => { chat.then(ready => ready.close()).catch(() => {}); }
  };
};

export function startDemo(root, { onCall, onDeskChat, onTalk, onChat, onWarm = () => {}, onUse = () => {}, assets = '/home-assets/calls/' } = {}) {
  root.innerHTML = markup();
  const $ = selector => root.querySelector(selector);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const call = $('.ab-call'), chat = $('.ab-chat');
  const say = call.querySelector('.ab-say p'), who = call.querySelector('.ab-say small');
  const play = $('.ab-play'), bars = [...root.querySelectorAll('.ab-bars i')];
  const callLand = call.querySelector('.ab-land'), chatLand = chat.querySelector('.ab-land');
  const log = $('.ab-log'), face = $('.ab-face'), form = $('.ab-ask'), own = $('.ab-own'), live = $('.ab-live');
  const chatFine = chat.querySelector('.ab-fine span'), ownError = own.querySelector('p');
  const stopGaze = startBitGaze($('.ab-bit'));

  let scene = SCENES[0], audio = null, frame = 0, line = -1, words = [], seen = false, chatRun = null, used = false, deskChat = null, waiting = null;

  const label = (html, text) => { play.innerHTML = `${html}<span>${text}</span>`; };
  const land = (box, lines) => { box.innerHTML = `<p>What the owner gets</p><div class="ab-note">${card(lines)}</div>`; };

  /* ---- Who is who. In the recorded example the customer is someone else, so the card says so. ---- */
  const role = (key, text) => { root.querySelector(`[data-role="${key}"]`).textContent = text; };
  const mine = () => ({ name: cleanName(own.name.value), trade: cleanName(own.trade.value) });
  const desk = () => (scene.id === 'own'
    ? { id: 'own', business: mine().name, trade: mine().trade, hello: scene.hello, say: scene.say, byte: ['The receptionist', `at ${mine().name}`], you: scene.you, label: scene.label }
    : { id: scene.id, business: scene.business, trade: scene.trade, hello: scene.hello, say: scene.say, byte: scene.byte, you: scene.you, label: scene.label });

  function showRoles(example = false) {
    const at = scene.id === 'own' && mine().name ? `at ${mine().name}` : scene.byte[1];
    role('call-a', scene.byte[0]); role('call-b', at);
    role('call-you', example ? 'The caller' : 'You play');
    role('call-c', example ? scene.lead[1].split(',')[0].replace(/^\d.*/, 'A homeowner') : scene.you[0]);
    role('call-d', example ? 'a made-up customer' : scene.you[1]);
    role('chat-a', scene.id === 'own' ? 'Your assistant' : 'The assistant'); role('chat-b', scene.id === 'own' ? at.replace(/^at /, 'on the site of ').replace('on the site of your business', 'on your website') : `on ${scene.byte[1].replace(/^at /, '')}’s website`);
    role('chat-c', scene.you[0]); role('chat-d', scene.id === 'own' ? 'on your website' : scene.you[1]);
  }

  /* ---- Byte: the recorded call, with captions, bars and a mouth that follow the sound ---- */
  const setBars = level => bars.forEach((bar, i) => {
    const centre = 1 - Math.abs(i - (BARS - 1) / 2) / (BARS / 2);
    const wobble = 0.5 + 0.5 * Math.sin(i * 2.3 + performance.now() / 90 + i * i);
    bar.style.transform = `scaleY(${(0.08 + level * (0.25 + centre * 0.75) * (0.35 + wobble * 0.65)).toFixed(3)})`;
  });

  function idleCall() {
    cancelAnimationFrame(frame);
    if (audio) { audio.pause(); audio.removeAttribute('src'); audio = null; }
    line = -1;
    call.dataset.state = 'ringing';
    call.dataset.who = '';
    call.classList.toggle('is-own', scene.id === 'own');
    own.hidden = scene.id !== 'own';
    play.hidden = scene.id === 'own';
    live.querySelector('span').textContent = scene.id === 'own' ? 'Call my business' : `Call ${scene.business}`;
    who.textContent = 'Try saying';
    say.textContent = `“${scene.say[0]}”`;
    showRoles();
    face.style.setProperty('--open', 0);
    face.querySelector('.byte-avatar').classList.remove('is-speaking');
    bars.forEach(bar => { bar.style.transform = 'scaleY(.08)'; });
    callLand.innerHTML = '';
    if (CALLS[scene.id]) label(PLAY, `Hear an example <em>${clock(CALLS[scene.id].seconds)}</em>`);
  }

  function endCall() {
    cancelAnimationFrame(frame);
    call.dataset.state = 'done';
    face.querySelector('.byte-avatar').classList.remove('is-speaking');
    bars.forEach(bar => { bar.style.transform = 'scaleY(.08)'; });
    land(callLand, scene.lead);
    label(PLAY, 'Play it again');
    onUse('Demo: call finished', scene.id);
  }

  function follow() {
    frame = requestAnimationFrame(follow);
    const { lines, level } = CALLS[scene.id];
    const now = audio.currentTime;
    const current = lines.findIndex(([from, to]) => now >= from - 0.08 && now < to + 0.2);
    if (current !== line && current >= 0) {
      line = current;
      const [speaker, text] = scene.call[current];
      call.dataset.who = speaker;
      who.textContent = speaker === 'byte' ? `Byte, ${scene.byte[0].toLowerCase()}` : 'The caller';
      say.innerHTML = text.split(' ').map(word => `<span>${escape(word)}</span>`).join(' ');
      words = [...say.children];
      face.querySelector('.byte-avatar').classList.toggle('is-speaking', speaker === 'byte');
    }
    if (line >= 0) {
      const [from, to] = lines[line];
      const spoken = still ? 1 : (now - from + 0.12) / (to - from) * scene.call[line][1].length;
      let count = 0;
      words.forEach((word, i) => { word.classList.toggle('on', still || count <= spoken); count += scene.call[line][1].split(' ')[i].length + 1; });
    }
    const loud = Number(level[Math.floor(now * 20)] || 0) / 9;
    setBars(audio.paused ? 0 : loud);
    face.style.setProperty('--open', call.dataset.who === 'byte' && !audio.paused ? loud.toFixed(2) : 0);
    const left = audio.duration ? audio.duration - now : CALLS[scene.id].seconds;
    const time = play.querySelector('em');
    if (time) time.textContent = clock(left);
  }

  function toggleCall() {
    if (audio && !audio.ended && !audio.paused) { audio.pause(); label(PLAY, 'Keep listening <em></em>'); return; }
    if (audio && !audio.ended && audio.currentTime > 0) { audio.play(); label(PAUSE, 'Pause <em></em>'); return; }
    idleCall();
    audio = new Audio(`${assets}${scene.id}.mp3`);
    const mine = audio;
    audio.addEventListener('ended', () => { if (audio === mine) endCall(); });
    audio.play().then(() => {
      if (audio !== mine) return;
      call.dataset.state = 'talking';
      showRoles(true);
      who.textContent = scene.when;
      say.textContent = `${scene.why === 'You’re closed' ? 'The shop is closed' : scene.why.replace('You’re', 'The crew is')}. The phone rings.`;
      label(PAUSE, 'Pause <em></em>');
      follow();
    }).catch(() => { if (audio === mine) { idleCall(); say.textContent = 'That recording didn’t load. Tap to try again.'; } });
    used = true;
    onUse('Demo: call played', scene.id);
  }

  /* ---- Bit: the same business, in a chat. The visitor can tap the reply, or it picks for them ---- */
  const bubble = (role, text) => { log.insertAdjacentHTML('beforeend', `<div class="ab-msg ${role}">${escape(text)}</div>`); };

  async function runChat() {
    chatRun?.abort(new DOMException('restarted', 'AbortError'));
    const run = chatRun = new AbortController();
    const { signal } = run;
    log.innerHTML = '';
    chatLand.innerHTML = '';
    form.message.placeholder = 'Type as the customer';
    chatFine.textContent = scene.id === 'own' ? 'Just a demo, so nothing really gets booked.' : 'An example chat. Type to take over as the customer.';
    if (scene.id === 'own') { bubble('bit', mine().name ? `Hi, welcome to ${mine().name}! What can I help with?` : 'Tell me what your business is called, then ask me what your customers always ask.'); return; }
    let pick = '';
    const fill = text => text.replace('{pick}', pick);
    try {
      for (const [role, value] of scene.chat) {
        if (role === 'pick') {
          const row = document.createElement('div');
          row.className = 'ab-chips';
          row.innerHTML = value.map(choice => `<button type="button">${choice}</button>`).join('');
          log.append(row);
          pick = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => { row.firstChild.classList.add('press'); setTimeout(() => resolve(value[0]), 260); }, still ? 0 : 3600);
            signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
            row.addEventListener('click', event => { const chip = event.target.closest('button'); if (chip) { clearTimeout(timer); onUse('Demo: chat reply tapped', scene.id); resolve(chip.textContent); } });
          });
          row.remove();
          bubble('visitor', pick);
        } else {
          if (role === 'bit' && !still) {
            log.insertAdjacentHTML('beforeend', '<div class="ab-msg bit typing"><i></i><i></i><i></i></div>');
            await wait(950, signal);
            log.lastElementChild.remove();
          }
          bubble(role, fill(value));
        }
        if (!still) await wait(role === 'bit' ? 700 : 520, signal);
      }
      land(chatLand, scene.chatLead.map(fill));
    } catch (error) {
      if (error?.name !== 'AbortError') throw error;
    }
  }

  /* The visitor types, and Bit answers in the card as that business's assistant. */
  function takeOver(text) {
    if (!deskChat) {
      chatRun?.abort(new DOMException('taken over', 'AbortError'));
      log.innerHTML = '';
      chatLand.innerHTML = '';
      const settle = () => { clearTimeout(waiting); log.querySelector('.typing')?.remove(); };
      deskChat = onDeskChat(desk(), {
        onReply: reply => { settle(); bubble('bit', reply); },
        onNote: note => { land(chatLand, [note.kind, note.what, note.when]); onUse('Demo: chat note taken', scene.id); },
        onFailed: () => { settle(); bubble('bit', 'I lost my connection there. Try that once more?'); deskChat = null; }
      });
      chatFine.textContent = 'Live. Just a demo, so nothing really gets booked.';
      onUse('Demo: chat taken over', scene.id);
    }
    bubble('visitor', text);
    clearTimeout(waiting);
    waiting = setTimeout(() => log.insertAdjacentHTML('beforeend', '<div class="ab-msg bit typing"><i></i><i></i><i></i></div>'), 350);
    while (log.scrollHeight > log.clientHeight + 4 && log.children.length > 2) log.firstElementChild.remove();
    deskChat.send(text);
  }
  const dropChat = () => { clearTimeout(waiting); deskChat?.close(); deskChat = null; };

  /** A name is needed before anyone can answer as that business. */
  function named() {
    if (scene.id !== 'own' || mine().name) { ownError.textContent = ''; return true; }
    ownError.textContent = 'Type your business name first.';
    own.name.focus();
    return false;
  }

  function choose(index) {
    const playing = audio && !audio.paused && !audio.ended;
    scene = SCENES[index];
    root.querySelectorAll('[data-pick]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    dropChat();
    idleCall();
    if (scene.id === 'own') { if (matchMedia('(hover: hover)').matches) own.name.focus({ preventScroll: true }); }
    else if (playing || used) toggleCall(); // they have already asked for sound once, so a new business plays straight away
    if (seen) runChat();
  }

  const onClick = event => {
    const pick = event.target.closest('[data-pick]');
    if (pick) { onUse('Demo: business picked', SCENES[pick.dataset.pick].id); choose(Number(pick.dataset.pick)); return; }
    if (event.target.closest('.ab-play')) toggleCall();
    const dial = event.target.closest('.ab-live');
    if (dial && named()) { idleCall(); onUse('Demo: role-play call', scene.id); onCall?.({ desk: desk(), from: dial }); }
    const self = event.target.closest('.ab-self');
    if (self) { idleCall(); if (self.dataset.self === 'byte') onTalk?.({ from: self }); else onChat?.({ from: self, text: '' }); }
  };
  const onSubmit = event => {
    event.preventDefault();
    if (event.target === own) { if (named()) live.focus(); return; }
    const text = form.message.value.trim();
    if (!text) { form.message.focus(); return; }
    // Someone in trouble gets the real window, which answers with a number to call and no AI.
    if (isCrisisMessage(text)) { form.message.value = ''; onChat?.({ from: form.querySelector('button'), text }); return; }
    if (!named()) return;
    form.message.value = '';
    takeOver(text);
  };
  const onType = () => { ownError.textContent = ''; dropChat(); showRoles(); live.querySelector('span').textContent = mine().name ? `Call ${mine().name}` : 'Call my business'; };
  const onNamed = () => { if (seen) runChat(); };
  const onIntent = event => { if (event.target.closest('.ab-live,.ab-ask')) onWarm('desk'); else if (event.target.closest('.ab-self')) onWarm(event.target.closest('.ab-self').dataset.self); };

  root.addEventListener('click', onClick);
  form.addEventListener('submit', onSubmit);
  own.addEventListener('submit', onSubmit);
  own.addEventListener('input', onType);
  own.addEventListener('change', onNamed);
  root.addEventListener('pointerover', onIntent);
  root.addEventListener('focusin', onIntent);
  const watcher = new IntersectionObserver(([entry]) => {
    root.classList.toggle('asleep', !entry.isIntersecting);
    if (entry.isIntersecting && !seen && entry.intersectionRatio > 0.3) { seen = true; runChat(); }
  }, { threshold: [0, 0.35] });
  watcher.observe(chat);
  // Nobody wants a voice from a card they have scrolled past.
  const leaving = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && audio && !audio.paused) toggleCall(); });
  leaving.observe(call);
  idleCall();

  return () => {
    idleCall();
    dropChat();
    chatRun?.abort(new DOMException('closed', 'AbortError'));
    watcher.disconnect();
    leaving.disconnect();
    stopGaze();
    root.removeEventListener('click', onClick);
    root.removeEventListener('pointerover', onIntent);
    root.removeEventListener('focusin', onIntent);
    root.innerHTML = '';
  };
}
