import React from 'react';
import { Link } from 'react-router-dom';
import { caseStudies } from '../content/work';
import { localPages } from '../content/local';
import Layout, { AUDIT_LABEL } from '../site/Layout';
import stonePoster from '../assets/portfolio/stonebellisimo-poster.webp';
import cliftonPoster from '../assets/portfolio/cliftonaveanimalhospital-2026-12-poster.webp';

const posters = { stonebellisimo: stonePoster, cliftonaveanimalhospital: cliftonPoster };
const limits = 'AI answers change from one run to the next, and other things can move them too. These figures show how often AI named the business in our tests. They do not measure leads or sales, and they do not promise the same result for anyone else.';

// One client, one page (src/content/work.js). A real table for the numbers, so a
// screen reader and an AI crawler both read "before" and "after" with the label.
export default function CaseStudy({ study }) {
  const { client, dates } = study;
  const others = caseStudies.filter(item => item.slug !== study.slug);
  const related = study.services.map(path => localPages.find(page => page.path === path)).filter(Boolean);
  return <Layout>
    <div className="wrap site-head">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><a href="/#work">Work</a><span aria-hidden="true">/</span><span>{client.short}</span></nav>
      <p className="bite-tag">{client.trade}, {client.place}</p>
      <h1 className="local-h1">{study.h1}</h1>
      <p className="lead">{study.answer}</p>
      <div className="site-actions"><Link className="btn" to="/audit">{AUDIT_LABEL} →</Link><a className="btn ghost" href={client.url} target="_blank" rel="noopener">Visit their site</a></div>
    </div>
    <section className="site-section tint" aria-labelledby="results-h"><div className="wrap">
      <div className="sh"><h2 className="local-h2" id="results-h">Before <i>and after.</i></h2></div>
      <table className="ba">
        <thead><tr><th scope="col"><span className="sr-only">Measure</span></th><th scope="col">{dates[0]}</th><th scope="col">{dates[1]}</th></tr></thead>
        <tbody>{study.results.map(([label, before, after]) => <tr key={label}><th scope="row">{label}</th><td>{before}</td><td><strong>{after}</strong></td></tr>)}</tbody>
      </table>
    </div></section>
    <section className="site-section"><div className="wrap cols">
      <div className="bite-panel bitten yellow"><p className="cap">What was biting</p><h2>{study.biting[0]}</h2><p>{study.biting[1]}</p></div>
      <div><p className="cap">How we bit back</p><ul className="ticks">{study.changes.map(item => <li key={item}>{item}</li>)}</ul></div>
    </div></section>
    <section className="site-section tint"><div className="wrap cols ba-shot">
      <a href={client.url} target="_blank" rel="noopener" aria-label={`Visit ${client.short}`}><img src={posters[client.poster]} alt={`The ${client.short} website`} width="1880" height="1080" loading="lazy" decoding="async" /></a>
      <div><h3 className="local-who">What’s still open</h3><p>{study.next}</p></div>
    </div></section>
    <section className="site-section"><div className="wrap cols">
      <div><h3>How we measured it</h3><p>{study.method}</p></div>
      <div><h3>What this does not show</h3><p>{limits}</p></div>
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
