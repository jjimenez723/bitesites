# The website

The public site was rebuilt in one design (cream, black, yellow; Bricolage Grotesque and
Newsreader) with a "bite back" theme: cards with a bite taken out of them. The old one-page
site and its `/start` address are retired.

## Where things are

| Part | Files |
|---|---|
| Home page `/` (static) | `home/index.html`, `home/assets/`, `home/analytics-entry.js` |
| Shared look for every other page | `src/site/site.css`, `src/site/bite.css`, `src/site/Layout.jsx`, `src/site/BiteBack.jsx` |
| Pages | `src/pages/` (`Audit.jsx` is the free audit form at `/audit`; `Agents.jsx` is Byte and Bit at `/agents`) |
| Byte and Bit demo (home page and `/agents`) | `src/site/demo/` (`scenes.js` is every word of the examples), `home/demo-entry.js`, `home/agents-live.jsx` |
| Case studies `/work/<client>` | `src/content/work.js`, `src/pages/CaseStudy.jsx`, `src/site/Film.jsx` |
| Next-step story (home page and `/services/lead-recovery`) | `src/site/story/`, `home/story-entry.js` |
| Service pages `/services/<slug>` | words in `src/content/revenue.js`, layout in `src/pages/ServicePage.jsx`, the thing each page shows in `src/site/proof/` |
| Client film picker | `src/content/projects.js` (the home page lists the same clients by hand) |
| After the audit form, Bit or Byte `/thank-you` | `src/pages/ThankYou.jsx`: shows the booking calendar (`Book.jsx`) |
| Social links | `src/content/social.js` and `social-icons.js`, and by hand in `home/index.html` (the build fails if they differ; write `<svg data-icon="key"></svg>` for the mark) |
| Routes and old-link redirects | `src/main.jsx`; unknown addresses are a 404 (`firebase.json`, `src/pages/NotFound.jsx`) |
| Admin console | unchanged; its old stylesheets are loaded by `src/admin/legacy-styles.js` |

`scripts/place-home.mjs` runs before a hosting deploy: it renames the built app shell to
`app.html` and copies the home page to `index.html`. Edit the bite cards in two places:
`src/site/BiteBack.jsx` and `home/index.html`.

**The bites.** Every `.bitten` card starts whole, loses its corner in one chomp when it scrolls into view, and drops crumbs that fade.
`src/site/bites.js` runs it on every page (`home/bites-entry.js` loads it on the home page). The CSS is in `bite.css`, copied in
`home/index.html`.

**The logo.** One vector drawing, in two places: `src/site/Logo.jsx` and the header of `home/index.html`. `src/site/logo-morph.js`
moves it on every page: large in the home hero, folding into the nav, closing to the two brackets as you scroll, then leaving the
nav to open across the footer, where the bracket and the footer's corner get bitten. Keep `#heroMark` directly above the first line
of hero text. In the hero the drawing sits in `.logo-fly`, which scrolls with the page, and moves into the nav once it is small: a logo
pinned to the screen lands on the text whenever the script runs late.

**The hero sky.** `home/sky-entry.js`, one WebGL canvas drawn from `sky-clouds.webp`. It opens at sunrise above the clouds, and scrolling
sinks the page through them to a small town on the ground; the sun stays put and the cloud layers pass it, so the light changes with height.
Colours for each height are in `STOPS`. The lit cloud edges are worked out from the image on load, so a new cloud image needs no extra file.
The room to scroll is `.js .hero` in `home/index.html` (120vh; less makes the trip faster). With reduced motion, or without WebGL, the hero
is one still screen. Red (`#D92B1F`) is only for the audit buttons and the line under "leads." on the home page; the rest is still yellow.

**The footer.** `.foot-scene` in `src/site/foot.css`. Pages with `close={false}` (audit form, legal, join, 404) keep the short plain footer.
`<script data-inline>` and `<style data-inline>` in `home/index.html` are filled in by `scripts/place-home.mjs`.

## Not up to date

`scripts/test-marketing-built.mjs`, `test-marketing-browser.mjs` and
`test-marketing-interactions.mjs` are manual browser tests that still describe the old site.
`npm run build` checks the new pages; CI does not run those three.

## Deploying and history

**Deploying.** `npm run build`, then a normal hosting deploy. `firebase.json` runs `scripts/place-home.mjs`
before uploading (after the marketing build check). The script moves the built app to `dist/app.html` and puts the home page in front of it.
A deploy from a branch without this file, `home/`, the script and the `firebase.json` change
puts the previous home page back.
The rebuilt pages were published on 2026-12-16 the same way (live version `c5afe5ebe4cf9c73`;
to undo only that release, re-release `74cac0798fef6023`). Build with `VITE_STRIPE_DASHBOARD_MODE=live`
for production, or the admin billing screens show Stripe test links.

The 2026-12-16 release was published by layering these files onto the release then live
(Hosting API), so no other changes in the working tree were deployed with it.
Live version: `74cac0798fef6023`. Rollback to the old home page: re-release `a9ed7d874bfd0fb8` from the
Firebase console's release history.

**Byte and Bit.** The demo plays recorded example calls and scripted example chats, labelled as examples with made-up customers.
To change a call, edit `scenes.js` and run `scripts/record-demo-calls.py` (ElevenLabs credits, Byte's live voice). The live agents
are the same components on every page; the home page fetches them only when someone reaches for them. Pressing "Talk to Byte live"
starts the call at once, and the business picked in the demo is passed to Byte as background.

**Films.** `home/assets/film-<client>.mp4` are 1280x800 copies of the 4K masters in
`/Volumes/Angel/20-clients/bitesites/motion-2026-12/out` (film engine, music and captures sit beside them). Dashboards in the films
use made-up data and say so.

**Proof on the service pages.** Every service page shows something before it explains: client films, the Byte and Bit demo, the
next-step story and a missed-call calculator, one estimate day by day, dashboards, or a sample plan. Example customers are made up
and say so. `home/assets/dash-*.webp` are the film captures of client dashboards, which hold sample data (555 numbers, example.com);
never replace them with a capture of real leads. "Six places a customer gets bitten" is on `/services` only.

**Merging `feat/byte-tour`.** The Byte and Bit demo now also runs on `/services/ai-receptionists` (`AgentDemo` in
`src/site/proof/Proof.jsx`), wired like `Agents.jsx`. A change to `startDemo`'s options has to reach both. The merge is already worked out
and built on the branch `integration/byte-plus-service-proof` (2026-12-26): merge that instead of resolving it again, then delete this note.

**Videos.** Cloudflare in front of bitesites.org answers range requests with the whole file, and Safari needs
ranges to play video, so on bitesites.org the home page loads its clips from `bitesites-org.web.app`.

**Deploy from an up-to-date `main`.** On 2026-12-16 some local copies were far behind GitHub; a hosting
deploy from one of those would drop pages and `/events` files that are live.

**The cloud image** (`home/assets/sky-clouds.webp`) is an original, made for BiteSites on 2026-12-23. It replaced one
taken from a Pinterest pin.

**Pages for New Jersey, New York and GEO** come from `src/content/local.js` (one buyer question per page) through
`src/pages/LocalPage.jsx`; `src/content/business.js` holds the facts used in structured data. See `AI_VISIBILITY_20261209.md`.

**Fonts.** Public pages load Bricolage Grotesque and Newsreader from `index.html`; the admin console loads Tomorrow itself
(`src/admin/legacy-styles.js`).
