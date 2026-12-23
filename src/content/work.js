// Client case studies. One page per client at /work/<slug>.
//
// Rules for anything added here:
// - The client has said yes to a public case study. An unapproved one stays on its own
//   branch: anything in this file ships inside the public JavaScript.
// - Every number comes from a saved audit run and is paired: the same question on
//   the same AI tool, counted only when it finished on both dates. `source` names
//   the runs so the next person can recompute it.
// - No lead, revenue or ranking claims unless the client's own data shows them.
const method = 'We ask four AI tools (ChatGPT, Gemini, Google AI Overviews and Google AI Mode) the questions a customer would ask, signed out, without naming the business. Then we ask the same questions again after the work and compare only the answers that finished both times.';

const studies = [
  {
    slug: 'stone-bellisimo', published: '2026-12-23', updated: '2026-12-23',
    client: { name: 'Stone Bellisimo LLC', short: 'Stone Bellisimo', url: 'https://stonebellisimollc.com/', type: 'HomeAndConstructionBusiness', place: 'Union City, New Jersey', trade: 'Stone countertop fabricator', poster: 'stonebellisimo' },
    label: 'Stone Bellisimo case study',
    title: 'Case Study: Stone Bellisimo, Union City NJ Countertops | BiteSites',
    description: 'How a Union City, NJ countertop shop went from 54 to 64 mentions across 78 matched AI answers in 17 days, and what BiteSites changed on its website.',
    h1: 'Gemini couldn’t read the site. Now it recommends the shop.',
    answer: 'Stone Bellisimo is a stone countertop fabricator in Union City, New Jersey. In 17 days of website work with BiteSites, it went from being named in 54 of 78 matched AI answers to 64 of 78.',
    dates: ['Dec 4, 2026', 'Dec 21, 2026'],
    results: [
      ['Named by AI', '54 of 78', '64 of 78'],
      ['Named first', '40 of 78', '48 of 78'],
      ['Named by Gemini', '4 of 15', '10 of 15'],
      ['Main content on a phone', '7.2 s', '1.1 s'],
      ['Pages Google can index', '17', '35']
    ],
    biting: ['The site was telling Gemini to stay out.', 'ChatGPT already knew the shop. Gemini barely did, because a setting in the site’s crawler rules blocked Google’s AI from reading it. The site was also slow on phones and had no page of its own for quartz, granite, vanities or fireplaces.'],
    changes: ['Let Google’s AI read the site', 'Gave each material and job its own page, with a shorter estimate form', 'Added pages for nearby towns and Bergen County', 'Wrote buyer guides on cost, sizing and installation', 'Compressed the large photos that slowed the phone version', 'Added Bella, an AI chat agent that can take an estimate request'],
    next: 'Statewide is still the gap. The shop was named in 13 of 22 matched New Jersey-wide answers, up from 10, and the number naming it first stayed at 6.',
    method: `${method} For Stone Bellisimo that was 21 questions and 78 matched answers. Phone speed is a Google Lighthouse lab test of the home page.`,
    services: ['/services/generative-engine-optimization', '/new-jersey/web-design-local-seo', '/new-jersey/ai-receptionists'],
    source: 'ai-audits/stone-bellisimo 2026-12-04 and 2026-12-21'
  },
  {
    // Waiting on the clinic's OK. Do not merge this branch without it.
    slug: 'clifton-ave-animal-hospital', published: '2026-12-23', updated: '2026-12-23',
    client: { name: 'Clifton Ave Animal Hospital', short: 'Clifton Ave Animal Hospital', url: 'https://www.cliftonaveanimalhospital.com/', type: 'VeterinaryCare', place: 'Clifton, New Jersey', trade: 'Veterinary hospital', poster: 'cliftonaveanimalhospital' },
    label: 'Clifton Ave Animal Hospital case study',
    title: 'Case Study: Clifton Ave Animal Hospital, Clifton NJ | BiteSites',
    description: 'How a Clifton, NJ veterinary hospital went from AI’s first pick in 29 of 77 matched answers to 40 of 77, and from 3 to 11 across New Jersey.',
    h1: 'Known in Clifton. Now getting picked across New Jersey.',
    answer: 'Clifton Ave Animal Hospital is a veterinary hospital in Clifton, New Jersey. Over 38 days of work with BiteSites, it went from being AI’s first recommendation in 29 of 77 matched answers to 40 of 77.',
    dates: ['Nov 13, 2026', 'Dec 21, 2026'],
    results: [
      ['Named by AI', '45 of 77', '54 of 77'],
      ['Recommended first', '29 of 77', '40 of 77'],
      ['Recommended first, statewide questions', '3 of 35', '11 of 35'],
      ['Named, Clifton questions', '33 of 34', '34 of 34'],
      ['Named by Google AI Overviews', '13 of 20', '16 of 20']
    ],
    biting: ['Outside Clifton, AI rarely mentioned it.', 'In its own town, AI already named the hospital in almost every answer. Ask about New Jersey instead and it came first in 3 of 35, and several directories still showed an old address.'],
    changes: ['Rewrote the dental, cardiology and Monday vaccine clinic pages', 'Redesigned the website and put Google reviews on key pages', 'Added a cat care page', 'Asked directories to correct the old address and hours'],
    next: 'North Jersey is still the gap. On the two broad “best vet” questions for the region, the hospital was named in 2 of 8 matched answers, up from 1.',
    method: `${method} For Clifton Ave Animal Hospital that was 20 questions and 77 matched answers. Emergency-room questions are left out because the hospital is not a 24-hour ER.`,
    services: ['/services/generative-engine-optimization', '/new-jersey/web-design-local-seo', '/new-jersey/ai-chatbots'],
    source: 'multi-llm-audit-caah-2026-11-13 and ai-audits/clifton-ave-animal-hospital 2026-12-21'
  }
];

export const caseStudies = studies.map(study => ({ ...study, path: `/work/${study.slug}` }));
export const caseStudyFor = pathname => caseStudies.find(study => study.path === (pathname.replace(/\/+$/, '') || '/'));
