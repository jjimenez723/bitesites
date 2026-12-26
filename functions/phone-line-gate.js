// The front door of the main line: is this a person?
//
// Robocalls play a recording at whoever answers. Before (201) 809-3049 rings the team or costs a Byte minute, the caller
// is asked to press one key, and the key changes from call to call. Nobody presses, nothing rings and no lead is filed.
//
//   - A number that has pressed through before goes straight in for PASS_DAYS, unless its carrier says the number is faked.
//   - More than MAX_CALLS an hour from one number is refused with a busy tone, which Twilio does not bill.
//   - Byte reports recordings and cold sales calls (report_unwanted_call). STRIKES of those block the number for BLOCK_DAYS.
//
// State is one document per caller, phoneLineCallers/{hash of the number}. To unblock someone, set blockedUntilMs to 0.
// If that document cannot be read the caller still gets the key press: a database problem never locks a customer out.

import { hashKey, normalizePhone } from './prospect-normalization.js';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
export const PASS_DAYS = 180;
export const BLOCK_DAYS = 90;
export const STRIKES = 2;
export const MAX_CALLS = Object.freeze({ stranger: 3, known: 10 });
export const UNWANTED_KINDS = Object.freeze(['recording', 'sales_pitch']);

const callerRef = (db, phone) => {
  const e164 = normalizePhone(phone);
  return e164 ? db.doc(`phoneLineCallers/${hashKey(e164)}`) : null;
};

/** What to do with a call, from what is known about its number. `recent` includes this call. */
export function judgeCaller(caller, { now, stirVerstat = '' }) {
  const { passedAtMs = 0, blockedUntilMs = 0, recent = [] } = caller || {};
  if (blockedUntilMs > now) return { action: 'refuse', reason: 'blocked' };
  const known = passedAtMs > now - PASS_DAYS * DAY;
  if (recent.filter(at => at > now - HOUR).length > (known ? MAX_CALLS.known : MAX_CALLS.stranger)) return { action: 'refuse', reason: 'too_many_calls' };
  if (known && !/failed/i.test(stirVerstat)) return { action: 'connect', reason: 'known_caller' };
  return { action: 'ask', reason: known ? 'number_may_be_faked' : 'new_caller' };
}

/** Records the call and judges it. Hidden and malformed numbers have no history, so they are always asked. */
export async function checkCaller(db, { from, stirVerstat, now = Date.now() }) {
  const ref = callerRef(db, from);
  if (!ref) return { action: 'ask', reason: 'no_number' };
  try {
    return await db.runTransaction(async tx => {
      const caller = (await tx.get(ref)).data() || {};
      const recent = [...(caller.recent || []).filter(at => at > now - HOUR), now].slice(-20);
      tx.set(ref, { phone: normalizePhone(from), recent, lastCallMs: now }, { merge: true });
      return judgeCaller({ ...caller, recent }, { now, stirVerstat });
    });
  } catch (error) {
    console.warn('[phone-gate] caller check failed, asking', error?.message);
    return { action: 'ask', reason: 'check_failed' };
  }
}

/** They pressed the right key, so next time they go straight in. */
export async function rememberCaller(db, from, now = Date.now()) {
  await callerRef(db, from)?.set({ passedAtMs: now }, { merge: true });
}

/** Byte met a recording or a cold sales call. The number loses its pass, and repeat offenders are blocked. */
export async function strikeCaller(db, from, { kind, callId, now = Date.now() }) {
  const ref = callerRef(db, from);
  if (!ref) return { blocked: false };
  return db.runTransaction(async tx => {
    const caller = (await tx.get(ref)).data() || {};
    if (caller.lastStrikeCall === callId) return { blocked: (caller.blockedUntilMs || 0) > now };
    const strikes = (caller.strikes || 0) + 1;
    const blocked = strikes >= STRIKES;
    tx.set(ref, { strikes, lastStrikeKind: kind, lastStrikeCall: callId, passedAtMs: 0, ...(blocked ? { blockedUntilMs: now + BLOCK_DAYS * DAY } : {}) }, { merge: true });
    return { blocked };
  });
}

/** 2 to 9. Not 1, the key a dialer presses blindly, and not 0, which people press for an operator. */
export const pickKey = (random = Math.random) => 2 + Math.floor(random() * 8);
