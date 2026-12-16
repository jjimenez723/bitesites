# The bitesites.org home page

Since 2026-12-16 the home page at `/` is a static page, not the React marketing page.

| Address | What is served |
|---|---|
| `/` | `home/index.html` (yellow "V1" design), assets in `home/assets/` |
| `/start` and every other route | the React app, now deployed as `app.html`. `/start` shows the previous home page: lead form, pricing, consultation, Byte and Bit |

Old links such as `/#start` or `/#pricing` are forwarded to `/start#...` by a script at the top of `home/index.html`.

**Deploying.** `npm run build`, then a normal hosting deploy. `firebase.json` runs `scripts/place-home.mjs`
before uploading (after the marketing build check). The script moves the built app to `dist/app.html` and puts the home page in front of it.
A deploy from a branch without this file, `home/`, the script and the `firebase.json` change
puts the previous home page back.

The 2026-12-16 release was published by layering these files onto the release then live
(Hosting API), so no other changes in the working tree were deployed with it.
Live version: `74cac0798fef6023`. Rollback to the old home page: re-release `a9ed7d874bfd0fb8` from the
Firebase console's release history.

**Videos.** Cloudflare in front of bitesites.org answers range requests with the whole file, and Safari needs
ranges to play video, so on bitesites.org the home page loads its clips from `bitesites-org.web.app`.

**Deploy from an up-to-date `main`.** On 2026-12-16 some local copies were far behind GitHub; a hosting
deploy from one of those would drop pages and `/events` files that are live.

**Before relying on this long term:** the cloud image in the hero (`home/assets/hero-clouds.webp`)
came from a Pinterest pin and is not licensed for commercial use. Replace it with a licensed or original image.
