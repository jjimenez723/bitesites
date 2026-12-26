// Keeps Byte sounding like a person for the whole call.
//
// Her prompt asks for the odd stumble, breath or laugh, and for short turns. Any
// model follows that for a few minutes and then tidies itself up. So the page
// reads each thing she says and, when she has gone too long without one or has
// started making speeches, returns a one-line note for her next turn. Most turns
// need no note, and a note never makes her speak.

const SOUND = /\[(inhales|sighs|chuckles|laughs|exhales)[^\]]*\]/i;
const STUMBLE = /(^|[\s,.])([\p{L}'’]+)-,? \2|\b(um+|uh+|eh|este|äh|euh)\b|, well,|, wait,|\bno wait\b/iu;
const LONG_WORDS = 45;
const STUMBLES = ['repeat the start of a word, like "so we- we built"', 'drop one "um" in the middle of a sentence', 'start one way and change course, like "it goes to your, well, to whoever is on"'];
const SOUNDS = ['[chuckles]', '[inhales]', '[sighs]', '[laughs]'];

export function deliveryCoach() {
  let sinceStumble = 0;
  let sinceSound = 0;
  let lastSound = '';
  let turn = 0;
  /** Returns the note for her next turn, or ''. `careful` is for names, emails and times: those stay clean. */
  return (text, { careful = false } = {}) => {
    turn += 1;
    const sound = text.match(SOUND)?.[1]?.toLowerCase() || '';
    sinceSound = sound ? 0 : sinceSound + 1;
    if (sound) lastSound = `[${sound}]`;
    sinceStumble = STUMBLE.test(text) ? 0 : sinceStumble + 1;
    const notes = [];
    if (text.split(/\s+/).length > LONG_WORDS) notes.push('that was long; keep the next one under 25 words');
    if (!careful && sinceStumble >= 2) notes.push(`stumble once while you think: ${STUMBLES[turn % STUMBLES.length]}`);
    else if (!careful && sinceSound >= 3) notes.push(`use one natural sound if it fits, such as ${SOUNDS.filter(item => item !== lastSound).slice(0, 2).join(' or ')}`);
    return notes.length ? `Delivery: ${notes.join('. ')}.` : '';
  };
}
