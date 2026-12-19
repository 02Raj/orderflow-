# Customer acquisition playbook

Written 2026-12-19 for a solo founder with 60–90 minutes on weekdays and more at weekends. Budget: close to zero. Goal: 10 genuinely activated venues (see [growth-metrics.md](growth-metrics.md) for the definition). No result is guaranteed.

## Channel ranking

Scores 1–5 (5 = best). Speed of learning matters most in month 1: you need real conversations fast.

| Channel | Impact | Cost | Effort (5 = low) | Speed of learning | Verdict |
| --- | --- | --- | --- | --- | --- |
| **Personalised Instagram DM with a free QR menu demo** | 4 | 5 | 3 | 5 | **Top 3** |
| **Google Maps research + walk-in or WhatsApp follow-up (Dubai)** | 5 | 4 | 2 | 5 | **Top 3** (walk-ins only when physically in Dubai or with a local contact; otherwise phone or WhatsApp after first contact) |
| **GloriaFood migration + existing SEO pages** | 3 | 5 | 4 | 3 | **Top 3** (time-bound until 31 March 2027) |
| Personalised cold email (admin Outreach tool) | 3 | 5 | 4 | 4 | Run alongside; low reply rates expected |
| Restaurant owner communities (Facebook groups, Reddit) | 2 | 5 | 3 | 3 | Help-first, ongoing |
| Product directories (G2, Capterra, GetApp, Product Hunt, AlternativeTo) | 2 | 5 | 4 | 2 | One-time setup in week 2 |
| Restaurant consultants and F&B agencies | 4 | 5 | 2 | 2 | Start conversations in week 3; partnerships take time |
| LinkedIn outreach | 2 | 5 | 3 | 3 | Mainly small chains and consultants |
| Referrals | 5 | 4 | 4 | 1 | Only after the first happy venues |
| Paid ads | ? | 1 | 3 | 4 | Not in month 1. Needs your approval and a proven offer first |

Benchmarks for expectations (secondary): cold email reply rates across studies run from under 1% to about 5% (Belkins 2025 data: 0.45% average, 0.72% for companies of 0–10 staff; Hunter's 2025 data via a secondary summary: about 4.5%). Personal, local, value-first messages should do better than mass campaigns, but plan for low numbers.

## 1. Instagram DM with a personalised QR menu demo (primary)

Why: Dubai cafés live on Instagram; owners or managers read DMs; a demo made from their own menu is concrete and costs you about 15 minutes.

How:
1. Find 5 qualified venues a day (qualification checklist in [ideal-customer-profile.md](ideal-customer-profile.md)).
2. Follow them and genuinely engage with one post (no pitch).
3. Next day, send DM 1 (templates in [outreach-templates.md](outreach-templates.md)). Offer, don't attach: "Can I make you a free QR demo of your menu?"
4. If they say yes: build it in a **separate demo venue under your own account** using their public menu, then send them a QR code or link plus a 30 s screen recording. Never publish their menu or brand without permission. Delete the demo venue if they're not interested.
5. Follow up on day 3 and day 7, then stop.

Guardrails: Instagram limits accounts that send many similar messages. Keep it to about 10 new DMs a day, all personalised, from your real account. No automation tools.

## 2. Google Maps research, then a personal contact (primary in Dubai)

Why: owners decide in person and on WhatsApp. A visit at a quiet hour or a call beats any email.

How:
1. Pick one neighbourhood per week. Use the queries in [../OUTREACH_PLAYBOOK.md](../OUTREACH_PLAYBOOK.md), for example "independent cafe in Al Barsha".
2. Qualify from the listing: reviews, photos of paper tickets or menus, review complaints about waits or wrong orders.
3. Log each venue in [prospect-tracker.csv](prospect-tracker.csv) with its public phone, website and Instagram. Only public business contact details; no personal numbers from other sources.
4. Contact channel order: Instagram DM, then email from their website, then a call during their quiet hour (3–5 pm). If you or someone you trust is in Dubai, a visit is best: buy a coffee, ask for the owner, and offer to set up their menu for free.
5. WhatsApp only after they've given you their number or invited it. Unsolicited WhatsApp to business numbers risks being reported and banned.

Lead lists come from the admin Outreach tab's **Find venues on Google Maps** search (Apify Actor `earlytern/google-maps-leads-scraper`, added 2026-12-19 at the founder's request). It returns each place's phone, website, rating, reviews, Instagram link and info@-style email, at about US$0.003–0.0045 per place with a hard cost cap per run. Know the trade-offs: Google's Maps terms restrict automated collection of Maps content, so treat this as a risk you have accepted, keep volumes small and targeted (one neighbourhood at a time, up to 50 places per run), and never resell or publish the data. Personal work emails are dropped on import; only venue role addresses (info@, hello@) are kept. Always read the venue's own page before contacting it.

## 3. GloriaFood migration and SEO (primary, time-bound)

Why: per Oracle, GloriaFood stops accepting signups and reaches full end of service on 31 March 2027 (some third parties say 30 April 2027; check Oracle's page in a browser). Its users must choose a replacement. OrderNFlow already has a GloriaFood alternative post.

How:
1. Update the existing post with a migration checklist and the confirmed date (keep the slug).
2. Find venues with a public GloriaFood "See menu & order" button on their website (it's visible on the page). Offer to move their menu for free. Be clear OrderNFlow does pickup and dine-in, **not delivery**, so it suits venues whose GloriaFood orders are mostly pickup.
3. Answer "GloriaFood replacement" questions in communities, honestly.

SEO in general: the six market pages and 14 posts are live. Request indexing in Search Console for new posts, and track impressions by country monthly. Expect months, not days.

## 4. Cold email (support channel)

Use the admin Outreach tool exactly as [../OUTREACH.md](../OUTREACH.md) describes: separate sending domain, SPF/DKIM/DMARC, warm-up, 20–25 a day maximum, manual send, three touches, permanent opt-outs.

### Legal guardrails

- **UK (PECR):** you may email limited companies, LLPs and their generic addresses (info@, hello@) without prior consent, with a clear opt-out. **Sole traders and ordinary partnerships are treated like individuals and need prior consent.** Many small cafés are sole traders, so in the UK prefer Instagram, phone or visits unless the venue is a limited company (check Companies House). Source: ICO B2B marketing guidance.
- **US (CAN-SPAM):** include your postal address and opt-out (the tool enforces this).
- **UAE:** no specific cold-email consent rule was confirmed in this research. Follow the same standard anyway: business addresses only, honest identity, easy opt-out. Get advice before any larger campaign.
- Everywhere: no bought lists, no scraped personal data, honour every "no" permanently.

## 5. Communities

- Facebook groups for Dubai F&B owners, UK independent café owners, and coffee shop owners. Reddit: r/restaurantowners, r/KitchenConfidential (read-only for pain points), r/smallbusiness, r/dubai (careful; strict rules).
- Answer questions fully. Disclose that you build OrderNFlow whenever you mention it.

## 6. Directories (week 2, one-time)

List OrderNFlow on G2, Capterra/GetApp/Software Advice (one Gartner Digital Markets listing), AlternativeTo, SaaSHub and Product Hunt (launch only when you can be online all day). Free listings only; decline paid placements unless you approve them. Ask activated venues for honest reviews later; never write or buy reviews.

## 7. Consultants and agencies (from week 3)

F&B consultants who open restaurants in Dubai and small hospitality marketing agencies regularly recommend tools. Offer: free setup for their clients and an honest referral arrangement (decide terms before offering; nothing in writing without your approval). Find them on LinkedIn and Google ("restaurant consultant Dubai").

## 8. Referrals (after 3+ activated venues)

Ask happy venues: "Who's another owner who'd want this?" Offer something simple, such as a free month for both, only after you decide it's affordable. This needs a billing change, so it needs your approval.

## Offer to lead with

"I'll set up your menu, QR codes and kitchen screen for free, on your own devices. Use it for 45 days. If it doesn't help your service, you've lost nothing."

Complimentary onboarding is the real differentiator a solo founder can offer. Cap it at what you can deliver: about 3 new setups a week.

## Weekly targets (activity, not outcome)

| Activity | Per week |
| --- | --- |
| New qualified venues researched | 35 |
| Personal first touches (DM, email, call) | 30–40 |
| Follow-ups sent | as due |
| Owner conversations (any channel, more than 2 messages) | 5+ |
| Demos (live or recorded personalised) | 3+ |
| Trial setups helped | 2–3 |

## Sources

- ICO, business-to-business marketing: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/business-to-business-marketing/
- Belkins cold email study (2025 data): https://belkins.io/blog/cold-email-response-rates
- Cold email benchmark roundup: https://www.apollo.io/insights/what-is-a-good-benchmark-for-reply-rates-in-cold-outreach
- GloriaFood: see [competitor-research.md](competitor-research.md)
