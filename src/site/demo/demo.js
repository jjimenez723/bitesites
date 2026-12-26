// "Hear it answer your phone": pick a business, Byte takes an example call out loud and Bit takes an example chat, and
// each one ends with what lands on the owner's phone. Used on the home page and on /agents; no framework.
// The live agents are the page's job: onTalk({ scene, from }) opens Byte, onChat({ scene, from, text }) opens Bit.
import { SCENES } from './scenes.js';
import { CALLS } from './calls.js';
import { BYTE_FACE } from '../../lib/byte-face.js';
import { bitMarkup, startBitGaze } from '../../lib/bit-gaze.js';

const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6v14.8c0 .8.9 1.3 1.6.8l11-7.4c.6-.4.6-1.2 0-1.6l-11-7.4C7.900 3.300 7 3.800 7 4.600z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h4v16H7zM14 4h4v16h-4z"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2.500" width="8" height="13" rx="4"/><path d="M5 11.500a7 7 0 0 0 14 0M12 18.500V22" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>';
const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5.500 11.500 12 5l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BARS = 34;

const escape = text => String(text).replace(/[&<>"]/g, mark => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[mark]);
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
});
const clock = seconds => `0:${String(Math.max(0, Math.round(seconds))).padStart(2, '0')}`;

const card = ([kind, what, when]) => `<span class="ab-app" aria-hidden="true">&lt;&gt;</span><span><small>${escape(kind)}<i>now</i></small><strong>${escape(what)}</strong><span>${escape(when)}</span></span>`;

const markup = () => `
<div class="ab-picks" role="group" aria-label="Pick your kind of business">
  ${SCENES.map((scene, i) => `<button type="button" data-pick="${i}" aria-pressed="${i === 0}">${scene.label}</button>`).join('')}
</div>
<div class="ab-grid">
  <article class="ab-card ab-call" data-state="ringing" aria-label="Byte, on the phone">
    <header><strong>Byte</strong><span>answers your phone</span></header>
    <div class="ab-stage">
      <div class="ab-face"><i></i><i></i><i></i><span class="byte-avatar">${BYTE_FACE}</span></div>
      <div class="ab-bars" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
      <div class="ab-under"><div class="ab-say"><small></small><p></p></div><div class="ab-land" aria-live="polite"></div></div>
    </div>
    <div class="ab-acts">
      <button type="button" class="ab-play">${PLAY}<span></span></button>
      <button type="button" class="ab-live">${MIC}<span>Talk to Byte live</span></button>
    </div>
    <p class="ab-fine">Example call with a made-up customer. Going live uses your mic.</p>
  </article>
  <article class="ab-card ab-chat" aria-label="Bit, on your website">
    <header><strong>Bit</strong><span>answers on your website</span></header>
    <div class="ab-stage">
      <span class="ab-bit"><span class="bit-mascot"><span class="bit-mascot-art">${bitMarkup('ab-bit')}</span></span></span>
      <div class="ab-log"></div>
    </div>
    <div class="ab-land" aria-live="polite"></div>
    <form class="ab-ask">
      <input type="text" name="message" maxlength="500" autocomplete="off" aria-label="Your message to Bit">
      <button type="submit" aria-label="Send to Bit">${SEND}</button>
    </form>
    <p class="ab-fine">Example chat. Type to talk to the real Bit.</p>
  </article>
</div>`;

export function startDemo(root, { onTalk, onChat, onWarm = () => {}, onUse = () => {}, assets = '/home-assets/calls/' } = {}) {
  root.innerHTML = markup();
  const $ = selector => root.querySelector(selector);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const call = $('.ab-call'), chat = $('.ab-chat');
  const say = call.querySelector('.ab-say p'), who = call.querySelector('.ab-say small');
  const play = $('.ab-play'), bars = [...root.querySelectorAll('.ab-bars i')];
  const callLand = call.querySelector('.ab-land'), chatLand = chat.querySelector('.ab-land');
  const log = $('.ab-log'), face = $('.ab-face'), form = $('.ab-ask');
  const stopGaze = startBitGaze($('.ab-bit'));

  let scene = SCENES[0], audio = null, frame = 0, line = -1, words = [], seen = false, chatRun = null, used = false;

  const label = (html, text) => { play.innerHTML = `${html}<span>${text}</span>`; };
  const land = (box, lines) => { box.innerHTML = `<p>Lands on your phone</p><div class="ab-note">${card(lines)}</div>`; };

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
    who.textContent = scene.when;
    say.textContent = `${scene.why}. Your phone rings.`;
    face.style.setProperty('--open', 0);
    face.querySelector('.byte-avatar').classList.remove('is-speaking');
    bars.forEach(bar => { bar.style.transform = 'scaleY(.08)'; });
    callLand.innerHTML = '';
    label(PLAY, `Let Byte answer <em>${clock(CALLS[scene.id].seconds)}</em>`);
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
      who.textContent = speaker === 'byte' ? 'Byte' : 'Caller';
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
      who.textContent = 'Byte is picking up';
      say.textContent = 'Ring, ring.';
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
    form.message.placeholder = 'Ask Bit anything';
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

  function choose(index) {
    const playing = audio && !audio.paused && !audio.ended;
    scene = SCENES[index];
    root.querySelectorAll('[data-pick]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    idleCall();
    if (playing || used) toggleCall(); // they have already asked for sound once, so a new business plays straight away
    if (seen) runChat();
  }

  const onClick = event => {
    const pick = event.target.closest('[data-pick]');
    if (pick) { onUse('Demo: business picked', SCENES[pick.dataset.pick].id); choose(Number(pick.dataset.pick)); return; }
    if (event.target.closest('.ab-play')) toggleCall();
    const live = event.target.closest('.ab-live');
    if (live) { idleCall(); onTalk?.({ scene, from: live }); }
  };
  const onSubmit = event => {
    event.preventDefault();
    const text = form.message.value.trim();
    form.message.value = '';
    onChat?.({ scene, text, from: form.querySelector('button') });
  };
  const onIntent = event => { if (event.target.closest('.ab-live')) onWarm('byte'); else if (event.target.closest('.ab-ask')) onWarm('bit'); };

  root.addEventListener('click', onClick);
  form.addEventListener('submit', onSubmit);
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
