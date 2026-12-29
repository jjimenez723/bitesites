// The open booking times, as a plain cached request (`publicBookingTimes` in functions/public-booking.js).
// No Firebase in here: the home page and every inner page load it to have the times ready before anyone opens /book.
export const TIMES_URL = '/api/booking-times';

export function requestTimes(hostId = '') {
  const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(9000) : undefined;
  return fetch(hostId ? `${TIMES_URL}?host=${encodeURIComponent(hostId)}` : TIMES_URL, { signal })
    .then(response => { if (!response.ok) throw new Error(`booking times: ${response.status}`); return response.json(); });
}

/** Once the page has settled, so it never competes with what the visitor came for. */
export function warmBooking() {
  if (window.location.pathname === '/book') return;
  const start = () => { requestTimes().catch(() => {}); };
  const settle = () => (window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 3000 }) : window.setTimeout(start, 1500));
  if (document.readyState === 'complete') settle(); else window.addEventListener('load', settle, { once: true });
}
