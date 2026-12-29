// Visitor analytics for the static home page, shared with the React app.
import { startAnalytics, setConversionIntent } from '../src/lib/analytics';
import { warmBooking } from '../src/lib/warm-booking';

startAnalytics();
warmBooking();

// Remember which button sent someone to the lead form, as the previous home page did.
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href$="#start"]');
  if (link) setConversionIntent({ cta: link.textContent.replace('→', '').trim() });
});
