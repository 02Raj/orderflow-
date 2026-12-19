# OrderNFlow growth workspace

**Current business priority: acquire genuinely activated restaurant customers.** Not new features.

This folder is the working plan for founder-led acquisition. It was written on 2026-12-19 from the codebase, the live site, and web research done that day (see each file for sources). Update it as you learn. Real customer conversations beat anything written here.

## Where things stand (verified 2026-12-19)

- Product is live at https://www.ordernflow.com with live payments (Dodo Payments).
- Price: US$29 per location per month or US$290 per year. 45-day free trial, no card. 0% commission on orders.
- After the production cleanup on 2026-12-14, production held only the founder's own test venue and demo venues. There are **no paying customers yet**. Treat every number in these docs as a target or a hypothesis, never as a result.
- A demo account for sales calls exists ("The Copper Pot", seeded with 253 orders). Credentials are kept outside git; see the founder's private notes.

## The plan in one paragraph

Go narrow. **Primary market: Dubai (UAE). Secondary: United Kingdom.** Primary segment: independent single-location cafés and casual restaurants, run by the owner, already paying delivery-app commission, with 50–500 Google reviews. Top three channels: (1) walk-in and Google Maps-researched personal outreach in a few Dubai neighbourhoods, (2) Instagram DMs that offer a free personalised QR menu demo, (3) the GloriaFood shutdown (end of service 31 March 2027 per Oracle) plus SEO pages already live. The goal for the first 30 days is conversations and **activated** venues, not signups.

## Files

| File | What it answers |
| --- | --- |
| [product-and-market-analysis.md](product-and-market-analysis.md) | What the product really does, its limits, and which market to start in |
| [competitor-research.md](competitor-research.md) | Who else sells to these venues, at what price, and where they are weak |
| [ideal-customer-profile.md](ideal-customer-profile.md) | Segment-by-segment ICP and the one to start with |
| [brand-strategy.md](brand-strategy.md) | Positioning, voice, message hierarchy, founder story frame |
| [content-strategy.md](content-strategy.md) | Content pillars, topics, ideas, hooks, formats |
| [content-calendar-30-days.md](content-calendar-30-days.md) | Day-by-day posts for the first month |
| [customer-acquisition-playbook.md](customer-acquisition-playbook.md) | Channels ranked, how to run each, legal guardrails |
| [outreach-templates.md](outreach-templates.md) | Ready-to-edit messages for every stage |
| [conversion-audit.md](conversion-audit.md) | Website and signup audit with prioritised fixes (none applied) |
| [growth-execution-plan.md](growth-execution-plan.md) | 30-day plan for a founder with a full-time job |
| [growth-metrics.md](growth-metrics.md) | Funnel, definitions, SQL to measure it today, missing tracking |
| [prospect-tracker.csv](prospect-tracker.csv) | Empty prospect tracking template |

## Related docs outside this folder

- [../STRATEGY.md](../STRATEGY.md) is the original product bet. Parts are **out of date**: it says a 14-day trial (the live trial is 45 days, set by `TRIAL_DAYS`) and lists Arabic UI as a non-goal (guest screens now support Arabic). Its continue / pivot / stop rules still apply.
- [../OUTREACH.md](../OUTREACH.md) documents the admin Outreach tool (lead search, drafts, manual Gmail send, opt-out list). Use it for the email channel.
- [../OUTREACH_PLAYBOOK.md](../OUTREACH_PLAYBOOK.md) has Google Maps queries and the 5-second qualification filter.
- [../BLOG.md](../BLOG.md) explains how blog posts and covers are added.
- Instagram outreach research doc (Claude Doc): https://claude.ai/artifact/47FBmTjn93GRj5oenRJ7bz

## Rules that apply to all growth work

1. Never invent customers, testimonials, usage numbers or results. There are none yet.
2. Nothing is sent, posted or paid for without the founder's approval.
3. No scraping that breaks a site's terms, no bought lists, no automated mass messaging.
4. Every outreach message is personal, honest, and lets the recipient opt out.
5. Product changes only when a real customer conversation shows they block activation or payment.

## Decision log

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-19 | Start with Dubai, then UK | Product already handles AED, 5% VAT, TRN, municipality fee and Arabic guest screens; delivery commission is a sharp, known pain; time zone fits a founder working from India. See product-and-market-analysis.md |
| 2026-12-19 | Activation = venue with ≥20 orders on ≥3 different days within 21 days of signup | Signups and empty menus are vanity. A venue using it in real service is the signal STRATEGY.md asks for |
