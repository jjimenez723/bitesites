// Single source of truth for the details that appear in the Terms of Service and
// Privacy Policy.
//
// TODO(bitesites): confirm these before publishing — they are the only values in
// the legal pages that were not derived from the codebase. An incorrect legal
// entity name or notice address can make the documents unenforceable.

export const LEGAL = {
  // Full registered entity name, e.g. "BiteSites LLC".
  entity: 'BiteSites',

  // Trading name shown in body copy.
  brand: 'BiteSites',

  site: 'bitesites.org',
  siteUrl: 'https://bitesites.org',

  // Address used for legal notices. The line is hidden on the legal pages until
  // this is filled in. Never publish a placeholder here.
  mailingAddress: '',

  contactEmail: 'jensy@bitesites.org',

  // Main business line. Calls ring the team first, then Byte; missed callers
  // may get one text (see functions/byte-phone-line.js, BYTE_MAIN_LINE.md).
  phone: '(201) 809-3049',
  phoneHref: 'tel:+12018093049',
  privacyEmail: 'privacy@bitesites.org',

  governingState: 'New Jersey',
  courtsVenue: 'the state and federal courts located in New Jersey',

  effectiveDate: 'July 21, 2026',
  lastUpdated: 'December 9, 2026'
};
