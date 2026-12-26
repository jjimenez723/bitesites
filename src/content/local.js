// Pages that answer one buyer question each, for the area BiteSites works in.
//
// They exist because of the December 2026 AI visibility audit: BiteSites was
// named in 0 of 54 unbranded AI answers, and the New Jersey agencies that were
// named are cited from their own pages that put the service and the state in the
// same sentence. Each page here states the answer in its first sentence, lists
// what is included and who it is for, points at work a reader can check, and
// carries its own FAQ. The visible FAQ and the FAQPage structured data are built
// from the same array, so they cannot disagree.
//
// Keep every claim true to what the service pages and the portfolio already say.
// No rankings, response times, prices or results are promised here; where a
// number belongs, it comes from a client-approved case study, not from this file.
import { priceOf } from '../../functions/service-pricing.js';
import { notAffiliated } from './business.js';

const nationwide = ['Do you only work in New Jersey?', 'No. BiteSites is based in New Jersey, most of our current clients are in New Jersey and New York, and we take projects nationwide.'];
// Starting prices come from the published list, so an answer never goes stale.
const amount = name => priceOf(name).replace(/^From /, '');
const cost = (subject, starting = '') => [`How much does ${subject} cost?`, `${starting ? `${starting} ` : ''}The exact price depends on scope, integrations, and how much needs to be set up. All starting prices are on our pricing page, no account needed, and custom work is confirmed in a proposal. Requesting a quote or the free audit is not a purchase.`];

export const localPages = [
  {
    path: '/new-jersey/ai-receptionists', service: 'ai-receptionists', formKey: 'ai', area: 'New Jersey',
    label: 'AI receptionists in New Jersey',
    title: 'AI Receptionists for New Jersey Businesses | BiteSites',
    description: 'BiteSites builds custom AI receptionists for New Jersey businesses: voice agents that answer calls, book appointments, and hand off to your team.',
    h1: 'AI receptionists for New Jersey businesses',
    answer: 'BiteSites is a New Jersey company that builds custom AI receptionists for local businesses: a voice agent that answers your phone, takes the details, books the appointment, and hands the caller to your team when a person is needed.',
    sections: [
      ['What a New Jersey business gets', 'Each receptionist is configured around one business, not a template. We set it up with your services, approved answers, qualification questions, calendar, and escalation rules, then test it with your team before it takes a real call.', ['Inbound calls answered during the day, after hours, and on weekends', 'Appointment booking connected to your calendar', 'Lead details sent to your CRM or inbox', 'Human handoff rules for anything outside the approved answers', 'An agent that identifies itself as AI on every call']],
      ['Who it is for', 'It fits New Jersey businesses that miss calls because the team is with a customer or on a job: contractors and remodelers, stone and countertop shops, HVAC, plumbing and electrical companies, veterinary and medical offices, barbershops and salons, and other appointment-based businesses.'],
      ['Work you can check', 'Stone Bellisimo, a stone fabricator in Union City, NJ, uses “Bella”, an AI chat and voice agent we built that takes quote requests around the clock. Byte, BiteSites’ own voice agent, is live on our site, so you can talk to it before you talk to us.', null, ['Try Byte and Bit', '/agents']],
      ['How a project runs', 'We start with a free audit of how calls reach you today and what happens when nobody answers. You approve the answers, the limits, and the handoffs before launch. Tool access, availability, and call handling are tested during setup.']
    ],
    faqs: [
      cost('an AI receptionist for a New Jersey business', `An AI receptionist starts at ${amount('AI Receptionist')}.`),
      ['Will callers know they are talking to AI?', 'Yes. Every BiteSites agent identifies itself as AI and hands the caller to a person when the request needs one.'],
      ['Can it book into the calendar we already use?', 'Yes. We connect the agent to your business calendar and CRM. The specific tools and access are confirmed during project planning.'],
      nationwide
    ]
  },
  {
    path: '/new-jersey/ai-consulting', service: 'ai-consulting', formKey: 'consulting', area: 'New Jersey',
    label: 'AI consulting in New Jersey',
    title: 'AI Consulting for New Jersey Small Businesses | BiteSites',
    description: 'AI consulting for New Jersey small businesses from BiteSites: a clear plan for where AI fits, what it costs to run, and what your team will manage.',
    h1: 'AI consulting for New Jersey small businesses',
    answer: 'BiteSites is a New Jersey AI consulting company for small and local businesses: we review how your team handles calls, leads, estimates, and repetitive work, then give you a plan for where AI pays off and where a person should stay in charge.',
    sections: [
      ['What you get', 'The result is a practical plan, not a pitch for a tool: the use cases worth doing first, the tools and integrations involved, the rules the AI follows, and what your team will manage day to day.', ['AI readiness review of your calls, leads, and workflows', 'Use-case plan with tools, costs, and handoff rules', 'Team AI training and implementation support']],
      ['Who it is for', 'Owners who keep hearing that AI can answer calls, write follow-ups, and save hours, but not which of those fits their business, what it costs to run, or what could go wrong with customers.'],
      ['What a first step looks like', 'A home-services company might start with an AI receptionist for after-hours calls and automated estimate reminders, while keeping pricing conversations with a person. Byte and Bit, BiteSites’ own voice and chat agents, show what that first step can look like.', null, ['Meet Byte and Bit', '/agents']],
      ['Build it with us, or take the plan', 'Consulting does not require you to buy a BiteSites build. We can implement the plan, or your team can take it forward. No AI tool is configured without your approval of its answers, limits, and human handoffs.']
    ],
    faqs: [
      ['What does an AI consultant do for a small business?', 'Reviews how the business handles calls, inquiries, estimates, and repetitive work, recommends where AI helps and where a person should stay involved, and outlines the tools, costs, and rules involved.'],
      ['Do we have to buy software from you?', 'No. Recommendations are based on the information and access you share, and the plan is yours to use with us or without us.'],
      ['Do you train our staff?', 'Yes. Team AI training is available as part of consulting.'],
      nationwide
    ]
  },
  {
    path: '/new-jersey/ai-chatbots', service: 'ai-receptionists', formKey: 'ai', area: 'New Jersey',
    label: 'AI chat agents in New Jersey',
    title: 'AI Chat Agents for New Jersey Business Websites | BiteSites',
    description: 'BiteSites builds AI chat agents for New Jersey business websites: answer service questions, capture leads, and route qualified inquiries to your team.',
    h1: 'AI chatbots for New Jersey business websites',
    answer: 'BiteSites builds AI chat agents for New Jersey business websites: a chatbot that greets visitors, answers service questions from information you approve, captures contact details, and routes qualified leads to your team.',
    sections: [
      ['What is included', 'The agent is configured around your services, common questions, lead qualification criteria, appointment process, and human escalation rules. Your business information and connected tools decide what it can answer and do.', ['Answers to service questions in plain language', 'Contact capture sent to your CRM or inbox', 'Booking handoffs to your calendar', 'A clear handoff to a person when it reaches its limit', 'An agent that says it is AI']],
      ['Who it is for', 'New Jersey businesses whose website gets visits outside business hours or while the team is busy: home services, healthcare and veterinary offices, restaurants and caterers, salons and barbershops, and professional services.'],
      ['Try one before you ask us anything', 'Bit is BiteSites’ own chat agent. Open it on our site and ask it about services, pricing, or booking. It is the same kind of agent we scope for a client.', null, ['Chat with Bit', '/agents']],
      ['Chat and voice together', 'A chat agent covers the website; a voice agent covers the phone. Many businesses start with one channel and add the other once the answers and handoffs are proven.', null, ['AI receptionists in New Jersey', '/new-jersey/ai-receptionists']]
    ],
    faqs: [
      ['How is an AI chat agent different from a basic chatbot?', 'A scripted chatbot follows fixed buttons. An AI chat agent answers in plain language from the business information you approve, and passes the conversation to a person when it reaches the edge of that information.'],
      ['What happens when it cannot answer a question?', 'It acknowledges the limit and routes the request to your team. The handoff process is agreed during setup.'],
      ['Can it work with our calendar and CRM?', 'Yes. The specific tools, access requirements, and integration scope are confirmed during project planning.'],
      cost('an AI chat agent')
    ]
  },
  {
    path: '/new-jersey/missed-call-text-back', service: 'lead-recovery', formKey: 'recovery', area: 'New Jersey',
    label: 'Missed-call text back in New Jersey',
    title: 'Missed-Call Text Back & Lead Follow-Up in New Jersey | BiteSites',
    description: 'Missed-call text back and lead follow-up for New Jersey businesses from BiteSites: respond to missed calls, route leads, and follow up on open estimates.',
    h1: 'Missed-call text back and lead follow-up for New Jersey businesses',
    answer: 'BiteSites sets up missed-call text back and lead follow-up for New Jersey businesses, so a caller who reaches voicemail gets a response in the window you choose and an open estimate gets a reminder instead of going quiet.',
    sections: [
      ['What is included', 'We map how inquiries arrive, who owns the next step, and what happens when nobody responds. Then we connect the agreed response channels to qualification, team alerts, booking, and your CRM.', ['Missed-call response and routing', 'Lead qualification and team notifications', 'Estimate follow-up and booking handoffs', 'A record of every inquiry in your CRM', 'Opt-out handling on every sequence']],
      ['Who it is for', 'A contractor who is on a job when the phone rings. An office that gets quote requests after hours. A shop with estimates sitting in an inbox. Buying more traffic does not fix those gaps; a response and a follow-up do.'],
      ['Work you can check', 'Stone Bellisimo in Union City, NJ, uses a five-step estimate request that collects material, project size, and timeline before the team arranges a measurement, so the follow-up starts with the details already in hand.', null, ['See our work', '/#work']],
      ['The rules we follow', 'Text and call follow-up needs the right permission. Consent, opt-outs, timing, and channel rules are reviewed before anything goes live, and a reply or an opt-out stops or changes the sequence.']
    ],
    faqs: [
      ['What is missed-call text back?', 'When a call goes unanswered, the caller gets a prompt response on an agreed channel that asks what they need and offers a next step, and your team is alerted. It keeps the lead from calling the next business on the list.'],
      ['Can you follow up on old estimates?', 'Yes. Reactivation of existing contacts is scoped around appropriate permission or legal basis, opt-outs, and the rules for each channel.'],
      ['Do we need to replace our CRM?', 'No. We connect the tools your team already uses. You can start with one gap rather than replacing everything.'],
      ['How fast does it respond?', 'The response window is agreed before launch. Recovery still depends on reaching the lead and your team completing the next step.']
    ]
  },
  {
    path: '/new-jersey/web-design-local-seo', service: 'websites-local-seo', formKey: 'web', area: 'New Jersey',
    label: 'Web design & local SEO in New Jersey',
    title: 'Web Design & Local SEO for New Jersey Small Businesses | BiteSites',
    description: 'BiteSites is a New Jersey web design and local SEO company building websites that make it clear what you do, where you work, and how to book.',
    h1: 'Web design and local SEO for New Jersey small businesses',
    answer: 'BiteSites is a New Jersey web design and local SEO company: we build responsive websites that make it obvious what you do, where you work, and how to book, then do the search work that helps nearby customers find them.',
    sections: [
      ['What is included', 'Each site is built around the action that matters to the business: requesting an estimate, making an appointment, or contacting the team. Search work starts with useful service information, accurate business details, and technical SEO.', ['Custom website with a clear quote or booking path', 'Local search content for the towns you actually serve', 'Technical SEO and structured data', 'Lead forms, booking flows, and CRM connections', 'Google Business Profile and review workflows, scoped alongside the site']],
      ['Who it is for', 'New Jersey small businesses whose site is slow on a phone, vague about services, or hides the quote form: contractors, restaurants, clinics, shops, and appointment-based businesses.'],
      ['New Jersey work you can visit', 'Clifton Ave Animal Hospital in Clifton books straight into its IDEXX Vello scheduling platform. The Grooming Cove has location-based booking for Hasbrouck Heights, Secaucus, and Park Ridge. Oasis Pure Water takes water refill and delivery orders across New Jersey and New York.', null, ['Read the Stone Bellisimo case study', '/work/stone-bellisimo']],
      ['What we do not promise', 'Local targeting uses your actual service area. Rankings and inclusion in AI answers cannot be guaranteed; we agree on the content, the technical work, and how it will be measured.']
    ],
    faqs: [
      ['Will we own the finished website?', 'BiteSites’ approach is that the business owns the finished work it pays for and can keep using it if the relationship ends. Exact deliverables, license terms, hosting, and third-party costs are confirmed in your proposal.'],
      ['Can the site take bookings and quote requests?', 'Yes. We build lead forms, booking flows, CRM connections, analytics, and conversion tracking into the site. The features are defined during scoping.'],
      ['Do you help with Google Business Profile?', 'Yes. Google Business Profile and reputation workflows can be scoped alongside the site.'],
      cost('a website for a New Jersey small business', `Websites start at ${amount('Starter Site')} for one page and ${amount('Growth Site')} for up to 7 pages.`)
    ]
  },
  {
    path: '/new-jersey/crm-automation', service: 'follow-up-automation', formKey: 'followup', area: 'New Jersey',
    label: 'CRM & follow-up automation in New Jersey',
    title: 'CRM Integrations & Follow-Up Automation in New Jersey | BiteSites',
    description: 'BiteSites connects forms, phones, calendars, and CRMs for New Jersey businesses so every inquiry is recorded, routed, and followed up automatically.',
    h1: 'CRM integrations and follow-up automation for New Jersey businesses',
    answer: 'BiteSites connects the forms, phones, calendars, and CRM a New Jersey business already uses, so every inquiry creates a record, alerts the right person, and gets a follow-up without someone having to remember it.',
    sections: [
      ['What is included', 'We map your process and connect the tools your team uses. A form can create a CRM record, alert the right person, and schedule a follow-up task.', ['CRM connections and automatic task routing', 'Estimate and appointment reminders', 'Reactivation workflows for eligible existing contacts', 'Lead source and pipeline reporting where the data connects']],
      ['Who it is for', 'Teams whose leads live across forms, email, and spreadsheets, where a good estimate goes quiet because everyone is busy and nobody is sure who follows up next.'],
      ['What it looks like in practice', 'An open estimate triggers a reminder for its owner, followed by an approved message when appropriate. Replies and opt-outs stop or change the sequence, and anything outside the workflow returns to a person.'],
      ['The rules we follow', 'Outreach requires the appropriate permission or legal basis. Consent, opt-outs, channel rules, timing, and industry requirements are reviewed before any workflow goes live.']
    ],
    faqs: [
      ['Which CRMs do you work with?', 'We work with the tools your team already uses where they can be connected, and confirm access and scope during planning.'],
      ['Do we need to replace our current tools?', 'No. You can start with one gap rather than replacing every tool.'],
      ['Can you show which leads turned into revenue?', 'We can track inquiries, lead sources, appointments, and CRM stages when the systems are connected. Revenue attribution needs reliable sales or payment data; without it we report the verified stages instead of treating every lead as revenue.'],
      nationwide
    ]
  },
  {
    path: '/new-jersey/lead-revenue-tracking', service: 'revenue-tracking', formKey: 'tracking', area: 'New Jersey',
    label: 'Lead & revenue tracking in New Jersey',
    title: 'Lead & Revenue Tracking for New Jersey Small Businesses | BiteSites',
    description: 'BiteSites connects a New Jersey business’s website, ads, and calls to inquiries, booked appointments, and revenue, so you can see which marketing turns into jobs.',
    h1: 'Lead and revenue tracking for New Jersey small businesses',
    answer: 'BiteSites is a New Jersey company that sets up lead and revenue tracking for local businesses: we connect your website, ads, and calls to inquiries, booked appointments, and, where sales data is available, revenue, so you can see which marketing actually turns into jobs.',
    sections: [
      ['What is included', 'We define the outcomes you need to measure, then connect the relevant website events, lead records, and CRM stages.', ['Form, call, and booking conversion measurement', 'Lead source and CRM pipeline reporting', 'Revenue attribution when sales data can be connected', 'Reports that stop at the last verified stage']],
      ['Who it is for', 'Owners who pay for a website or ads but cannot see which calls, forms, and bookings they produced, because those live in separate systems.'],
      ['What it looks like in practice', 'A quote request is linked to its marketing source and tracked through a scheduled consultation and a recorded sale. If sales data is unavailable, reporting stops at the last verified stage rather than calling an inquiry revenue.'],
      ['What we do not promise', 'Attribution depends on connected systems, data quality, privacy choices, and your team recording outcomes. We agree on what can be measured before promising a dashboard.']
    ],
    faqs: [
      ['Can you measure revenue from leads?', 'We can track inquiries, lead sources, appointments, and CRM stages when the relevant systems are connected. Revenue attribution requires reliable sales or payment data and recorded customer outcomes.'],
      ['Do you track phone calls as well as forms?', 'Yes. Form, call, and booking conversions can be measured, depending on the systems you use.'],
      cost('lead and revenue tracking', `Lead tracking is part of our Local Growth plan, which starts at ${amount('Local Growth')}.`),
      nationwide
    ]
  },
  {
    path: '/new-york-new-jersey', service: 'ai-receptionists', formKey: 'ai', area: 'New York and New Jersey', hub: true,
    label: 'New York + New Jersey',
    title: 'AI Receptionists, Websites & Automation for NY + NJ Businesses | BiteSites',
    description: 'BiteSites is a New Jersey-based company building websites, AI receptionists, and follow-up automation for businesses in New Jersey and the New York area.',
    h1: 'AI receptionists, websites, and automation for New York and New Jersey businesses',
    answer: 'BiteSites is a New Jersey-based company that builds websites, AI receptionists, and follow-up automation for local businesses in New Jersey and the New York metro area.',
    sections: [
      ['What we build', 'One connected system instead of separate tools: how customers find you, what happens when they call or fill in a form, how your team follows up, and what you can track.', ['Websites and local SEO', 'AI receptionists for phone and website chat', 'Missed-call response and lead follow-up', 'CRM integrations and follow-up automation', 'Lead tracking and revenue attribution', 'AI consulting and team training']],
      ['Where our work is', 'Most of our current clients are in New Jersey and New York. Projects you can visit include work in Clifton, Union City, Hasbrouck Heights, Secaucus, Park Ridge, and Newark.', null, ['See the projects', '/#work']],
      ['Who we work with', 'Contractors and remodelers, stone and countertop companies, HVAC, plumbing and electrical, roofing and landscaping, property services, restaurants, and appointment-based businesses.'],
      ['How to start', 'Request the free revenue leak audit. We review how customers find you, what happens when they call or submit a form, how follow-up works, and what you can track, then come back with practical next steps.']
    ],
    faqs: [
      ['Do you work with businesses in New York City?', 'Yes. BiteSites is based in New Jersey and works with businesses in New Jersey, New York, and nationwide.'],
      ['Is BiteSites the same company as bitesites.com or bite-sites.com?', `No. ${notAffiliated}`],
      ['What does the free audit cover?', 'How customers find you, what happens when they call or submit a form, how your team follows up, and what you can track. It is free, with no purchase commitment.'],
      cost('a project')
    ]
  },
  {
    path: '/services/generative-engine-optimization', service: 'websites-local-seo', formKey: 'web', area: 'New Jersey, New York, and nationwide',
    label: 'Generative engine optimization (GEO)',
    title: 'Generative Engine Optimization (GEO) for Local Businesses | BiteSites',
    description: 'Generative engine optimization (GEO) from BiteSites: get your local business named and cited in ChatGPT, Gemini, and Google AI answers. New Jersey-based.',
    h1: 'Generative engine optimization (GEO) for local businesses',
    answer: 'Generative engine optimization (GEO) is the work of getting a business named and cited when people ask ChatGPT, Gemini, or Google’s AI answers for a recommendation. BiteSites, a New Jersey agency, does it for local businesses in New Jersey, New York, and nationwide.',
    sections: [
      ['How we do it', 'We start with an AI visibility audit: we ask the AI tools the questions your customers ask, record which businesses get named and which websites are cited, and map each search the AI runs to the page on your site that should answer it.', ['AI visibility audit across ChatGPT, Gemini, and Google AI answers', 'Service and location pages that answer one question each', 'Structured data, llms.txt, and page content crawlers can read', 'Profiles and review requests on the directories AI cites', 'A rerun after the changes are live, to measure what moved']],
      ['Who it is for', 'Local businesses that rank on Google but are missing when a customer asks an AI assistant who to call, and businesses in crowded categories where AI keeps naming the same few competitors.'],
      ['How GEO differs from SEO', 'SEO earns a position in a list of links. GEO earns a mention inside the answer. They share a foundation (clear pages, accurate business details, fast loading), but AI answers lean harder on pages that state the answer plainly, on reviews, and on third-party sources that confirm who you are.', null, ['See it work: Stone Bellisimo', '/work/stone-bellisimo']],
      ['What we do not promise', 'No one can guarantee a place in an AI answer, and answers change from one run to the next. We agree on the pages, listings, and technical work up front, and report what the next audit measures.']
    ],
    faqs: [
      ['What is generative engine optimization?', 'It is optimizing a business’s website, listings, and reviews so AI assistants such as ChatGPT, Gemini, and Google’s AI Overviews name and cite the business when someone asks for a recommendation.'],
      ['Which AI tools do you check?', 'ChatGPT, Gemini, Google AI Overviews, and Google AI Mode, asked the way a customer would ask them and without being signed in.'],
      ['How long does GEO take?', 'AI tools pick up new pages and listings on their own schedule. We rerun the audit 30 to 45 days after changes go live to see what moved.'],
      ['Do you offer GEO in New Jersey and New York?', 'Yes. BiteSites is based in New Jersey and does this work for businesses in New Jersey, New York, and nationwide.']
    ]
  }
];

export const localPageFor = pathname => localPages.find(page => page.path === (pathname.replace(/\/+$/, '') || '/'));
// The local pages that sell a given core service, for cross-links from it.
export const localPagesForService = slug => localPages.filter(page => page.service === slug && !page.hub);
