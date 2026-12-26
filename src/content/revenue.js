import { priceOf } from '../../functions/service-pricing.js';
export const positioning = {
  eyebrow: 'Revenue systems for local businesses',
  headline: 'Stop losing leads. Turn more inquiries into customers.',
  description: 'BiteSites builds the digital systems local businesses use to get found, answer faster, follow up automatically, book more work, and track what actually drives revenue.',
  trust: 'Websites. Local SEO. AI receptionists. Follow-up automation. Tracking. One connected system.',
  about: 'Based in New Jersey, BiteSites helps local businesses nationwide find where they lose customers, then builds the websites, visibility, response, follow-up, and tracking systems to close those gaps.'
};

export const revenueSteps = [
  ['Get found', 'Show up when customers need you.', 'Websites, local SEO, useful service content, and a credible online presence.'],
  ['Capture', 'Make the next step obvious.', 'Clear calls to action, quote forms, booking paths, and lead routing.'],
  ['Respond', 'Be there when interest is highest.', 'Missed-call recovery, AI receptionists, qualification, and team alerts.'],
  ['Follow up', 'Keep a good inquiry moving.', 'Estimate reminders, CRM workflows, and timely follow-up.'],
  ['Book & close', 'Turn a conversation into a next step.', 'Calendar connections, reminders, and handoffs to the right person.'],
  ['Track', 'See what leads to real business.', 'Lead sources, appointments, customer outcomes, and revenue where data connects.']
];

// Each service page (src/pages/ServicePage.jsx) reads: `heading` is the search phrase and `hook` the headline, both in
// the <h1>; `show` introduces the proof under it (src/site/proof/Proof.jsx); `problem` is a headline, then the detail.
// The limits of each service live in its `faqs`, which are also its FAQ structured data.
// Starting prices come from the published list, so an answer never goes stale.
const amount = name => priceOf(name).replace(/^From /, '');
const cost = (subject, starting = '') => [`How much does ${subject} cost?`, `${starting ? `${starting} ` : ''}The exact price depends on scope, integrations, and how much needs to be set up. All starting prices are on our pricing page, no account needed, and custom work is confirmed in a proposal. Requesting a quote or the free audit is not a purchase.`];

export const revenueServices = [
  {
    key: 'recovery', slug: 'lead-recovery', label: 'Lead recovery',
    hook: ['Recover the leads', 'you already earned.'],
    heading: 'Missed-call and lead recovery for local businesses',
    description: 'Connect missed calls, website inquiries, and open estimates to a clear response and follow-up process.',
    show: 'Here’s one call, with you up on a roof. Watch where it goes when somebody answers, and where it goes when nobody does.',
    problem: ['You’re on a job when the phone rings.', 'A quote request comes in after hours. An estimate sits in an inbox. Buying more traffic won’t fix those gaps in the handoff.'],
    approach: 'We map how inquiries arrive, who owns the next step, and what happens when nobody responds. Then we connect the agreed response channels to qualification, team alerts, booking, and your CRM. Start with the gap that costs your team the most attention.',
    bullets: ['Missed-call recovery and response routing', 'Lead qualification and team notifications', 'Estimate follow-up and booking handoffs'],
    related: ['websites-local-seo', 'follow-up-automation'],
    faqs: [
      ['What happens when I miss a call?', 'The caller gets a prompt response on a channel we agree on, which asks what they need and offers a next step. Your team is alerted at the same time.'],
      ['Do we need to replace our CRM?', 'No. We connect the tools your team already uses. You can start with one gap rather than replacing everything.'],
      ['Can you follow up on old estimates?', 'Yes. Reactivation of existing contacts is scoped around appropriate permission or legal basis, opt-outs, and the rules for each channel.'],
      ['What do we agree on before it goes live?', 'Channels, response windows, consent requirements, and human handoffs. Recovery depends on reaching the lead and your team completing the next step, so no system wins back every call.'],
      cost('lead recovery')
    ]
  },
  {
    key: 'web', slug: 'websites-local-seo', label: 'Websites & local visibility',
    hook: ['Help customers', 'find and choose you.'],
    heading: 'Websites and local SEO built around your next customer',
    description: 'Make your services easier to discover, your work easier to trust, and your business easier to contact.',
    show: 'Pick a business like yours and watch the site we built for it. Every one is live, so you can open it and click around.',
    problem: ['A visitor decides in one page whether to call you.', 'They need to see what you do, where you work, and why they should trust you. A slow mobile page, a vague service description or a buried quote form ends the visit before it becomes an inquiry.'],
    approach: 'We build responsive websites around the action that matters: requesting an estimate, making an appointment, or contacting your team. Search work starts with useful service information, accurate business details, technical SEO, and relevant local content. Google Business Profile and reputation workflows can be scoped alongside the site.',
    bullets: ['Custom websites and clear quote or booking paths', 'Local search content and technical SEO', 'Search and AI visibility built on useful, crawlable information'],
    related: ['lead-recovery', 'revenue-tracking'],
    faqs: [
      ['Will I own my finished website?', 'BiteSites’ approach is that the business owns the finished work it pays for and can keep using it if the relationship ends. Exact deliverables, license terms, hosting arrangements, and third-party costs are confirmed in your proposal.'],
      ['How long will it take?', 'Timing depends on the scope, how ready your content is, integrations, and reviews. We confirm a delivery plan after we’ve seen what you need.'],
      ['Can you promise a first-place ranking?', 'No. Rankings and inclusion in AI answers are not guaranteed. We agree on the content, the technical work, and how we’ll measure it, aimed at your actual service area.'],
      cost('a website', `Websites start at ${amount('Starter Site')} for one page and ${amount('Growth Site')} for up to 7 pages.`)
    ]
  },
  {
    key: 'ai', slug: 'ai-receptionists', label: 'AI receptionists',
    hook: ['Your phone gets answered.', 'Even when you can’t.'],
    heading: 'Custom voice AI receptionists and AI phone agents',
    description: 'Answer inbound calls and website chats, qualify inquiries, connect calendars, and hand off to your team.',
    show: 'Pick your kind of business and press play. Byte takes the call, Bit takes the chat, and you see what lands on your phone. Then talk to them yourself.',
    problem: ['Your team can’t answer while they’re helping a customer.', 'Common questions and booking requests keep coming in anyway, on the job and after closing.'],
    approach: 'BiteSites configures AI receptionists around your services, approved answers, qualification questions, calendars, and escalation rules. Voice AI agents handle phone conversations; chat agents help website visitors.',
    bullets: ['Inbound phone and website chat assistance', 'Calendar and CRM integrations', 'Approved business answers and human handoff rules'],
    related: ['lead-recovery', 'follow-up-automation'],
    faqs: [
      ['Will callers know they’re talking to AI?', 'Yes. Every BiteSites agent identifies itself as AI and hands the caller to a person when the request needs one.'],
      ['What happens when it can’t answer a question?', 'It says so and routes the request to your team. When an answer is outside the business information you approved, or an action needs a person, the handoff follows the rules we agree on during setup.'],
      ['Can it book into the calendar we already use?', 'Yes. We connect the agent to your business calendar and CRM. The specific tools and access are confirmed during project planning.'],
      ['How do you test it before it goes live?', 'You approve the answers, the limits, and the handoffs. Then we test tool access, escalation, availability, and call handling with your team before it takes a real call.'],
      cost('an AI receptionist', `An AI receptionist starts at ${amount('AI Receptionist')}.`)
    ]
  },
  {
    key: 'followup', slug: 'follow-up-automation', label: 'Follow-up & automation',
    hook: ['Follow up', 'without the busywork.'],
    heading: 'Follow-up automation and CRM workflows for local businesses',
    description: 'Keep estimates, appointments, and customer conversations moving without relying on someone to remember every task.',
    show: 'One estimate, sent and then met with silence. Pick how the customer answers and see what your team does and what runs by itself.',
    problem: ['A good estimate goes quiet because everyone is busy.', 'Leads sit across forms, email, and spreadsheets, and nobody is sure who follows up next.'],
    approach: 'We map your process and connect the tools your team uses. A form can create a CRM record, alert the right person, and schedule a follow-up task. Approved workflows can support estimate reminders, appointment reminders, and reactivation of eligible past inquiries.',
    bullets: ['CRM connections and automatic task routing', 'Estimate and appointment follow-up', 'Reactivation workflows for eligible existing contacts'],
    related: ['lead-recovery', 'revenue-tracking'],
    faqs: [
      ['Which CRMs do you work with?', 'We work with the tools your team already uses where they can be connected, and confirm access and scope during planning.'],
      ['What happens when someone replies or opts out?', 'The automatic part stops. A reply goes to a person on your team, and an opt-out ends the sequence.'],
      ['Are we allowed to message these people?', 'Outreach requires the appropriate permission or legal basis. Consent, opt-outs, channel rules, timing, and industry requirements are reviewed before any workflow goes live.'],
      cost('follow-up automation', `Lead Flow Automation starts at ${amount('Lead Flow Automation')}.`)
    ]
  },
  {
    key: 'tracking', slug: 'revenue-tracking', label: 'Tracking & attribution',
    hook: ['Know what is', 'actually working.'],
    heading: 'Lead tracking and revenue attribution for local businesses',
    description: 'Connect your marketing activity to inquiries, appointments, customer outcomes, and revenue where the data is available.',
    show: 'These are dashboards we built for clients. Pick a question and see where the answer lives.',
    problem: ['Traffic alone doesn’t tell you if the website is helping.', 'When calls, forms, bookings, and closed jobs live in separate systems, you can’t see where opportunities are lost.'],
    approach: 'We define the outcomes you need to measure and connect the relevant website events, lead records, and CRM stages. A practical report can show where an inquiry came from, whether it received a response, and what happened next.',
    bullets: ['Form, call, and booking conversion measurement', 'Lead source and CRM pipeline reporting', 'Revenue attribution when sales data can be connected'],
    related: ['websites-local-seo', 'follow-up-automation'],
    faqs: [
      ['Can you show which leads turned into revenue?', 'Yes, when your sales or payment data can be connected and your team records outcomes. Without it, we report the last stage we can verify instead of calling every inquiry revenue.'],
      ['What do you need from us?', 'Access to the systems involved, and a team that records what happened to each lead. We agree on what can be measured before we promise a dashboard.'],
      ['Does it work with the ads we already run?', 'A quote request can be linked to its marketing source and followed through to a booking and a recorded sale. How much detail you get depends on the ad platform, your data, and visitors’ privacy choices.'],
      cost('lead tracking', `Lead tracking is part of our Local Growth plan, which starts at ${amount('Local Growth')}.`)
    ]
  },
  {
    key: 'consulting', slug: 'ai-consulting', label: 'AI consulting',
    hook: ['Find where AI', 'actually pays off.'],
    heading: 'AI consulting for local and small businesses',
    description: 'Get a clear plan for where AI fits your business, what it should do, and what it will take to run, before you buy a tool.',
    show: 'Consulting ends with a plan like this one: what to do first, what to leave to a person, and what it costs before you buy anything.',
    problem: ['Everyone says AI saves hours. Nobody says where.', 'You hear it can answer calls and write follow-ups, but not which of those fits your business, what it costs to run, or what could go wrong with customers.'],
    approach: 'We review how your team handles calls, inquiries, estimates, and repetitive work, then recommend where AI helps and where a person should stay in charge. The result is a practical plan: the use cases worth doing first, the tools and integrations involved, the rules the AI follows, and what your team will manage. We can then build it, or your team can take the plan forward.',
    bullets: ['AI readiness review of your calls, leads, and workflows', 'Use-case plan with tools, costs, and handoff rules', 'Team AI training and implementation support'],
    related: ['ai-receptionists', 'follow-up-automation'],
    faqs: [
      ['Do we have to buy software from you?', 'No. The plan is yours to use with us or without us, and consulting does not require you to buy a BiteSites build.'],
      ['Do I need to know anything about AI?', 'No. You explain how calls, leads, and estimates work today, and we do the technical part.'],
      ['Do you train our staff?', 'Yes. Team AI training is available as part of consulting.'],
      ['Who decides what the AI is allowed to say?', 'You do. No AI tool is configured without your approval of its answers, limits, and human handoffs.'],
      cost('AI consulting')
    ]
  }
];

export const industries = ['Contractors & remodelers', 'Stone & countertop companies', 'HVAC, plumbing & electrical', 'Roofing & landscaping', 'Property services', 'Appointment-based businesses'];
