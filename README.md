# BiteSites

Marketing site for BiteSites — React + Vite, built as a static bundle.

```bash
npm install
npm run dev        # http://localhost:5173
```

## Working on this repo

See **[CLAUDE.md](CLAUDE.md)** for the two conventions this repository depends on:
claim a piece of the plan before you start it, and update the documentation in the
same commit as the change. Both exist because several agents work here across
sessions that cannot see each other.

## Backend

Form submissions and authentication run on Firebase (project `bitesites-org`). Both the
intake form and the Bit chat write directly to Firestore from the browser; there is no
API server to run. Access is enforced by `firestore.rules` and gated by App Check, and
a Cloud Function syncs each new lead into GoHighLevel. Current service pricing is served
only to authenticated accounts, and Resend handles branded account, lead, feedback,
preference-managed broadcast, admin operational and client invoice email. Monthly client
invoicing (drafts on the 1st, PDF, email, payment status) lives in **Admin → Billing**;
see [BILLING_INVOICING.md](BILLING_INVOICING.md).

See **[FIREBASE_SETUP.md](FIREBASE_SETUP.md)** for the data model, the security model,
and the remaining setup steps.

See **[CLOUDFLARE_REDIRECTS.md](CLOUDFLARE_REDIRECTS.md)** for the canonical-domain
redirect configuration, verification, and rollback steps.

```bash
npm run test:rules                 # security-rule test suite (156 assertions)
npm run test:email                 # HTML template rendering and escaping
npm run test:lifecycle             # CRM/calendar stage + economics webhook
npm run test:analytics             # durable, session-deduplicated funnel totals
npm run role -- you@example.com admin   # grant portal access
npm run deploy                     # build + deploy site and Firestore rules
npm run deploy:functions           # deploy all Firebase Functions
npm run ship                       # commit/push, then deploy Functions, Hosting, and optional Firestore config
```

## Public website releases

The public redesign and SEO pages are tracked with the application. Build with
`npm run build`, which also renders the homepage, six service pages, pricing,
FAQ and route metadata into HTML. Firebase Hosting runs `check:marketing`'s
validation before publishing, rejecting bundles that omit this content.

Use `npm run deploy:hosting` for public website changes. Start from current
`origin/main` so a website release also retains the latest admin frontend.
Commit and push the source used for a release; deploying uncommitted work from
an older checkout caused the October 27 regression documented in
[MARKETING_RESTORATION_20261029.md](MARKETING_RESTORATION_20261029.md).

## Brand consistency

Every user-facing screen and state—including sign-in, access-denied, empty,
error, and loading states—must include the BiteSites logo and use the established
brand styles. Do not expose implementation or administrator instructions to end
users; present clear, branded guidance instead.

## Legal

`/terms` and `/privacy` are generated from [`src/pages/legal-details.js`](src/pages/legal-details.js).
Update the entity name, address and contact emails there before publishing.

## HCLACC event calendar

The HCLACC 2026–2027 calendar is stored at `public/events/hclacc_2026_2027_schedule.ics`. Firebase Hosting serves the same calendar at `/events`, `/events/hclacc.ics`, and the canonical `.ics` path. The `/events` route uses inline calendar content for mobile calendar handling; the `.ics` paths send it as an attachment named `hclacc_2026_2027_schedule.ics`.
