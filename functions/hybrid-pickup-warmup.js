// Keeping the two pickup handlers warm only while a rep has the dialer open.
//
// twilioHybridBrowserTwiML and twilioHybridConferenceEvent run the moment a
// prospect answers. A cold start there measured 3-5 s on 2026-11-20, which was
// dead air before the rep was connected, so both were pinned with
// minInstances: 1. That bought readiness by billing two instances every second
// of every day, for calls that can only happen while a rep has the dialer open.
//
// The dialer already announces itself: starting a session, then a heartbeat
// every 45 seconds. Pinging the handlers from those signals starts them well
// before the first prospect can answer and keeps them from going idle for the
// life of the session. They scale to zero once the rep closes the dialer. This
// is the same arrangement as hybrid-sideband-warmup.js.
//
// The ping is an unsigned GET, so the handlers answer 401 before reading or
// writing anything. Any answer at all proves an instance is up.
//
// Everything here is best-effort. A failed ping costs a cold start; it must
// never fail a heartbeat, block a session, or surface an error to a rep.

const PICKUP_HANDLERS = ['twilioHybridBrowserTwiML', 'twilioHybridConferenceEvent'];
const REGION = 'us-central1';

// Long enough to reach Cloud Run and trigger a cold start, short enough that a
// slow start cannot noticeably delay the heartbeat that carries this.
const WARM_TIMEOUT_MS = 2000;

/** The handlers of the project this code runs in, so staging never pings production. */
export function pickupHandlerUrls(project = process.env.GCLOUD_PROJECT) {
  const id = String(project || '').trim();
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(id)) return [];
  return PICKUP_HANDLERS.map(name => `https://${REGION}-${id}.cloudfunctions.net/${name}`);
}

async function ping(url, fetchImpl) {
  try {
    await fetchImpl(url, { method: 'GET', signal: AbortSignal.timeout(WARM_TIMEOUT_MS) });
    return true;
  } catch {
    // A cold start that outruns the timeout still counts for scheduling: the
    // request reached Cloud Run, which starts the instance either way.
    return false;
  }
}

/** Warm both handlers for a live session. Returns what it did; never throws. */
export async function warmPickupHandlersForSession(session, { fetchImpl = fetch, urls = pickupHandlerUrls() } = {}) {
  if (!session || session.status === 'ended' || session.status === 'stopped') return { warmed: 0, reason: 'no_live_session' };
  // Tests and local rehearsals must not reach the deployed functions.
  if (process.env.FIRESTORE_EMULATOR_HOST) return { warmed: 0, reason: 'emulated' };
  if (!urls.length) return { warmed: 0, reason: 'not_configured' };
  const answered = await Promise.all(urls.map(url => ping(url, fetchImpl)));
  const warmed = answered.filter(Boolean).length;
  return { warmed, reason: warmed === urls.length ? '' : 'unanswered' };
}
