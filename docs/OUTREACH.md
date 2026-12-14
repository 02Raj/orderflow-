# Outreach: founder-led cold email from the admin portal

The **Outreach** tab in the platform admin portal (`/admin` → Outreach) is the tool behind the acquisition plan in [STRATEGY.md](STRATEGY.md): find independent restaurants, write each one a short personal email, send it by hand, follow up twice, and track every reply against the 90-day bet.

It does three jobs and deliberately leaves the fourth to you:

| Step | Who does it | How |
| --- | --- | --- |
| Find venues | The tool | Google Maps search through RapidAPI, with each venue's website crawled for a public email |
| Write the email | The tool, then you | An LLM drafts it from real venue facts only; you read and edit every draft |
| **Send** | **You** | "Open in Gmail" prefills a compose window in your own mailbox. You press Send. |
| Track | The tool | Follow-ups come due, replies stop the sequence, opt-outs are blocked forever |

## Why it never sends email itself

This is on purpose. Don't "fix" it by wiring sending to Resend.

- **Resend forbids it.** Its [Acceptable Use Policy](https://resend.com/legal/acceptable-use) prohibits "unsolicited messages of any kind, including cold outreach, purchased lists, or scraped contact data". OrderNFlow's password-reset and daily-summary emails go through Resend. A cold campaign could get that account shut down and break password resets for paying venues.
- **Volume isn't the bottleneck.** The plan is 20–30 personal notes a day. At that volume, pressing Send yourself costs a few seconds per email. You also read every message before a restaurant owner sees it.
- **Manual sending keeps your reputation separate.** Mail goes out through Google's normal sending from an inbox you warm up and control. It never touches the product's transactional domain.

To automate later, use a provider that explicitly allows cold outreach (for example a Google Workspace mailbox over SMTP, or a dedicated cold-email platform), on a separate domain. Never use Resend for this.

## Setup

### 1. Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Required | Purpose |
| --- | --- | --- |
| `RAPIDAPI_KEY` | For lead search | Your RapidAPI key. Subscribe to **Local Business Data** (OpenWeb Ninja) on RapidAPI first. |
| `RAPIDAPI_LOCAL_BUSINESS_HOST` | No | Defaults to `local-business-data.p.rapidapi.com`. Change only if RapidAPI gives you a different host. |
| `RAPIDROUTER_API_KEY` | For drafts | Your Rapid Router API key. |
| `RAPIDROUTER_MODEL` | No | Defaults to `openai/gpt-4o-mini`. Set a different [Rapid Router model](https://rapidrouter.ai/models) if needed. |
| `RAPIDROUTER_BASE_URL` | No | Defaults to `https://rapidrouter.ai/api/v1`. |

The writer uses a compact product brief, removes the app's signature from follow-up history, limits unusually long edited email excerpts, and caps output tokens by email step (220, 180, then 160). Drafts still need review before sending.

The admin portal also needs `PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_PASSWORD` and `PLATFORM_ADMIN_SESSION_SECRET` (see the README). Redeploy after adding variables. Until all of the above are set, the Outreach tab shows a yellow "Setup needed" banner.

### 2. Sender settings (in the Outreach tab)

- **Your name** and **title** sign every email.
- **Postal address** is required. US CAN-SPAM requires a valid physical postal address in every commercial email. A PO box or registered office works. The tool refuses to log a send without one.
- **Gmail account** is the address to compose from, if you are signed in to several Google accounts.
- **Daily cap** defaults to 25. The tool refuses to log more sends than this per day.
- **Offer**: leave it blank to use `TRIAL_DAYS` from the environment, which is currently 45. STRATEGY.md argues for a 14-day trial, because a 45-day trial delays the payment signal past half of the 90-day window. Decide on one, then set `TRIAL_DAYS` or this field to match.
- **Extra context**: true facts the writer may use, such as a first customer's quote or a local angle. The writer repeats what you put here, so it must be accurate.

### 3. Mailbox and domain (do this before the first send)

The advice below is the consensus of current cold-email guides. It is not a guarantee of inbox placement.

1. **Use a separate sending domain**, such as `getordernflow.com` or `tryordernflow.com`. Redirect it to the main site, and keep `ordernflow.com` clean for product mail. Ideally buy it a few weeks before you start.
2. **Create a real Google Workspace mailbox on it** with your name, e.g. `divyansh@getordernflow.com`. Add a profile photo and a signature.
3. **Set up SPF, DKIM and DMARC** for that domain (Google Admin walks you through it). Gmail and Yahoo require authentication from all senders. They reject or spam-folder unauthenticated mail.
4. **Warm up for 2–4 weeks.** Send real emails to people you know, reply to threads, and start cold sends at 5–10 a day. Then ramp up to the cap.
5. **Watch the numbers.** Keep bounces under 2–3%, and spam complaints well under 0.3% (aim for under 0.1%). If replies dry up or bounces climb, cut volume before anything else.

## Daily routine (about 45 minutes)

1. **Follow-ups due** tab: write and send these first. They come due 3 days after email 1 and 4 days after email 2. After email 3, the sequence stops.
2. **Ready to email** tab: leads are sorted by fit score. For each one:
   - Click **Write first email**.
   - **Read it as the owner would.** Fix anything untrue, and add the owner's first name if you know it (put it in Notes so follow-ups use it too).
   - Click **1. Open in Gmail**, send it, then click **2. I sent it**. Only "I sent it" counts toward the cap and schedules the follow-up.
3. **Update the status** when anyone replies, whether by email, phone or in person. A reply of any kind stops the follow-ups:
   - `Replied`, then `Interested` → `Demo booked` → `On trial` → `Paying`
   - `Not interested` for a polite no
   - **`Opted out`** for "stop" or "no", or any sign they don't want email. This blocks the address permanently, even if the lead is deleted and found again by a later search.
4. **No email: call or visit** tab: venues without a public email. In-person visits to these usually beat email for local restaurants. Log what happened in Notes.
5. Run one or two **new searches** when the queue runs low. Narrow searches give better leads, e.g. `independent cafes in Bandra, Mumbai`, region `in`. Each search spends RapidAPI credits: one per venue, plus one per venue for email extraction.

## What the tool enforces

- **Deduplication.** The same Google place and the same email are never imported twice. Emails belonging to existing OrderNFlow users are skipped.
- **Opt-outs are permanent.** Every address on an opted-out lead goes on a suppression list that survives deleting the lead.
- **Three touches maximum**, with a follow-up gap of 3 days and then 4 days.
- **Daily cap** on logged sends.
- **Sender identity.** Every email gets your name, title, postal address and the line *Not relevant? Reply "no" and I won't email again.*
- **No invented facts.** The writer only receives the venue's name, type, city, country, Google rating, review count, whether it has a website, and your notes. It is told never to invent details. Read every draft anyway.
- **Writing rules.** Plain text, under about 80 words, no links, no hype words, no fake "Re:" subjects, and one easy question at the end.

## Legal checklist

This is a practical summary, not legal advice. The rules depend on where the restaurant is.

- **US (CAN-SPAM):** identify yourself, include a postal address, use no misleading subjects, give a working opt-out, and honour opt-outs promptly. The tool covers the first four. You cover the last by marking leads `Opted out`.
- **UK (PECR + UK GDPR):** the ICO treats limited companies as *corporate subscribers*. You may email them without prior consent if you identify yourself and give an opt-out. **Sole traders and some partnerships count as individuals** and normally need consent. Generic inboxes (`info@`, `hello@`) are the lower-risk choice, which is why the tool prefers them. Under UK GDPR you need a legitimate-interests basis. Keep only business contact details, and delete a lead if someone asks.
- **EU:** rules vary by country, and some (e.g. Germany) are much stricter on B2B cold email. Check before targeting the EU.
- **UAE, India and other markets:** check local rules before starting. When in doubt, use the walk-in and phone list instead.

## Measuring the bet

The dark **90-day bet** panel tracks the continue, pivot and stop test from STRATEGY.md:

- **Continue** at ≥3 venues using it in live service and ≥1 paid conversion.
- **Stop** if 100 emails and 10 demos produce zero weekly-active trials.

"Reply rate" counts leads in `Replied` or later stages. It depends on you updating statuses, so update them the same day.

## Troubleshooting

| Message | Fix |
| --- | --- |
| Add RAPIDAPI_KEY… | Set the variable in Vercel and redeploy. |
| RapidAPI refused the key | Check the key, and that you are subscribed to Local Business Data. |
| RapidAPI quota or rate limit reached | Wait, or upgrade the RapidAPI plan. |
| The lead search timed out | Use a smaller limit. Email extraction crawls every website. |
| Add RAPIDROUTER_API_KEY… | Set the key and redeploy. |
| The Rapid Router request failed (404/400) | `RAPIDROUTER_MODEL` may be misspelled. Copy the id exactly from Rapid Router. |
| The LLM account is out of credit | Top up Rapid Router or select a free model. |
| Daily cap reached | Stop for today. Raise the cap only after the domain is warmed up. |
| Add your name and postal address… | Fill in Sender settings. |

## For developers

| Piece | Location |
| --- | --- |
| UI | [src/app/admin/outreach.tsx](../src/app/admin/outreach.tsx), mounted from [portal.tsx](../src/app/admin/portal.tsx) |
| Shared pure helpers (statuses, fit score, footer, Gmail link) | [src/lib/outreach.ts](../src/lib/outreach.ts) |
| Lead search (RapidAPI) | [src/server/outreach/lead-source.ts](../src/server/outreach/lead-source.ts) |
| Draft writer (OpenAI-compatible) | [src/server/outreach/writer.ts](../src/server/outreach/writer.ts) |
| Pipeline rules and DB access | [src/server/outreach/outreach.service.ts](../src/server/outreach/outreach.service.ts) |
| HTTP routes (all behind the admin session) | [src/server/outreach/routes.ts](../src/server/outreach/routes.ts), dispatched from [admin.ts](../src/server/admin.ts) |
| Tables `outreach_leads`, `outreach_messages`, `outreach_suppressions`, `outreach_settings` | end of [schema.sql](../src/server/database/schema.sql) |
| Tests | Unit: [test/outreach.test.ts](../test/outreach.test.ts). Browser e2e: [e2e/admin-outreach.spec.ts](../e2e/admin-outreach.spec.ts), run against the fake RapidAPI + LLM in [e2e/mock-providers.mjs](../e2e/mock-providers.mjs), so it costs no API credits |

API (prefix `/api/admin/outreach`, platform-admin cookie required):

| Method | Path | Does |
| --- | --- | --- |
| GET | `/overview` | Settings, stats, pipeline counts, config status |
| GET | `/leads?view=&q=&page=` | Views: `queue`, `followups`, `drafts`, `walkin`, `all`, or any status |
| POST | `/search` `{query, region?, limit?}` | Searches RapidAPI and imports new leads |
| PUT | `/settings` | Saves sender settings |
| PATCH / DELETE | `/leads/:id` | Updates status, notes or email / deletes the lead |
| POST | `/leads/:id/draft` | Writes, or rewrites, the next email in the sequence |
| PATCH / DELETE | `/messages/:id` | Edits / discards a draft |
| POST | `/messages/:id/sent` | Logs a send: enforces the cap, opt-outs and identity, and schedules the follow-up |

Sources for the policy and deliverability points above: [Resend AUP](https://resend.com/legal/acceptable-use), [ICO business-to-business marketing](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/), [Gmail and Yahoo sender requirements (Red Sift)](https://redsift.com/guides/bulk-email-sender-requirements), [OpenWeb Ninja Local Business Data](https://www.openwebninja.com/api/local-business-data), [Rapid Router API reference](https://rapidrouter.ai/docs/reference).
