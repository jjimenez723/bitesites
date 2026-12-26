import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { caseStudies } from '../content/work';
import { localPages } from '../content/local';
import Film from '../site/Film';
import Layout, { AUDIT_LABEL } from '../site/Layout';

const limits = 'AI answers change from one run to the next, and other things can move them too. These figures show how often AI named the business in our tests. They do not measure leads or sales, and they do not promise the same result for anyone else.';
const number = text => parseFloat(text);
const total = text => Number(text.split(' of ')[1]) || 0;

/** Every matched answer as a dot: filled for the first test, yellow for the gain since. Totals, not a record of which answers changed. */
function Dots({ before, after }) {
  const [was, now, all] = [number(before), number(after), total(after)];
  return <div className="dots" aria-hidden="true">{Array.from({ length: all }, (_, i) => <i key={i} className={i < was ? 'was' : i < now ? 'new' : ''} style={i >= was && i < now ? { '--n': i - was } : undefined} />)}</div>;
}

/** The rest of the numbers, each drawn to its own scale. The table keeps the exact figures for screen readers and AI crawlers. */
function Results({ study }) {
  const [first, ...rest] = study.results;
  return <>
    <div className="ba-lead">
      <p className="ba-big"><span>{number(first[1])}</span><b aria-hidden="true">→</b><strong>{number(first[2])}</strong><small>of {total(first[2])} AI answers name {study.client.short}</small></p>
      <Dots before={first[1]} after={first[2]} />
      <p className="ba-key"><span><i className="was" />{number(first[1])} on {study.dates[0]}</span><span><i className="new" />{number(first[2]) - number(first[1])} more by {study.dates[1]}</span><span><i />Not named yet</span></p>
    </div>
    <table className="ba">
      <thead><tr><th scope="col"><span className="sr-only">Measure</span></th><th scope="col">{study.dates[0]}</th><th scope="col">{study.dates[1]}</th></tr></thead>
      <tbody>
        <tr className="sr-only"><th scope="row">{first[0]}</th><td>{first[1]}</td><td>{first[2]}</td></tr>
        {rest.map(([label, before, after]) => {
          const scale = total(after) || Math.max(number(before), number(after));
          return <tr key={label}><th scope="row">{label}</th>{[before, after].map((value, i) => <td key={i} style={{ '--w': number(value) / scale }}><strong>{value}</strong><i aria-hidden="true" /></td>)}</tr>;
        })}
      </tbody>
    </table>
  </>;
}

// One client, one page (src/content/work.js).
export default function CaseStudy({ study }) {
  const { client } = study;
  const results = useRef(null);
  const others = caseStudies.filter(item => item.slug !== study.slug);
  const related = study.services.map(path => localPages.find(page => page.path === path)).filter(Boolean);
  useEffect(() => {
    // "wait" holds the numbers at their starting point until they are on screen. Without JavaScript they are simply shown.
    const parts = [...results.current.querySelectorAll('.dots, tbody tr')];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    parts.forEach(part => part.classList.add('wait'));
    const watcher = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({ target }) => { target.classList.remove('wait'); watcher.unobserve(target); }), { rootMargin: '0px 0px -18% 0px' });
    parts.forEach(part => watcher.observe(part));
    return () => watcher.disconnect();
  }, [study.slug]);
  return <Layout>
    <div className="wrap site-head cs-head">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><a href="/#work">Work</a><span aria-hidden="true">/</span><span>{client.short}</span></nav>
      <p className="bite-tag">{client.trade}, {client.place}</p>
      <h1 className="local-h1">{study.h1}</h1>
      <div className="cs-intro"><p className="lead">{study.answer}</p>
        <div className="site-actions"><Link className="btn" to="/audit">{AUDIT_LABEL} →</Link><a className="btn ghost" href={client.url} target="_blank" rel="noopener">Visit their site</a></div></div>
    </div>
    {study.film && <div className="cs-film"><div className="wrap"><Film name={study.film.name} label={study.film.label} /></div></div>}
    <section className="site-section" aria-labelledby="results-h"><div className="wrap" ref={results}>
      <div className="sh"><h2 id="results-h">What changed <i>in {study.days} days.</i></h2></div>
      <Results study={study} />
    </div></section>
    <section className="site-section ink cs-story"><div className="wrap">
      <div className="bite-panel bitten yellow"><p className="cap">What was biting</p><h2>{study.biting[0]}</h2><p>{study.biting[1]}</p></div>
      <div><h2>How we <i>bit back.</i></h2><ol className="cs-steps">{study.changes.map(item => <li key={item}>{item}</li>)}</ol></div>
    </div></section>
    <section className="site-section"><div className="wrap cs-open">
      <h2>What’s <i>still open.</i></h2>
      <div><p className="local-who">{study.next}</p>
        <details><summary>How we measured it</summary><div className="faq-answer"><p>{study.method}</p></div></details>
        <details><summary>What this does not show</summary><div className="faq-answer"><p>{limits}</p></div></details></div>
    </div></section>
    <section className="site-section tint"><div className="wrap">
      <div className="sh"><h2>Take the next <i>bite.</i></h2></div>
      <div className="area-links">
        {others.map(item => <Link key={item.path} to={item.path}><strong>{item.label}</strong><span>{item.description}</span></Link>)}
        {related.map(item => <Link key={item.path} to={item.path}><strong>{item.label}</strong><span>{item.description}</span></Link>)}
      </div>
    </div></section>
  </Layout>;
}
