import React, { useEffect } from 'react';
import { LEGAL } from './legal-details';
import Layout from '../site/Layout';

// Shared shell for the Terms and Privacy documents: a stripped-back header that
// gets people back to the site, a readable measure for long-form text, and a
// table of contents built from the section list each page passes in.
export function LegalLayout({ title, intro, sections, children }) {
  useEffect(() => {
    document.title = `${title} | ${LEGAL.brand}`;
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <Layout close={false} chat={false}>
      <div className="wrap site-head">
        <h1>{title}</h1>
        <p className="cap">Effective {LEGAL.effectiveDate} · Last updated {LEGAL.lastUpdated}</p>
        {intro && <p className="lead">{intro}</p>}
      </div>
      <div className="wrap legal-grid">
        {sections?.length > 0 ? <nav className="legal-toc" aria-label="Table of contents">
          <p className="cap">Contents</p>
          <ol>{sections.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
        </nav> : <span />}
        <div className="legal-body">
          {children}
          <p>Questions about this document? Contact <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.</p>
        </div>
      </div>
    </Layout>
  );
}

export function Section({ id, heading, children }) {
  return (
    <section className="legal-section" id={id}>
      <h2>{heading}</h2>
      {children}
    </section>
  );
}
