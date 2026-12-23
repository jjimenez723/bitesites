// Facts that identify BiteSites as one business to search engines and AI
// assistants. Two other web agencies use a near-identical name (bitesites.com in
// San Diego and bite-sites.com in Florida), and an AI search lane has already
// described the San Diego one when asked about us, so every field here should
// say the same thing the listings (Clutch, Google, LinkedIn) say.
//
// Leave a value empty until the owner confirms it. Empty values are left out of
// the structured data and the pages; a guessed legal name or phone number is
// worse than none, because AI repeats it.
export const business = {
  name: 'BiteSites',
  domain: 'bitesites.org',
  // From the verified Google Business Profile ("BiteSites LLC") and the NJ filing
  // (BITESITES L.L.C., Wood-Ridge). Owner to confirm before this goes live.
  legalName: 'BiteSites LLC',
  // TODO(owner): public business phone, E.164, e.g. "+12015550123".
  telephone: '',
  email: 'jensy@bitesites.org',
  // The Google Business Profile names Wood-Ridge and Bergen County. Owner to confirm.
  locality: 'Wood-Ridge',
  region: 'NJ',
  regionName: 'New Jersey',
  country: 'US',
  areasServed: [['State', 'New Jersey'], ['State', 'New York'], ['Country', 'United States']],
  unrelatedDomains: ['bitesites.com', 'bite-sites.com']
};

export const notAffiliated = `BiteSites (${business.domain}) is a ${business.regionName} company and is not affiliated with ${business.unrelatedDomains.join(' or ')}.`;
