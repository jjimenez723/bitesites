# AI visibility + conversion work (audit of 2026-12-09)

Source: the AI + SEO audit at archive-ai-audits.web.app (client `bitesites`, run
`2026-12-09`). BiteSites was named in 0 of 54 unbranded AI answers; SEO 64/100.
Branch `feat/ai-visibility-nj-pages`. **Not committed. Not on the live site.** Preview channel
`seo-audit-1209` on project `bitesites-org` (noindex, expires 2026-12-23):
https://bitesites-org--seo-audit-1209-f65by2mq.web.app

The audit was rerun later the same day with Google answering: 1 of 97 unbranded answers
named BiteSites (Google AI Overviews, citing `/services/revenue-tracking`), SEO 63/100.

## Built and verified locally

| Change | Where | Checked by |
|---|---|---|
| 9 pages, one buyer question each: seven `/new-jersey/*` (incl. `lead-revenue-tracking`, the NJ version of the one page AI already cites), `/new-york-new-jersey`, `/services/generative-engine-optimization`. Answer in the first sentence, FAQ block, `Service` + `FAQPage` schema, audit CTA that preselects the service. | `src/content/local.js`, `src/pages/LocalPage.jsx` | `npm run build` (postbuild check), Playwright at iPhone size |
| Pages are in the sitemap, `llms.txt`, `/services`, and the matching service page. | `public/sitemap.xml`, `scripts/prerender-seo.mjs` | postbuild check |
| Entity: `Organization` + `ProfessionalService`, `areaServed` NJ / NY / US, email, and a line saying BiteSites is not bitesites.com or bite-sites.com (schema, FAQ, `llms.txt`, NY+NJ page). | `src/content/business.js`, `src/content/seo.js`, `src/content/faq.js` | postbuild check |
| "New Jersey" in the title of the home page, `/services` and the six service pages, after the brand so they do not compete with the `/new-jersey/` pages. | `src/content/seo.js` | postbuild check |
| `/book`, `/terms`, `/privacy` have an H1 without JavaScript. | `scripts/prerender-seo.mjs` | postbuild check |
| Portfolio posters **and clips** (rail `<source>`, stage `src`) exist only once the section is half a screen away or a project is opened; autoplay is unchanged. The postbuild check fails if the pre-rendered homepage carries a `<video>` poster or src. Preview channel, mobile Lighthouse: 86, LCP 4.0 s (live: 70, 10.1 s, same day). Portfolio posters load when the section is half a screen away, not at page load. Mobile Lighthouse on the local build: 73 to 88, LCP 8.2 s to 3.8 s, page weight 2.85 MB to 1.3 MB. | `src/main.jsx` | Lighthouse 13.7 x3, Playwright (0 posters at load, all 9 after scroll) |

## Not done

- **LCP is 3.8 s, not the 2.5 s target.** What is left is JavaScript on the
  startup path: the Firebase chunk (209 kB gzip) and reCAPTCHA Enterprise
  (367 kB). Moving them off it touches auth and App Check and was left alone.
- **Local numbers are not live numbers.** The audit measured 67 and 11.8 s on
  the live site; local runs start from 73 and 8.2 s. Re-measure after deploy.
- **No case-study pages yet.** Stone Bellisimo approved one (2026-12-09); numbers come from its dashboard (Firebase `stone-bellisimo-dashboard`). Other clients still need approval.
- **Prices stay behind sign-in** by the owner's choice (2026-12-09).
- **`/agents.md` is not a real file.** The audit lists it as live; the SPA
  fallback returns the home page with a 200 for any path.
- `test-marketing-interactions` ("Sticky CTA waits until the visitor scrolls")
  and `test-marketing-browser` ("Connection lost" alert) fail against a served
  `dist`. They fail the same way on a build of `origin/main`, so they were not
  run to a pass here. `test-marketing-built` passes.

## Waiting on the owner (fill in `src/content/business.js`)

Filled from the verified Google Business Profile, owner to confirm before go-live:
`legalName` BiteSites LLC, `locality` Wood-Ridge. Phone is still empty (none on the profile).


Legal name, public phone, the New Jersey town to name, social profile URLs
(`src/content/social.js`), whether to show starting prices, and which clients
approve a case study and a review. Empty values are left out of the schema.

All page copy in `src/content/local.js` restates claims already on the site.
Read it before it ships; it speaks for the business.
