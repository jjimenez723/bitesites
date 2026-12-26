# Byte on the website: voice, tours and on-screen booking

Built 2026-12-26 on `feat/byte-tour`. **Not live yet.** It runs on a preview
link with a separate test agent; bitesites.org and the main phone line are
unchanged until the rollout below.

## What changed for a visitor

- **Voice.** Alexandra on `eleven_v4_turbo` (was Bella on the English-only
  `eleven_flash_v2`). She breathes, sighs, chuckles and now and then stumbles.
  She still says she is an AI the moment anyone asks.
- **Languages.** Starts in English and switches when the visitor does. A
  language is switchable only if it has a greeting in `BYTE_GREETINGS`. English
  and Spanish have been tested in full conversations; the rest have not.
- **Tours.** The call shrinks to a corner panel and pages open behind it.
- **Booking.** She works the real `/book` calendar while the visitor watches, or
  books by voice only if they prefer.

## How it fits together

| Piece | File |
|---|---|
| Her prompt, page tools, greetings | `functions/byte-web-prompt.js` |
| Pages, client work and tour routes she may open | `functions/byte-site-map.js` |
| Voice, model and agent settings | `functions/web-agents.js` |
| Running tools during a call | `src/lib/byte-voice.js` |
| The page behind the call, finding and highlighting | `src/lib/byte-tour.js` |
| Keeping her delivery human and short | `src/lib/byte-delivery.js` |
| Typing sound | `src/lib/byte-typing.js`, `public/sounds/byte-typing.mp3` |
| Calendar controls | `window.byteBooking` in `src/pages/Book.jsx` |

Rules worth keeping:

- She names a page key, never a URL. The page tools run in the browser only and
  `/api/byte-tools` refuses them.
- The server decides every booking. The calendar shows what it said. What is on
  screen, including anything the visitor typed over, is what gets booked.
- Pages open in a same-origin frame because the static home page and the React
  pages are separate documents, and a normal link would drop the call. That is
  why `X-Frame-Options` is `SAMEORIGIN` and no longer `DENY`. Other sites still
  cannot frame ours.
- The web prompt is its own. The phone line still uses `buildBytePhoneRuntime`.

## Cost, measured on the test calls

About $0.10 a minute: $0.08 voice and $0.02 to $0.03 for the model
(`claude-sonnet-5-5`; `claude-haiku-5-5` was near zero but ignored delivery
notes and made speeches). A page move adds well under one cent, with no
screenshots or vision.

## Testing

```bash
npm run test:web-agents
node scripts/test-byte-tour-live.mjs PREVIEW_URL OUTPUT_DIR tour|chat|spanish|hard [phone]
```

The second is a real call with the preview agent and spends voice minutes.
Saves and bookings are answered by the script, so nothing is written.

**A person using the preview link gets the real calendar and real emails.** The
preview has no server of its own; it uses the live `/api/byte-*` endpoints.

## Going live

1. Merge, then `ELEVENLABS_API_KEY=... node scripts/setup-web-agents.mjs`. This
   also re-syncs Bit and the phone agent from the same code. Commit the ids.
2. Deploy `functions:byteWebSession,functions:byteWebTools`, then hosting,
   built without `VITE_BYTE_PREVIEW_AGENT`. Do both close together: the old page
   has no code for the new agent's page tools.
3. Make one real call on bitesites.org.
4. Delete the `BiteSites Web - Byte voice (preview)` agent and the channel.

To undo: check out the previous commit, run step 1 again and redeploy hosting.
