# Cross-market landscape: cheap/standalone QR ordering + KDS tools, and adoption/WTP drivers (US, UK, UAE, 2024–2026)

Research date: 2026-12-13. About 25 search and fetch calls. Many prices come from third-party comparison blogs, which are often affiliate or competitor sites. Each is labelled: **[primary]** means a vendor page or primary survey that was fetched directly; **[secondary]** means a blog or aggregator. Vendor-run QR and KDS blogs (Sunday, Eats365, Petpooja and others) are promotional.

## 1. Standalone/cheap competitors: price, POS lock-in, KDS, payment model, integrations

### Takeaway
At the low end, the market splits three ways:
- **Very cheap QR menu/ordering tools:** Menubly (~$10/mo) and MenuTiger ($17–$119/mo). They mostly sell their own ordering, and KDS sits in the higher tiers.
- **POS-bundled KDS:** Square ($20–30/device/mo on top of a $49–149 plan), Toast (~$25–50/screen, quote only), Clover (~$25/screen plus hardware) and Foodics (AED 199–556/mo). These require the vendor's POS.
- **Payment-led order-and-pay tools:** Sunday, me&u/Mr Yum and Qlub. They take a % of each transaction and do not publish prices.

GloriaFood is the largest free standalone option. It has an announced end-of-life of **April 30, 2027**, which leaves a sizable base of free-tier independents who have to migrate. That is the clearest near-term opening.

### Cited Findings
**GloriaFood (Oracle)**
- Oracle's GloriaFood page states: "GloriaFood will reach end of life on April 30, 2027." Oracle "does not offer a direct replacement for GloriaFood products and services" and points customers to a third-party provider, FoodAmigos, for transition. **[primary]** — [gloriafood.com](https://www.gloriafood.com/) (fetched 2026-12-13)
- GloriaFood's pitch: "free unlimited orders with zero costs", no fees or commissions. Website ordering, QR code ordering, table reservations and promotions are free. Paid add-ons (POS, branded app, online payments, marketing) are listed without public prices. **[primary]** — [gloriafood.com](https://www.gloriafood.com/)
- Conflicting date: one competitor blog says Oracle's own domain gives **March 31, 2027** as end of service, and admits it could not verify either date. Several sources say GloriaFood no longer accepts new signups. **[secondary]** — [Ontabee](https://ontabee.com/guides/is-gloriafood-shutting-down/); [Foxifood](https://www.foxifood.com/blog/gloriafood-shutting-down-alternatives/); [Snappy](https://gosnappy.io/blog/gloriafood-is-shutting-down-what-restaurant-operators-should-do/)
- The often-repeated "~123,000 restaurants on GloriaFood" figure traces to migration blogs, not Oracle. Treat it as unverified. **[secondary]** — [Ontabee](https://ontabee.com/guides/is-gloriafood-shutting-down/)
- Many vendors already run "GloriaFood alternative" migration pages: Restolabs, Town, SwiftServe, GingerServe, ActiveMenus, Deonde and FoodAI Daily. The SEO space is crowded. — [Restolabs](https://www.restolabs.com/gloria-food-alternative); [Town](https://www.town.club/compare-gloriafood); [SwiftServe](https://www.swiftserve.io/gloriafood-alternative); [GingerServe](https://www.gingerserve.com/guides/gloriafood-alternative)

**MenuTiger** **[primary]**, from [menutiger.com/pricing](https://www.menutiger.com/pricing) (fetched 2026-12-13)

| Plan | Price | Orders/month | Stores | KDS | Other |
|---|---|---|---|---|---|
| Free | $0 | 75 | 1 | No | — |
| Regular | $17/mo | 500 | 2 | **No** | POS add-on $30/mo; printer add-on $20/mo |
| Advanced | $46/mo | 2,000 | 5 | **Yes** (screen, live tracking, station routing) | POS add-on $30/mo; printer add-on $20/mo |
| Premium | $119/mo | Unlimited | Unlimited | — | POS, printers and full table management included |

- Yearly billing saves 15%. "No commission per order."
- Secondary sources give different free-tier limits: 200 orders and 10 tables in one, and table-based tiering (15 to 40 tables moves you from $17 to $46) in another. — [qrmenugenerator.io](https://qrmenugenerator.io/blog/best-menutiger-alternatives-2026)

**Menubly**
- Free plan with Menubly branding. Pro is $9.99/mo, or about $7.99/mo billed annually ($95.99/yr), with a 30-day trial and commission-free ordering. **[secondary]** — [GetApp](https://www.getapp.com/all-software/a/menubly/); [Menujo comparison](https://menujo.com/compare/menubly-vs-menutiger)
- Payments go through the restaurant's own Stripe Connect account (card, Apple Pay, Google Pay). One comparison lists QR table ordering as "not published". **[secondary]** — [Menuthere](https://menuthere.com/en/alternatives/menubly)

**Square (US)** **[primary]**, from [Square for Restaurants pricing](https://squareup.com/us/en/point-of-sale/restaurants/pricing) (fetched 2026-12-13)

| Plan | Price per location | In-person processing | KDS app |
|---|---|---|---|
| Free | $0 | 2.6% + 15¢ | **Not included** |
| Plus | $49/mo | 2.5% + 15¢ | $30/mo per device |
| Premium | $149/mo | 2.4% + 15¢ | $20/mo per device |

- Kiosk costs $99/mo per device. The KDS works only with the Square POS.
- Square developer forum: unpaid dine-in QR orders created through the Orders API **do not appear on Square Restaurant POS/Dashboard** until paid. Square staff confirmed this as a platform limitation. Third-party "order now, pay later" QR apps therefore can't push open tabs into Square cleanly. **[primary]** — [Square Developer Forums](https://developer.squareup.com/forums/t/unpaid-dine-in-qr-orders-not-showing-on-square-restaurant-pos/27148)

**Toast KDS**
- Toast does not publish a KDS price. It is added through a sales rep. Reported prices per screen:
  - $25/mo — [Labrador AI](https://www.labrador.ai/blog/toast-pos-fees-2026)
  - $35/mo plus a $749 14" screen, from the Starter Kit checkout — [Expresso](https://expresso.io/blog/kitchen-display-system)
  - $50+/mo — [PayClarify](https://payclarify.com/toast-review/)
  
  **[secondary]**; also [Maple](https://maple.inc/blog/toast-kds)
- Toast's online ordering module is reportedly ~$75/mo on top of the POS fee. **[secondary]** — [Certus AI](https://www.certus-ai.com/blogs/best-online-ordering-systems-for-restaurants)

**Clover**
- Counter Service plan ~$59.95/mo includes contactless QR ordering and KDS support. Table Service is ~$89.95/mo. Other sources quote $89.95–$129.85/mo, or 36-month bundles of $135–245/mo.
- KDS hardware: 14" ~$799, 24" ~$899, plus ~$25/mo per screen.
- One review reports 36-month contracts and early-termination fees above $500.

  **[secondary, dealer blogs]** — [NextDoor Payments KDS](https://nextdoorpayments.com/clover/kitchen-display); [NextDoor Payments plans](https://nextdoorpayments.com/clover/software-plans); [SyncBite](https://syncbite.io/blog/a/qr-code-ordering-system-for-restaurants-cost); [TheRealBarman](https://therealbarman.com/clover-pos-review/)
- Clover App Market apps reportedly cost "$0 to $20+" or "$10–$60" per app per month. **[secondary]** — [Maple](https://maple.inc/blog/clover-pos-review); [StartupOwl](https://startupowl.com/reviews/clover)

**Fresh KDS (POS-agnostic KDS)**
- Essentials: $20/screen/mo, or $16 billed yearly. Premium: $27/screen/mo, or $22 yearly. **[vendor partner page]** — [fresh.technology/kds/pos/last-app](https://www.fresh.technology/kds/pos/last-app). The main pricing URL returned 404 on 2026-12-13.
- iOS App Store rating is 4.0 from 16 ratings. One reviewer said orders "started not to show up, or pop back up after hours later", calling it "catastrophic to my kitchen". This is a single anecdote. — [App Store](https://apps.apple.com/us/app/fresh-kds-1-kitchen-display/id1399974398?see-all=reviews&platform=iphone)

**Loyverse** **[primary]**, from [loyverse.com/pricing](https://loyverse.com/pricing) (fetched 2026-12-13)
- POS, KDS and customer display are **free**.
- Paid add-ons: employee management $5/employee/mo; advanced inventory $25/store/mo.
- No QR ordering is listed on the pricing page.

**Online-ordering platforms (pickup-focused, in OrderNFlow's price neighbourhood)** **[secondary]**
- **ChowNow:** about $249 / $349 / $449 per month (Launch / Grow / Elevate), or ~$229–409 billed annually. Card processing 2.95% + 29¢. Setup fee $119–499. A diner-facing 7.5% "Support Local Fee" is reported on marketplace orders.
- **Owner.com:** Flexible plan $249/mo plus 5% per order, or Flat-Rate $499/mo. A 5% "order support fee" is reportedly passed to customers.

  Sources: [Sauce](https://www.getsauce.com/post/chownow-vs-owner-com); [AZ Restaurant Partners](https://azrestaurantpartners.com/chownow-vs-owner.html)

**Eats365**
- No published list prices. Capterra says "starts at US$59/month"; GoodFirms says "from $25/month". The product is modular (POS, Biz or Biz Lite core plus add-ons) with a 14-day trial. **[secondary]** — [Capterra](https://www.capterra.com/p/165705/Eats365/); [GoodFirms](https://www.goodfirms.co/software/eats365); [ValuePosition](https://valueposition.co/tools/eats365)

**me&u / Mr Yum (UK, AU)**
- UK pricing is quote-only ("talk to sales").
- In Australia, the help centre reportedly describes a fee of up to 4.5% of each order.
- Archived Mr Yum venue terms included a monthly Minimum Commitment Fee if sales fell below a minimum volume. UK venue terms exist at the link below.
- Square AU has a direct Mr Yum integration.

  **[secondary + primary terms]** — [DineHarbor](https://dineharbor.com/blog/best-qr-code-ordering-systems); [me&u UK venue terms](https://www.meandu.com/legal/mr-yum-terms-of-service-uk); [Square AU](https://squareup.com/au/en/the-bottom-line/inside-square/mr-yum-integration-au)

**Sunday (pay-at-table, US, UK, FR)**
- Restaurants pay a commission on each transaction Sunday processes. **[trade press]** — [Restaurant Business](https://www.restaurantbusinessonline.com/technology/restaurant-payment-startup-sunday-nabs-leaders-uber-doordash); seed round: [Restaurant Business](https://www.restaurantbusinessonline.com/technology/pay-table-startup-sunday-launches-24m-seed-round)
- The rate is unverified. A competitor blog says 0.5–1.5% on top of Stripe fees, and is internally inconsistent. — [Eleaty](https://eleaty.com/en/blog/sunday-app-fees-reviews-alternative/)
- A class action alleges hidden mandatory diner fees, e.g. $4.99 on a $184 check. This is an allegation, not a finding. — [evilcorporations.com](https://evilcorporations.com/sunday-app-hidden-junk-fee-restaurant-diners/)
- Roughly 3,500 restaurants. **[secondary]** — [Tabsettle](https://tabsettle.com/blog/best-pay-at-table-solutions-restaurants-2026)

**Qlub (UAE pay-at-table)**
- No public restaurant pricing (demo only). It reportedly earns on processed payments, rate not published. **[secondary]** — [Menuthere](https://menuthere.com/alternatives/qlub)
- Consumer-side qlub+ subscription costs AED 15/mo for discounts at 600+ UAE restaurants. Restaurants fund the discounts. **[primary]** — [qlub.io/ae/en/qlub-plus](https://qlub.io/ae/en/qlub-plus)

**Foodics (UAE/KSA POS)**
- Starter AED 199, Basic AED 375 and Advanced AED 556 per month, billed annually. Hardware is extra, with an estimated AED 8,000–20,000 for a single-outlet setup.
- KDS is described as a separate product or module.
- QR menu and pay-at-table are listed in the KSA dine-in tier. UAE tier contents are unconfirmed.

  **[secondary]** — [DineOpen vs Foodics](https://www.dineopen.com/vs/dineopen-vs-foodics); [iPOSsoft](https://ipossoft.com/blog/best-pos-software-uae/); [CodingClave](https://codingclave.com/blog/restaurant-pos-software-dubai)

### Inferences
- **Price position:**
  - On price alone, OrderNFlow's $29 flat is between MenuTiger Regular ($17, no KDS) and Advanced ($46, with KDS). It is above Menubly ($10) and Loyverse (free KDS), and far below ChowNow, Owner.com and POS bundles.
  - The sharpest pitch is "QR + KDS + printing for less than MenuTiger Advanced, and less than two Square KDS devices", rather than "cheapest".
- **GloriaFood migration:** the 2027 sunset is the most concrete acquisition event. GloriaFood users are free-tier users, so they will be very price-sensitive. Oracle naming FoodAmigos means the "official" migration path is already taken, and SEO for "GloriaFood alternative" is crowded.
- **UAE:** in the UAE, the pay-at-table category (Qlub) is payment-led. A no-payments QR product competes on a different axis there, ordering plus kitchen flow rather than bill-splitting and payment.
- **Loyverse:** Loyverse's free KDS anchors the "cheap KDS" price at $0 for POS-using cafés. OrderNFlow's value has to be QR ordering → KDS together, not KDS alone.

### Gaps
- Not verified from primary sources:
  - Orderific, UEAT, iMenu360, Bopple, Lightspeed KDS and Owner.com's QR product prices (search returned nothing reliable within budget).
  - Eats365 UK/UAE prices; Toast's Mobile Order & Pay price.
- Offline handling per vendor was not systematically verified.
- Fresh KDS's main pricing page 404'd, so pricing is taken from a partner page.
- GloriaFood: the March 31 vs April 30, 2027 discrepancy and the new-signup status are unresolved. The gloriafood.com homepage says April 30, 2027.

## 2. Guest QR ordering: adoption vs backlash, and which venue types suit it

### Takeaway
Most guests have used QR menus, but in the most credible surveys **a plurality or majority still prefer ordering from staff at sit-down restaurants**:
- **UK 2025:** 50% prefer staff and 15% prefer QR.
- **US NRA 2024:** 48% of full-service guests are comfortable ordering via QR, and 46% paying via QR.

Acceptance is much higher among under-35s, and in pubs, bars, cafés, food halls and busy casual venues. A hybrid model (staff plus QR for reorders, add-ons or payment) fits the evidence best.

### Cited Findings
- **NRA Technology Landscape Report 2024 (US)** **[primary PDF, via search excerpt]** — [NRA PDF](https://go.restaurant.org/rs/078-ZLA-461/images/NatRestAssoc_TechLandscapeReport_2024.pdf):
  - 59% of full-service customers would pull up a menu via QR.
  - Fewer than half are comfortable using QR to order (48%) or pay (46%).
  - About half of diners are willing to use QR to order or pay at limited-service restaurants.
  - 70% of adults (87% of millennials) would order via a dedicated app.
- A secondary summary of NRA data says 64% of diners would choose staff service over technology. — [WaiterPilot stats](https://waiterpilot.com/resources/restaurant-industry-statistics/)
- **2025 NRA State of the Industry adoption figures are unverified and conflict.** Secondary sites claim 62% of full-service restaurants offer QR menus or ordering, up from 38% in 2022, or alternatively 58%. — [qrfood.ai](https://www.qrfood.ai/en/blog/qr-ordering-growth-data-2026); [Shevafood](https://www.shevafood.com/blog/qr-menu-adoption-statistics-2026/)
- **UK: takepayments UK Restaurant Report 2025** (September 2025, n=1,500 UK adults, sit-down restaurants). **[secondary summary of primary]** — [Growtality analysis](https://growtalityapp.com/analysis/qr-code-table-ordering); original: [takepayments](https://www.takepayments.com/uk-restaurant-report-2025/)

  | Preferred way to order | Share |
  |---|---|
  | Directly with staff | 50% |
  | Depends on the restaurant | 24% |
  | QR code | 15% |
  | Kiosk | 6% |
  | No strong preference | 6% |

  - QR preference by age: 25% of 18–24s vs 5% of over-55s.
  - Payment: 59% prefer paying staff, 14% prefer paying via QR. Among 25–34s, 27% prefer QR payment.
- **Ipsos, July 2025 (as cited):** 65% of diners have used QR menus, up from 42% in 2022, yet 58% would like paper menus back. **[secondary, original not checked]** — [checkless.io](https://checkless.io/blog/qr-code-ordering-vs-traditional-menus-2026)
- **Zagat 2025 (as cited):** 44% of fine-dining diners prefer having both a server and a digital menu. **[secondary]** — [qrfood.ai](https://www.qrfood.ai/en/blog/fast-casual-fine-dining-qr-ordering-2026)
- **Operational outcomes (older, 2020, US):** Tan & Netessine studied 66 US restaurants and 2.6M transactions with tabletop ordering. Meal duration fell about 10%, spend per check rose about 1%, and sales per minute of table time rose about 11%. The gain is faster turns, not bigger checks. — [SSRN](https://papers.ssrn.com/abstract=3037012); interpretation: [Katalyst](https://www.katalystos.com/blog/qr-order-and-pay-at-the-table-what-changes)
- **Venue fit (analyst opinion, not survey data)** — [Growtality](https://growtalityapp.com/analysis/qr-code-table-ordering)
  - Works well: pubs and bars, beer gardens and large floors, cafés and brunch spots, food halls, busy casual venues at peak.
  - Works less well: fine dining, venues with poor signal and no Wi-Fi, and venues with an older regular crowd where QR replaces staff.
- Vendor claim: Pepper (UK) reports a £4.27 higher average transaction from its own client orders. Vendor data, not independent. — [Growtality](https://growtalityapp.com/analysis/qr-code-table-ordering)
- The "63% of Australian diners prefer QR" claim attributed to a 2025 industry-association survey could not be corroborated. — [Windsor Digital](https://windsordigital.com.au/blog/restaurant-qr-code-ordering-what-customers-think)

### Inferences
- **Target venues:** OrderNFlow should target high-volume, younger, casual and repeat-order formats: pubs and bars (reorders), cafés, food halls, beach clubs and hotel pools or rooms, and quick service. It should position QR as *augmenting* staff, not replacing them. Messaging aimed at fine dining or older-clientele venues would fight the data.
- **Staff order entry:** OrderNFlow's staff order-entry feature matters. It lets a venue run hybrid service (staff take mains, guests QR-reorder drinks), which is where the evidence points.

### Gaps
- No primary UAE consumer survey on QR ordering was found.
- Did not retrieve primary Toast, Square or Deloitte consumer surveys within budget.
- Ipsos and Zagat figures are second-hand.

## 3. KDS: paper vs screens, failure modes, what kitchens value

### Takeaway
The documented KDS failure modes are mostly about networks and reliability:
- Wi-Fi drops cause orders to silently stop arriving.
- Screens disconnect without staff noticing.
- Tickets are bumped early, or vanish and reappear.

Practitioners and vendors widely recommend a wired connection, offline tolerance, recall of bumped tickets, and **keeping a cheap thermal printer as a fallback**. This favours a hybrid "KDS + printer" offering over KDS-only.

### Cited Findings
- **Wi-Fi dropouts:** when a wireless KDS loses network, incoming orders "drop out completely", and kitchen staff are often unaware the screen has disconnected, leading to missed tickets. **[vendor hardware blog]** — [TouchscreenGuru](https://touchscreenguru.com/blogs/news/kds-hardware-mistakes-rush-hour-downtime)
- **Network first:** if kitchen Wi-Fi drops two or three times a week, a KDS amplifies the problem. A hardwired Ethernet run costs about $150–300 per drop; a commercial access point about $200–400. **[secondary]** — [Pizzeria Point of Sale](https://pizzeriapointsale.com/blog/pizza-kitchen-display-system-benefits.html)
- **Offline as a requirement:** a vendor guide calls a kitchen "going dark during a WiFi blip" unacceptable and says a KDS should work through internet outages. — [KwickOS](https://kwickos.com/blog/kitchen-display-system-guide.html)
- **Square's own guidance:** Square maintains a "Troubleshoot missing orders with Square KDS" help article, which shows missed orders are a known support issue. A third-party Square support note advises wiring the KDS and kitchen printers and reserving Wi-Fi for front registers. — [Square Help](https://squareup.com/help/au/en/article/8103-troubleshoot-missing-orders-with-square-kds); [Whizz-Tech](https://whizz-tech.com/support/square-kds-kitchen-print-delay-udp-broadcast/)
- **Rush-hour problems** include orders disappearing from line screens before dishes are plated, and sluggish touch response. A recall-bumped-order function is recommended. — [TouchscreenGuru](https://touchscreenguru.com/blogs/news/kds-hardware-mistakes-rush-hour-downtime); [KwickOS](https://kwickos.com/blog/kitchen-display-system-guide.html)
- **Fresh KDS user report:** orders not showing, or popping back hours later, was "catastrophic". This is a single App Store review. — [App Store](https://apps.apple.com/us/app/fresh-kds-1-kitchen-display/id1399974398?see-all=reviews&platform=iphone)
- **Printer weaknesses:** tickets get lost; every modification needs a reprint, which can leave two versions of one order; there is no ticket-time visibility; and paper costs money. **[vendor blogs]** — [GoTab](https://gotab.com/latest/kitchen-display-screens-vs-kitchen-printers); [OdooSkillz](https://www.odooskillz.com/blog/odoo-skillz-insights-1/kitchen-display-systems-vs-kitchen-printers-restaurants-2026-427)
- **Printer as backup:** keep a cheap thermal printer (~$200) as "insurance" against a KDS outage. **[secondary]** — [OdooSkillz](https://www.odooskillz.com/blog/odoo-skillz-insights-1/kitchen-display-systems-vs-kitchen-printers-restaurants-2026-427)
- **What kitchens value:** MenuTiger's KDS tier advertises station routing and live order tracking, which shows these are table-stakes features at about $46/mo. — [MenuTiger pricing](https://www.menutiger.com/pricing)
- **Cost of KDS** — [Techryde](https://www.techryde.com/blog/how-much-does-a-kitchen-display-system-kds-cost/); [NextDoor Payments](https://nextdoorpayments.com/clover/kitchen-display)
  - Typical estimates: hardware $150–$2,500+ per unit plus $25–$500+/mo software.
  - Clover: about $799–899 per screen plus $25/mo.
  - Vendor blogs cite dedicated hardware costing "thousands" and needing IT support as the main KDS objection.

### Inferences
- **Selling points:** OrderNFlow's "any tablet, no hardware lock-in" plus thermal printing directly addresses the two top objections, hardware cost and the outage/fallback fear. Its strongest KDS selling points would be:
  - visible connection-lost alerts (loud sound or banner when the screen disconnects);
  - local queueing or auto-reconnect;
  - auto-print fallback;
  - bump-undo or recall;
  - wake-lock so the tablet doesn't sleep.
- **Paper preference:** the small-kitchen preference for paper is plausible but not quantified here. The hybrid (screen + printer) is the safest default.

### Gaps
- No Reddit (r/restaurantowners, r/KitchenConfidential) threads surfaced in search. The direct operator voice on paper vs KDS is under-sourced.
- No survey quantifying the share of small kitchens still using paper.
- Tablet-sleep failures were not specifically documented in the sources found.

## 4. Integration: does a non-integrated QR+KDS face "double entry" rejection?

### Takeaway
Yes. Vendors themselves (Sunday, Eats365, Petpooja) frame standalone QR apps that don't sync to the POS as causing "double work and reporting gaps", meaning staff re-enter orders into the POS. Their answer is POS integrations through APIs or middleware. But even Square's API cannot show unpaid, open QR orders on the Square POS. Deep "order now, pay later" integration with major POSes is technically constrained, and that is part of why the payment-led players integrate around *payment*.

### Cited Findings
- **Integration tiers:**
  - No integration: QR orders print separately and staff manually re-enter them into the POS.
  - Partial integration: still needs manual confirmation of each order.
  
  **[vendor blog]** — [Eats365](https://www.eats365pos.com/us/blog/post/top-asked-questions-about-qr-code-ordering)
- **Double work:** "Standalone QR apps that don't sync with POS cause double work and reporting gaps." Without a link, every menu change also needs a double update. **[vendor blogs]** — [Petpooja](https://blog.petpooja.com/industry-business-guides/choose-qr-ordering-system-restaurant/); [à la carte](https://alacarte.direct/en/blog/france/how-to-integrate-your-qr-code-menu-with-your-pos-system); [Sunday](https://sundayapp.com/qr-code-ordering-how-to-integrate-this-solution-with-your-existing-pos/)
- **Square limitation:** unpaid Orders-API dine-in orders don't show on Square Restaurant POS until paid. Square staff confirmed it as a platform limitation. **[primary]** — [Square Developer Forums](https://developer.squareup.com/forums/t/unpaid-dine-in-qr-orders-not-showing-on-square-restaurant-pos/27148)
- **POS-native integrations:** Mr Yum built a direct integration with Square in Australia, showing that QR players use POS integrations as a distribution and anti-double-entry strategy. — [Square AU](https://squareup.com/au/en/the-bottom-line/inside-square/mr-yum-integration-au)
- **Lock-in:** POS-native QR and KDS (Square, Toast, Clover Counter Service, Foodics) avoid double entry entirely but lock the venue to that POS. Clover adds 36-month contracts. — [Square pricing](https://squareup.com/us/en/point-of-sale/restaurants/pricing); [TheRealBarman](https://therealbarman.com/clover-pos-review/)

### Inferences
- **Who OrderNFlow fits:**
  - Best fit: venues **without** a modern restaurant POS, i.e. cash-register or card-terminal-only venues, or those using a generic retail POS or Loyverse. For them OrderNFlow can *be* the order system plus daily reports, so there is no double entry.
  - Weak fit: venues already on Toast, Square or Clover, unless an integration exists.
- **Integration path:** a pragmatic first integration is "push paid or closed tickets" or a CSV/daily-total export, not live open-tab sync. That gap is where the Square limitation bites.

### Gaps
- No quantified data on how often venues reject non-integrated tools.
- Did not verify Square App Marketplace or Clover App Market listing requirements, revenue share, or install counts for QR/KDS apps within budget.
- Foodics marketplace was not checked for the UAE.

## 5. Payments: do venues expect in-flow payment? Revenue models; WTP, churn, marketplace distribution

### Takeaway
- **Revenue models split cleanly:**
  - Subscription-only: MenuTiger, Menubly, GloriaFood (free), Loyverse add-ons, Fresh KDS.
  - Subscription plus processing: Square, Toast, Clover, ChowNow; Owner.com is subscription or subscription plus 5% per order.
  - Transaction-led, unpublished pricing: Sunday, me&u, Qlub.
- **Guest demand for in-flow payment is weaker than vendors suggest:** UK guests prefer paying staff (59%) over QR (14%), and only 46% of US full-service guests are comfortable paying via QR.
- **Consequence for OrderNFlow:** "Order by QR, pay at counter or table" is not obviously a demand-killer for guests. The bigger risk is operators who want order-and-pay for labour savings and table turns (the 2020 study's gain came from faster turns).

### Cited Findings
- **Guest payment preferences:**
  - UK: 59% prefer paying staff vs 14% via QR. — [Growtality / takepayments 2025](https://growtalityapp.com/analysis/qr-code-table-ordering)
  - US: 46% of full-service customers are comfortable paying via QR. — [NRA 2024](https://go.restaurant.org/rs/078-ZLA-461/images/NatRestAssoc_TechLandscapeReport_2024.pdf)
- **Transaction-fee models:**
  - Sunday charges a commission per processed transaction. — [Restaurant Business](https://www.restaurantbusinessonline.com/technology/restaurant-payment-startup-sunday-nabs-leaders-uber-doordash)
  - me&u's AU fee is reportedly up to 4.5% per order, with UK pricing quote-only. — [DineHarbor](https://dineharbor.com/blog/best-qr-code-ordering-systems)
  - Qlub earns on processed payments. — [Menuthere](https://menuthere.com/alternatives/qlub)
- **Diner-fee backlash:** fees passed to diners carry legal and reputational risk.
  - Sunday class-action allegation. — [evilcorporations.com](https://evilcorporations.com/sunday-app-hidden-junk-fee-restaurant-diners/)
  - ChowNow's reported 7.5% "Support Local Fee". — [Sauce](https://www.getsauce.com/post/chownow-vs-owner-com)
  - Owner.com's reported 5% customer order-support fee. — [AZ Restaurant Partners](https://azrestaurantpartners.com/chownow-vs-owner.html)
- **Flat subscription and commission-free messaging is common at the low end:** MenuTiger says "No commission per order" ([MenuTiger](https://www.menutiger.com/pricing)); GloriaFood says "zero costs… no fees or commissions" ([GloriaFood](https://www.gloriafood.com/)).
- **Where independents pay today, as price anchors:**

  | Product | Price |
  |---|---|
  | Menubly | ~$8–10/mo |
  | MenuTiger | $17 / $46 / $119 per month |
  | Fresh KDS | $16–27 per screen/mo |
  | Square KDS | $20–30 per device/mo, plus a $49–149 plan |
  | Toast KDS | ~$25–50 per screen/mo |
  | Clover KDS | ~$25 per screen/mo plus ~$800 hardware |
  | Foodics | AED 199–556/mo |
  | ChowNow | $249–449/mo |
  | Owner.com | $249 + 5%, or $499/mo |

  Sources are cited in section 1.
- **App marketplaces:** Clover App Market apps typically cost $0–20+ or $10–60/mo. **[secondary]** — [Maple](https://maple.inc/blog/clover-pos-review); [StartupOwl](https://startupowl.com/reviews/clover)

### Inferences
- **Price point:** $29/mo flat sits in the band independents demonstrably pay for standalone tools ($10–50/mo). It is well below POS-bundled KDS once two or more screens are counted. Example: Square Plus is $49 plus 2 × $30 = $109/mo.
- **No-payments as a feature:** not handling payments can be positioned as a feature: "no % fee, no diner surcharges, keep your existing card terminal." This matters given the backlash around diner-side fees and the unpublished, transaction-based pricing of Sunday, me&u and Qlub.
- **Where it loses:** OrderNFlow will lose to order-and-pay tools in venues whose main pain is bill settlement and table turn, such as busy UAE venues where Qlub is entrenched and large UK pubs.
- **Upsell:** an optional "pay via your own Stripe" add-on, as Menubly does, could close that gap without taking a commission.

### Gaps
- No credible public churn data, or churn reasons, for standalone QR/KDS tools was found.
- No hard data on sales lost by "order now, pay at counter" vs order-and-pay.
- No verified commission rates for Sunday, me&u (UK) or Qlub.
- App-marketplace channel economics are unverified: Square's revenue share, Clover's developer revenue share and Toast Partner Connect terms.
- No UAE-specific data on willingness to pay for standalone tools beyond Foodics list prices.
