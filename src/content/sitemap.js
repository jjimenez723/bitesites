// What the phone menu lists (src/site/menu.js), on every page. The build fails if a service in revenue.js is missing here.
// Written out by hand, not imported, because the menu is bundled into the home page itself.
export const menuPages = [
  { label: 'Home', to: '/' },
  {
    label: 'Services', to: '/services', under: [
      { label: 'AI receptionists', to: '/services/ai-receptionists' },
      { label: 'Websites & local SEO', to: '/services/websites-local-seo' },
      { label: 'Lead recovery', to: '/services/lead-recovery' },
      { label: 'Follow-up', to: '/services/follow-up-automation' },
      { label: 'Tracking', to: '/services/revenue-tracking' },
      { label: 'AI consulting', to: '/services/ai-consulting' }
    ]
  },
  { label: 'Our work', to: '/#work' },
  { label: 'Hear Byte & Bit', to: '/agents' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'Team', to: '/#team' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Book a call', to: '/book' }
];
export const menuCta = { label: 'Get my free revenue audit', to: '/audit' };
export const menuPhone = { label: '(201) 809-3049', to: 'tel:+12018093049' };
