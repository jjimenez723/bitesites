// "See it" for each pricing tab: the client films, the live agent demo, a case study, and social accounts.
// Loaded only when a visitor opens it.
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { caseStudies } from '../content/work';
import { socialAccounts } from '../content/social-work';
import { mediaHost } from '../site/Film';
import { Proof } from '../site/proof/Proof';

function Results() {
  const study = caseStudies[0];
  const shown = [['Named by AI', 'AI answers that name the shop'], ['Named by Gemini', 'Gemini answers that name the shop'], ['Pages Google can index', 'Pages Google can index']].map(([name, label]) => [label, ...study.results.find(([key]) => key === name).slice(1)]);
  return <div className="price-results">
    <h3>What changed for {study.client.short} in {study.days} days</h3>
    <dl className="sr">{shown.map(([label, before, after]) => <div key={label}><dt>{label}</dt><dd><s><span className="sr-only">from </span>{before}</s><strong><span className="sr-only">to </span>{after}</strong></dd></div>)}</dl>
    <Link className="btn" to={study.path}>Read the case study →</Link>
  </div>;
}

/** A short vertical clip. Plays muted while on screen; tap to pause. */
function Reel({ file, label }) {
  const video = useRef(null);
  const held = useRef(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const element = video.current;
    held.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return element.pause();
      if (!element.src) element.src = `${mediaHost}/home-assets/${file}.mp4`;
      if (!held.current) element.play().catch(() => {});
    }, { threshold: 0.3 });
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [file]);
  const toggle = () => { held.current = playing; if (playing) video.current.pause(); else video.current.play().catch(() => {}); };
  return <button type="button" className="reel" onClick={toggle} aria-label={`${playing ? 'Pause' : 'Play'}: ${label}`}>
    <video ref={video} muted loop playsInline preload="none" poster={`/home-assets/${file}-poster.webp`} width="540" height="960" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
  </button>;
}

function Accounts() {
  return <div className="accounts">{socialAccounts.map(account => <article key={account.name}>
    <header><h3>{account.name}</h3><p>{account.text}</p>
      <p className="account-links">{account.links.map(([label, url]) => <a className="tl" key={label} href={url} target="_blank" rel="noopener">{label}<span className="sr-only"> for {account.name}</span></a>)}</p></header>
    <div className="reels">{account.reels.map(([file, label]) => <Reel key={file} file={file} label={label} />)}</div>
  </article>)}</div>;
}

export default function PriceProof({ service }) {
  if (service === 'growth') return <Results />;
  if (service === 'social') return <Accounts />;
  return <Proof service={{ key: service === 'web' ? 'web' : 'ai' }} />;
}
