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

## The demo: "Who do you want to call?"

On `/agents` and the home page. The visitor picks a business (or types their
own), Byte plays its receptionist, and they play its customer. "Byte plays / You
play" stays on screen for the whole call. When it ends they see the note the
owner would have got, and Byte comes back as herself, knowing how it went. Bit
does the same in the chat card. "Ask Byte about BiteSites instead" skips it.

- The role-play agents (`functions/front-desk.js`) are separate from Byte and
  Bit. Their only tools write a note on the visitor's screen and hang up, so a
  pretend booking has no route to the calendar, a lead or an email.
- A role-play is cut off at 2 minutes 15. A call where nobody speaks just closes.
- What each desk knows is in `DESKS`; what the page says is in
  `src/site/demo/scenes.js`. Keep the two in step.
- A role-play and the talk after it are two calls, so the per-visitor limits in
  `byte-web-session.js` are now 10 an hour and 24 a day (were 5 and 12).

## How it fits together

| Piece | File |
|---|---|
| Her prompt, page tools, greetings | `functions/byte-web-prompt.js` |
| Pages, client work and tour routes she may open | `functions/byte-site-map.js` |
| Voice, model and agent settings | `functions/web-agents.js` |
| Running tools during a call | `src/lib/byte-voice.js` |
| The page behind the call, finding and highlighting | `src/lib/byte-tour.js` |
| Keeping her delivery human and short | `src/lib/byte-delivery.js` |
| Role-play desks and their prompt | `functions/front-desk.js` |
| Role-play call and chat in the page | `src/lib/front-desk.js`, `src/components/ByteCall.jsx` |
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
npm run test:front-desk-browser          # the whole role-play, with a stand-in for ElevenLabs
node scripts/test-byte-tour-live.mjs PREVIEW_URL OUTPUT_DIR tour|chat|spanish|hard|barber|law|bakery [phone]
```

The second is a real call with the preview agent and spends voice minutes.
Saves and bookings are answered by the script, so nothing is written.

**A person using the preview link gets the real calendar and real emails.** The
preview has no server of its own; it uses the live `/api/byte-*` endpoints.

## Going live

Went live 2026-12-26, in this order, so no visitor met a half-updated site:

1. `node scripts/setup-web-agents.mjs --desk-only` (new agents, nothing live changes).
2. Deploy the functions that use the changed files, and build hosting without
   `VITE_BYTE_PREVIEW_AGENT`.
3. `node scripts/setup-web-agents.mjs`, then hosting straight after: the old page
   has no code for the new Byte's page tools. This also re-syncs Bit and the
   phone agent from the same code. Commit the ids.
4. `node scripts/publish-pricing-book.mjs --publish`.
5. Make one real call on bitesites.org.
6. Delete the `BiteSites Web - Byte voice (preview)` agent and the channel.

To undo: check out the previous commit, run step 3 again.

## Navigation and dates

- `npm run test:byte-navigation -- https://<host>` opens every page, tour stop, common question and client film with Byte's real page code, on a computer and a phone. It is free (no voice agent). Run it after changing page headings, because tour stops land on real headings.
- The page's own calendar cannot load on a preview link: App Check only accepts bitesites.org, so a preview shows only the times Byte offers. The live page is not affected.
- `functions/spoken-dates.js` reads dates said out loud ("January 6", "in February", "in two weeks"). A date past the booking horizon (`horizonDays`, set in the admin calendar) is reported as not open yet, with the last open day. This runs on the server, so it starts working when the functions are deployed, for the web, phone and outbound agents.
- The Byte and Bit demo runs in three places: the home page (`home/demo-entry.js`), `/agents` (`src/pages/Agents.jsx`) and `/services/ai-receptionists` (`AgentDemo` in `src/site/proof/Proof.jsx`). A change to `startDemo`'s options has to reach all three.
