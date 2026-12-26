import { SERVICE_PRICING } from '../../functions/service-pricing.js';
import { faqItems } from './faq.js';
import { pricingFaqs } from './pricing-faq.js';
import { positioning, revenueServices } from './revenue.js';
import { socialProfiles } from './social.js';
import { business, notAffiliated } from './business.js';
import { localPageFor } from './local.js';
import { caseStudyFor } from './work.js';

const liveProfiles = socialProfiles.map(profile => profile.url).filter(Boolean);

export const SITE_URL = 'https://bitesites.org';
// Titles carry the home state after the brand. The December 2026 audit found
// 0 of 14 titles naming New Jersey; putting it beside the brand names the place
// without competing with the /new-jersey/ pages for "<service> in New Jersey".
const BRAND = `${business.name}, ${business.regionName}`;
const areaServed = business.areasServed.map(([type, name]) => ({ '@type': type, name }));
// ProfessionalService alongside Organization: it is the type the audit's local
// check looks for, and it lets the entity carry a place, a phone and a legal
// name once the owner confirms them (see business.js; empty values are omitted).
const organization = { '@type': ['Organization', 'ProfessionalService'], '@id': `${SITE_URL}/#organization`, name: business.name, url: `${SITE_URL}/`, logo: `${SITE_URL}/apple-touch-icon.png`, image: `${SITE_URL}/og-cover-v3.jpg`, description: positioning.about,
  disambiguatingDescription: notAffiliated,
  ...(business.legalName ? { legalName: business.legalName } : {}),
  ...(business.telephone ? { telephone: business.telephone } : {}),
  email: business.email, areaServed,
  address: { '@type': 'PostalAddress', ...(business.locality ? { addressLocality: business.locality } : {}), addressRegion: business.region, addressCountry: business.country },
  knowsAbout: ['AI consulting', 'Voice AI receptionists', 'AI chat agents', 'Missed-call and lead recovery', 'Local SEO', 'Website development', 'Follow-up automation', 'CRM integration', 'Lead tracking and revenue attribution', 'Generative engine optimization'],
  ...(liveProfiles.length ? { sameAs: liveProfiles } : {}) };
export function breadcrumbSchema(items) {
  return { '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path}` })) };
}
export function serviceSchema(service) {
  return { '@type': 'Service', '@id': `${SITE_URL}/services/${service.slug}#service`, name: service.label, serviceType: service.heading, description: service.description, provider: { '@id': organization['@id'] }, url: `${SITE_URL}/services/${service.slug}`, areaServed: 'US' };
}
// A local page describes the same offer as its core service, narrowed to an
// area, and carries its own FAQ. The FAQ text is the text on the page.
const faqPage = (url, faqs) => ({ '@type': 'FAQPage', '@id': `${url}#faq`, url, inLanguage: 'en', publisher: { '@id': organization['@id'] }, mainEntity: faqs.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) });
// The visible price list, for search engines and AI. Unpriced packages are left out.
const priceCatalog = { '@type': 'OfferCatalog', '@id': `${SITE_URL}/pricing#prices`, name: 'BiteSites starting prices', url: `${SITE_URL}/pricing`,
  itemListElement: Object.values(SERVICE_PRICING).flat().filter(([, , price]) => price.startsWith('From $')).map(([name, description, price]) => ({ '@type': 'Offer', name, description: `${price}. ${description}`, offeredBy: { '@id': organization['@id'] }, itemOffered: { '@type': 'Service', name } })) };
export function localPageSchema(page) {
  const url = `${SITE_URL}${page.path}`;
  return { '@context': 'https://schema.org', '@graph': [organization,
    { '@type': 'Service', '@id': `${url}#service`, name: page.label, serviceType: page.h1, description: page.answer, provider: { '@id': organization['@id'] }, url, areaServed },
    faqPage(url, page.faqs),
    breadcrumbSchema([['Home', '/'], ['Services', '/services'], [page.label, page.path]])
  ] };
}
export function caseStudySchema(study) {
  const url = `${SITE_URL}${study.path}`;
  return { '@context': 'https://schema.org', '@graph': [organization,
    { '@type': 'Article', '@id': `${url}#article`, headline: study.h1, name: study.label, description: study.description, url, mainEntityOfPage: url, inLanguage: 'en', image: `${SITE_URL}/og-cover-v3.jpg`,
      datePublished: study.published, dateModified: study.updated, author: { '@id': organization['@id'] }, publisher: { '@id': organization['@id'] },
      about: { '@type': study.client.type, name: study.client.name, url: study.client.url } },
    breadcrumbSchema([['Home', '/'], [study.label, study.path]])
  ] };
}
export const homeSchema = {
  '@context': 'https://schema.org',
  '@graph': [organization,
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'BiteSites', url: `${SITE_URL}/`, description: positioning.about, publisher: { '@id': organization['@id'] } },
    ...revenueServices.map(serviceSchema)
  ]
};
export const faqSchema = {
  '@context': 'https://schema.org',
  '@graph': [organization, breadcrumbSchema([['Home', '/'], ['FAQ', '/faq']]), {
    '@type': 'FAQPage', '@id': `${SITE_URL}/faq#page`, url: `${SITE_URL}/faq`, name: 'BiteSites frequently asked questions', inLanguage: 'en', publisher: { '@id': organization['@id'] },
    mainEntity: faqItems.map(({ id, question, answer }) => ({ '@type': 'Question', '@id': `${SITE_URL}/faq#${id}`, name: question, acceptedAnswer: { '@type': 'Answer', text: answer } }))
  }]
};

export const homeMeta = {
  title: `Revenue Systems for Local Businesses | ${BRAND}`,
  description: 'New Jersey-based BiteSites serves businesses nationwide with websites, local SEO, lead recovery, AI receptionists, follow-up automation, and revenue tracking.',
  socialTitle: 'BiteSites | Turn More Inquiries Into Customers.',
  socialDescription: 'Based in New Jersey, serving businesses nationwide. Websites, local visibility, lead recovery, AI receptionists, and follow-up in one connected system.',
  canonical: `${SITE_URL}/`, schema: homeSchema
};
export const faqMeta = {
  title: 'Revenue Systems, Websites & AI: Frequently Asked Questions | BiteSites',
  description: 'Answers about BiteSites revenue systems, lead recovery, websites, local SEO, AI receptionists, follow-up automation, pricing, ownership, and support.',
  canonical: `${SITE_URL}/faq`, schema: faqSchema
};

export function metadataForPath(pathname) {
  const route = pathname.replace(/\/+$/, '') || '/';
  if (route === '/') return homeMeta;
  if (route === '/faq') return faqMeta;
  const local = localPageFor(route);
  if (local) return { title: local.title, description: local.description, canonical: `${SITE_URL}${local.path}`, schema: localPageSchema(local) };
  const study = caseStudyFor(route);
  if (study) return { title: study.title, description: study.description, canonical: `${SITE_URL}${study.path}`, schema: caseStudySchema(study) };
  if (route === '/audit') return { title: 'Free Revenue Leak Audit | BiteSites', description: 'Tell us how customers reach you and we will show you where they slip away. The introductory review is free.', canonical: `${SITE_URL}/audit`,
    schema: { '@context': 'https://schema.org', '@graph': [organization, breadcrumbSchema([['Home', '/'], ['Free revenue audit', '/audit']])] } };
  if (route === '/agents') return { title: 'Byte & Bit: AI Voice and Chat Receptionists | BiteSites', description: 'Talk to Byte, our voice AI receptionist, and chat with Bit, our AI chat receptionist.', canonical: `${SITE_URL}/agents`,
    schema: { '@context': 'https://schema.org', '@graph': [organization, breadcrumbSchema([['Home', '/'], ['Byte & Bit', '/agents']])] } };
  const service = revenueServices.find(item => route === `/services/${item.slug}`);
  if (service) return {
    title: `${({ ai: 'Voice AI Receptionists & AI Phone Agents', consulting: 'AI Consulting for Local & Small Businesses' })[service.key] || service.heading} | ${BRAND}`,
    description: service.description, canonical: `${SITE_URL}${route}`,
    schema: { '@context': 'https://schema.org', '@graph': [organization, serviceSchema(service), faqPage(`${SITE_URL}${route}`, service.faqs), breadcrumbSchema([['Home', '/'], ['Services', '/services'], [service.label, route]])] }
  };
  if (route === '/services') return {
    title: `Websites, Local SEO, AI Receptionists & Lead Recovery | ${BRAND}`,
    description: 'See what BiteSites builds for local businesses: websites, local SEO, lead recovery, AI receptionists, follow-up automation, revenue tracking, and AI consulting.',
    canonical: `${SITE_URL}/services`,
    schema: { '@context': 'https://schema.org', '@graph': [organization, breadcrumbSchema([['Home', '/'], ['Services', '/services']]), ...revenueServices.map(serviceSchema)] }
  };
  if (route === '/pricing') return {
    title: 'Website, AI Receptionist & Local SEO Pricing | BiteSites',
    description: 'BiteSites prices, no account needed: websites from $1,500, AI receptionists from $1,500 setup plus $300 a month, local SEO and social from $600 a month.',
    canonical: `${SITE_URL}/pricing`,
    schema: { '@context': 'https://schema.org', '@graph': [organization, priceCatalog, faqPage(`${SITE_URL}/pricing`, pricingFaqs), breadcrumbSchema([['Home', '/'], ['Pricing', '/pricing']])] }
  };
  const pages = {
    '/terms': ['Terms of Service', 'Terms governing BiteSites services and use of the BiteSites website.'],
    '/privacy': ['Privacy Policy', 'How BiteSites handles information provided through our website and services.'],
    '/book': ['Book a Consultation', 'Schedule a consultation with the BiteSites team to review your website, lead response, follow-up, and revenue system.'],
    '/feedback': ['Share Your Feedback', 'Share feedback with the BiteSites team.'],
    '/thank-you': ['Thank You', 'Your next steps with BiteSites.'],
    '/pay/success': ['Payment', 'Your BiteSites invoice payment.'],
    '/pay/cancel': ['Payment', 'Your BiteSites invoice payment.'],
    '/questionnaire': ['Project Questionnaire', 'Share project details with the BiteSites team.'],
    '/email-preferences': ['Email Preferences', 'Manage your BiteSites email preferences.'],
    '/404': ['Page Not Found', 'This BiteSites page does not exist.'],
    '/coming-soon': ['Coming Soon', 'This BiteSites page is on the way.'],
    '/join': ['Welcome to the Team', 'Sales team onboarding for BiteSites.']
  };
  const page = pages[route];
  return {
    title: `${page?.[0] || (route.startsWith('/admin') ? 'Team Portal' : 'Page Not Found')} | BiteSites`,
    description: page?.[1] || homeMeta.description,
    canonical: `${SITE_URL}${route}`,
    noindex: !['/terms', '/privacy', '/book'].includes(route), schema: null
  };
}

export const serializeSchema = schema => JSON.stringify(schema).replace(/</g, '\\u003c');
