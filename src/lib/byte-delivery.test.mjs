import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deliveryCoach } from './byte-delivery.js';

test('two tidy turns earn a nudge to stumble, and a stumble clears it', () => {
  const coach = deliveryCoach();
  assert.equal(coach('Sure, what do you sell?'), '');
  assert.match(coach('Okay, and who picks up?'), /^Delivery: stumble once/);
  assert.doesNotMatch(coach('So- so who picks up at night?'), /stumble once/);
  assert.doesNotMatch(coach('Got it.'), /stumble once/);
});

test('a sound is asked for when there has been none for a while, never the last one used', () => {
  const coach = deliveryCoach();
  coach('[chuckles] Ha.');
  coach('It is, um, mostly calls.');
  coach('I- I think so.');
  const note = coach('We- we do that.');
  assert.match(note, /natural sound/);
  assert.doesNotMatch(note, /chuckles/);
});

test('speeches are cut short, and booking details stay clean', () => {
  const coach = deliveryCoach();
  assert.match(coach(Array(50).fill('word').join(' ')), /under 25 words/);
  assert.equal(coach('Is that email right?', { careful: true }), '');
});
