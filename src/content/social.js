// BiteSites' own accounts. Each URL here is linked in the footer of every page and
// listed in the Organization `sameAs` data, which is how search engines and AI tie
// these accounts to bitesites.org. The static home page (home/index.html) carries the
// same links by hand; scripts/check-marketing-build.mjs fails if the two disagree.
//
// Not ours: linkedin.com/company/bitesites (a San Francisco company), a blank second
// "BiteSites" page on LinkedIn, facebook.com/bitesites and the @getbitesites accounts.
export const socialProfiles = [
  { key: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/bitesitesorg/' },
  { key: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/bitesitesorg' },
  { key: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/company/bitesites-org/' },
  { key: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@bitesitesorg' },
  { key: 'x', label: 'X', url: 'https://x.com/bitesitesorg' },
];
