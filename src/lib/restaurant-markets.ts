import { billingPriceLabel } from "@/lib/billing-prices";
import { SITE_URL } from "@/lib/site";

export const MONTHLY_RESTAURANT_PRICE = billingPriceLabel("monthly");

export const restaurantMarkets = [
  {
    slug: "uae",
    label: "Dubai & UAE",
    language: "en-AE",
    hreflang: ["en-AE"],
    countries: ["United Arab Emirates"],
    locale: "en_AE",
    title: "QR Ordering for Dubai & UAE Restaurants | OrderNFlow",
    heading: "QR table ordering for Dubai and UAE restaurants",
    description:
      "Let guests scan a QR menu and order in AED. Send orders to a live kitchen display and configure VAT, service charges and receipt details. Try the demo.",
    intro:
      "Give each table its own QR code. Guests order from an AED menu in their phone browser, and your kitchen sees the table number, item choices and special requests. Staff can add waiter orders to the same table bill.",
    workflowHeading: "Set up a terrace café or full-service dining room",
    steps: [
      { title: "Check your AED menu and fees", copy: "Choose the UAE preset for AED and the Dubai timezone. Enter menu prices, then review whether those prices include VAT and how your venue handles fees before printing a single sample bill." },
      { title: "Test the terrace and indoor tables", copy: "Print a code for one terrace table and one indoor table. Send an order from each and check the table label and item modifiers on the kitchen display. Ask a server to add another round to the same table." },
      { title: "Review the bill and settle it", copy: "Check that your VAT details and any configured fees appear on the receipt. Split the bill if requested, use your usual terminal or cash, and record settlement in OrderNFlow." },
    ],
    questions: [
      { question: "Can guests scan a QR menu and order in AED?", answer: "Yes. The UAE preset sets the venue currency to AED. Guests open the table menu in a phone browser, choose items and send them to the kitchen from the same screen." },
      { question: "Can I show VAT and service charges on restaurant receipts?", answer: "OrderNFlow supports VAT-inclusive or VAT-exclusive prices, a tax registration number on receipts, and configurable service charges and municipality fees. Set the rates and fees that apply to your venue and verify them with your accountant." },
      { question: "Is the subscription billed in AED?", answer: `Menu prices and guest bills can use AED. OrderNFlow subscription pricing is in USD, starting at ${MONTHLY_RESTAURANT_PRICE} per location.` },
    ],
    guideSlug: "dubai-uae-restaurant-vat-service-charge-pos",
    guideLabel: "Read the Dubai restaurant billing guide",
  },
  {
    slug: "us",
    label: "United States",
    language: "en-US",
    hreflang: ["en-US"],
    countries: ["United States"],
    locale: "en_US",
    title: "QR Ordering for US Restaurants & Cafés | OrderNFlow",
    heading: "QR table and pickup ordering for US restaurants",
    description:
      "Take QR table orders and commission-free pickup orders in USD. Send them to one kitchen display, configure sales tax and keep your card terminal.",
    intro:
      "Link a QR menu to each table and share a pickup ordering link from your restaurant website. Guest, server and pickup orders arrive on one kitchen display, so the line can see what to cook and where it goes.",
    workflowHeading: "Run dine-in and counter pickup from one kitchen screen",
    steps: [
      { title: "Set up your location in USD", copy: "Choose the United States preset, check your timezone and configure the sales tax settings for that location. Test a dine-in order and a pickup order before sharing the menu." },
      { title: "Give tables and takeout distinct order paths", copy: "Print one table QR and share your pickup link. Send a test order through both and check that the kitchen sees the table label for one and a pickup ticket for the other." },
      { title: "Test the handoff and checkout", copy: "Mark the pickup order ready and check its number on the pickup screen. For dine-in, test a split check and an optional tip, then settle using your existing card terminal or cash." },
    ],
    questions: [
      { question: "Can I take online pickup orders without an order commission?", answer: "Yes. Share your direct pickup link on your restaurant website. OrderNFlow charges a subscription per location and 0% order commission. Any fees charged by your payment processor still apply." },
      { question: "Can I set sales tax, tips and split checks?", answer: "Yes. Configure sales tax for each location, choose whether to show tip options, and split table checks evenly or by item. Review tax settings for your location before going live." },
      { question: "Do I need a new terminal or card processor?", answer: "You can run OrderNFlow in a browser on your existing equipment and collect payment through your existing terminal or in cash. Venues can also show an optional payment link." },
    ],
    guideSlug: "restaurant-qr-ordering-cost",
    guideLabel: "Read the restaurant QR ordering cost guide",
  },
  {
    slug: "uk",
    label: "United Kingdom",
    language: "en-GB",
    hreflang: ["en-GB"],
    countries: ["United Kingdom"],
    locale: "en_GB",
    title: "QR Ordering for UK Cafés, Pubs & Restaurants | OrderNFlow",
    heading: "QR table ordering for UK cafés, pubs and restaurants",
    description:
      "Take QR table and pickup orders in GBP with VAT-inclusive prices, allergen details on every dish and a live kitchen display. 0% order commission.",
    intro:
      "Put a QR code on each table so guests can order and reorder from their phone. Prices show in GBP with VAT included, guests can check the 14 regulated allergens before they order, and every ticket lands on one kitchen display.",
    workflowHeading: "Run a busy café, pub or gastro-pub from one kitchen screen",
    steps: [
      { title: "Set up GBP prices and VAT", copy: "Choose the United Kingdom preset for GBP, VAT-inclusive menu prices and the London timezone. Add your VAT number so it prints on receipts, then check a test bill." },
      { title: "Declare allergens for each dish", copy: "Tick the regulated allergens each dish contains. Guests see them before ordering and can mark their own allergy, and the kitchen ticket shows a clear alert." },
      { title: "Run the tab and settle", copy: "Let guests add rounds to the same table bill, and let staff add waiter orders. Split the bill if asked, add an optional service charge if you use one, and settle on your usual card terminal or in cash." },
    ],
    questions: [
      { question: "Can guests see allergens before they order?", answer: "Yes. You declare the 14 regulated allergens for each dish. Guests see them before ordering, can mark their own allergy, and the kitchen ticket shows an alert. Dishes you have not declared show \u201cplease ask staff\u201d. You stay responsible for the accuracy of your allergen information." },
      { question: "Do menu prices include VAT?", answer: "The UK preset uses VAT-inclusive prices at 20%. You can adjust rates per dish and for takeaway where your accountant advises a different treatment." },
      { question: "Can I add a service charge to table bills?", answer: "Yes. You can configure an optional service charge with your own label, and guests can add a tip where you enable tips." },
    ],
    guideSlug: "uk-eu-restaurant-allergen-vat-qr-menu",
    guideLabel: "Read the UK allergen and VAT guide",
  },
  {
    slug: "canada",
    label: "Canada",
    language: "en-CA",
    hreflang: ["en-CA"],
    countries: ["Canada"],
    locale: "en_CA",
    title: "QR Ordering for Canadian Restaurants & Cafés | OrderNFlow",
    heading: "QR table and pickup ordering for Canadian restaurants",
    description:
      "Take QR table and pickup orders in CAD with GST, HST, PST or QST set for your province. One live kitchen display, split bills, tips and 0% commission.",
    intro:
      "Give each table a QR menu and share a direct pickup link. Choose your province and OrderNFlow sets its sales tax, added at checkout the way Canadian guests expect. Guest, server and pickup orders all arrive on one kitchen display.",
    workflowHeading: "Set up dine-in and pickup for your province",
    steps: [
      { title: "Choose your province", copy: "Pick the Canada preset and your province or territory, for example Ontario (HST 13%), British Columbia (GST and PST) or Quebec (GST and QST). Check the rate on a test bill." },
      { title: "Print table codes and share your pickup link", copy: "Print a QR code for each table and add your pickup link to your website and social profiles. Send a test order through both to see them on the kitchen display." },
      { title: "Split checks and take tips", copy: "Split a table check evenly or by item, turn on optional tips, and settle on your existing card terminal or in cash." },
    ],
    questions: [
      { question: "Does OrderNFlow handle GST, HST, PST and QST?", answer: "Yes. Each province and territory has a preset rate and tax label, such as HST in Ontario or GST and QST in Quebec. Tax is added at checkout. Confirm the settings for your venue with your accountant." },
      { question: "Can guests order in French?", answer: "The guest ordering screens are available in English and French. Dish names and descriptions show the way you enter them." },
      { question: "Is there a commission on pickup orders?", answer: `No. OrderNFlow charges ${MONTHLY_RESTAURANT_PRICE} per location and 0% order commission. Your payment processor's own fees still apply.` },
    ],
    guideSlug: "choose-qr-ordering-software",
    guideLabel: "Read the guide to choosing QR ordering software",
  },
  {
    slug: "australia",
    label: "Australia",
    language: "en-AU",
    hreflang: ["en-AU"],
    countries: ["Australia"],
    locale: "en_AU",
    title: "QR Ordering for Australian Cafés & Restaurants | OrderNFlow",
    heading: "QR table ordering for Australian cafés and restaurants",
    description:
      "Let guests scan, order and reorder from the table in AUD with GST-inclusive prices. Orders go to one live kitchen display. 0% commission, 45-day free trial.",
    intro:
      "Put a QR code on every table, from the brunch rush to the evening shift. Guests order from an AUD menu with GST included, and the kitchen sees the table number, modifiers and notes on one live screen.",
    workflowHeading: "Get through the weekend brunch rush",
    steps: [
      { title: "Set up AUD prices with GST", copy: "Choose the Australia preset for AUD and GST-inclusive prices at 10%. Add your ABN so it shows on receipts, then check a test bill." },
      { title: "Test a table order and a pickup order", copy: "Print a QR code for one table and share your pickup link. Send an order from each and check both on the kitchen display, with prep timers running." },
      { title: "Split the bill and settle", copy: "Split a table bill evenly or by item and settle on your existing EFTPOS terminal or in cash." },
    ],
    questions: [
      { question: "Are menu prices GST-inclusive?", answer: "Yes. The Australia preset shows prices with 10% GST included, and receipts show the GST amount. Adjust the rate per dish if your accountant advises a different treatment." },
      { question: "Do I need new hardware?", answer: "No. OrderNFlow runs in any modern browser, so you can use an existing iPad, Android tablet, laptop or kitchen TV, and keep your current EFTPOS terminal." },
      { question: "How much does it cost?", answer: `${MONTHLY_RESTAURANT_PRICE} per location with 0% order commission, after a 45-day free trial with no card required. Subscription pricing is in USD.` },
    ],
    guideSlug: "how-to-get-guests-to-use-qr-ordering",
    guideLabel: "Read how to get guests using QR ordering",
  },
  {
    slug: "gulf",
    label: "Saudi Arabia, Qatar & Gulf",
    language: "en",
    hreflang: ["en-SA", "en-QA", "en-BH", "en-KW", "en-OM"],
    countries: ["Saudi Arabia", "Qatar", "Bahrain", "Kuwait", "Oman"],
    locale: "en_GB",
    title: "QR Ordering for Saudi, Qatar & Gulf Restaurants | OrderNFlow",
    heading: "QR table ordering for restaurants in Saudi Arabia, Qatar and the Gulf",
    description:
      "QR table and pickup ordering with menus in SAR, QAR, BHD, KWD or OMR, guest screens in English or Arabic and one live kitchen display. 0% commission.",
    intro:
      "From Riyadh and Doha to Manama, Kuwait City and Muscat: give each table a QR menu in your local currency. Guests can switch the ordering screens between English and Arabic, and every order lands on one kitchen display.",
    workflowHeading: "Set up a caf\u00e9 or dining room in the Gulf",
    steps: [
      { title: "Choose your country preset", copy: "Pick your country to set the currency, timezone and VAT treatment, for example 15% VAT in Saudi Arabia, 10% in Bahrain and 5% in Oman. Check a test bill." },
      { title: "Test English and Arabic ordering", copy: "Scan a table code on your phone, switch the guest screens to Arabic and send an order. Check the table, items and notes on the kitchen display." },
      { title: "Settle the way you do today", copy: "Split the bill if asked and settle on your existing card terminal or in cash. In Saudi Arabia, issue the ZATCA e-invoice from your certified system." },
    ],
    questions: [
      { question: "Can guests order in Arabic?", answer: "Yes. The guest ordering screens switch between English and Arabic, with right-to-left layout for Arabic. Dish names and descriptions show the way you enter them." },
      { question: "Does OrderNFlow issue ZATCA e-invoices in Saudi Arabia?", answer: "No. OrderNFlow is not a certified e-invoicing system. Saudi venues use it for QR, waiter and pickup orders, the kitchen display and table bills, and issue ZATCA (FATOORA) e-invoices from their certified system." },
      { question: "Is the subscription billed in local currency?", answer: `Menus and guest bills use your local currency. OrderNFlow subscription pricing is in USD, starting at ${MONTHLY_RESTAURANT_PRICE} per location.` },
    ],
    guideSlug: "toast-square-foodics-alternative-browser-pos",
    guideLabel: "Compare OrderNFlow with Foodics and other POS systems",
  },
] as const;

export function restaurantMarketPath(slug: string) {
  return `/restaurants/${slug}`;
}

export const restaurantLanguageAlternates = {
  en: `${SITE_URL}/`,
  "x-default": `${SITE_URL}/`,
  ...Object.fromEntries(
    restaurantMarkets.flatMap(({ hreflang, slug }) => hreflang.map((code) => [code, `${SITE_URL}${restaurantMarketPath(slug)}`])),
  ),
};

/** Countries the marketing site targets, for schema.org areaServed. */
export const servedCountries = restaurantMarkets.flatMap(({ countries }) => [...countries]);
