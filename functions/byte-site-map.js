// Where Byte can take a visitor on bitesites.org.
//
// Plain data, no imports: functions/byte-web-prompt.js turns it into Byte's page
// directory, and src/lib/byte-tour.js opens the pages in the browser. The model
// only ever names a key, never a URL, so it cannot send a visitor anywhere that
// is not on this list. Adding a page here is a code change, reviewed like one.

export const SITE_PAGES = Object.freeze({
  home: { path: '/', about: 'what BiteSites does, the six stages where customers get lost, client work with short films, the team (Jensy Jimenez, CEO and founder; Jonathan Arroyo, co-founder and AI architect), who it is built for' },
  services: { path: '/services', about: 'all services side by side' },
  lead_recovery: { path: '/services/lead-recovery', about: 'missed calls, slow replies and old estimates' },
  websites_seo: { path: '/services/websites-local-seo', about: 'custom websites and local search' },
  ai_receptionists: { path: '/services/ai-receptionists', about: 'voice and chat agents that answer, qualify and book' },
  follow_up: { path: '/services/follow-up-automation', about: 'CRM, reminders and follow-up that runs itself' },
  tracking: { path: '/services/revenue-tracking', about: 'which marketing brings in real customers' },
  ai_consulting: { path: '/services/ai-consulting', about: 'a plain-English plan for where AI helps' },
  ai_search: { path: '/services/generative-engine-optimization', about: 'being recommended by ChatGPT, Gemini and Google AI' },
  case_study: { path: '/work/stone-bellisimo', about: 'Stone Bellisimo, a Union City countertop shop: real before and after numbers' },
  agents: { path: '/agents', about: 'how Byte (you) and Bit, the chat agent, work for a client' },
  pricing: { path: '/pricing', about: 'packages; the visitor signs in with a free account to see the numbers' },
  faq: { path: '/faq', about: 'answers on ownership, cost, timing, AI limits and support' },
  new_jersey: { path: '/new-york-new-jersey', about: 'where BiteSites is based and the area it works in' },
  audit: { path: '/audit', about: 'the free revenue audit form' },
  booking: { path: '/book', about: 'the live calendar for the free 20-minute call' }
});
export const SITE_PAGE_KEYS = Object.freeze(Object.keys(SITE_PAGES));

/** Client work on the home page. `find` is the card's heading there, `kind` what the client is. */
export const SITE_WORK = Object.freeze({
  clifton_ave_animal_hospital: { find: 'Clifton Ave Animal Hospital', kind: 'veterinary hospital' },
  tasteful_sweets: { find: 'Tasteful Sweets', kind: 'home bakery, cinnamon rolls' },
  the_grooming_cove: { find: 'The Grooming Cove', kind: 'three barbershops' },
  stone_bellisimo: { find: 'Stone Bellisimo', kind: 'stone countertop shop' },
  oasis_pure_water: { find: 'Oasis Pure Water', kind: 'purified water store' },
  the_chapped_cheese: { find: 'The Chapped Cheese', kind: 'halal sandwich shop, launching soon' },
  field_day: { find: 'Field Day', kind: 'build-a-bowl restaurant' },
  dgny_contractors: { find: 'DGNY', kind: 'renovation contractor in New York City' },
  dusaccom: { find: 'DUSACCOM', kind: 'chamber of commerce' }
});
export const SITE_WORK_KEYS = Object.freeze(Object.keys(SITE_WORK));

/**
 * What people call a part of a page, when the page itself words it differently.
 * [what they say, the heading there]. Checked before the page is searched.
 */
export const SITE_SECTIONS = Object.freeze({
  home: [
    [/\b(client|clients|portfolio|examples?|films?|past work|your work|our work|built)\b/i, 'Sites that give visitors a concrete next step'],
    [/\b(stages?|six places|road|journey)\b/i, 'Six places a customer gets bitten'],
    [/\b(team|founders?|people|who runs)\b/i, 'The people who build it'],
    [/\b(industr\w*|who it is (built )?for|kinds? of business\w*)\b/i, 'Built for high-value leads']
  ],
  case_study: [[/\b(numbers?|results?|before|after|changed)\b/i, 'What changed in 17 days']]
});

/**
 * Short routes through the site, by what is bothering the visitor. Each stop
 * lands on a heading that is really on that page:
 * scripts/test-byte-navigation-browser.mjs opens every one of them.
 */
export const SITE_TOURS = Object.freeze({
  missed_calls: [['ai_receptionists', 'Your team cannot always answer'], ['lead_recovery', 'when the phone rings'], ['agents', 'What can a voice AI receptionist do?']],
  not_enough_customers: [['websites_seo', 'What this looks like in practice'], ['ai_search', 'being named by AI'], ['case_study', 'What changed in 17 days']],
  old_or_no_website: [['websites_seo', 'What we scope together'], ['home', 'client work'], ['case_study', 'How we bit back']],
  slow_follow_up: [['follow_up', 'What this looks like in practice'], ['lead_recovery', 'open estimates'], ['tracking', 'What this looks like in practice']],
  wasted_ad_spend: [['tracking', 'Traffic alone does not tell you whether a website is helping'], ['lead_recovery', 'What this looks like in practice']],
  curious_about_ai: [['ai_consulting', 'What this looks like in practice'], ['ai_receptionists', 'What this looks like in practice']],
  just_looking: [['home', 'the six stages'], ['home', 'client work'], ['services', 'Six places a customer gets bitten']]
});
export const SITE_TOUR_KEYS = Object.freeze(Object.keys(SITE_TOURS));
