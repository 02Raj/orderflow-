# Outreach: founder-led cold email from the admin portal

The **Outreach** tab in the platform admin portal (`/admin` → Outreach) is the tool behind the acquisition plan in [STRATEGY.md](STRATEGY.md): find independent restaurants, write each one a short personal email, send it by hand, follow up twice, and track every reply against the 90-day bet.

It does three jobs and deliberately leaves the fourth to you:

| Step | Who does it | How |
| --- | --- | --- |
| Find venues | The tool, then you | **Google Maps search via Apify** returns venues with phone, website, rating, reviews, Instagram and info@-style email. Rapid Router web search is a second, citation-based option. You check each venue before contacting it |
| Write the email | The tool, then you | An LLM drafts it from real venue facts only; you read and edit every draft |
| **Send** | **You** | **Send this email** sends it from the portal through Resend (when `OUTREACH_RESEND_API_KEY` is set), after a confirm. Without it, "Open in Gmail" prefills a compose window and you press Send there. |
| WhatsApp and Instagram | You | Each lead with an international phone number gets a **WhatsApp** button that opens a chat with a short intro typed in. Leads with an Instagram profile show **@handle** (open it to follow), **DM**, and **Copy DM text** (Instagram cannot prefill DMs). You send every message yourself. |
| Track | The tool | Follow-ups come due, replies stop the sequence, opt-outs are blocked forever |

## Sending through Resend: the risk you accepted

The founder chose on 2026-12-19 to send outreach from the portal through Resend. Know what that means:

- **Resend's [Acceptable Use Policy](https://resend.com/legal/acceptable-use) forbids it.** It prohibits "unsolicited messages of any kind, including cold outreach, purchased lists, or scraped contact data" and grants no exceptions. Resend may shut an account down without warning, and also does so when complaints pass 0.08% or bounces pass 4%.
- **Protect the product's own mail.** Password resets and daily summaries use `RESEND_API_KEY`. Outreach uses separate variables, `OUTREACH_RESEND_API_KEY` and `OUTREACH_FROM_EMAIL`. **Use a second Resend account and a separate domain or subdomain** (for example `mail.ordernflow-hq.com` or `hi.ordernflow.com`). Then a ban stops only outreach, not password resets for paying venues. Putting the main key in `OUTREACH_RESEND_API_KEY` works, but risks both.
- **What the portal does to keep complaints low:** it caps the daily count, refuses opted-out addresses, puts your name and postal address in every email, adds a visible **Unsubscribe** link plus one-click `List-Unsubscribe` headers, and sends replies to your Gmail (`OUTREACH_REPLY_TO`, or the Gmail account in Sender settings). An unsubscribe opts the address out forever.
- **What you still have to do:** send only to venue inboxes (info@, hello@), keep to 20–30 a day, write each email for that venue, and stop the moment bounces or complaints rise. The safer switch later is a Google Workspace mailbox or a cold-email platform that permits outreach.

WhatsApp and Instagram messages are always sent by you from your own phone or account. Send them one at a time, to venues you have checked. Mass identical messages get numbers and accounts restricted.

## Setup

### 1. Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Required | Purpose |
| --- | --- | --- |
| `RAPIDROUTER_API_KEY` | For lead search and drafts | Your Rapid Router API key. Live web search requires a paid model. |
| `RAPIDROUTER_MODEL` | No | Defaults to `openai/gpt-4o-mini`. Set a different [Rapid Router model](https://rapidrouter.ai/models) if needed. |
| `RAPIDROUTER_LEAD_MODEL` | No | Overrides the model for lead search only. Defaults to `RAPIDROUTER_MODEL`. The model must support the web plugin and must not be a `:free` model. |
| `RAPIDROUTER_BASE_URL` | No | Defaults to `https://rapidrouter.ai/api/v1`. |
| `APIFY_API_TOKEN` | For Google Maps lead search | Apify API token (Apify Console → Settings → API & Integrations). Keep it secret; rotate it if it is ever pasted somewhere public. |
| `APIFY_BASE_URL` | No | Tests only: points the Apify client at the e2e mock. Leave unset in production. |
| `OUTREACH_RESEND_API_KEY` | For **Send this email** | Resend API key used only for outreach. Use a second Resend account (see above). Without it the portal shows Open in Gmail instead. |
| `OUTREACH_FROM_EMAIL` | For **Send this email** | Sender address on a domain verified in that Resend account, e.g. `divyansh@hi.ordernflow.com`. Your name from Sender settings is the display name. |
| `OUTREACH_REPLY_TO` | No | Where replies go. Defaults to the Gmail account in Sender settings. |
| `OUTREACH_UNSUBSCRIBE_SECRET` | No | Signs unsubscribe links. Defaults to `PLATFORM_ADMIN_SESSION_SECRET`. Changing it breaks links in emails already sent. |
| `APP_PUBLIC_URL` | Yes | Must be `https://www.ordernflow.com` in production: unsubscribe links point there. |

#### Google Maps lead search (Apify)

The **Find venues on Google Maps** card runs the Apify Actor [`earlytern/google-maps-leads-scraper`](https://apify.com/earlytern/google-maps-leads-scraper):

- **Input:** what (e.g. `cafe`), where (`Al Barsha, Dubai, United Arab Emirates`), number of places (1–50), lowest rating, and whether to read venue websites for emails and social links. Closed places are skipped.
- **Cost:** pay per event. On the Apify Free plan: US$0.003 per place, plus US$0.0015 per place whose website gave contacts (paid plans are cheaper). Each run is started with `maxTotalChargeUsd` set to the worst case, shown before you press Search; 50 places with website reading is at most US$0.23. Apify's Free plan includes US$5 of monthly usage and stops each run at 50 places.
- **How it runs:** the server starts the run and returns at once; the page checks every 5 seconds and imports the results when the run succeeds (usually under a minute for 20 places). A refresh keeps checking the same run.
- **What is imported:** name, category, address, city, country, phone, website, rating, review count, Google Maps link, the best role email (info@, hello@; personal work emails are dropped), and Instagram/Facebook links in Notes. Places dedupe by Google place ID, and emails against existing leads, OrderNFlow users and the opt-out list.
- **Compliance:** Google's terms restrict automated collection of Maps content, and UK PECR/GDPR still apply to who you email (see `docs/growth/customer-acquisition-playbook.md`). Keep searches narrow and never publish or sell the data.

The writer uses a compact product brief, removes the app's signature from follow-up history, limits unusually long edited email excerpts, and caps output tokens by email step (220, 180, then 160). Drafts still need review before sending.

The admin portal also needs `PLATFORM_ADMIN_EMAIL`, `PLATFORM_ADMIN_PASSWORD` and `PLATFORM_ADMIN_SESSION_SECRET` (see the README). Redeploy after adding variables. Until the key and sender identity are set, the Outreach tab shows a yellow "Setup needed" banner.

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
   - Click **Preview** to see it as the owner will, then **Send this email**. Without Resend set up: click **1. Open in Gmail**, send it, then **2. I sent it**. Only a send or "I sent it" counts toward the cap and schedules the follow-up.
   - For venues with a phone or Instagram, use **WhatsApp** or **DM** as well, or instead, and note it in the lead's notes.
3. **Update the status** when anyone replies, whether by email, phone or in person. A reply of any kind stops the follow-ups:
   - `Replied`, then `Interested` → `Demo booked` → `On trial` → `Paying`
   - `Not interested` for a polite no
   - **`Opted out`** for "stop" or "no", or any sign they don't want email. This blocks the address permanently, even if the lead is deleted and found again by a later search.
4. **No email: call or visit** tab: venues without a public email. In-person visits to these usually beat email for local restaurants. Log what happened in Notes.
5. Run one or two **new searches** when the queue runs low. Narrow searches give better leads, e.g. `independent cafes in Bandra, Mumbai`, region `in`. Rapid Router's web plugin returns up to 10 cited results per search. Review each source, find a public business email yourself, and add it to the lead card. Searches use model tokens and may incur a web search fee.

## What the tool enforces

- **Deduplication.** The same cited source and venue name, or the same email, are never imported twice. Emails belonging to existing OrderNFlow users are skipped.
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
| Add RAPIDROUTER_API_KEY… | Set the key in Vercel and redeploy. |
| Rapid Router returned no web citations | Narrow the search and retry. Only cited venues are imported. |
| Rapid Router web search failed | Retry later. The tool does not import ungrounded model results. |
| The Rapid Router request failed (404/400) | `RAPIDROUTER_MODEL` may be misspelled. Copy the id exactly from Rapid Router. |
| The LLM account is out of credit | Top up Rapid Router or select a free model. |
| Daily cap reached | Stop for today. Raise the cap only after the domain is warmed up. |
| Add your name and postal address… | Fill in Sender settings. |

## For developers

| Piece | Location |
| --- | --- |
| UI | [src/app/admin/outreach.tsx](../src/app/admin/outreach.tsx), mounted from [portal.tsx](../src/app/admin/portal.tsx) |
| Shared pure helpers (statuses, fit score, footer, Gmail link) | [src/lib/outreach.ts](../src/lib/outreach.ts) |
| Lead search (Rapid Router web plugin) | [src/server/outreach/lead-source.ts](../src/server/outreach/lead-source.ts) |
| Draft writer (OpenAI-compatible) | [src/server/outreach/writer.ts](../src/server/outreach/writer.ts) |
| Pipeline rules and DB access | [src/server/outreach/outreach.service.ts](../src/server/outreach/outreach.service.ts) |
| HTTP routes (all behind the admin session) | [src/server/outreach/routes.ts](../src/server/outreach/routes.ts), dispatched from [admin.ts](../src/server/admin.ts) |
| Tables `outreach_leads`, `outreach_messages`, `outreach_suppressions`, `outreach_settings` | end of [schema.sql](../src/server/database/schema.sql) |
| Tests | Unit: [test/outreach.test.ts](../test/outreach.test.ts). Browser e2e: [e2e/admin-outreach.spec.ts](../e2e/admin-outreach.spec.ts), run against a fake Rapid Router response in [e2e/mock-providers.mjs](../e2e/mock-providers.mjs), so it costs no API credits |

API (prefix `/api/admin/outreach`, platform-admin cookie required):

| Method | Path | Does |
| --- | --- | --- |
| GET | `/overview` | Settings, stats, pipeline counts, config status |
| GET | `/leads?view=&q=&page=` | Views: `queue`, `followups`, `drafts`, `walkin`, `all`, or any status |
| POST | `/search` `{query, region?, limit?}` | Searches Rapid Router web results and imports cited leads (maximum 10) |
| PUT | `/settings` | Saves sender settings |
| PATCH / DELETE | `/leads/:id` | Updates status, notes or email / deletes the lead |
| POST | `/leads/:id/draft` | Writes, or rewrites, the next email in the sequence |
| PATCH / DELETE | `/messages/:id` | Edits / discards a draft |
| POST | `/messages/:id/sent` | Logs a send: enforces the cap, opt-outs and identity, and schedules the follow-up |
| POST | `/messages/:id/send` | Sends the draft through Resend after the same checks, then logs it. Idempotent per message |

Public: `GET /api/public/unsubscribe?e=&t=` shows an Unsubscribe button (link scanners open URLs, so GET changes nothing); `POST` to the same URL, from the button or a mail app's one-click unsubscribe, opts the address out. Sender: [src/server/outreach/resend-sender.ts](../src/server/outreach/resend-sender.ts).

Sources for the policy and deliverability points above: [Resend AUP](https://resend.com/legal/acceptable-use), [ICO business-to-business marketing](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/), [Gmail and Yahoo sender requirements (Red Sift)](https://redsift.com/guides/bulk-email-sender-requirements), [Rapid Router web search](https://rapidrouter.ai/docs/websearch).
