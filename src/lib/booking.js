// The public consultation booker's data layer.
//
// Deliberately thin: availability and the booking itself are decided by
// `functions/public-booking.js`, which runs the same engine as the voice agents
// and the console. Nothing here may decide what is bookable — a browser that
// disagrees with the server about a free slot loses at commit time anyway.

import { requestTimes } from './warm-booking';

const DEFAULT_HOST = 'jensy-jimenez';
const callable = async (name, data) => {
  const [{ app }, { getFunctions, httpsCallable }] = await Promise.all([
    import('./firebase'),
    import('firebase/functions')
  ]);
  const call = httpsCallable(getFunctions(app, 'us-central1'), name);
  const result = await call(data);
  return result.data;
};

// Open times for a host, up to the booking horizon. Kept for a minute, so changing month is instant.
const KEEP_MS = 60_000;
const kept = new Map();
function openTimes(hostId) {
  const known = kept.get(hostId);
  if (known && Date.now() - known.at < KEEP_MS) return known.times;
  const first = hostId === DEFAULT_HOST;
  // book.html starts this request itself, before this script has even downloaded (scripts/prerender-seo.mjs).
  const early = first ? window.__bookingTimes : null;
  window.__bookingTimes = null;
  const times = Promise.resolve(early).then(data => data?.ok ? data : requestTimes(first ? '' : hostId));
  kept.set(hostId, { at: Date.now(), times });
  times.catch(() => kept.delete(hostId));
  return times;
}

/**
 * Times for one month. They come from the open, cached list, which needs no reCAPTCHA: that check alone took ten seconds
 * on a phone. `fresh` skips every cache, for after someone else took a time.
 */
export async function loadBookingSlots({ fromMs, toMs, hostId, fresh = false }) {
  if (!fresh) {
    try {
      const data = await openTimes(hostId);
      const days = data.days
        .map(day => ({ ...day, slots: day.slots.filter(slot => slot.startMs >= fromMs && slot.startMs < toMs) }))
        .filter(day => day.slots.length);
      return { ...data, days };
    } catch (error) { console.warn('[booking] open times unavailable, asking the long way', error?.message); }
  }
  kept.delete(hostId);
  return callable('getPublicBookingSlots', { fromMs, toMs, hostId });
}

/** Runs the reCAPTCHA check while the visitor is choosing a time, so confirming does not wait for it. */
export async function readyToBook() {
  const [{ appCheck }, { getToken }] = await Promise.all([import('./firebase'), import('firebase/app-check'), import('firebase/functions')]);
  if (appCheck) await getToken(appCheck);
}

export const bookConsultation = payload =>
  callable('bookPublicAppointment', { ...payload, pagePath: window.location.pathname });

/**
 * Firebase wraps callable errors; show the sentence the function wrote, not the
 * code. The raw error still reaches the console — a visitor gets "try again",
 * but whoever is debugging should not have to guess between a cold function, a
 * failed App Check attestation and a function that was never deployed.
 */
export const bookingErrorMessage = (error, fallback) => {
  console.warn('[booking]', error?.code || '', error?.message || error);
  const message = String(error?.message || '').trim();
  if (!message || /^(internal|not-found|functions\/(internal|not-found))$/i.test(message)) return fallback;
  return message.replace(/^Firebase:\s*/i, '').replace(/\s*\(functions\/[a-z-]+\)\.?$/i, '');
};
