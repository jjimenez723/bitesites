// The dates people say out loud when they book: "January 6", "the 6th", "1/6",
// "in February", "in two weeks", "after New Year's". Pure calendar arithmetic.
//
// Without this, a request the calendar did not understand looked the same as no
// request at all, and somebody asking for February was offered next Tuesday.

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?';
const COUNTS = { a: 1, one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6 };

const civil = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};
const add = (date, days) => civil(date.year, date.month, date.day + days);
const order = date => date.year * 10000 + date.month * 100 + date.day;
const real = (year, month, day) => month >= 1 && month <= 12 && day >= 1 && civil(year, month, day).day === day;

/**
 * `{ from, to, rest }`: civil dates, `to` exclusive or null for "from then on",
 * and the phrase without the date, so "January 6 at 2pm" still has its time.
 * Null when no date was said.
 */
export function parseSpokenDates(text, today) {
  const phrase = ` ${String(text || '').toLowerCase().replace(/[’']/g, '')} `;
  const span = (match, from, to) => ({ from, to, rest: phrase.replace(match[0], ' ') });
  const onDay = (match, year, month, day) => {
    if (!real(year || 2028, month, day)) return null;
    // No year said: the next time that date comes round.
    let from = civil(year || today.year, month, day);
    if (!year && order(from) < order(today)) from = civil(today.year + 1, month, day);
    if (/\b(after|from|starting|past)\s*(the\s*)?$/.test(phrase.slice(0, match.index + 1))) return span(match, from, null);
    return span(match, from, add(from, /\bweek of\b/.test(phrase) ? 7 : 1));
  };

  let match = /\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/.exec(phrase);
  if (match) return onDay(match, Number(match[1]), Number(match[2]), Number(match[3]));
  match = /\bnew years? eve\b/.exec(phrase);
  if (match) return onDay(match, 0, 12, 31);
  match = /\b(new years?|next year)( day)?\b/.exec(phrase);
  if (match) return span(match, civil(today.year + 1, 1, 1), match[2] ? civil(today.year + 1, 1, 2) : null);
  match = new RegExp(`\\b${MONTH}\\.?\\s+(?:the\\s+)?${DAY}\\b(?!\\s*(?::|am|pm|a\\.m|p\\.m))(?:,?\\s*(20\\d\\d))?`).exec(phrase);
  if (match) return onDay(match, Number(match[3]) || 0, MONTHS.findIndex(name => name.startsWith(match[1].slice(0, 3))) + 1, Number(match[2]));
  match = new RegExp(`\\b${DAY}\\s+(?:of\\s+)?${MONTH}\\b`).exec(phrase);
  if (match) return onDay(match, 0, MONTHS.findIndex(name => name.startsWith(match[2].slice(0, 3))) + 1, Number(match[1]));
  match = /\b(\d{1,2})\/(\d{1,2})(?:\/(?:20)?(\d\d))?\b/.exec(phrase);
  if (match) return onDay(match, match[3] ? 2000 + Number(match[3]) : 0, Number(match[1]), Number(match[2]));

  match = /\bnext month\b/.exec(phrase);
  if (match) return span(match, civil(today.year, today.month + 1, 1), civil(today.year, today.month + 2, 1));
  match = new RegExp(`\\b${MONTH}\\b`).exec(phrase);
  // "May" is also a word: "I may be free Tuesday".
  if (match && (match[1] !== 'may' || /\b(in|next|early|mid|late|for|during|of|sometime in) may\b/.test(phrase) || phrase.trim() === 'may')) {
    const month = MONTHS.findIndex(name => name.startsWith(match[1].slice(0, 3))) + 1;
    const year = month < today.month ? today.year + 1 : today.year;
    const first = civil(year, month, 1);
    return span(match, order(first) < order(today) ? { year: today.year, month: today.month, day: today.day } : first, civil(year, month + 1, 1));
  }

  match = /\b(?:in|after|about)?\s*(?:a\s+)?(\d|one|two|couple|three|few|four|five|six)\s+(?:of\s+)?(?:more\s+)?weeks?\b/.exec(phrase) || /\bin (a) week\b/.exec(phrase);
  if (match) {
    const middle = add(today, 7 * (Number(match[1]) || COUNTS[match[1]]));
    return span(match, add(middle, -2), add(middle, 5));
  }
  match = /\bthe (\d{1,2})(?:st|nd|rd|th)\b/.exec(phrase);
  if (match) {
    const day = Number(match[1]);
    const month = day < today.day ? today.month + 1 : today.month;
    const from = civil(today.year, month, 1);
    return real(from.year, from.month, day) ? onDay(match, from.year, from.month, day) : null;
  }
  return null;
}
