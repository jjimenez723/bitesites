import React, { useEffect } from 'react';
import { faqGroups } from '../content/faq.js';
import Layout from '../site/Layout';

// Plain links and native details keep the pre-rendered page fully usable
// before JavaScript loads. The build renders this exact component to HTML.
export default function Faq() {
  useEffect(() => {
    const revealHash = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target?.tagName === 'DETAILS') target.open = true;
      if (target) target.scrollIntoView();
      else if (!window.location.hash) window.scrollTo(0, 0);
    };
    revealHash();
    window.addEventListener('hashchange', revealHash);
    return () => window.removeEventListener('hashchange', revealHash);
  }, []);
  return <Layout><div className="wrap">
      <div className="site-head"><p className="bite-tag">A little clarity goes a long way</p><h1>Good questions. <em>Straight answers.</em></h1><p>From your first idea to the way it all works. Here’s what to know about building with BiteSites.</p></div>
      <div className="faq-layout">
        <nav className="faq-topics" aria-label="Question topics"><p>Find your answer</p>{faqGroups.map(group => <a href={`#${group.id}`} key={group.id}>{group.title}</a>)}<a className="faq-talk" href="/book">Let’s talk about your project →</a></nav>
        <div className="faq-groups">{faqGroups.map(group => <section className="faq-group" id={group.id} key={group.id} aria-labelledby={`${group.id}-heading`}><h2 id={`${group.id}-heading`}>{group.title}</h2>{group.items.map(item => <details className="faq-item" id={item.id} key={item.id}><summary>{item.question}<span aria-hidden="true">+</span></summary><div className="faq-answer"><p>{item.answer}</p>{item.link && <a href={item.link[1]}>{item.link[0]}</a>}</div></details>)}</section>)}</div>
      </div>
      </div></Layout>;
}
