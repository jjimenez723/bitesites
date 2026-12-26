// Appointment scheduling for BiteSites — the in-dashboard calendar and its
// Google Calendar mirror.
//
// Two rules shape everything here:
//
// 1. The AI never invents a time. It reads slots this module produced, holds
//    one, then commits it. `computeAvailableSlots` is pure so the same
//    availability the agent speaks aloud is the availability the dashboard
//    draws and the tests assert.
//
// 2. Firestore is the book of record and Google Calendar is the mirror. A
//    configured Google calendar is nevertheless a commit-admission authority:
//    its free/busy view must be healthy immediately before a local booking is
//    committed. After that admission, provider event delivery is retryable.

import { createHash, randomBytes } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { JWT } from 'google-auth-library';

import { clean } from './prospect-normalization.js';
import { parseSpokenDates } from './spoken-dates.js';
import { ACCOUNTS, LEGACY_ACCOUNT_ID, readAccountId, requireAccountId } from './accounts.js';

const DAY_MS = 86400000;
const MINUTE_MS = 60000;

/** How long a voice-held slot survives without a commit. */
export const HOLD_TTL_MS = 5 * MINUTE_MS;

/** Overlap lookback. No appointment may be longer than this. */
const MAX_APPOINTMENT_MS = 4 * 60 * MINUTE_MS;
// Long enough that a slow or half-open provider request cannot expire the
// lease and let the retry sweep send a second invitation concurrently.
const GOOGLE_SYNC_LEASE_MS = 10 * MINUTE_MS;
// This is intentionally versioned.  An appointment stores the version of the
// admission check that allowed it through, so an operator can distinguish a
// historical Google check from a newer policy without reconstructing deploys.
export const GOOGLE_ADMISSION_VERSION = 'google-freebusy-v1';

export const APPOINTMENT_STATES = Object.freeze([
  'held', 'booked', 'cancelled', 'completed', 'no_show'
]);

/** States that occupy a slot. Cancelled/completed do not block new bookings. */
const BLOCKING_STATES = new Set(['held', 'booked']);

export const DEFAULT_CALENDAR_SETTINGS = Object.freeze({
  timezone: 'America/New_York',
  slotMinutes: 20,
  bufferMinutes: 10,
  leadTimeMinutes: 120,
  horizonDays: 14,
  capacity: 1,
  // 0 = Sunday. Local wall-clock, in `timezone`.
  workingHours: {
    1: [['09:00', '17:00']],
    2: [['09:00', '17:00']],
    3: [['09:00', '17:00']],
    4: [['09:00', '17:00']],
    5: [['09:00', '16:00']]
  },
  blackoutDates: [],
  meetingTitle: 'BiteSites strategy call',
  hostName: 'BiteSites specialist',
  // Empty on purpose, and it must stay that way until an owner sets it. A
  // showroom address or an assessment location is spoken to a prospect and
  // printed on their invitation, so a plausible guess is worse than a blank:
  // one sends somebody to the wrong building.
  location: '',
  // `noticeHours: 0` means no policy has been configured, not "cancel any
  // time" — nothing enforces a window that nobody approved.
  cancellationPolicy: Object.freeze({ noticeHours: 0, policy: '' }),
  googleCalendarId: '',
  busyCalendarIds: []
});

/** Nine to five, Monday through Friday. */
const NINE_TO_FIVE_WEEKDAYS = Object.freeze({
  1: [['09:00', '17:00']],
  2: [['09:00', '17:00']],
  3: [['09:00', '17:00']],
  4: [['09:00', '17:00']],
  5: [['09:00', '17:00']]
});

/**
 * Per-entity starting points, applied only to fields a stored settings document
 * has never written. An operator who clears the calendar id in the console has
 * disconnected Google on purpose, and a redeploy must not silently reconnect
 * it — so `normalizeCalendarSettings` distinguishes "absent" from "empty".
 */
const ACCOUNT_CALENDAR_DEFAULTS = Object.freeze({
  bitesites: Object.freeze({
    workingHours: NINE_TO_FIVE_WEEKDAYS,
    // The business calendar owns the meetings. The personal one is read for
    // conflicts only — see `busyCalendarIds` — so a dentist appointment on the
    // gmail account blocks the slot without putting client meetings there.
    googleCalendarId: 'jensy@bitesites.org',
    busyCalendarIds: Object.freeze(['jensyjimenez723@gmail.com'])
  })
});

export function calendarDefaultsForAccount(accountId = LEGACY_ACCOUNT_ID) {
  const id = readAccountId(accountId, { fallback: LEGACY_ACCOUNT_ID });
  const label = ACCOUNTS[id]?.label || ACCOUNTS[LEGACY_ACCOUNT_ID].label;
  const overrides = ACCOUNT_CALENDAR_DEFAULTS[id] || {};
  return {
    ...DEFAULT_CALENDAR_SETTINGS,
    workingHours: { ...(overrides.workingHours || DEFAULT_CALENDAR_SETTINGS.workingHours) },
    googleCalendarId: overrides.googleCalendarId || '',
    busyCalendarIds: [...(overrides.busyCalendarIds || [])],
    meetingTitle: `${label} consultation`,
    hostName: `${label} specialist`,
    location: overrides.location || DEFAULT_CALENDAR_SETTINGS.location,
    cancellationPolicy: { ...DEFAULT_CALENDAR_SETTINGS.cancellationPolicy }
  };
}

const pad = value => String(value).padStart(2, '0');
const int = (value, min, max, fallback) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
};

// ------------------------------------------------------------------ timezone

/**
 * Offset of `timeZone` from UTC at a given instant, in milliseconds.
 * Node 22 ships full ICU, so `Intl` is the authority on DST rather than a
 * hand-maintained table.
 */
export function timeZoneOffsetMs(utcMs, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
  const parts = {};
  for (const part of formatter.formatToParts(new Date(utcMs))) parts[part.type] = part.value;
  // `hour12: false` renders midnight as "24" in some ICU versions.
  const hour = Number(parts.hour) % 24;
  const asIfUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    hour, Number(parts.minute), Number(parts.second)
  );
  return asIfUtc - utcMs;
}

/** Civil date/time fields for an instant, as seen in `timeZone`. */
export function zonedParts(utcMs, timeZone) {
  const offset = timeZoneOffsetMs(utcMs, timeZone);
  const shifted = new Date(utcMs + offset);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay()
  };
}

/**
 * The instant at which a wall-clock time occurs in `timeZone`.
 *
 * Probes the offset twice: the first guess can land on the wrong side of a DST
 * transition, and re-probing with the corrected instant resolves it. Times that
 * do not exist (the spring-forward gap) resolve to the instant the clock jumps
 * to, which is the behaviour a scheduler wants.
 */
export function zonedWallClockToUtc({ year, month, day, hour = 0, minute = 0 }, timeZone) {
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const firstOffset = timeZoneOffsetMs(naive, timeZone);
  const candidate = naive - firstOffset;
  const secondOffset = timeZoneOffsetMs(candidate, timeZone);
  return firstOffset === secondOffset ? candidate : naive - secondOffset;
}

/** Next civil date. Pure calendar arithmetic — never adds 24h to an instant. */
function nextCivilDate({ year, month, day }) {
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
    weekday: next.getUTCDay()
  };
}

function civilWeekday({ year, month, day }) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function parseHourMinute(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

// ------------------------------------------------------------------ settings

export function normalizeCalendarSettings(input = {}, { accountId = LEGACY_ACCOUNT_ID } = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const defaults = calendarDefaultsForAccount(accountId);
  let timezone = clean(source.timezone, 80) || defaults.timezone;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    timezone = defaults.timezone;
  }

  const workingHours = {};
  const rawHours = source.workingHours && typeof source.workingHours === 'object'
    ? source.workingHours
    : defaults.workingHours;
  for (let weekday = 0; weekday <= 6; weekday += 1) {
    const windows = Array.isArray(rawHours[weekday]) ? rawHours[weekday]
      : Array.isArray(rawHours[String(weekday)]) ? rawHours[String(weekday)] : [];
    const safe = [];
    for (const window of windows.slice(0, 4)) {
      const open = parseHourMinute(Array.isArray(window) ? window[0] : window?.open);
      const close = parseHourMinute(Array.isArray(window) ? window[1] : window?.close);
      if (!open || !close) continue;
      const openMinutes = open.hour * 60 + open.minute;
      const closeMinutes = close.hour * 60 + close.minute;
      if (closeMinutes <= openMinutes) continue;
      safe.push([`${pad(open.hour)}:${pad(open.minute)}`, `${pad(close.hour)}:${pad(close.minute)}`]);
    }
    if (safe.length) workingHours[String(weekday)] = safe;
  }

  return {
    timezone,
    slotMinutes: int(source.slotMinutes, 5, 240, defaults.slotMinutes),
    bufferMinutes: int(source.bufferMinutes, 0, 120, defaults.bufferMinutes),
    leadTimeMinutes: int(source.leadTimeMinutes, 0, 10080, defaults.leadTimeMinutes),
    horizonDays: int(source.horizonDays, 1, 90, defaults.horizonDays),
    capacity: int(source.capacity, 1, 20, defaults.capacity),
    workingHours: Object.keys(workingHours).length ? workingHours : { ...defaults.workingHours },
    blackoutDates: (Array.isArray(source.blackoutDates) ? source.blackoutDates : [])
      .map(value => clean(value, 10))
      .filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value))
      .slice(0, 200),
    meetingTitle: clean(source.meetingTitle, 200) || defaults.meetingTitle,
    hostName: clean(source.hostName, 120) || defaults.hostName,
    hostId: clean(source.hostId, 80),
    hostEmail: clean(source.hostEmail, 200).toLowerCase(),
    // Same "absent is not empty" rule as the calendar id below: an operator who
    // clears the location has removed it deliberately.
    location: 'location' in source ? clean(source.location, 300) : defaults.location,
    cancellationPolicy: normalizeCancellationPolicy(source.cancellationPolicy, defaults.cancellationPolicy),
    // Neither of these is a secret — a calendar ID is an email address — so
    // they live in settings where an admin can change them without a redeploy.
    // Only the service-account key is held in Secret Manager.
    //
    // `in` rather than a falsy check: an operator who saves an empty calendar
    // id has disconnected Google deliberately, and the account default must not
    // reinstate it on the next read.
    googleCalendarId: 'googleCalendarId' in source
      ? clean(source.googleCalendarId, 300)
      : defaults.googleCalendarId,
    busyCalendarIds: 'busyCalendarIds' in source
      ? normalizeBusyCalendarIds(source.busyCalendarIds)
      : [...defaults.busyCalendarIds],
    googleImpersonate: clean(source.googleImpersonate, 200),
    googleSyncEnabled: source.googleSyncEnabled !== false
  };
}

/**
 * How much warning a prospect owes before cancelling, and what to tell them.
 *
 * Recorded rather than enforced. Refusing a late cancellation does not keep the
 * appointment, it just means the host finds out by nobody arriving.
 */
export function normalizeCancellationPolicy(input, fallback = { noticeHours: 0, policy: '' }) {
  const source = input && typeof input === 'object' ? input : {};
  return {
    noticeHours: int(source.noticeHours, 0, 168, Number(fallback?.noticeHours) || 0),
    policy: clean(source.policy, 500) || clean(fallback?.policy, 500)
  };
}

/**
 * Extra calendars consulted for conflicts but never written to.
 *
 * This is how a personal calendar keeps the AI from booking over a real
 * commitment without any client meeting ever landing on it. Accepts an array or
 * a comma/newline separated string, because the console offers a single field.
 */
export function normalizeBusyCalendarIds(input) {
  const list = Array.isArray(input) ? input : String(input || '').split(/[\s,;]+/);
  const seen = new Set();
  const ids = [];
  for (const entry of list) {
    const id = clean(entry, 300).toLowerCase();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
    if (ids.length >= 10) break;
  }
  return ids;
}

// --------------------------------------------------------------- slot tokens

/**
 * Slot IDs are opaque to the model but decodable by the server, and they are
 * re-validated against live availability at hold time. They carry no authority
 * of their own — a forged one simply fails the conflict check.
 */
export function encodeSlotId(startMs, durationMinutes, hostId = '') {
  return `slot_${Buffer.from(`${Math.round(startMs)}:${Math.round(durationMinutes)}${hostId ? `:${hostId}` : ''}`, 'utf8')
    .toString('base64url')}`;
}

export function decodeSlotId(slotId) {
  const token = clean(slotId, 200);
  if (!token.startsWith('slot_')) return null;
  let decoded = '';
  try {
    decoded = Buffer.from(token.slice(5), 'base64url').toString('utf8');
  } catch {
    return null;
  }
  const match = /^(\d{10,16}):(\d{1,3})(?::([a-z0-9-]{1,80}))?$/.exec(decoded);
  if (!match) return null;
  const startMs = Number(match[1]);
  const durationMinutes = Number(match[2]);
  if (!Number.isFinite(startMs) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return null;
  return { startMs, durationMinutes, endMs: startMs + durationMinutes * MINUTE_MS,
    ...(match[3] ? { hostId: match[3] } : {}) };
}

// ------------------------------------------------------------- availability

function normalizeBusy(busy = []) {
  return (Array.isArray(busy) ? busy : [])
    .map(entry => ({
      startMs: Number(entry?.startMs ?? entry?.start ?? 0),
      endMs: Number(entry?.endMs ?? entry?.end ?? 0)
    }))
    .filter(entry => Number.isFinite(entry.startMs) && Number.isFinite(entry.endMs) && entry.endMs > entry.startMs);
}

function countOverlaps(intervals, startMs, endMs) {
  let count = 0;
  for (const interval of intervals) {
    if (interval.startMs < endMs && interval.endMs > startMs) count += 1;
  }
  return count;
}

/**
 * Bookable slots inside a window, honouring working hours, blackout dates,
 * lead time, booking horizon and existing commitments.
 *
 * Pure: the dashboard, the agent and the tests all read the same function.
 */
export function computeAvailableSlots({
  settings, busy = [], fromMs, toMs, nowMs = Date.now(), limit = 3
} = {}) {
  const config = normalizeCalendarSettings(settings);
  const slotMs = config.slotMinutes * MINUTE_MS;
  const strideMs = (config.slotMinutes + config.bufferMinutes) * MINUTE_MS;
  // The ceiling is a runaway guard, not a product rule: an agent asks for 3,
  // the public booking page asks for a month of them.
  const maxResults = int(limit, 1, 2000, 3);

  const windowStart = Math.max(Number(fromMs) || nowMs, nowMs + config.leadTimeMinutes * MINUTE_MS);
  const windowEnd = Math.min(
    Number(toMs) || (nowMs + config.horizonDays * DAY_MS),
    nowMs + config.horizonDays * DAY_MS
  );
  if (!(windowEnd > windowStart)) return [];

  const intervals = normalizeBusy(busy);
  const slots = [];
  let date = zonedParts(windowStart, config.timezone);

  for (let dayIndex = 0; dayIndex <= config.horizonDays + 1; dayIndex += 1) {
    if (slots.length >= maxResults) break;
    const dateKey = `${date.year}-${pad(date.month)}-${pad(date.day)}`;
    const dayStart = zonedWallClockToUtc({ ...date, hour: 0, minute: 0 }, config.timezone);
    if (dayStart > windowEnd) break;

    if (!config.blackoutDates.includes(dateKey)) {
      const windows = config.workingHours[String(civilWeekday(date))] || [];
      for (const [openText, closeText] of windows) {
        if (slots.length >= maxResults) break;
        const open = parseHourMinute(openText);
        const close = parseHourMinute(closeText);
        if (!open || !close) continue;
        const openMs = zonedWallClockToUtc({ ...date, ...open }, config.timezone);
        const closeMs = zonedWallClockToUtc({ ...date, ...close }, config.timezone);

        for (let start = openMs; start + slotMs <= closeMs; start += strideMs) {
          if (slots.length >= maxResults) break;
          if (start < windowStart || start >= windowEnd) continue;
          if (countOverlaps(intervals, start, start + slotMs) >= config.capacity) continue;
          slots.push({
            slotId: encodeSlotId(start, config.slotMinutes, config.hostId),
            startMs: start,
            endMs: start + slotMs,
            startIso: new Date(start).toISOString(),
            durationMinutes: config.slotMinutes,
            timezone: config.timezone,
            spoken: describeSlotForSpeech(start, config.timezone)
          });
        }
      }
    }

    date = nextCivilDate(date);
  }

  return slots;
}

/**
 * How the agent should say a time out loud. Written for the ear, not the eye:
 * a weekday and a clock time, never an ISO string or a bare date.
 */
export function describeSlotForSpeech(startMs, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'long', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'
  });
  return formatter.format(new Date(startMs)).replace(/ /g, ' ');
}

/** Speakable, unambiguous confirmation code. No 0/O/1/I/L. */
export function generateConfirmationRef(bytes = randomBytes(8)) {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let index = 0; index < 6; index += 1) {
    code += alphabet[bytes[index % bytes.length] % alphabet.length];
  }
  return `BS-${code.slice(0, 3)}-${code.slice(3)}`;
}

/**
 * A clock time spoken inside a window request ("2pm", "2:30", "noon").
 * Bare hours without am/pm resolve the way a person booking a business call
 * means them: 1–7 is afternoon, 8–12 is morning.
 */
export function parseSpokenClockTime(phrase) {
  const source = String(phrase || '').toLowerCase();
  if (/\b(noon|midday|mid-day)\b/.test(source)) return { hour: 12, minute: 0 };
  const match = /(?:^|[^\d:])(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\b\.?|p\.?\s?m\b\.?|o'?clock)?/i.exec(source);
  if (!match) return null;
  const meridiem = (match[3] || '').replace(/[^apmo]/gi, '').toLowerCase();
  // A bare number with no ":minutes" and no am/pm ("wednesday the 19") is a
  // date or a stray word, not a time — only commit when the phrase marks it.
  if (!match[2] && !meridiem) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (hour > 23 || minute > 59) return null;
  if (meridiem.startsWith('p')) hour = hour === 12 ? 12 : hour + 12;
  else if (meridiem.startsWith('a')) hour = hour === 12 ? 0 : hour;
  else if (hour >= 1 && hour <= 7) hour += 12;
  return { hour, minute };
}

/**
 * Free-text window ("tuesday morning", "next week") → a search range.
 * A specific spoken time ("wednesday at 2pm") also yields `targetMs`, so the
 * caller can rank slots by closeness to what was actually asked for.
 */
export function resolveRequestedWindow(text, { nowMs = Date.now(), settings } = {}) {
  const config = normalizeCalendarSettings(settings);
  const phrase = String(text || '').toLowerCase();
  const horizonEnd = nowMs + config.horizonDays * DAY_MS;
  let fromMs = nowMs;
  let toMs = horizonEnd;

  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const namedDay = weekdays.findIndex(day => phrase.includes(day));

  const today = zonedParts(nowMs, config.timezone);
  const spoken = parseSpokenDates(phrase, today);

  if (spoken) {
    const midnight = date => zonedWallClockToUtc({ ...date, hour: 0, minute: 0 }, config.timezone);
    fromMs = midnight(spoken.from);
    toMs = spoken.to ? midnight(spoken.to) : Math.max(horizonEnd, fromMs);
  } else if (phrase.includes('tomorrow')) {
    const target = nextCivilDate(today);
    fromMs = zonedWallClockToUtc({ ...target, hour: 0, minute: 0 }, config.timezone);
    toMs = fromMs + DAY_MS;
  } else if (namedDay >= 0) {
    let cursor = zonedParts(nowMs, config.timezone);
    for (let step = 0; step <= 14; step += 1) {
      cursor = nextCivilDate(cursor);
      if (civilWeekday(cursor) === namedDay) break;
    }
    fromMs = zonedWallClockToUtc({ ...cursor, hour: 0, minute: 0 }, config.timezone);
    toMs = fromMs + DAY_MS;
  } else if (phrase.includes('next week')) {
    // The coming Monday, whatever today is. Seven days on from a Saturday is the week after next.
    let monday = nextCivilDate(today);
    while (civilWeekday(monday) !== 1) monday = nextCivilDate(monday);
    fromMs = zonedWallClockToUtc({ ...monday, hour: 0, minute: 0 }, config.timezone);
    toMs = Math.min(fromMs + 7 * DAY_MS, horizonEnd);
  } else if (phrase.includes('this week')) {
    toMs = Math.min(nowMs + 7 * DAY_MS, horizonEnd);
  }

  // A part-of-day qualifier narrows within whatever day range we landed on.
  const dayStartParts = zonedParts(fromMs, config.timezone);
  let hours = null;
  const clampToHours = (openHour, closeHour) => {
    // Over several days it means every morning, not only the first one.
    if (toMs - fromMs > 25 * 60 * MINUTE_MS) { hours = [openHour, closeHour]; return; }
    const open = zonedWallClockToUtc({ ...dayStartParts, hour: openHour, minute: 0 }, config.timezone);
    const close = zonedWallClockToUtc({ ...dayStartParts, hour: closeHour, minute: 0 }, config.timezone);
    fromMs = Math.max(fromMs, open);
    toMs = Math.min(Math.max(toMs, open), close);
  };

  // A specific spoken time beats a part-of-day word: the day range stays whole
  // so the closest alternatives can come from either side of the request.
  const clockTime = parseSpokenClockTime(spoken ? spoken.rest : phrase);
  let targetMs = 0;
  if (clockTime) {
    targetMs = zonedWallClockToUtc({ ...dayStartParts, ...clockTime }, config.timezone);
  } else if (phrase.includes('morning')) clampToHours(6, 12);
  else if (phrase.includes('afternoon')) clampToHours(12, 17);
  else if (phrase.includes('evening')) clampToHours(17, 21);

  return {
    fromMs: Math.max(fromMs, nowMs),
    toMs: Math.max(toMs, fromMs + MINUTE_MS),
    ...(targetMs ? { targetMs } : {}),
    ...(hours ? { hours } : {})
  };
}

// ------------------------------------------------------------ firestore side

export const DEFAULT_BOOKING_HOST_ID = 'jensy-jimenez';

export const calendarHostId = (accountId, hostId) => clean(hostId, 80)
  || (accountId === LEGACY_ACCOUNT_ID ? DEFAULT_BOOKING_HOST_ID : '');

export async function loadCalendarSettings(db, accountId = LEGACY_ACCOUNT_ID, hostId = '') {
  const account = requireAccountId(accountId, { field: 'calendar.accountId' });
  let snapshot = await db.doc(`calendarSettings/${account}`).get();
  // BiteSites used calendarSettings/default before calendars were entity-aware.
  // Read that row only as a compatibility fallback; every new write is scoped.
  if (!snapshot.exists && account === LEGACY_ACCOUNT_ID) {
    snapshot = await db.doc('calendarSettings/default').get();
  }
  const source = snapshot.exists ? snapshot.data() : {};
  const selected = calendarHostId(account, hostId);
  const isDefault = selected === calendarHostId(account, '');
  const profile = isDefault ? {} : source.bookingHosts?.[selected];
  if (!isDefault && (!profile || profile.enabled !== true || !profile.googleCalendarId)) {
    throw new Error('That host’s calendar is not connected yet. Please choose another host.');
  }
  const settings = normalizeCalendarSettings({
    ...source, ...profile, hostId: selected,
    ...(!isDefault ? { busyCalendarIds: profile.busyCalendarIds || [], hostEmail: profile.hostEmail || '' } : {})
  }, { accountId: account });
  if (account === LEGACY_ACCOUNT_ID && isDefault && settings.hostName === 'BiteSites specialist') {
    settings.hostName = 'Jensy Jimenez';
  }
  return settings;
}

/** Only public names and IDs leave the server; calendar addresses stay private. */
export async function loadPublicBookingHosts(db) {
  const snapshot = await db.doc(`calendarSettings/${LEGACY_ACCOUNT_ID}`).get();
  const profiles = snapshot.data()?.bookingHosts || {};
  return [
    { id: DEFAULT_BOOKING_HOST_ID, name: 'Jensy Jimenez', available: true },
    { id: 'jonathan-arroyo', name: 'Jonathan Arroyo',
      available: profiles['jonathan-arroyo']?.enabled === true
        && Boolean(profiles['jonathan-arroyo']?.googleCalendarId) }
  ];
}

const toMillis = value => {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.getTime() : 0;
};

const googleAdmissionRequired = settings => Boolean(
  settings?.googleSyncEnabled !== false && clean(settings?.googleCalendarId, 300)
);

const googleAdmissionFingerprint = settings => createHash('sha256')
  .update(JSON.stringify({
    calendarId: clean(settings?.googleCalendarId, 300).toLowerCase(),
    busyCalendarIds: normalizeBusyCalendarIds(settings?.busyCalendarIds)
  }))
  .digest('hex')
  .slice(0, 24);

const googleAdmissionAudit = ({ state, nowMs, startMs, endMs, settings, busyCount = 0, error = '' }) => ({
  version: GOOGLE_ADMISSION_VERSION,
  state,
  checkedAt: Timestamp.fromMillis(nowMs),
  windowStartAt: Timestamp.fromMillis(startMs),
  windowEndAt: Timestamp.fromMillis(endMs),
  configurationFingerprint: googleAdmissionFingerprint(settings),
  busyCount: int(busyCount, 0, 1000, 0),
  ...(clean(error, 300) ? { error: clean(error, 300) } : {})
});

/**
 * Final, fail-closed Google admission check.  `findAvailability` deliberately
 * remains resilient while a caller is browsing; a commit is different: when a
 * configured calendar cannot be checked, claiming the slot would be unsafe.
 */
export async function preflightGoogleAdmission({
  google = null, settings, startMs, endMs, nowMs = Date.now()
} = {}) {
  const config = normalizeCalendarSettings(settings || {});
  if (!googleAdmissionRequired(config)) {
    return {
      ok: true,
      required: false,
      audit: googleAdmissionAudit({
        state: 'not_configured', nowMs, startMs, endMs, settings: config
      })
    };
  }
  if (!google || typeof google.freeBusy !== 'function') {
    return {
      ok: false,
      error: 'google_admission_unavailable',
      audit: googleAdmissionAudit({
        state: 'unavailable', nowMs, startMs, endMs, settings: config,
        error: 'google_client_unavailable'
      })
    };
  }

  try {
    const busy = normalizeBusy(await google.freeBusy(startMs, endMs));
    const conflicts = busy.filter(period => period.startMs < endMs && period.endMs > startMs);
    if (conflicts.length) {
      return {
        ok: false,
        error: 'google_slot_taken',
        audit: googleAdmissionAudit({
          state: 'conflict', nowMs, startMs, endMs, settings: config, busyCount: conflicts.length
        })
      };
    }
    return {
      ok: true,
      required: true,
      audit: googleAdmissionAudit({
        state: 'admitted', nowMs, startMs, endMs, settings: config
      })
    };
  } catch (error) {
    return {
      ok: false,
      error: 'google_admission_unavailable',
      audit: googleAdmissionAudit({
        state: 'unavailable', nowMs, startMs, endMs, settings: config,
        error: error?.message || 'google_freebusy_failed'
      })
    };
  }
}

/**
 * Appointments that block a window.
 *
 * Firestore allows a range filter on one field only, so this queries by
 * `startAt` with a lookback of `MAX_APPOINTMENT_MS` and rejects non-overlapping
 * rows in memory. Expired holds are treated as free.
 */
export async function loadBlockingAppointments(db, {
  windowStartMs, windowEndMs, nowMs = Date.now(), accountId = LEGACY_ACCOUNT_ID, hostId = ''
}, tx = null) {
  const account = requireAccountId(accountId, { field: 'calendar.accountId' });
  const query = db.collection('appointments')
    .where('startAt', '>=', Timestamp.fromMillis(windowStartMs - MAX_APPOINTMENT_MS))
    .where('startAt', '<', Timestamp.fromMillis(windowEndMs))
    .limit(500);
  const snapshot = tx ? await tx.get(query) : await query.get();

  return snapshot.docs
    .map(doc => ({ id: doc.id, ...doc.data() }))
    .filter(appointment => {
      if (readAccountId(appointment.accountId, { fallback: LEGACY_ACCOUNT_ID }) !== account) return false;
      if (calendarHostId(account, appointment.hostId) !== calendarHostId(account, hostId)) return false;
      if (!BLOCKING_STATES.has(appointment.status)) return false;
      if (appointment.status === 'held' && toMillis(appointment.holdExpiresAt) <= nowMs) return false;
      const startMs = toMillis(appointment.startAt);
      const endMs = toMillis(appointment.endAt);
      return endMs > windowStartMs && startMs < windowEndMs;
    })
    .map(appointment => ({
      ...appointment,
      startMs: toMillis(appointment.startAt),
      endMs: toMillis(appointment.endAt)
    }));
}

/**
 * Available slots for a spoken window. Google's own busy times are merged in
 * when the calendar is connected, so a meeting the owner typed into Google
 * directly still blocks the AI — but a Google outage degrades to Firestore-only
 * rather than failing the call.
 */
export async function findAvailability(db, {
  requestedWindow = '', fromMs = 0, toMs = 0, nowMs = Date.now(), limit = 3, google = null,
  accountId = LEGACY_ACCOUNT_ID, hostId = '', strictGoogle = false,
  // A voice agent offers three times, so 50 is a generous guard there. The
  // public booking page paints a whole month at once and raises it.
  maxLimit = 50
} = {}) {
  const account = requireAccountId(accountId, { field: 'calendar.accountId' });
  const settings = await loadCalendarSettings(db, account, hostId);
  const resolved = fromMs && toMs
    ? { fromMs, toMs }
    : resolveRequestedWindow(requestedWindow, { nowMs, settings });

  const horizonEndMs = nowMs + settings.horizonDays * DAY_MS;
  // They named a date we are not booking yet. That is not "nothing is free".
  if (resolved.fromMs >= horizonEndMs) {
    return { settings, window: { fromMs: resolved.fromMs, toMs: resolved.toMs }, slots: [], horizonEndMs, beyondHorizon: true };
  }
  const searchEnd = Math.min(resolved.toMs, horizonEndMs);
  const appointments = await loadBlockingAppointments(db, {
    windowStartMs: resolved.fromMs, windowEndMs: searchEnd, nowMs, accountId: account, hostId: settings.hostId
  });
  const busy = appointments.map(entry => ({ startMs: entry.startMs, endMs: entry.endMs }));

  if (strictGoogle && googleAdmissionRequired(settings) && !google) {
    throw new Error('Calendar unavailable. Please try again shortly.');
  }
  if (google && settings.googleSyncEnabled) {
    const googleBusy = await google.freeBusy(resolved.fromMs, searchEnd)
      .catch(error => {
        if (strictGoogle) throw new Error('Calendar unavailable. Please try again shortly.');
        console.warn('[calendar] Google free/busy unavailable', error?.message);
        return [];
      });
    busy.push(...googleBusy);
  }

  // A specific requested time changes the question from "what is open" to
  // "how close can we get": gather the whole window, then rank by distance so
  // the first slot is either the exact ask or the nearest thing to it.
  const targetMs = Number(resolved.targetMs) || 0;
  const ceiling = int(maxLimit, 1, 2000, 50);
  const maxResults = int(limit, 1, ceiling, 3);
  let slots = computeAvailableSlots({
    settings, busy, fromMs: resolved.fromMs, toMs: searchEnd, nowMs,
    limit: targetMs || resolved.hours ? ceiling : maxResults
  });
  if (resolved.hours) {
    const [open, close] = resolved.hours;
    slots = slots.filter(slot => { const { hour } = zonedParts(slot.startMs, settings.timezone); return hour >= open && hour < close; }).slice(0, targetMs ? ceiling : maxResults);
  }
  let requestedTime = null;
  if (targetMs) {
    slots = [...slots]
      .sort((a, b) =>
        Math.abs(a.startMs - targetMs) - Math.abs(b.startMs - targetMs) || a.startMs - b.startMs)
      .slice(0, maxResults);
    requestedTime = {
      targetMs,
      spoken: describeSlotForSpeech(targetMs, settings.timezone),
      exactMatch: slots.some(slot => slot.startMs === targetMs)
    };
  }

  return {
    settings,
    window: { fromMs: resolved.fromMs, toMs: searchEnd },
    slots,
    horizonEndMs,
    ...(requestedTime ? { requestedTime } : {})
  };
}

/** What an agent is told when a search comes back empty. */
export function nothingOpenNote({ beyondHorizon, horizonEndMs, settings }) {
  if (!beyondHorizon) return 'Nothing is open in that window. Ask what else would work rather than offering a time you do not have.';
  const last = new Intl.DateTimeFormat('en-US', { timeZone: settings.timezone, weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(horizonEndMs));
  return `That date is past what the calendar has open. It is open through ${last}, so say that plainly. Do not say it is full. Offer an earlier time (call again with no window), or take their contact details so the team can set the later date with them.`;
}

/**
 * Reserve a slot for a few minutes. This is the transaction that makes
 * double-booking impossible: the conflict check and the write happen together,
 * so two agents offered the same slot cannot both take it.
 */
export async function holdSlot(db, {
  slotId, callId = '', campaignId = '', contactId = '', contactType = '',
  offerTrack = '', heldBy = 'ai', nowMs = Date.now(), accountId = LEGACY_ACCOUNT_ID, hostId = ''
} = {}) {
  const account = requireAccountId(accountId, { field: 'calendar.accountId' });
  const slot = decodeSlotId(slotId);
  if (!slot) return { ok: false, error: 'invalid_slot' };

  if (hostId && calendarHostId(account, slot.hostId) !== calendarHostId(account, hostId)) {
    return { ok: false, error: 'host_mismatch' };
  }
  const settings = await loadCalendarSettings(db, account, slot.hostId || hostId);
  if (slot.startMs < nowMs + settings.leadTimeMinutes * MINUTE_MS) {
    return { ok: false, error: 'slot_too_soon' };
  }
  const offered = computeAvailableSlots({ settings, busy: [], fromMs: slot.startMs,
    toMs: slot.endMs, nowMs, limit: 1 });
  if (slot.durationMinutes !== settings.slotMinutes || !offered.some(entry => entry.startMs === slot.startMs)) {
    return { ok: false, error: 'invalid_slot' };
  }

  const ref = db.collection('appointments').doc();
  const result = await db.runTransaction(async tx => {
    const blocking = await loadBlockingAppointments(
      db, { windowStartMs: slot.startMs, windowEndMs: slot.endMs, nowMs, accountId: account, hostId: settings.hostId }, tx
    );
    if (countOverlaps(blocking, slot.startMs, slot.endMs) >= settings.capacity) {
      return { ok: false, error: 'slot_taken' };
    }
    tx.set(ref, {
      status: 'held',
      accountId: account,
      hostId: settings.hostId,
      hostName: settings.hostName,
      hostEmail: settings.hostEmail,
      startAt: Timestamp.fromMillis(slot.startMs),
      endAt: Timestamp.fromMillis(slot.endMs),
      durationMinutes: slot.durationMinutes,
      timezone: settings.timezone,
      holdExpiresAt: Timestamp.fromMillis(nowMs + HOLD_TTL_MS),
      source: heldBy === 'ai' ? 'ai_call' : 'manual',
      callId: clean(callId, 200),
      campaignId: clean(campaignId, 200),
      contactId: clean(contactId, 200),
      contactType: contactType === 'lead' ? 'lead' : contactType === 'prospect' ? 'prospect' : '',
      offerTrack: clean(offerTrack, 60),
      googleSyncState: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return { ok: true };
  });

  if (!result.ok) return result;
  return {
    ok: true,
    holdId: ref.id,
    startIso: new Date(slot.startMs).toISOString(),
    spoken: describeSlotForSpeech(slot.startMs, settings.timezone),
    durationMinutes: slot.durationMinutes,
    expiresInSeconds: Math.round(HOLD_TTL_MS / 1000)
  };
}

const attendeeFrom = (input = {}) => ({
  name: clean(input.name, 160),
  email: clean(input.email, 200).toLowerCase(),
  phone: clean(input.phone, 40),
  company: clean(input.company, 200)
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/**
 * Commit a held slot. Nothing is promised to a prospect before this returns
 * `ok` with a confirmation reference the agent reads back.
 */
export async function commitBooking(db, {
  holdId, attendee = {}, notes = '', bookedBy = 'ai', nowMs = Date.now(),
  // The caller must supply the already-authenticated Google client whenever
  // this account has a configured Google calendar.  Passing no client is only
  // safe for a deliberately disconnected calendar.
  google = null, settings: suppliedSettings = null
} = {}) {
  const id = clean(holdId, 200);
  if (!id) return { ok: false, error: 'hold_required' };
  const contact = attendeeFrom(attendee);
  if (contact.email && !EMAIL_PATTERN.test(contact.email)) {
    return { ok: false, error: 'invalid_email' };
  }

  const ref = db.doc(`appointments/${id}`);
  const confirmation = generateConfirmationRef();

  // Do the network read immediately before the only local commit. Firestore
  // transactions may be retried by the SDK, so putting a network call inside
  // one would duplicate requests and still not make Google atomic with it.
  const held = await ref.get();
  if (!held.exists) return { ok: false, error: 'hold_not_found' };
  const heldAppointment = held.data() || {};
  if (heldAppointment.status === 'booked') {
    return {
      ok: true, idempotent: true, appointmentId: id,
      confirmationRef: clean(heldAppointment.confirmationRef, 40),
      startMs: toMillis(heldAppointment.startAt),
      timezone: clean(heldAppointment.timezone, 80),
      spoken: describeSlotForSpeech(
        toMillis(heldAppointment.startAt),
        clean(heldAppointment.timezone, 80) || DEFAULT_CALENDAR_SETTINGS.timezone
      ),
      startIso: new Date(toMillis(heldAppointment.startAt)).toISOString()
    };
  }
  if (heldAppointment.status !== 'held') {
    return { ok: false, error: `hold_${clean(heldAppointment.status, 40) || 'missing'}` };
  }
  if (toMillis(heldAppointment.holdExpiresAt) <= nowMs) return { ok: false, error: 'hold_expired' };

  const accountId = readAccountId(heldAppointment.accountId, { fallback: LEGACY_ACCOUNT_ID });
  const settings = suppliedSettings || await loadCalendarSettings(db, accountId, heldAppointment.hostId);
  if (calendarHostId(accountId, settings.hostId) !== calendarHostId(accountId, heldAppointment.hostId)) {
    return { ok: false, error: 'host_mismatch' };
  }
  const admission = await preflightGoogleAdmission({
    google, settings,
    startMs: toMillis(heldAppointment.startAt),
    endMs: toMillis(heldAppointment.endAt),
    nowMs
  });

  if (!admission.ok) {
    // A failed check remains visible on the live hold and expires normally, so
    // callers may retry a transient Google outage without creating another
    // hold. A concrete external conflict is different: release it now so it
    // cannot strand the slot until TTL or be committed by a stale retry.
    const rejected = await db.runTransaction(async tx => {
      const fresh = await tx.get(ref);
      if (!fresh.exists) return { ok: false, error: 'hold_not_found' };
      const data = fresh.data() || {};
      if (data.status === 'booked') {
        return {
          ok: true, idempotent: true,
          confirmationRef: clean(data.confirmationRef, 40),
          startMs: toMillis(data.startAt), timezone: clean(data.timezone, 80)
        };
      }
      if (data.status !== 'held') return { ok: false, error: `hold_${clean(data.status, 40) || 'missing'}` };
      const patch = {
        googleAdmission: admission.audit,
        updatedAt: FieldValue.serverTimestamp()
      };
      if (admission.error === 'google_slot_taken') {
        patch.status = 'cancelled';
        patch.cancelReason = 'google_admission_conflict';
        patch.cancelledAt = FieldValue.serverTimestamp();
        patch.holdExpiresAt = FieldValue.delete();
      }
      tx.set(ref, patch, { merge: true });
      return { ok: false, error: admission.error };
    });
    if (!rejected.ok || !rejected.idempotent) return rejected;
    return {
      ...rejected, appointmentId: id,
      spoken: describeSlotForSpeech(rejected.startMs, rejected.timezone || DEFAULT_CALENDAR_SETTINGS.timezone),
      startIso: new Date(rejected.startMs).toISOString()
    };
  }

  const result = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return { ok: false, error: 'hold_not_found' };
    const appointment = snapshot.data() || {};

    if (appointment.status === 'booked') {
      // Idempotent: a retried tool call must not create a second meeting.
      return {
        ok: true, idempotent: true,
        confirmationRef: clean(appointment.confirmationRef, 40),
        startMs: toMillis(appointment.startAt),
        timezone: clean(appointment.timezone, 80)
      };
    }
    if (appointment.status !== 'held') return { ok: false, error: `hold_${clean(appointment.status, 40) || 'missing'}` };
    if (toMillis(appointment.holdExpiresAt) <= nowMs) return { ok: false, error: 'hold_expired' };

    tx.set(ref, {
      status: 'booked',
      // Snapshot, not a live reference. Both are spoken to the prospect at
      // booking time, so a later settings change must not silently rewrite what
      // they were told — the same reason a call plan is sealed.
      location: clean(settings.location, 300),
      cancellationPolicy: normalizeCancellationPolicy(settings.cancellationPolicy),
      attendee: contact,
      notes: clean(notes, 1000),
      confirmationRef: confirmation,
      bookedBy: clean(bookedBy, 40),
      bookedAt: FieldValue.serverTimestamp(),
      holdExpiresAt: FieldValue.delete(),
      googleSyncState: 'pending',
      googleAdmission: admission.audit,
      // This is deliberately a reason rather than a boolean.  The Google
      // synchronizer needs to notify an attendee once for the new booking,
      // while a retry of the same write must not send a second invitation.
      googleSyncReason: 'booked',
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    return {
      ok: true, idempotent: false,
      confirmationRef: confirmation,
      startMs: toMillis(appointment.startAt),
      timezone: clean(appointment.timezone, 80)
    };
  });

  if (!result.ok) return result;
  return {
    ...result,
    appointmentId: id,
    spoken: describeSlotForSpeech(result.startMs, result.timezone || DEFAULT_CALENDAR_SETTINGS.timezone),
    startIso: new Date(result.startMs).toISOString()
  };
}

export async function cancelAppointment(db, {
  appointmentId, reason = '', actor = '', accountId = '', now = new Date()
} = {}) {
  const id = clean(appointmentId, 200);
  if (!id) return { ok: false, error: 'appointment_required' };
  const ref = db.doc(`appointments/${id}`);
  const result = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return { ok: false, error: 'appointment_not_found' };
    const appointmentAccount = readAccountId(snapshot.get('accountId'), { fallback: LEGACY_ACCOUNT_ID });
    if (accountId && requireAccountId(accountId, { field: 'calendar.accountId' }) !== appointmentAccount) {
      return { ok: false, error: 'account_mismatch' };
    }
    const status = snapshot.get('status');
    if (status === 'cancelled') return { ok: true, idempotent: true };
    if (!BLOCKING_STATES.has(status)) return { ok: false, error: `cannot_cancel_${clean(status, 40)}` };
    // Recorded, never used to refuse the cancellation. A prospect who cannot
    // cancel simply does not turn up, and the host loses the slot anyway.
    const startMs = toMillis(snapshot.get('startAt'));
    const policy = normalizeCancellationPolicy(snapshot.get('cancellationPolicy'));
    const hoursGiven = startMs > 0
      ? Math.max(0, Math.round(((startMs - (now instanceof Date ? now : new Date(now)).getTime()) / 3_600_000) * 10) / 10)
      : null;

    tx.set(ref, {
      status: 'cancelled',
      cancelReason: clean(reason, 300),
      cancelledBy: clean(actor, 120),
      cancellationNotice: {
        hoursGiven,
        hoursRequired: policy.noticeHours,
        // `null` where no policy is configured — absent is not "compliant".
        withinPolicy: policy.noticeHours > 0 && hoursGiven !== null
          ? hoursGiven >= policy.noticeHours
          : null
      },
      cancelledAt: FieldValue.serverTimestamp(),
      googleSyncState: 'pending',
      googleSyncReason: 'cancelled',
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return { ok: true, idempotent: false, googleEventId: clean(snapshot.get('googleEventId'), 300) };
  });
  return result.ok ? { ...result, appointmentId: id } : result;
}

/**
 * Move a booking. Implemented as hold-then-swap so the new slot is conflict
 * checked exactly like a fresh booking, and the old one is only released once
 * the new one is secured.
 */
export async function rescheduleAppointment(db, {
  appointmentId, slotId, actor = 'ai', nowMs = Date.now(), accountId = ''
} = {}) {
  const id = clean(appointmentId, 200);
  const slot = decodeSlotId(slotId);
  if (!id) return { ok: false, error: 'appointment_required' };
  if (!slot) return { ok: false, error: 'invalid_slot' };

  const ref = db.doc(`appointments/${id}`);
  const current = await ref.get();
  if (!current.exists) return { ok: false, error: 'appointment_not_found' };
  const appointmentAccount = readAccountId(current.get('accountId'), { fallback: LEGACY_ACCOUNT_ID });
  const requestedAccount = accountId ? requireAccountId(accountId, { field: 'calendar.accountId' }) : appointmentAccount;
  if (requestedAccount !== appointmentAccount) return { ok: false, error: 'account_mismatch' };
  if (calendarHostId(appointmentAccount, slot.hostId) !== calendarHostId(appointmentAccount, current.get('hostId'))) {
    return { ok: false, error: 'host_mismatch' };
  }
  const settings = await loadCalendarSettings(db, appointmentAccount, current.get('hostId'));

  const result = await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return { ok: false, error: 'appointment_not_found' };
    if (snapshot.get('status') !== 'booked') return { ok: false, error: 'not_booked' };

    const blocking = (await loadBlockingAppointments(
      db, {
        windowStartMs: slot.startMs,
        windowEndMs: slot.endMs,
        nowMs,
        accountId: appointmentAccount,
        hostId: settings.hostId
      }, tx
    )).filter(entry => entry.id !== id);
    if (countOverlaps(blocking, slot.startMs, slot.endMs) >= settings.capacity) {
      return { ok: false, error: 'slot_taken' };
    }

    tx.set(ref, {
      startAt: Timestamp.fromMillis(slot.startMs),
      endAt: Timestamp.fromMillis(slot.endMs),
      durationMinutes: slot.durationMinutes,
      rescheduledBy: clean(actor, 120),
      rescheduledAt: FieldValue.serverTimestamp(),
      googleSyncState: 'pending',
      googleSyncReason: 'rescheduled',
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    return {
      ok: true,
      confirmationRef: clean(snapshot.get('confirmationRef'), 40),
      timezone: clean(snapshot.get('timezone'), 80) || settings.timezone
    };
  });

  if (!result.ok) return result;
  return {
    ...result,
    appointmentId: id,
    startIso: new Date(slot.startMs).toISOString(),
    spoken: describeSlotForSpeech(slot.startMs, result.timezone)
  };
}

/**
 * Drop holds nobody committed. Holds already read as free by the availability
 * check; this sweep keeps the collection and the dashboard honest.
 */
export async function expireStaleHolds(db, { nowMs = Date.now(), limit = 200 } = {}) {
  const snapshot = await db.collection('appointments')
    .where('status', '==', 'held')
    .where('holdExpiresAt', '<=', Timestamp.fromMillis(nowMs))
    .limit(limit)
    .get();
  if (snapshot.empty) return { expired: 0 };

  const batch = db.batch();
  for (const doc of snapshot.docs) {
    batch.set(doc.ref, {
      status: 'cancelled',
      cancelReason: 'hold_expired',
      cancelledAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  }
  await batch.commit();
  return { expired: snapshot.size };
}

// -------------------------------------------------------------- google sync

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy'
];
const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

/**
 * Service-account client for the owner's Google Calendar.
 *
 * Two supported setups: share the calendar with the service account's email
 * (simplest), or grant domain-wide delegation and pass `impersonate` to act as
 * a real user. `googleapis` is deliberately not a dependency — three REST calls
 * do not justify that install size in a Cloud Function.
 */
export function createGoogleCalendarClient({
  credentialsJson, calendarId, impersonate = '', busyCalendarIds = []
} = {}) {
  const rawCredentials = clean(credentialsJson, 20000);
  const targetCalendar = clean(calendarId, 300);
  if (!rawCredentials || !targetCalendar) return null;
  // Read-only conflict sources. The target is always among them; a duplicate
  // entry would ask Google for the same calendar twice.
  const conflictCalendars = normalizeBusyCalendarIds(busyCalendarIds)
    .filter(id => id !== targetCalendar.toLowerCase());

  let credentials;
  try {
    credentials = JSON.parse(rawCredentials);
  } catch {
    console.warn('[calendar] GOOGLE_CALENDAR_CREDENTIALS is not valid JSON');
    return null;
  }
  if (!credentials.client_email || !credentials.private_key) {
    console.warn('[calendar] service account JSON is missing client_email/private_key');
    return null;
  }

  const jwt = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: GOOGLE_SCOPES,
    subject: clean(impersonate, 200) || undefined
  });

  async function request(path, { method = 'GET', body = null, query = {} } = {}) {
    const { token } = await jwt.getAccessToken();
    const url = new URL(`${CALENDAR_API}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    }
    const response = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Google Calendar ${method} ${path} failed (${response.status}): ${clean(text, 300)}`);
    }
    return text ? JSON.parse(text) : {};
  }

  return {
    calendarId: targetCalendar,
    busyCalendarIds: conflictCalendars,

    /**
     * Busy periods across the meeting calendar and every conflict-only
     * calendar, as one merged list.
     *
     * Google answers per calendar and reports an unreadable one in that
     * calendar's `errors` rather than failing the request.  This method throws
     * on any such error: browsing availability may choose to degrade, but the
     * commit admission gate must fail closed if it cannot inspect every
     * configured conflict source.
     */
    async freeBusy(fromMs, toMs) {
      const items = [targetCalendar, ...conflictCalendars].map(id => ({ id }));
      const result = await request('/freeBusy', {
        method: 'POST',
        body: {
          timeMin: new Date(fromMs).toISOString(),
          timeMax: new Date(toMs).toISOString(),
          items
        }
      });

      const periods = [];
      for (const { id } of items) {
        const entry = result?.calendars?.[id];
        const errors = entry?.errors || [];
        if (errors.length) {
          throw new Error(`Google free/busy unavailable for ${id}: ${errors
            .map(error => error?.reason || error?.message).filter(Boolean).join(', ') || 'unknown_error'}`);
        }
        periods.push(...(entry?.busy || []));
      }

      return periods
        .map(period => ({
          startMs: new Date(period.start).getTime(),
          endMs: new Date(period.end).getTime()
        }))
        .filter(period => Number.isFinite(period.startMs) && Number.isFinite(period.endMs));
    },

    /**
     * Create or update the event.
     *
     * `conferenceDataVersion=1` is what makes Google act on a `createRequest`
     * and mint the Meet link; without it Google silently drops the conference
     * block and returns an event with no way to join.
     */
    async upsertEvent(eventId, event, { sendUpdates = 'none' } = {}) {
      const query = { conferenceDataVersion: 1, sendUpdates };
      if (eventId) {
        return request(`/calendars/${encodeURIComponent(targetCalendar)}/events/${encodeURIComponent(eventId)}`,
          { method: 'PATCH', body: event, query });
      }
      try {
        return await request(`/calendars/${encodeURIComponent(targetCalendar)}/events`,
          { method: 'POST', body: event, query });
      } catch (error) {
        // The deterministic event id turns an unknown POST outcome into a
        // recoverable read. A retry must never POST/PATCH with notifications
        // again merely because Firestore missed the first provider response.
        if (!/\(409\)/.test(String(error?.message)) || !event?.id) throw error;
        return request(`/calendars/${encodeURIComponent(targetCalendar)}/events/${encodeURIComponent(event.id)}`);
      }
    },

    async deleteEvent(eventId, { sendUpdates = 'none' } = {}) {
      if (!eventId) return;
      await request(`/calendars/${encodeURIComponent(targetCalendar)}/events/${encodeURIComponent(eventId)}`,
        { method: 'DELETE', query: { sendUpdates } }).catch(error => {
          // A already-deleted event is a success from our side.
          if (!/\(410\)|\(404\)/.test(error.message)) throw error;
        });
    }
  };
}

/** Google Calendar event body for an appointment. */
export function googleEventIdForAppointment(appointmentId) {
  // Calendar event ids accept base32hex characters; a SHA-256 hex prefix is
  // valid, deterministic, collision-resistant, and contains no customer data.
  return `bs${createHash('sha256').update(clean(appointmentId, 200)).digest('hex').slice(0, 48)}`;
}

export function buildGoogleEvent(appointment, settings, { conference = true } = {}) {
  const attendee = appointment.attendee || {};
  const accountId = readAccountId(appointment.accountId, { fallback: LEGACY_ACCOUNT_ID });
  const accountLabel = ACCOUNTS[accountId]?.label || 'BiteSites';
  const who = clean(attendee.company || attendee.name, 160) || `${accountLabel} prospect`;
  const lines = [
    `Booked by ${appointment.source === 'ai_call' ? `the ${accountLabel} voice agent` : `a ${accountLabel} rep`}.`,
    appointment.confirmationRef ? `Confirmation: ${appointment.confirmationRef}` : '',
    attendee.name ? `Contact: ${attendee.name}` : '',
    attendee.phone ? `Phone: ${attendee.phone}` : '',
    attendee.email ? `Email: ${attendee.email}` : '',
    appointment.hostName ? `Host: ${appointment.hostName}` : '',
    appointment.offerTrack ? `Interest: ${appointment.offerTrack}` : '',
    appointment.notes ? `Notes: ${appointment.notes}` : '',
    appointment.callId ? `Call: ${appointment.callId}` : ''
  ].filter(Boolean);

  // The appointment's own snapshot wins over current settings: the location on
  // the invitation must be the one the prospect agreed to, even if an operator
  // has since moved the showroom.
  const location = clean(appointment.location, 300) || clean(settings.location, 300);

  return {
    id: googleEventIdForAppointment(appointment.id),
    summary: `${settings.meetingTitle}${appointment.hostName ? ` with ${appointment.hostName}` : ''} — ${who}`,
    description: lines.join('\n'),
    ...(location ? { location } : {}),
    start: { dateTime: new Date(toMillis(appointment.startAt)).toISOString(), timeZone: settings.timezone },
    end: { dateTime: new Date(toMillis(appointment.endAt)).toISOString(), timeZone: settings.timezone },
    status: appointment.status === 'cancelled' ? 'cancelled' : 'confirmed',
    // Adding the attendee to the event is necessary but not sufficient: the
    // Calendar API only delivers an invite when the request uses
    // `sendUpdates=all` (selected below by googleSyncOptions).  Cancelled
    // appointments never get attendees, so a stale sync can never turn into
    // a fresh invitation.
    ...(appointment.status === 'booked' && EMAIL_PATTERN.test(clean(attendee.email, 200)) ? {
      attendees: [{
        email: clean(attendee.email, 200).toLowerCase(),
        ...(clean(attendee.name, 160) ? { displayName: clean(attendee.name, 160) } : {})
      }, ...(EMAIL_PATTERN.test(appointment.hostEmail || '')
        && appointment.hostEmail.toLowerCase() !== attendee.email.toLowerCase()
        ? [{ email: appointment.hostEmail.toLowerCase(), displayName: appointment.hostName || '' }] : [])]
    } : {}),
    // A consultation is a video call, so the event carries its own Meet link.
    // `requestId` is the appointment id rather than a random value: Google
    // treats a repeat of the same id as the same request, so the retry sweep
    // re-syncing an event cannot mint a second conference for one meeting.
    ...(appointment.status === 'cancelled' || !conference ? {} : {
      conferenceData: {
        createRequest: {
          requestId: `bitesites-${clean(appointment.id, 200)}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' }
        }
      }
    }),
    extendedProperties: {
      private: {
        bitesitesAppointmentId: clean(appointment.id, 200),
        accountId
      }
    }
  };
}

/**
 * Whether this particular mirror write should notify the prospect.
 *
 * Google does not deduplicate notification emails for us.  A sync retry is
 * therefore explicitly silent after its successful first invitation, while a
 * reschedule or cancellation still reaches an attendee who was invited.
 */
export function googleSyncOptions(appointment = {}) {
  const email = clean(appointment?.attendee?.email, 200).toLowerCase();
  const hasAttendee = EMAIL_PATTERN.test(email);
  const syncReason = clean(appointment.googleSyncReason, 40);
  const invitationSent = Boolean(appointment.googleInviteSentAt);

  if (appointment.status === 'cancelled') {
    return { sendUpdates: hasAttendee && invitationSent ? 'all' : 'none', markInvitationSent: false };
  }
  if (appointment.status !== 'booked' || !hasAttendee) {
    return { sendUpdates: 'none', markInvitationSent: false };
  }
  if (!invitationSent || syncReason === 'rescheduled') {
    return { sendUpdates: 'all', markInvitationSent: !invitationSent };
  }
  return { sendUpdates: 'none', markInvitationSent: false };
}

/**
 * Confirm that the event Google accepted is visible in the same conflict view
 * used for admission.  Free/busy cannot identify an event, so an overlap that
 * expands beyond our exact appointment is escalated for human review rather
 * than pretending Google gave us an atomic multi-calendar lock.
 */
async function reconcileGoogleAdmission({ client, settings, appointment, nowMs = Date.now() }) {
  const startMs = toMillis(appointment.startAt);
  const endMs = toMillis(appointment.endAt);
  if (!googleAdmissionRequired(settings) || !client || typeof client.freeBusy !== 'function') {
    return googleAdmissionAudit({
      state: 'reconciliation_skipped', nowMs, startMs, endMs, settings
    });
  }
  try {
    const busy = normalizeBusy(await client.freeBusy(startMs, endMs))
      .filter(period => period.startMs < endMs && period.endMs > startMs);
    const expandedConflict = busy.some(period => period.startMs < startMs || period.endMs > endMs);
    return googleAdmissionAudit({
      state: expandedConflict ? 'reconciliation_conflict' : 'reconciled',
      nowMs, startMs, endMs, settings, busyCount: busy.length
    });
  } catch (error) {
    return googleAdmissionAudit({
      state: 'reconciliation_unavailable', nowMs, startMs, endMs, settings,
      error: error?.message || 'google_freebusy_failed'
    });
  }
}

/**
 * Google refusing to build the conference, as opposed to refusing the event.
 *
 * A service account with no domain-wide delegation cannot mint a Meet link and
 * is told "Invalid conference type value". That is a missing capability, not a
 * broken booking, so the event is retried without a conference rather than
 * left unsynced — the meeting reaching the calendar matters more than the
 * video link, and the link starts working on its own the day delegation is
 * configured.
 */
function isConferenceRejection(error) {
  return /conference/i.test(String(error?.message || ''));
}

/**
 * The join link Google minted for an event.
 *
 * `conferenceData.entryPoints` is the current shape and `hangoutLink` the
 * older one; Google populates both for Meet, and reading either means a change
 * on their side does not quietly leave every confirmation email without a way
 * to join the call.
 */
export function readMeetUrl(event) {
  const entry = (event?.conferenceData?.entryPoints || [])
    .find(point => point?.entryPointType === 'video' && point?.uri);
  return clean(entry?.uri || event?.hangoutLink, 500);
}

/** Google builds the conference asynchronously; 'success' means the link is real. */
function conferencePending(event) {
  const status = event?.conferenceData?.createRequest?.status?.statusCode;
  return status === 'pending';
}

/**
 * Push one appointment to Google. Never throws: the local booking already
 * stands, so a sync failure is recorded for the retry sweep and the dashboard
 * rather than surfaced to a caller mid-conversation.
 */
export async function syncAppointmentToGoogle(db, appointmentId, { client, settings } = {}) {
  const id = clean(appointmentId, 200);
  if (!id) return { ok: false, skipped: true };

  const ref = db.doc(`appointments/${id}`);
  const snapshot = await ref.get();
  // Read before any write: `set` with merge would otherwise conjure a document
  // for an appointment id that does not exist.
  if (!snapshot.exists) return { ok: false, skipped: true };

  // No Google at all — disabled, unconfigured, or the client failed to build.
  // The booking still stands, but the row must not be left saying 'pending'
  // forever: the confirmation email waits on that state to learn whether a Meet
  // link is coming, and a silent return here would mean an attendee who booked
  // never hears back. 'failed' is honest, unblocks the email, and keeps the
  // appointment eligible for the retry sweep once Google is connected.
  if (!client) {
    if (snapshot.get('googleSyncState') === 'pending') {
      await ref.set({
        googleSyncState: 'failed',
        googleSyncError: 'google_not_connected',
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});
    }
    return { ok: false, skipped: true };
  }
  const leaseToken = randomBytes(16).toString('hex');
  const leaseNow = Date.now();
  const appointment = await db.runTransaction(async transaction => {
    const fresh = await transaction.get(ref);
    if (!fresh.exists) return null;
    const data = fresh.data();
    const leaseExpiresAt = toMillis(data.googleSyncLeaseExpiresAt);
    if (data.googleSyncLeaseToken && leaseExpiresAt > leaseNow) return null;
    transaction.set(ref, {
      googleSyncLeaseToken: leaseToken,
      googleSyncLeaseExpiresAt: Timestamp.fromMillis(leaseNow + GOOGLE_SYNC_LEASE_MS),
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    return { id, ...data };
  });
  if (!appointment) return { ok: false, skipped: true, reason: 'sync_in_progress' };
  const accountId = readAccountId(appointment.accountId, { fallback: LEGACY_ACCOUNT_ID });

  const completeLease = update => db.runTransaction(async transaction => {
    const fresh = await transaction.get(ref);
    if (!fresh.exists || fresh.get('googleSyncLeaseToken') !== leaseToken) return false;
    transaction.set(ref, {
      ...update,
      googleSyncLeaseToken: FieldValue.delete(),
      googleSyncLeaseExpiresAt: FieldValue.delete()
    }, { merge: true });
    return true;
  });

  // A hold is not a commitment. Only booked and cancelled reach the calendar.
  if (!['booked', 'cancelled'].includes(appointment.status)) {
    await completeLease({});
    return { ok: false, skipped: true };
  }

  const existingEventId = clean(appointment.googleEventId, 300);

  try {
    const config = settings || await loadCalendarSettings(db, accountId, appointment.hostId);
    if (calendarHostId(accountId, config.hostId) !== calendarHostId(accountId, appointment.hostId)
      || (client.calendarId && client.calendarId !== config.googleCalendarId)) {
      throw new Error('The calendar client does not match the appointment host.');
    }
    if (appointment.status === 'cancelled') {
      const options = googleSyncOptions(appointment);
      await client.deleteEvent(existingEventId, options);
      await completeLease({
        googleSyncState: 'synced', googleEventId: FieldValue.delete(),
        googleSyncedAt: FieldValue.serverTimestamp(), googleSyncError: FieldValue.delete(),
        googleSyncReason: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp()
      });
      return { ok: true, removed: true };
    }

    const options = googleSyncOptions(appointment);
    let event;
    try {
      event = await client.upsertEvent(existingEventId, buildGoogleEvent(appointment, config), options);
    } catch (error) {
      if (!isConferenceRejection(error)) throw error;
      console.warn('[calendar] Meet link unavailable, syncing without one:', clean(error?.message, 200));
      event = await client.upsertEvent(existingEventId,
        buildGoogleEvent(appointment, config, { conference: false }), options);
    }
    const meetUrl = readMeetUrl(event);
    // Google can answer before the conference exists. Leaving the row 'pending'
    // hands it to the five-minute maintenance sweep, which re-sends the same
    // requestId and collects the link — rather than marking the meeting done
    // with no way to join it.
    const awaitingConference = !meetUrl && conferencePending(event);
    const admissionReconciliation = await reconcileGoogleAdmission({
      client, settings: config, appointment
    });
    await completeLease({
      googleEventId: clean(event.id, 300),
      googleEventLink: clean(event.htmlLink, 500),
      ...(meetUrl ? { googleMeetUrl: meetUrl } : {}),
      googleSyncState: awaitingConference ? 'pending' : 'synced',
      googleSyncedAt: FieldValue.serverTimestamp(),
      googleSyncError: FieldValue.delete(),
      googleSyncReason: FieldValue.delete(),
      googleAdmissionReconciliation: admissionReconciliation,
      ...(admissionReconciliation.state === 'reconciliation_conflict' ? {
        bookingConflictState: 'needs_human_review',
        bookingConflictDetectedAt: FieldValue.serverTimestamp()
      } : {}),
      ...(options.markInvitationSent ? { googleInviteSentAt: FieldValue.serverTimestamp() } : {}),
      updatedAt: FieldValue.serverTimestamp()
    });
    return {
      ok: true, eventId: clean(event.id, 300), meetUrl, awaitingConference,
      admissionReconciliation: admissionReconciliation.state
    };
  } catch (error) {
    console.warn('[calendar] Google sync failed', id, error?.message);
    await completeLease({
      googleSyncState: 'failed',
      googleSyncError: clean(error?.message, 300),
      updatedAt: FieldValue.serverTimestamp()
    }).catch(() => {});
    return { ok: false, error: clean(error?.message, 300) };
  }
}

/** Retry sweep for appointments Google rejected or never received. */
export async function retryPendingGoogleSync(db, {
  client, clientForHost = null, limit = 25, accountId = LEGACY_ACCOUNT_ID
} = {}) {
  if (!client && !clientForHost) return { attempted: 0 };
  const account = requireAccountId(accountId, { field: 'calendar.accountId' });
  const snapshot = await db.collection('appointments')
    .where('googleSyncState', 'in', ['pending', 'failed'])
    .limit(limit)
    .get();

  let synced = 0;
  let attempted = 0;
  for (const doc of snapshot.docs) {
    if (readAccountId(doc.get('accountId'), { fallback: LEGACY_ACCOUNT_ID }) !== account) continue;
    if (!['booked', 'cancelled'].includes(doc.get('status'))) continue;
    attempted += 1;
    try {
      const hostId = doc.get('hostId') || '';
      const settings = await loadCalendarSettings(db, account, hostId);
      const hostClient = clientForHost ? await clientForHost(hostId) : client;
      const result = await syncAppointmentToGoogle(db, doc.id, { client: hostClient, settings });
      if (result.ok) synced += 1;
    } catch (error) {
      console.warn('[calendar] host sync unavailable', doc.id, error?.message);
    }
  }
  return { attempted, synced };
}
