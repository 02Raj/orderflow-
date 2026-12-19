# Website and signup conversion audit

Audited 2026-12-19 on https://www.ordernflow.com (desktop 1366 px and mobile 390 px) and in the code. **No changes have been made.** Each recommendation that touches code needs your approval first.

Priority: **P1** = likely to affect qualified signups or activation now; **P2** = worth doing this month; **P3** = later.

## What works well (keep it)

- Clear headline ("Serve every order on time.") and two clear CTAs: "Start 45-day free trial" and "Try live demo".
- The hero demo widget ("Tap a dish. Watch the kitchen.") lets a visitor send a test order without signing up. This is the strongest asset on the site.
- Trust points under the CTA: no credit card, 0% commission, any browser.
- Transparent pricing, a 45-day trial with no card, a top banner repeating the offer.
- Strong technical SEO: JSON-LD, FAQ, hreflang for English markets, `llms.txt`, sitemap, six market pages, 14 blog posts.
- After signup: launch checklist on the Floor page, and (pending commit) a guided setup tour.

## Findings and recommendations

### P1. No visitor analytics, so the funnel can't be measured

Verified: the live homepage loads no third-party analytics script, and the codebase has none. You can't tell how many visitors try the demo or start signup, or where they drop off.

Recommendation: add a free, cookie-less analytics tool, then track four events: `demo_order_sent`, `signup_started`, `signup_step_completed` (with step number), `signup_completed`. Candidates: Cloudflare Web Analytics (free) or Vercel Web Analytics (check its free-tier limits for your plan). Update the privacy page to match. Needs approval: code change and a new data processor.

### P1. Signup asks 4 questions whose answers are thrown away

Verified: the signup page says "Five quick questions" and asks kitchen type, goal, current setup and city before the account form. The answers are saved only in the visitor's browser (`ordernflow:onboarding` in localStorage) and never reach the server, so neither the product nor you can use them.

This costs four extra taps on the critical path and gives nothing back. Options (pick one, needs approval):
- **A (recommended):** save the answers on the restaurant record at signup, so you can segment trials and personalise onboarding messages ("I see you're a café on paper tickets"). Same flow, data becomes useful.
- **B:** move the questions after signup, as an optional "tell us about your venue" card, so the account form comes first.

Measure step drop-off first (P1 analytics) if you want evidence before choosing.

### P1. Visitors from Dubai or the UK see US prices and US sales tax first

Verified in code: the "Preview in" region picker defaults to USD and US sales tax unless the visitor has chosen a region before. A Dubai owner's first impression is a US product.

Recommendation: default the region from the browser's time zone or language (for example `Asia/Dubai` → AED and VAT, `Europe/London` → GBP and VAT), keeping the manual picker. Until then, **always link Dubai prospects to `/restaurants/uae` and UK prospects to `/restaurants/uk`**, not the homepage. Needs approval for the code change.

### P1. No way to talk to a person before signing up

Verified: the marketing site has no founder name or photo, no WhatsApp or call-booking link, and no "talk to the founder" CTA. Owners buying from an unknown vendor want a human.

Recommendation: add a small "Talk to the founder" block near pricing and in the footer with your name, photo, a WhatsApp link (a business number you're happy to publish) and an email. For Dubai this may matter more than any copy change. Needs approval (content plus publishing a contact number).

### P2. Hero sub-headline is feature-heavy

Current: "A browser restaurant POS with QR code table ordering: table, waiter and pickup orders land on one kitchen display system (KDS) — in your currency, with your local tax, on the devices you already own." It's accurate and good for SEO, but long for an owner reading on a phone.

Suggested test (keep SEO terms lower on the page): "Table QR, waiter and pickup orders on one kitchen screen. On the devices you already own, for US$29 a month, with no commission and no contract."

### P2. "Ready in 5 mins" needs to stay true

The launch checklist says "about 5 minutes" and the guided tour says "about 10 minutes". Pick one honest number, ideally measured: time from signup to first kitchen-accepted order for new venues (see growth-metrics.md).

### P2. No social proof yet, and none should be invented

There are no customer testimonials or logos. That's fine. Until real ones exist, use honest trust signals:
- "Built and supported by the founder" with a name and photo.
- "No contract. Cancel any time. Export your reports as CSV."
- A short security summary linking to the existing `/security` page.
- Later: real quotes, with written permission, from activated venues.

### P2. Mobile hero

On a 390 px screen the hero text, CTAs and trust points fit, but the live demo widget starts below the fold. Consider a third small link under the CTAs: "or send a test order below ↓". Low effort.

### P2. Arabic option not visible on marketing pages

Guest screens support Arabic, but a Dubai owner only learns this deep in the page or the market page. Mention "English and Arabic guest menus" in the UAE market page hero and in Dubai outreach.

### P3. Onboarding follow-up by email

There are password-reset and daily-summary emails, but no onboarding sequence. Before building one, do it by hand: the founder emails or WhatsApps every new trial on day 0, 3 and 7 (templates in outreach-templates.md). Automate only after you know which messages help.

### P3. Directory and review profiles

No G2 or Capterra profile links yet. Create free listings (playbook week 2) and link them once real reviews exist.

## Signup journey (as tested)

1. Homepage → "Start 45-day free trial".
2. Signup: 4 qualification steps → account form (business name, first and last name, email, password, country, optional "How did you hear about us?", terms checkbox).
3. → `/app` Floor page with the launch checklist (and the guided tour once committed).
4. Activation steps: import menu → table QR → practice order → kitchen accepts.

Friction points: step 2's four questions, and the lack of a human contact if something goes wrong. The rest is short.

## Not audited in this pass

- Page speed (run PageSpeed Insights on the homepage and `/restaurants/uae`).
- Email deliverability of transactional emails.
- Accessibility beyond what the e2e tests cover.
