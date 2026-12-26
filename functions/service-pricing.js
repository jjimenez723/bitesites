// The published BiteSites price list, public since December 2026. The pricing
// page, the FAQ answers, the rep course and the approved price book for Byte and
// Bit all read this file, so a visitor, a rep and an agent never quote different
// numbers. It lives in functions/ because a functions deploy packages only this
// folder; the site imports it from here.
//
// Each entry: [name, who it is for, price, what is included, 'recommended' | 'addon' | undefined]

export const SERVICE_PRICING = {
  web: [
    ['Starter Site', 'One sharp page for a new business, or one that needs to look credible fast.', 'From $1,500', ['One-page site', 'Built for phones first', 'Basic SEO', 'One round of revisions']],
    ['Growth Site', 'A full site built around your offer and the next step you want customers to take.', 'From $2,500', ['Up to 7 pages', 'Laid out to bring in leads', 'Analytics setup', 'Two rounds of revisions'], 'recommended'],
    ['Custom Build', 'For online ordering, dashboards, portals, or anything a standard site can’t do.', 'Let’s talk', ['Custom features and integrations', 'Advanced SEO', 'Ongoing support']],
    ['Website Care Plan', 'We keep the site online, updated and backed up, and handle small edits.', 'From $150/mo', [], 'addon']
  ],
  receptionist: [
    ['AI Receptionist', 'For businesses that miss calls after hours, on the job, or when the line is busy.', 'From $1,500 setup + $300/mo', ['Answers calls day and night', 'Books into your calendar', 'Sends you every caller’s details', 'Hands off to a person when needed', 'A set number of call minutes each month, agreed in your quote'], 'recommended'],
    ['Custom AI System', 'For teams that want AI working across calls, leads, scheduling and follow-up.', 'Let’s talk', ['Built around how your team works', 'Human review where it matters', 'Team training', 'Ongoing tuning']],
    ['Lead Flow Automation', 'Every form, call and message captured, sorted and followed up, connected to your CRM and inbox.', 'From $2,000', [], 'addon'],
    ['Automation Roadmap', 'We map your repetitive work and rank what to automate first. The fee is credited toward the build.', 'From $750', [], 'addon']
  ],
  growth: [
    ['Local Growth', 'Get found by people nearby on Google and in AI answers.', 'From $600/mo', ['Local SEO', 'AI search visibility', 'Call and lead tracking', 'Monthly report']],
    ['Local Growth Full', 'One team running your search, ads and website every month.', 'From $1,800/mo', ['Everything in Local Growth', 'Ad campaign management (ad spend is separate)', 'Website maintenance', 'Market and competitor research'], 'recommended']
  ],
  social: [
    ['Visibility Starter', 'Stay active and on-brand without having to think about it.', 'From $600/mo', ['8 posts a month', 'Content calendar', 'Captions written for you', 'Scheduling and performance notes']],
    ['Growth Engine', 'For businesses that want social to bring in customers, not just likes.', 'From $1,200/mo', ['16 posts a month across 2 channels', 'Campaign planning', 'Replies and community engagement', 'Monthly recommendations'], 'recommended'],
    ['Market Leader', 'For launches, bigger teams, and more than two channels.', 'Let’s talk', ['Custom posting schedule', 'Launch and campaign support', 'Creative direction and approvals', 'Detailed reporting']]
  ]
};

export const priceOf = name => Object.values(SERVICE_PRICING).flat().find(([plan]) => plan === name)?.[2] || '';

// Spoken-length version for Byte and Bit, keyed by offer track (offer-tracks.js).
// They read it from Firestore, never from here: publishing is a separate owner
// step, `node scripts/publish-pricing-book.mjs --publish`.
const CAVEAT = 'These are starting prices. The exact number comes in a written quote.';
const band = (summary, startingAt, range = '') => ({ summary, startingAt, range, caveat: CAVEAT });
export const PRICING_BOOK = {
  tracks: {
    websites: band('A one-page site or a full site up to 7 pages. An optional care plan covers hosting, updates and small edits. Custom builds are quoted.', priceOf('Starter Site'), `One page: ${priceOf('Starter Site')}. Up to 7 pages: ${priceOf('Growth Site')}. Care plan: ${priceOf('Website Care Plan')}.`),
    voice_agents: band('An AI receptionist that answers calls, books appointments and hands off to a person. Includes a set number of monthly call minutes.', priceOf('AI Receptionist')),
    seo: band('Monthly local SEO, AI search visibility and lead tracking. The full plan adds ad management, website maintenance and research; ad spend is separate.', priceOf('Local Growth'), `Local Growth: ${priceOf('Local Growth')}. Full plan: ${priceOf('Local Growth Full')}.`),
    ai_optimization: band('AI search visibility is part of the monthly Local Growth plan.', priceOf('Local Growth')),
    social: band('Monthly social media management.', priceOf('Visibility Starter'), `8 posts a month: ${priceOf('Visibility Starter')}. 16 posts across 2 channels: ${priceOf('Growth Engine')}.`),
    leads: band('Lead Flow Automation captures, sorts and follows up on every inquiry.', priceOf('Lead Flow Automation')),
    automation: band('An Automation Roadmap ranks what to automate first, and its fee is credited toward the build.', priceOf('Automation Roadmap'), `Roadmap: ${priceOf('Automation Roadmap')}. Lead Flow Automation: ${priceOf('Lead Flow Automation')}.`)
  }
};
