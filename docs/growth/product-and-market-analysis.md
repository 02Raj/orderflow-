# Product and market analysis

Written 2026-12-19. "Verified" means checked in the code or on a source page that day. "Assumption" means a reasoned guess that needs testing in real conversations.

## 1. What OrderNFlow actually does (verified in code)

A browser-based restaurant ordering system: guests, waiters and pickup customers place orders, and every order lands on one live kitchen screen.

| Area | What exists | Where in code |
| --- | --- | --- |
| Guest QR ordering | Per-table QR code opens the menu in the phone browser. Modifiers, allergy notes, call-staff and request-bill buttons | `src/components/guest-order.tsx`, `src/app/app/tables` |
| Waiter ordering | "Take order" on any phone or tablet, staff PIN switching | `src/app/app/take-order`, `src/components/pin-switch.tsx` |
| Online pickup | Shareable pickup link, promo codes, counter "ready" screen | `src/app/pickup`, `src/app/pickup-display`, `src/components/pickup-promo-manager.tsx` |
| Kitchen display (KDS) | Live tickets, stations, all-day counts, sound, auto-reconnect, KOT printing | `src/components/kitchen-board.tsx` |
| Bills | Split equally or by item, part-payments, tips (10/15/18/20% or custom), discounts, table transfer | `src/app/app/orders`, table sessions |
| Tax | 30+ country presets; inclusive or exclusive tax; per-dish and takeaway rates; service charge; Dubai municipality fee; tax number and "TAX INVOICE" heading | `src/server/auth/country-presets.ts`, `src/lib/tax.ts` |
| Allergens | 14 regulated allergens per dish, kitchen ticket alerts | menu editor |
| Guest languages | English, Arabic (right to left), French, Spanish. Dish names show as the venue types them | `src/lib/guest-language.ts` |
| Reports | Day, range, Z-report with cash drawer count, tips, feedback, CSV export | `src/app/app/reports` |
| Team | Owner, manager, staff, kitchen roles; multi-location | `src/server/roles.ts`, `/app/locations` |
| Onboarding | 4-question signup wizard, launch checklist, guided setup tour (tour is in the working tree, not yet committed on 2026-12-19) | `src/app/signup`, `src/components/launch-checklist.tsx`, `src/components/guided-tour.tsx` |
| Demo | Public `/demo` playground (guest phone + kitchen side by side), Harbour & Rye demo venue, seeded sales-call account | `src/app/demo`, `src/components/demo-playground.tsx` |
| Founder tools | Admin dashboard, payment logs, Outreach tab (lead search, LLM drafts, manual Gmail sending, opt-out list) | `src/app/admin`, `docs/OUTREACH.md` |

### Pricing and trial (verified)

- US$29 per location per month, or US$290 per year (two months free).
- 45-day free trial with full access, no card.
- 0% OrderNFlow commission. The venue's own card processor fees still apply.
- No contract. Priced in US dollars; the site shows approximate local amounts.

### Deliberate limits (verified, from `public/llms.txt` and code)

- No built-in card processing. Guests pay on the venue's existing terminal or in cash; an optional payment link can be shown.
- No inventory or recipe costing, payroll, HR, loyalty programme, native apps, or delivery-marketplace integrations.
- Not a certified fiscal till. Germany (TSE), France (NF525), Italy (RT) and Saudi Arabia (ZATCA e-invoicing) venues must still ring sales through a certified system.
- Money is stored with two decimal places, so 3-decimal currencies (KWD, BHD, OMR) are not precisely supported.
- No offline mode. It needs an internet connection.

## 2. Problems it solves (from the product, matched to owner pain)

| Owner problem | How OrderNFlow addresses it | Strength |
| --- | --- | --- |
| Tickets lost between floor and kitchen; wrong modifiers | Every order type on one screen with modifiers printed on the ticket | Strong. Core of the product |
| Short-staffed at peak; guests waiting to order or pay | QR ordering and request-bill button | Strong where guests accept QR |
| Delivery-app commission on repeat customers | Commission-free pickup link | Medium. It is pickup, not delivery |
| Expensive POS with hardware and contracts | Browser-based, own devices, monthly, no contract | Strong for small venues |
| Tax and bill confusion (VAT, service charge, fees) | Country presets, separate bill lines, tax invoice | Strong in UAE and UK |
| Multilingual guests | Arabic, French, Spanish guest screens | Medium. Dish text is not auto-translated |

## 3. Differentiators that hold up

1. **Price and no lock-in.** US$29 flat vs Square UK Plus at £69 per location per month (verified on Square's UK page, 2026-12-19) and full POS suites with 2–3 year contracts (NerdWallet's Toast review, updated Aug 2026).
2. **Runs on what the venue owns.** No proprietary hardware.
3. **QR + waiter + pickup on one KDS** in one plan, where many tools sell these separately.
4. **Local tax done properly** for UAE (AED, 5% VAT, TRN, municipality fee) and UK (VAT, 14 allergens).
5. **Founder-built and founder-supported.** Owners talk to the person who wrote the code. This is real, but only valuable if response times stay fast.

## 4. Likely objections

| Objection | Honest answer |
| --- | --- |
| "My guests won't scan QR codes" | Keep waiters; they order on a phone into the same kitchen screen. QR is optional per table |
| "I already have a POS" | Keep it for payments. Use OrderNFlow for ordering and the kitchen screen. Say clearly where it does not replace a POS |
| "Who are you? Will you be around?" | No customers to cite yet. Offer: no contract, data export (CSV reports), founder's phone or WhatsApp, 45-day trial |
| "Does it work with Talabat / Deliveroo?" | No. It handles dine-in and direct pickup only |
| "What if the internet drops?" | It needs a connection and reconnects automatically. Recommend a mobile hotspot as backup. No offline mode |
| "I need inventory" | Not included. Pair with another tool or this is not a fit |
| "$29 is in dollars" | Yes, priced in US dollars. About AED 106 per month |

## 5. Existing marketing assets (verified)

- Website: homepage, `/demo`, 6 market pages (`/restaurants/uae`, `/us`, `/uk`, `/canada`, `/australia`, `/gulf`), help, security, legal pages.
- Blog: 14 posts, including Dubai VAT/service charge, a Dubai café problems guide, UK allergens and VAT, a GloriaFood alternative, and a Toast/Square/Foodics alternative.
- `llms.txt`, JSON-LD (Organization, SoftwareApplication, FAQ, Breadcrumb), hreflang for English markets, sitemap.
- Instagram account with 6 designed launch posts (on the founder's desktop, `ordernflow-instagram`).
- Demo account for sales calls, public demo, Harbour & Rye demo.
- Admin Outreach tool.

## 6. Existing analytics (verified)

| What | Exists? |
| --- | --- |
| UTM source/medium/campaign/content + "How did you hear about us?" saved on each new venue | Yes (`restaurants.utm_*`, `restaurants.referral_source`) |
| Admin dashboard: venues, active venues (orders in last 7 days), paid venues, logins | Yes (`src/server/admin.ts`) |
| Setup progress per venue (menu, first order, kitchen accepted) | Yes (`/reports/setup`) |
| Outreach lead statuses (new → contacted → replied → demo → trial → won) | Yes (admin Outreach tab) |
| Google Search Console | Yes (founder has access) |
| Website visitor analytics (page views, demo starts, signup starts) | **No.** No analytics script is installed |
| Signup wizard answers (venue type, goal, current setup, city) | **Collected but thrown away.** Saved only in the browser's localStorage, never sent to the server |

## 7. Market evaluation

Scores 1 (poor) to 5 (good) for a solo founder working from India with a few hours a day. Scores combine verified facts with judgement; the reasoning column says which is which.

| Market | Buying power for US$29 | Product fit | Reaching owners | Competition | Language | Rules and support | Time zone from India | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **UAE (Dubai)** | 5 | 5 | 4 | 3 | 4 | 4 | 5 | **30** |
| **UK** | 5 | 5 | 3 | 2 | 5 | 3 | 3 | **26** |
| USA | 5 | 4 | 2 | 1 | 5 | 3 | 1 | 21 |
| Australia | 5 | 4 | 3 | 2 | 5 | 4 | 2 | 25 |
| Canada | 5 | 4 | 3 | 2 | 4 | 3 | 1 | 22 |
| India | 1 | 3 | 5 | 1 | 4 | 4 | 5 | 23 |

Reasoning:

- **UAE.** Verified: the product supports AED, 5% inclusive VAT, TRN on invoices, the municipality fee and Arabic guest screens. Verified: Dubai restaurant owners have complained publicly about delivery commissions of 25–35% per order (The National and Khaleej Times, April 2020; current rates are private). Verified: Foodics, a strong regional POS, is reported at roughly AED 199–556 per month on annual billing (third-party listings; the Foodics page refused automated access, so re-check by hand). US$29 is about AED 106. Assumption: many independent Dubai cafés are run by South Asian owners, so a Hindi-speaking founder may connect faster. Time zone: Dubai is 1.5 hours behind India, so evening outreach lands in Dubai working hours.
- **UK.** Verified: Square for Restaurants Plus is £69 per location per month. Verified: about 98,900 hospitality sites at end of 2025 with roughly four net closures a day in Q4 2025 (NIQ via AJ Bell). Owners are under cost pressure from National Insurance and minimum wage rises. Fit is strong (VAT, allergens, service charge), but the market is crowded, and UK PECR rules restrict cold email to sole traders (see the acquisition playbook). UK mornings are India afternoons, which clash with a day job, though UK afternoons map to Indian evenings.
- **USA.** Biggest market but the most crowded (Toast, Square, Clover), and US business hours fall in the Indian night. Leave for later.
- **India.** Price mismatch. Petpooja's base plans are reported at about ₹10,000–15,000 per outlet per year versus about ₹2,500 per month for OrderNFlow (third-party listings). Not a market at the current price.

### Recommendation

- **Primary: Dubai.** Start with 3–4 neighbourhoods with many independent cafés and casual restaurants (for example Karama, Al Barsha, JLT, Business Bay). Pick by checking Google Maps density yourself.
- **Secondary: UK**, starting with one city. Run it mainly through content and SEO plus outreach to limited companies (corporate subscribers under PECR), then switch to more outreach once Dubai has given you a repeatable pitch.
- **Not now:** USA, Canada, Australia, India. The SEO pages for them stay live and can catch inbound demand.

Revisit after 30 days using the metrics in [growth-metrics.md](growth-metrics.md). If Dubai produces conversations but no activated venues, the problem is the product or the offer, not the market. If it produces no conversations at all after about 150 real touches, switch the primary to the UK.

## Sources (accessed 2026-12-15 to 2026-12-19)

- Square for Restaurants UK pricing: https://squareup.com/gb/en/point-of-sale/restaurants/pricing (read 2026-12-19)
- NerdWallet, Toast POS review (updated Aug 6, 2026): https://www.nerdwallet.com/business/software/reviews/toast-pos
- The National, "Too big a bite? Dubai restaurants say delivery apps must reduce their charges" (22 Apr 2020): https://www.thenationalnews.com/lifestyle/food/too-big-a-bite-dubai-restaurants-say-delivery-apps-must-reduce-their-charges-1.1009417
- Khaleej Times, "Commission rates by delivery apps proving 'costly' to UAE restaurants" (26 Apr 2020): https://www.khaleejtimes.com/business/local/commission-rates-by-delivery-apps-proving-costly-to-uae-restaurants
- Foodics UAE pricing (third-party listings; vendor page blocked automated access): https://www.g2.com/products/foodics/pricing and https://www.foodics.com/foodics-pricing-uae/
- AJ Bell / NIQ, UK hospitality closures Q4 2025: https://www.ajbell.co.uk/news/articles/uk-hospitality-closures-soar-final-months-2025-tax-hikes
- Petpooja pricing (official page ambiguous; third-party estimates): https://petpooja.com/pricing and https://www.softwaresuggest.com/petpooja/pricing
