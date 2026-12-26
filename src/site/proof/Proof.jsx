// What each service page shows instead of describing: one piece of proof per service, picked by `service.key`.
// Example customers, businesses and dashboard numbers are made up, and every one of them says so on the page.
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BitChat } from '../../components/BitChat';
import { projects } from '../../content/projects';
import { caseStudies } from '../../content/work';
import { trackInteraction } from '../../lib/analytics';
import Film from '../Film';
import { deskChatWith, startDemo } from '../demo/demo';
import { startStory, storyMarkup } from '../story/story';
import '../demo/demo.css';
import '../story/story.css';
import './proof.css';

function Picks({ label, items, at, onPick }) {
  return <div className="picks" role="group" aria-label={label}>{items.map((item, i) => <button type="button" key={item} aria-pressed={i === at} onClick={() => onPick(i)}>{item}</button>)}</div>;
}

/* ---- Lead recovery: the call that gets answered, and what the missed ones add up to ---- */
const story = { __html: storyMarkup() };
function Story() {
  const root = useRef(null);
  useEffect(() => startStory(root.current), []);
  return <div ref={root} dangerouslySetInnerHTML={story} />;
}

const dollars = amount => `$${Math.round(amount).toLocaleString('en-US')}`;
function MissedCalls() {
  const [calls, setCalls] = useState(5);
  const [share, setShare] = useState(30);
  const [worth, setWorth] = useState(400);
  const slider = (label, value, set, min, max, step, shown) => <label><span>{label}<b>{shown}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} style={{ '--at': `${(value - min) / (max - min) * 100}%` }} aria-valuetext={shown} onChange={event => set(Number(event.target.value))} /></label>;
  const jobs = calls * 52 / 12 * share / 100;
  return <section className="site-section"><div className="wrap">
    <div className="sh"><h2>What are your missed calls <i>worth?</i></h2></div>
    <div className="mc">
      <div className="mc-in">
        {slider('Calls you miss in a week', calls, setCalls, 1, 40, 1, String(calls))}
        {slider('How many would have booked', share, setShare, 5, 100, 5, `${share}%`)}
        {slider('What a job is worth', worth, setWorth, 50, 5000, 50, dollars(worth))}
      </div>
      <div className="mc-out bitten"><p>About</p><output>{dollars(jobs * worth)}</output><p>a month, from roughly {jobs < 1.5 ? 'one job' : `${Math.round(jobs)} jobs`} that never made it to you.</p>
        <small>The starting numbers are ours, not an average. Move all three to match your business. No system wins back every call.</small></div>
    </div>
  </div></section>;
}

/* ---- Websites: the client films, picked by kind of business, and the one with published results ---- */
function ClientFilms() {
  const [at, setAt] = useState(0);
  const project = projects[at];
  return <>
    <Picks label="Pick a business like yours" items={projects.map(item => item.kind)} at={at} onPick={setAt} />
    <div className="cf">
      <Film key={project.film} name={project.film} label={`A short film of the ${project.name} website`} />
      <div className="cf-about" aria-live="polite"><p>{project.place}</p><h3>{project.name}</h3><p>{project.text}</p>
        <div><a className="tl" href={project.url} target="_blank" rel="noopener">Visit the site</a>{project.work && <Link className="tl" to={project.work}>Read the case study</Link>}</div></div>
    </div>
  </>;
}

function SiteResults() {
  const study = caseStudies[0];
  const shown = ['Wait for the main content on a phone', 'Named by Gemini', 'Pages Google can index'].map(name => study.results.find(([label]) => label === name));
  return <section className="site-section ink"><div className="wrap">
    <div className="sh"><h2>What changed for {study.client.short} <i>in {study.days} days.</i></h2></div>
    <dl className="sr">{shown.map(([label, before, after]) => <div key={label}><dt>{label}</dt><dd><s><span className="sr-only">from </span>{before}</s><strong><span className="sr-only">to </span>{after}</strong></dd></div>)}</dl>
    <p className="sr-note"><Link className="tl" to={study.path}>See all the numbers and how we measured them</Link></p>
  </div></section>;
}

/* ---- AI receptionists: the same Byte and Bit demo as /agents ---- */
const loadByte = () => import('../../components/ByteCall');
const Byte = lazy(() => loadByte().then(module => ({ default: module.ByteCall })));
const frontDesk = () => import('../../lib/front-desk');
const centre = element => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
function AgentDemo() {
  const navigate = useNavigate();
  const [voice, setVoice] = useState(null);
  const [chat, setChat] = useState(null);
  const demo = useRef(null);
  useEffect(() => startDemo(demo.current, {
    onCall: ({ desk, from }) => setVoice({ desk, origin: centre(from) }),
    onTalk: ({ from }) => setVoice({ origin: centre(from) }),
    onChat: ({ from, text }) => setChat({ origin: centre(from), answer: text ? { label: text } : null }),
    onDeskChat: deskChatWith(frontDesk),
    onWarm: who => { if (who !== 'bit') { loadByte(); frontDesk().then(({ warmFrontDesk }) => warmFrontDesk()); } },
    onUse: trackInteraction
  }), []);
  return <>
    <div className="agents-demo"><div className="ab" ref={demo} /></div>
    {voice && <Suspense fallback={null}><Byte desk={voice.desk} origin={voice.origin} onClose={() => setVoice(null)} onBook={() => navigate('/book')} onComplete={() => navigate('/thank-you?source=byte', { replace: true })} /></Suspense>}
    {chat && <BitChat origin={chat.origin} initialAnswer={chat.answer} onNavigate={navigate} onClose={() => setChat(null)} />}
  </>;
}

/* ---- Follow-up: one estimate, three ways it can go ---- */
const sent = ['Day 0', 'The estimate goes out', 'Kitchen countertops, $4,800, to Dana.', 'you'];
const nudge = ['Day 2', 'Your team gets a nudge', 'Nobody has heard from Dana yet. Her number is one tap away.', 'team'];
const email = ['Day 4', 'Dana gets an email', '“Hi Dana, any questions about the countertop estimate? Happy to walk through it.”', 'auto'];
const endings = [
  ['She replies', [['Day 4', 'The automatic part stops', 'Her reply goes to a person on your team.', 'team'], ['Day 5', 'The measurement is booked', 'Thursday at 10:00 AM.', 'win']]],
  ['She goes quiet', [['Day 9', 'One last check-in', 'Short, polite, and the final one.', 'auto'], ['Day 14', 'Marked “not now”', 'She’s on a list you can see, instead of forgotten in an inbox.', 'team']]],
  ['She says no thanks', [['Day 4', 'Every message stops', 'Right away, and it stays that way.', 'auto'], ['Day 4', 'The reason is saved', 'So you can see why estimates don’t close.', 'team']]]
];
function FollowUp() {
  const [at, setAt] = useState(0);
  return <>
    <Picks label="How does Dana answer?" items={endings.map(([name]) => name)} at={at} onPick={setAt} />
    <ol className="fu" aria-live="polite">{[sent, nudge, email, ...endings[at][1]].map(([day, title, text, who], i) => <li key={`${i > 2 ? at : ''}-${i}`} className={i > 2 ? `fu-new ${who}` : who} style={{ '--n': i - 3 }}><b>{day}</b><div><h3>{title}</h3><p>{text}</p></div></li>)}</ol>
    <p className="px-fine">Example with a made-up customer. You approve the wording, the timing and who gets it.</p>
  </>;
}

/* ---- Tracking: the client dashboards, filled with sample data ---- */
const views = [
  ['What brings people in', 'dash-stone-analytics', 'Stone Bellisimo’s dashboard: visits, page views, estimate requests and calls for the last 30 days', 'Which visits led to an estimate request, a tap to call or a look at directions.'],
  ['Who asked, and what for', 'dash-stone-leads', 'Stone Bellisimo’s dashboard: a list of estimate requests beside one customer’s project details', 'Every request in one place, with the project, the source and what it was worth.'],
  ['Where each one stands', 'dash-dgny-leads', 'DGNY’s dashboard: consultation requests sorted into new, contacted, booked and closed', 'New, contacted, booked, closed. Nothing sits there without a status.']
];
function Dashboards() {
  const [at, setAt] = useState(0);
  const [, file, alt, text] = views[at];
  return <>
    <Picks label="Pick a question" items={views.map(([name]) => name)} at={at} onPick={setAt} />
    <figure className="db"><div><img key={file} src={`/home-assets/${file}.webp`} alt={alt} width="1600" height="1000" /><span>Sample data</span></div>
      <figcaption aria-live="polite">{text}</figcaption></figure>
    <p className="px-fine">Real dashboards we built for clients. The names and numbers in them are made up.</p>
  </>;
}

/* ---- AI consulting: what the plan looks like ---- */
const plan = [
  ['Do first', 'After-hours calls', 'AI answers, takes the details and offers a time. Emergencies ring your cell.', 'AI, with a handoff'],
  ['Do next', 'Estimate reminders', 'A nudge to your team on day two, then one approved email to the customer.', 'AI, in your words'],
  ['Leave alone', 'Pricing conversations', 'Every job is different, and a wrong number costs more than the time saved.', 'A person'],
  ['Leave alone', 'Complaints', 'They go straight to you with the full history attached.', 'A person']
];
function SamplePlan() {
  return <div className="pl"><article className="pl-sheet">
    <header><h3>AI plan</h3><p>Home-services company, six people<b>Sample</b></p></header>
    <table><thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">Who handles it</th></tr></thead>
      <tbody>{plan.map(([when, what, why, who]) => <tr key={what} className={when === 'Leave alone' ? 'no' : undefined}><td>{when}</td><th scope="row">{what}<span>{why}</span></th><td>{who}</td></tr>)}</tbody></table>
    <dl><div><dt>What it costs</dt><dd>Setup and monthly cost, line by line, before you buy anything.</dd></div><div><dt>The rules</dt><dd>It says it’s AI. It only gives answers you approved. It hands over when it’s unsure.</dd></div><div><dt>Your part</dt><dd>What your team checks each week, and for how long.</dd></div></dl>
  </article></div>;
}

const first = { recovery: Story, web: ClientFilms, ai: AgentDemo, followup: FollowUp, tracking: Dashboards, consulting: SamplePlan };
const second = { recovery: MissedCalls, web: SiteResults };

export function Proof({ service }) { const Show = first[service.key]; return <Show />; }
export function MoreProof({ service }) { const Show = second[service.key]; return Show ? <Show /> : null; }
