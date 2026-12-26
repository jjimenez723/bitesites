// "Every inquiry gets a next step": one example call, from the first ring to a booked visit, beside what happens
// without anyone to answer it. Used on the home page (home/story-entry.js) and on /services/lead-recovery; no framework.
// It plays once when it scrolls into view, then waits. Picking a step stops it. The call is the contractor example
// from the Byte demo (src/site/demo/scenes.js), so keep the two telling the same story.
export const STEPS = [
  { when: 'Monday, 11:05 AM', title: 'The phone rings.', text: 'A homeowner has a leak. You’re up on a roof.', without: 'Same leak, same roof. Nobody can pick up.' },
  { when: 'Seconds later', title: 'It gets answered.', text: 'Your AI receptionist finds out what’s wrong and where.', without: 'It rings out and goes to voicemail.' },
  { when: '11:06 AM', title: 'You get the details.', text: 'Who, where and how urgent, in one alert.', without: 'They hang up and call the next roofer.' },
  { when: 'Today, 2:00 PM', title: 'The visit is booked.', text: 'It’s on your calendar before you’re off the ladder.', without: 'Someone else is at 14 Maple Street.' }
];
const HOLD = 3800; // must match the bar animation in story.css

const steps = STEPS.map((step, i) => `<li><button type="button" data-step="${i}" aria-pressed="${i === 0}"><span class="st-bar"><i></i></span><span class="st-say"><small>${step.when}</small><strong>${step.title}</strong><span>${step.text}</span></span></button></li>`).join('');

const KEY = '<svg viewBox="0 0 24 24"><path d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
const icon = (path, box = 24) => `<svg viewBox="0 0 ${box} ${box}">${path}</svg>`;
const line = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const MIC = icon(`<g ${line}><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/><path d="M4 4l16 16"/></g>`);
const SPEAKER = icon(`<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path ${line} d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>`);
const PAD = icon([5, 12, 19].map(y => [5, 12, 19].map(x => `<circle cx="${x}" cy="${y}" r="2" fill="currentColor"/>`).join('')).join(''));
const BUBBLE = icon('<path fill="currentColor" d="M12 4c5 0 9 3.2 9 7.2s-4 7.2-9 7.2c-.9 0-1.8-.1-2.6-.3L5 20.5l1-3.7c-1.9-1.3-3-3.3-3-5.6C3 7.2 7 4 12 4z"/>');
const ALARM = icon(`<g ${line}><circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2.5 1.5M4 6l3-2.5M20 6l-3-2.5"/></g>`);
const TORCH = icon('<path fill="currentColor" d="M8 3h8v2.5H8zM8 7h8l-2 4v9.5h-4V11z"/>');
const CAMERA = icon(`<path fill="currentColor" d="M4 7.5h3.5L9 5.5h6l1.5 2H20c.6 0 1 .4 1 1V18c0 .6-.4 1-1 1H4c-.6 0-1-.4-1-1V8.5c0-.6.4-1 1-1z"/><circle cx="12" cy="13" r="3.4" fill="#3b3832"/>`);
// Signal, wifi and battery, as on any phone.
const STATUS = '<svg viewBox="0 0 66 13"><g fill="currentColor"><rect y="8" width="3" height="5" rx="1"/><rect x="4.6" y="5.5" width="3" height="7.5" rx="1"/><rect x="9.2" y="3" width="3" height="10" rx="1"/><rect x="13.8" width="3" height="13" rx="1"/><path d="M29.5 2.2c2.8 0 5.3 1.1 7.1 2.9l-1.5 1.5a7.9 7.9 0 0 0-11.2 0l-1.5-1.5a10 10 0 0 1 7.1-2.9zm0 4.2c1.6 0 3.1.7 4.1 1.7l-1.5 1.5a3.7 3.7 0 0 0-5.2 0l-1.5-1.5c1-1 2.5-1.7 4.1-1.7zm0 4.1c.5 0 1 .2 1.3.5l-1.3 1.4-1.3-1.4c.3-.3.8-.5 1.3-.5z"/><rect x="44.5" y="2.5" width="15" height="8" rx="2"/><rect x="63.5" y="4.5" width="1.7" height="4" rx=".8" opacity=".5"/></g><rect x="42.7" y=".7" width="19.6" height="11.6" rx="3.7" fill="none" stroke="currentColor" opacity=".5"/></svg>';
const bar = time => `<p class="st-bars"><b>${time}</b>${STATUS}</p>`;
const key = (name, label, art) => `<span class="st-key ${name}"><i>${art}</i>${label}</span>`;

const phone = `<div class="st-phone" aria-hidden="true"><div class="st-glass">
  <div class="st-screen st-dark st-call">${bar('11:05')}<p class="st-who"><small>Incoming call</small><strong>(201) 555-0142</strong>Hackensack, NJ</p><div class="st-pad">${key('', 'Remind Me', ALARM)}${key('', 'Message', BUBBLE)}${key('no', 'Decline', KEY)}${key('yes', 'Accept', KEY)}</div></div>
  <div class="st-screen st-dark st-talk">${bar('11:05')}<p class="st-who"><strong>(201) 555-0142</strong>AI receptionist, 0:14</p><div class="st-lines"><p class="st-them">My roof is leaking into the bedroom.</p><p class="st-us">Okay, let’s get someone out there. What’s the address?</p><p class="st-them">Fourteen Maple Street.</p><p class="st-us">The earliest visit is two o’clock today, and it’s yours.</p></div><div class="st-row">${key('', 'Speaker', SPEAKER)}${key('no', 'End', KEY)}${key('', 'Mute', MIC)}</div></div>
  <div class="st-screen st-dark st-alert">${bar('')}<p class="st-clock"><small>Monday</small>11:06</p><div class="st-note"><span>&lt;&gt;</span><p><small>Urgent job<i>now</i></small><strong>14 Maple Street</strong>Roof leak, into the bedroom<br>(201) 555-0142</p><b>Call back</b></div><div class="st-corners"><i>${TORCH}</i><i>${CAMERA}</i></div></div>
  <div class="st-screen st-day">${bar('11:06')}<p class="st-top"><b>Today</b>Monday</p><ul><li>12 PM</li><li>1 PM</li><li>2 PM<p><strong>Roof leak</strong>14 Maple Street</p></li><li>3 PM</li><li>4 PM</li></ul><p class="st-from">Found you on Google</p></div>
  <i class="st-island"></i><i class="st-home"></i>
</div></div>`;

export const storyMarkup = () => `<div class="st" data-at="0">
  <div class="st-side"><ol class="st-steps">${steps}</ol>
    <div class="st-without"><small>Without it</small><p>${STEPS[0].without}</p></div></div>
  <div class="st-card">${phone}<p class="st-fine">Example call with a made-up customer.</p><button type="button" class="st-again">Play it again</button></div>
</div>`;

/** Starts the story inside `root`, which holds storyMarkup(). Returns a function that stops it. */
export function startStory(root) {
  const story = root.querySelector('.st');
  const buttons = [...story.querySelectorAll('[data-step]')];
  const without = story.querySelector('.st-without p');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = 0;

  function show(step) {
    story.dataset.at = step;
    buttons.forEach((button, i) => { button.setAttribute('aria-pressed', i === step); button.classList.toggle('past', i < step); });
    without.textContent = STEPS[step].without;
    // Restart its entrance.
    without.style.animation = 'none'; void without.offsetWidth; without.style.animation = '';
  }
  function stop() { clearTimeout(timer); story.classList.remove('playing'); }
  function play(step = 0) {
    stop();
    show(step);
    story.classList.add('playing');
    story.classList.remove('done');
    timer = setTimeout(() => {
      if (step + 1 < STEPS.length) play(step + 1);
      else { stop(); story.classList.add('done'); }
    }, HOLD);
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => { stop(); watcher?.disconnect(); show(i); story.classList.add('done'); }));
  story.querySelector('.st-again').addEventListener('click', () => play());
  const watcher = !still && 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { watcher.disconnect(); play(); }
  }, { threshold: 0.35 }) : null;
  watcher?.observe(story);
  if (!watcher) story.classList.add('done');
  return () => { stop(); watcher?.disconnect(); };
}
