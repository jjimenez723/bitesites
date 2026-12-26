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

const KEY = '<svg viewBox="0 0 24 24"><path d="M6.6 10.800c1.400 2.800 3.800 5.100 6.600 6.600l2.200-2.200c.3-.3.7-.4 1-.2 1.100.4 2.300.6 3.600.6.600 0 1 .4 1 1V20c0 .600-.4 1-1 1C10.600 21 3 13.400 3 4c0-.600.4-1 1-1h3.500c.600 0 1 .4 1 1 0 1.300.2 2.500.6 3.600.1.300 0 .7-.2 1z"/></svg>';
const phone = `<div class="st-phone" aria-hidden="true">
  <div class="st-screen st-lock"><p class="st-clock"><small>Monday</small>11:05</p><div class="st-ringing"><i></i><i></i><b>?</b></div><p class="st-caller"><strong>(201) 555-0142</strong>is calling</p><div class="st-keys"><i>${KEY}</i><i>${KEY}</i></div></div>
  <div class="st-screen st-talk"><p class="st-top"><b>Answered</b>0:14</p><p class="st-them">My roof is leaking into the bedroom.</p><p class="st-us">Okay, let’s get someone out there. What’s the address?</p><p class="st-them">Fourteen Maple Street.</p><p class="st-us">The earliest visit is two o’clock today, and it’s yours.</p></div>
  <div class="st-screen st-lock st-alert"><p class="st-clock"><small>Monday</small>11:06</p><div class="st-note"><span>&lt;&gt;</span><p><small>Urgent job<i>now</i></small><strong>14 Maple Street</strong>Roof leak, into the bedroom<br>(201) 555-0142</p></div><p class="st-tap">Call back</p></div>
  <div class="st-screen st-day"><p class="st-top"><b>Today</b>Monday</p><ul><li>12 PM</li><li>1 PM</li><li>2 PM<p><strong>Roof leak</strong>14 Maple Street</p></li><li>3 PM</li><li>4 PM</li></ul><p class="st-from">Found you on Google</p></div>
</div>`;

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
