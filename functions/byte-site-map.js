// Where Byte can take a visitor on bitesites.org.
//
// Plain data, no imports: functions/byte-web-prompt.js turns it into Byte's page
// directory, and src/lib/byte-tour.js opens the pages in the browser. The model
// only ever names a key, never a URL, so it cannot send a visitor anywhere that
// is not on this list. Adding a page here is a code change, reviewed like one.

export const SITE_PAGES = Object.freeze({
  home: { path: '/', about: 'what BiteSites does, one call followed from the first ring to a booked visit, client work with short films, the six systems, the team, who it is built for' },
  services: { path: '/services', about: 'all services side by side, and the six stages where customers get lost' },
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

/** Client work on the home page. `find` is the card's heading there. */
export const SITE_WORK = Object.freeze({
  clifton_ave_animal_hospital: { find: 'Clifton Ave Animal Hospital' },
  tasteful_sweets: { find: 'Tasteful Sweets' },
  the_grooming_cove: { find: 'The Grooming Cove' },
  stone_bellisimo: { find: 'Stone Bellisimo' },
  oasis_pure_water: { find: 'Oasis Pure Water' },
  the_chapped_cheese: { find: 'The Chapped Cheese' },
  field_day: { find: 'Field Day' },
  dgny_contractors: { find: 'DGNY' },
  dusaccom: { find: 'DUSACCOM' }
});
export const SITE_WORK_KEYS = Object.freeze(Object.keys(SITE_WORK));

/** Short routes through the site, by what is bothering the visitor. */
export const SITE_TOURS = Object.freeze({
  missed_calls: [['ai_receptionists', 'what it answers'], ['lead_recovery', 'missed calls'], ['agents', 'how it works for a business like theirs']],
  not_enough_customers: [['websites_seo', 'getting found'], ['ai_search', 'being named by AI'], ['case_study', 'the before and after numbers']],
  old_or_no_website: [['websites_seo', 'what is included'], ['home', 'client work'], ['case_study', 'what changed for one shop']],
  slow_follow_up: [['follow_up', 'how reminders run'], ['lead_recovery', 'old estimates'], ['tracking', 'seeing what closes']],
  wasted_ad_spend: [['tracking', 'which spend works'], ['lead_recovery', 'catching what the ads bring in']],
  curious_about_ai: [['ai_consulting', 'where to start'], ['ai_receptionists', 'the most common first step']],
  just_looking: [['services', 'the six stages'], ['home', 'client work'], ['services', 'everything side by side']]
});
export const SITE_TOUR_KEYS = Object.freeze(Object.keys(SITE_TOURS));
