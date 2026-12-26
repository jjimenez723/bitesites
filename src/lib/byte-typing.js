// The sound of Byte typing while she looks something up or fills in a form.
//
// Played in the page rather than by the voice provider, so it starts the moment
// she reaches for a tool and can match the letters appearing in the booking
// form. It is quiet, sits lower still while she is talking, and comes out of the
// same page audio the browser already cancels from the microphone.

const SOUND = '/sounds/byte-typing.mp3';
const LOUD = 0.3;
const UNDER_VOICE = 0.14;
const SHORTEST_MS = 900;
// The recording is 5.4 seconds of keys, then room tone. Loop only the keys.
const KEYS_END = 5.3;

let audio = null;
let buffer = null;
let playing = null;
let holds = 0;
let speaking = false;

/** Call inside the tap that starts the call: phones only allow sound that a tap began. */
export function readyTyping() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    audio.resume?.().catch?.(() => {});
    buffer ||= fetch(SOUND).then(response => response.arrayBuffer()).then(data => audio.decodeAudioData(data)).catch(() => { buffer = null; return null; });
  } catch { audio = null; }
}

const level = () => (speaking ? UNDER_VOICE : LOUD);

export function typingUnderVoice(isSpeaking) {
  speaking = isSpeaking;
  if (playing) playing.gain.gain.setTargetAtTime(level(), audio.currentTime, 0.08);
}

async function begin() {
  const sound = await buffer;
  if (!sound || !audio || !holds || playing) return;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = sound;
  source.loop = true;
  source.loopEnd = Math.min(KEYS_END, sound.duration);
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(level(), audio.currentTime, 0.03);
  source.connect(gain).connect(audio.destination);
  // A different place in the recording each time, so it never sounds like a loop.
  source.start(0, Math.random() * source.loopEnd * 0.8);
  playing = { source, gain };
}

function end() {
  if (!playing) return;
  const { source, gain } = playing;
  playing = null;
  gain.gain.setTargetAtTime(0, audio.currentTime, 0.05);
  source.stop(audio.currentTime + 0.3);
}

/** Start typing. Returns the function that stops it. Overlapping lookups share one sound. */
export function typing() {
  const started = Date.now();
  let released = false;
  holds += 1;
  if (audio) begin();
  return () => {
    if (released) return;
    released = true;
    window.setTimeout(() => {
      holds = Math.max(0, holds - 1);
      if (!holds) end();
    }, Math.max(0, SHORTEST_MS - (Date.now() - started)));
  };
}

export function stopTyping() {
  holds = 0;
  if (audio) end();
}
