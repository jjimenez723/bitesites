// The stylesheets the console inherited from the old marketing site. Kept here so admin looks the same.
import '../styles.css';
import '../service-colors.css';
import './legacy-bit.css';
import '../typography.css';
import '../portfolio.css';
import '../pricing-badge.css';
import '../team.css';
import './legacy-voice-receptionist.css';
import './legacy-agent-duo.css';
import '../legal.css';
import './legacy-thank-you.css';
import '../faq.css';
import '../revenue.css';
import '../revenue-interactions.css';
import '../molten-sections.css';
import '../refresh.css';

// The console's typeface. The public pages load their own fonts from index.html.
if (typeof document !== 'undefined' && !document.getElementById('admin-font')) {
  document.head.append(Object.assign(document.createElement('link'), { id: 'admin-font', rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Tomorrow:wght@400;500;600;700;800&display=swap' }));
}
