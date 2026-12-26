// Where Byte can take a visitor on bitesites.org.
//
// Plain data, no imports: functions/byte-web-prompt.js turns it into Byte's page
// directory, and src/lib/byte-tour.js opens the pages in the browser. The model
// only ever names a key, never a URL, so it cannot send a visitor anywhere that
// is not on this list. Adding a page here is a code change, reviewed like one.

export const SITE_PAGES = Object.freeze({
  home: { path: '/', about: 'what BiteSites does, one call followed from the first ring to a booked visit, client work with short films, the six systems, the team (Jensy Jimenez, CEO and founder; Jonathan Arroyo, co-founder and AI architect), who it is built for' },
  services: { path: '/services', about: 'all services side by side, and the six stages where customers get lost' },
  lead_recovery: { path: '/services/lead-recovery', about: 'missed calls, slow replies and old estimates, with a calculator for what missed calls are worth' },
  websites_seo: { path: '/services/websites-local-seo', about: 'custom websites and local search' },
  ai_receptionists: { path: '/services/ai-receptionists', about: 'voice and chat agents that answer, qualify and book' },
  follow_up: { path: '/services/follow-up-automation', about: 'CRM, reminders and follow-up that runs itself' },
  tracking: { path: '/services/revenue-tracking', about: 'which marketing brings in real customers' },
  ai_consulting: { path: '/services/ai-consulting', about: 'a plain-English plan for where AI helps' },
  ai_search: { path: '/services/generative-engine-optimization', about: 'being recommended by ChatGPT, Gemini and Google AI' },
  case_study: { path: '/work/stone-bellisimo', about: 'Stone Bellisimo, a Union City countertop shop: real before and after numbers' },
  agents: { path: '/agents', about: 'how Byte (you) and Bit, the chat agent, work for a client' },
  pricing: { path: '/pricing', about: 'public starting prices for websites, AI receptionists, marketing and social, the work behind each, and a quote form' },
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
    [/\b(industr\w*|who it is (built )?for|kinds? of business\w*)\b/i, 'Built for high-value leads'],
    [/\b(client|clients|portfolio|examples?|films?|past work|your work|our work|built)\b/i, 'Sites that give visitors a concrete next step'],
    [/\b(systems?|services?)\b/i, 'Six systems, scoped around your business'],
    [/\b(team|founders?|people|who runs)\b/i, 'The people who build it']
  ],
  services: [[/\b(stages?|six places|road|journey)\b/i, 'Six places a customer gets bitten']],
  case_study: [[/\b(numbers?|results?|before|after|changed)\b/i, 'What changed in 17 days']]
});

/** The price list keeps each service behind a tab. [what they say, the tab's id]. The first is the default. */
export const PRICE_TABS = Object.freeze([
  [/\b(websites?|sites?|web|pages?|store|shop)\b/i, 'tab-web'],
  [/\b(receptionists?|voice|phones?|calls?|answering|chat\w*|agents?|ai|byte|bit)\b/i, 'tab-receptionist'],
  [/\b(growth|seo|google|ads?|leads?|local|search)\b/i, 'tab-growth'],
  [/\b(social|instagram|tiktok|facebook|posts?|content)\b/i, 'tab-social']
]);

/**
 * Short routes through the site, by what is bothering the visitor. Each stop
 * lands on a heading that is really on that page:
 * scripts/test-byte-navigation-browser.mjs opens every one of them.
 */
export const SITE_TOURS = Object.freeze({
  missed_calls: [['ai_receptionists', 'Your team can’t answer while they’re helping a customer'], ['lead_recovery', 'What are your missed calls worth?'], ['agents', 'What can a voice AI receptionist do?']],
  not_enough_customers: [['websites_seo', 'A visitor decides in one page whether to call you'], ['ai_search', 'How GEO differs from SEO'], ['case_study', 'What changed in 17 days']],
  old_or_no_website: [['websites_seo', 'A visitor decides in one page whether to call you'], ['home', 'client work'], ['case_study', 'How we bit back']],
  slow_follow_up: [['follow_up', 'A good estimate goes quiet because everyone is busy'], ['follow_up', 'Your team gets a nudge'], ['tracking', 'Traffic alone doesn’t tell you if the website is helping']],
  wasted_ad_spend: [['tracking', 'Traffic alone doesn’t tell you if the website is helping'], ['lead_recovery', 'What are your missed calls worth?']],
  curious_about_ai: [['ai_consulting', 'Everyone says AI saves hours'], ['ai_receptionists', 'Your team can’t answer while they’re helping a customer']],
  just_looking: [['services', 'the six stages'], ['home', 'client work'], ['home', 'the six systems']]
});
export const SITE_TOUR_KEYS = Object.freeze(Object.keys(SITE_TOURS));
