# BiteSites main line: the team first, then Byte

> **Live in production since 2026-12-09** (functions `byteMainLine`, `bytePhoneTools`, `byteMainLineTranscripts`). The missed-call text stays off until A2P 10DLC approval.

## What a caller gets

| When | What happens |
| --- | --- |
| 9am–9pm New York, every day | The caller hears ringing while every number in `BYTE_MAIN_LINE_FORWARD` is called at once for 20 seconds, from (201) 809-3049. Whoever answers hears "BiteSites line. Call from 9 7 3, … Press 1 to take it." The first to press 1 is connected; the other phones stop ringing. |
| Nobody presses 1 (missed, declined, carrier voicemail, slow) | Byte answers once every phone has finished, or after 42 seconds at most (watchdog). |
| Caller hangs up while phones ring | The phones stop ringing. |
| 9pm–9am | Byte answers straight away. |
| ElevenLabs unreachable | A voicemail box (120 s). The recording link lands on `phoneLineCalls/{id}.voicemail`. |
| Any call nobody picked up | One text back to the caller, at most once a day per number, never to a suppressed number. **Off until A2P 10DLC is approved** (`MISSED_CALL_SMS=disabled`). |

The press-1 screen is the point: a carrier voicemail cannot press 1, so it can never swallow a call Byte should take. Each phone is its own outbound call and the caller waits in a conference, rather than one `<Dial>` with several numbers: with simultaneous `<Dial>`, the first pickup — usually a voicemail — cancels the other phones.

## Keeping robocalls out

Every new caller hears "Thanks for calling BiteSites. To connect, press 4." (`functions/phone-line-gate.js`). The key is 2 to 9 and changes per call; they get two tries. Until it is pressed no phone rings, Byte does not start, and no lead is filed.

| Caller | What happens |
| --- | --- |
| Pressed through in the last 180 days | Straight in, unless the carrier reports the number as faked (`StirVerstat` contains "Failed"). |
| More than 3 calls in an hour (10 for known callers) | Busy tone. Twilio does not bill it. |
| Hidden number | Always asked. |
| Byte hears a recording or a cold sales call | She calls `report_unwanted_call`, then hangs up with ElevenLabs' `end_call`. The number-only lead is deleted; the call stays in `phoneLineCalls` with `unwanted`. Refused if the caller left details, booked or asked for a call back. |
| Reported twice | Blocked for 90 days, busy tone. |

- Unblock a number: `phoneLineCallers/{hash}` holds `phone`; set `blockedUntilMs` to 0 and `strikes` to 0.
- `phoneLineCalls/{id}.gate` says why a call was asked, let in or refused; `status` is `screened_out` or `refused` for calls that never got through.
- Turn it off: `PHONE_GATE=disabled` in `functions/.env.bitesites-org`, then redeploy `byteMainLine`.
- Going live needs both halves, in this order: deploy `byteMainLine` and `bytePhoneTools`, then run `setup-web-agents.mjs --phone-only` so Byte gets the new tool and can hang up.

## Where it lands

- `phoneLineCalls/{line_<CallSid>}` — every call: route, dial status, text-back result, final status, Byte transcript and summary.
- `phoneVoiceSessions/{line_<CallSid>}` — the live session Byte's tools act on (15-minute TTL, 40 tool calls).
- `leads/{id}` — every call that reached Byte or voicemail, `source: byte_voice`, `emailLifecycle.channel: byte_inbound`, phone prefilled. Byte's tools merge name, email, booking and call-back requests into it. The transcript sweep adds `voice.summary`, `voice.transcript`, and copies the summary into `projectDetails` when that is empty.
- `phoneLineCallers/{hash}` — one per caller number: when they last pressed through, recent calls, strikes, block.
- `suppressedNumbers` — callers who ask Byte not to be contacted (`mark_do_not_call`).
- `phoneLineTexts/{hash}` — the once-a-day text-back guard.

## Pieces

| Piece | What it is |
| --- | --- |
| `byteMainLine` (HTTPS) | Twilio voice webhook and status callback. Steps: `incoming` (start ringing the team, hold the caller), `wait` (ringback + watchdog), `screen` / `screen_result` (press 1; first wins, other legs hung up), `leg_status` (all legs done → Byte), `to_byte`, `voicemail_done`, `status`. Every request is Twilio-signature checked except `ringback_audio`, the static tone. |
| `bytePhoneTools` (HTTPS) | Byte's webhook tools. Header `x-byte-phone-secret` must equal the `BYTE_PHONE_TOOLS_SECRET` secret; the call's session id arrives as the `bs_session` dynamic variable set at register-call time. |
| `byteMainLineTranscripts` (every 10 min) | Finds each finished Byte call's ElevenLabs conversation by its session id and files the transcript. Gives up after a day. |
| ElevenLabs agent "BiteSites Phone - Byte voice" | Byte's persona (`buildBytePhoneRuntime`), phone context, 10-minute cap. No audio is kept; ElevenLabs keeps the transcript 2 days so the sweep can copy it. ID in `functions/web-agent-ids.js` as `bytePhone`. |

## Config

- `functions/.env.bitesites-org`: `BYTE_MAIN_LINE_FORWARD` (team cells, E.164, comma separated, up to 5) and `MISSED_CALL_SMS` (`enabled` / `disabled`). Empty forward number = Byte answers every call.
- Secret Manager: `BYTE_PHONE_TOOLS_SECRET` (new), plus the existing `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `ELEVENLABS_API_KEY`, `GOOGLE_CALENDAR_CREDENTIALS`.
- Twilio, main account, number +1 201 809 3049: Voice URL `https://us-central1-bitesites-org.cloudfunctions.net/byteMainLine` (POST); call status callback `…/byteMainLine?step=status` (POST).

## Setup / redeploy

```bash
# 1. Secret shared by Functions and ElevenLabs (first time or rotation)
openssl rand -hex 32 | gcloud secrets create BYTE_PHONE_TOOLS_SECRET --project bitesites-org --data-file=-
# 2. Functions (after npm run preflight:production)
npx firebase deploy --only functions:byteMainLine,functions:bytePhoneTools,functions:byteMainLineTranscripts --project bitesites-org
# 3. ElevenLabs phone agent + tools (writes functions/web-agent-ids.js), then redeploy step 2 so byteMainLine has the agent id
ELEVENLABS_API_KEY="$(gcloud secrets versions access latest --secret=ELEVENLABS_API_KEY --project bitesites-org)" \
BYTE_PHONE_TOOLS_SECRET="$(gcloud secrets versions access latest --secret=BYTE_PHONE_TOOLS_SECRET --project bitesites-org)" \
node scripts/setup-web-agents.mjs --phone-only
```

Turning the text-back on: set `MISSED_CALL_SMS=enabled` in `functions/.env.bitesites-org` and redeploy `byteMainLine`, only after the A2P 10DLC campaign that covers +1 201 809 3049 is approved.

## Tests

`npm run test:byte-phone` — ring hours across DST, team numbers, hold/join/wait TwiML, screen, voicemail, call ids, Twilio signatures, phone tool configs, transcripts.
`npm run test:phone-gate` — plays whole calls against the emulator: robocalls, customers, known and faked numbers, repeat callers, reports and blocks.

## Not built / known limits

- Text-back is built but off until A2P 10DLC approval.
- The Leads screen shows the call summary through `projectDetails`; there is no transcript viewer for `voice.transcript` yet.
- The team's phones show (201) 809-3049 as caller ID (Twilio only lets a forwarded leg show the caller's number through `<Dial>`); the prompt reads out the caller's number.
