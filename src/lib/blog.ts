type BlogSection = {
  title: string;
  paragraphs: string[];
  checklist?: string[];
};

export type BlogFaq = { q: string; a: string };

export type BlogCover = { src: string; alt: string; width: number; height: number };

export type BlogPost = {
  /** Never change: URLs are submitted to Google Search Console. */
  slug: string;
  /** ISO date (YYYY-MM-DD) */
  publishedAt: string;
  /** ISO date (YYYY-MM-DD); bump when the content changes */
  updatedAt: string;
  /** <title> for search results; falls back to `title` (the visible H1) */
  seoTitle?: string;
  title: string;
  description: string;
  keywords: string[];
  /** 40–60 word direct answer shown under the header and quoted by answer engines */
  quickAnswer: string;
  faqs?: BlogFaq[];
  category: string;
  intro: string;
  sections: BlogSection[];
  related: string[];
  /** Pick a scene that matches this article; existing posts fall back to blogCover. */
  cover?: BlogCover;
  sources?: { label: string; url: string }[];
};

/** Earliest date the original guides are known to be live. */
const ORIGINAL_PUBLISHED_AT = "2026-12-06";
const NEW_POSTS_PUBLISHED_AT = "2026-12-07";
const GUIDES_UPDATED_AT = "2026-12-07";
const DUBAI_OWNER_GUIDE_PUBLISHED_AT = "2026-12-15";
const QR_MENU_GUIDE_PUBLISHED_AT = "2026-12-19";
export const BLOG_UPDATED_AT = "2026-12-19";

export const blogCover = {
  src: "https://ik.imagekit.io/jxydeskzlm/cafe-before-service.webp",
  alt: "A barista setting out a menu stand at a café counter before service",
  width: 1440,
  height: 960,
};

/** ImageKit delivers a 1440px, quality-80 copy (~160 KB; WebP/AVIF where the browser accepts it). */
const topicCover = (file: string, alt: string): BlogCover => ({
  src: `https://ik.imagekit.io/jxydeskzlm/${file}?tr=w-1440,q-80`,
  alt,
  width: 1440,
  height: 960,
});

/** Topic covers from docs/BLOG.md. Illustrative generated scenes, not real venues or OrderNFlow screens. */
const covers = {
  qrOrdering: topicCover(
    "AaJzYOnDc940dTL1YdbPjA-AaJzYOnD_GqNdZ8N82-whg.jpg",
    "Illustrative café scene: a guest orders on her phone at a table with a small QR stand while a smiling server waits with a tablet",
  ),
  kitchenDisplay: topicCover(
    "AaJzYOwEgJmzsVDd98GZoQ-AaJzYOwE2Npmirg2Tbpktg.jpg",
    "Illustrative kitchen scene: a chef checks a tablet on a stand at the pass while plated dishes wait under copper lamps",
  ),
  softwareCost: topicCover(
    "AaJzYO6mTbq91HrdfNMPLw-AaJzYO6mdqqx3A-HEX_iag.jpg",
    "Illustrative scene: a café owner reviews figures on a laptop at the counter after closing, with a coffee and notebook",
  ),
  pickupCounter: topicCover(
    "AaJzYPFQPmzT3GyyW3uBiA-AaJzYPFQU1f-1t_dMq_iLw.jpg",
    "Illustrative scene: a food truck cook hands a paper bag order to a customer at golden hour while others queue",
  ),
  menuAdvice: topicCover(
    "AaJzYPQnOe55Hh9XyVF51g-AaJzYPQnohgKsV4dQaJ__g.jpg",
    "Illustrative restaurant scene: a server talks two guests through the menu at a wooden table",
  ),
};

export function coverForPost(post: BlogPost): BlogCover {
  return post.cover ?? blogCover;
}

export const blogPosts: BlogPost[] = [
  {
    slug: "tableside-ordering-qr-and-waiters",
    cover: covers.qrOrdering,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "Tableside Ordering: QR Codes and Waiter Phones in One KDS",
    title: "Tableside ordering with QR codes and waiter phones",
    description: "How restaurants combine QR code table ordering with waiter phone ordering and send both to one kitchen display system, from the first test to a full floor.",
    keywords: ["tableside ordering", "QR code table ordering", "waiter ordering app", "restaurant kitchen display system"],
    quickAnswer: "Tableside ordering works best when guests can scan a table QR code for simple rounds and waiters can enter orders on a phone for anything that needs a conversation. Both routes should use the same menu, the same table number and one kitchen display, so cooks work from a single queue.",
    faqs: [
      { q: "Can guests and waiters order for the same table?", a: "Yes. In OrderNFlow, a QR order and a waiter order for the same table land on the same kitchen display and the same table bill, so staff can settle every round together." },
      { q: "Do I still need waiters if I use QR ordering?", a: "For most venues, yes. Staff handle allergy questions, group pacing and guests who prefer to order in person. QR ordering mainly removes the wait for repeat rounds such as drinks and coffee." },
    ],
    category: "Table service",
    intro: "Tableside ordering lets guests order by scanning a table QR code or asking a waiter who enters the order on a phone. Use the same menu and table reference for both routes so the kitchen can work from one queue. Have staff handle allergy questions and use QR ordering for simple repeat rounds, like another coffee or a drink.",
    sections: [
      {
        title: "Give both order routes the same table reference",
        paragraphs: ["From a phone, a waiter should be able to choose the table, select modifiers and send the order without visiting the counter. A guest opening the table QR should see the same dishes and availability. Send a test ticket from each route and check that the cook can identify the table and distinguish one round from the next."],
      },
      {
        title: "Choose who handles requests that need a conversation",
        paragraphs: ["Keep staff available for allergy questions, unavailable dishes and group orders that need pacing. Give the team a clear place to check service requests. In OrderNFlow, guests can request staff or the bill from the table menu, and waiters can enter orders in Floor mode."],
      },
      {
        title: "Try it on a few tables first",
        paragraphs: ["Use one section for a real shift. Ask the floor lead to watch for duplicate orders and tickets that need clarification. Agree on how staff will handle a guest who starts an order by phone and then calls someone over."],
        checklist: ["Send one waiter order and one QR order from the same table.", "Mark a dish sold out and check both order routes.", "Settle a table with two rounds and check the bill before expanding."],
      },
    ],
    related: ["how-to-get-guests-to-use-qr-ordering", "qr-ordering-vs-restaurant-pos"],
  },
  {
    slug: "allergen-information-digital-menus",
    cover: covers.menuAdvice,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "Allergen Information on Digital and QR Menus: A Workflow",
    title: "How to show allergen information on a digital menu",
    description: "Show the 14 regulated allergens on a digital or QR menu, keep recipe and supplier records current, and alert the kitchen when a guest flags an allergy.",
    keywords: ["allergen menu", "digital menu allergens", "14 allergens", "QR menu allergen information"],
    quickAnswer: "To show allergens on a digital menu, record every ingredient for each dish, including sauces, garnishes and add-ons, then display the declared allergens next to the dish. Let guests flag their own allergy so it reaches the kitchen ticket, and keep staff available for questions. Update the record whenever a supplier or recipe changes.",
    faqs: [
      { q: "Which allergens must restaurants declare in the UK and EU?", a: "The 14 regulated allergens: celery, cereals containing gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree nuts, peanuts, sesame, soya, and sulphur dioxide and sulphites. The US uses a different list of nine major food allergens." },
      { q: "Is a QR menu enough to meet allergen rules?", a: "Not on its own. UK guidance expects written allergen information to be easy to find and backed by staff who can answer questions. Use the digital menu alongside a clear way to ask staff, and check the rules where you trade." },
    ],
    category: "Menu management",
    intro: "Show verified allergen information next to each dish and make it easy to ask staff before ordering. Base the information on a recipe and supplier record that includes sauces, garnishes and add-ons. Update that record and the digital menu whenever an ingredient changes.",
    sections: [
      {
        title: "Track recipes, suppliers and add-ons together",
        paragraphs: ["For each dish, record the sauce, garnish and optional toppings alongside its main ingredients. Give one person responsibility for updating the record after a supplier substitution or recipe change. If a replacement ingredient hasn’t been checked, ask the team to pause the affected item while they confirm it."],
      },
      {
        title: "Make the handoff to the kitchen visible",
        paragraphs: ["Show allergen information close to the dish and make a staff contact route easy to find. In OrderNFlow, guests can select allergens or add an allergy note, and the request appears on the kitchen ticket. Agree on who speaks to the guest and who checks cross-contact risks in the kitchen. A ticket alert supports that conversation."],
      },
      {
        title: "Check the rules for dine-in and pickup",
        paragraphs: ["The UK Food Standards Agency advises making written allergen information easy to find and supporting it with staff conversation. Check the applicable guidance for your location and sales channel, including online pickup and prepacked items. Test the public menu on a phone using a dish with an add-on and a second dish with incomplete information."],
      },
    ],
    related: ["tableside-ordering-qr-and-waiters", "qr-ordering-rollout-mistakes", "uk-eu-restaurant-allergen-vat-qr-menu"],
    sources: [{ label: "Food Standards Agency guidance on allergen information", url: "https://www.gov.uk/government/publications/allergen-information-for-non-prepacked-foods-best-practice" }],
  },
  {
    slug: "qr-ordering-bars-food-trucks-hotels",
    cover: covers.pickupCounter,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "QR Ordering for Bars, Food Trucks and Hotels: Setup Guide",
    title: "QR ordering for bars, food trucks and hotels",
    description: "Where to place QR codes and how to route orders for bar tables, food truck queues and hotel lobby cafés, using table labels, pickup numbers and kitchen tickets.",
    keywords: ["QR ordering for bars", "food truck ordering system", "hotel QR menu", "pickup number ordering"],
    quickAnswer: "Bars should use table-specific QR codes, food trucks should use a pickup number shown on the guest's phone, and hotels should label each lobby or terrace table clearly. The key is matching the identifier a guest sees with the one printed on the kitchen ticket, so the right person delivers each order.",
    faqs: [
      { q: "How do food trucks use QR ordering without tables?", a: "Guests scan one code at the window or in the queue, place their order, then follow a pickup number on their phone. OrderNFlow's online pickup link and pickup display support this flow." },
      { q: "Can a bar send drinks and food to different screens?", a: "Yes. Assign each dish to a station, such as bar or kitchen, and open the kitchen view for that station on each device. A mixed round is split so each team only sees what it prepares." },
    ],
    category: "Venue guides",
    intro: "Use a table number for bar service, a pickup number for a food truck, and clearly labelled areas or tables for a hotel lobby. Match the identifier guests see to the one on the kitchen ticket. That handoff determines where to put each QR code and who delivers the order.",
    sections: [
      {
        title: "Bars and pubs",
        paragraphs: ["Put table-specific codes where guests can reach them after sitting down. Test a mixed round with drinks and food, then check that the right people see the items they need to prepare. Keep age checks and alcohol service decisions with trained staff and follow the rules for your venue."],
      },
      {
        title: "Food trucks and street-food counters",
        paragraphs: ["Put the ordering code where customers can see it before they reach the window. Use a pickup number or name to hand over the right order and tell guests where to wait. For a truck that changes locations, check mobile reception before opening and keep a way to take orders directly when the signal drops."],
      },
      {
        title: "Hotels and shared dining areas",
        paragraphs: ["Pilot one defined area, such as a lobby café or numbered terrace tables. Match table labels on guest signs to the names staff use on shift. Test the longest route from kitchen to guest and check what happens if someone moves seats. Review how that outlet handles card payments and room charges before you expand the setup."],
      },
    ],
    related: ["tableside-ordering-qr-and-waiters", "qr-ordering-rollout-mistakes", "dubai-uae-restaurant-vat-service-charge-pos"],
  },
  {
    slug: "tablet-kitchen-display-setup",
    cover: covers.kitchenDisplay,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "Kitchen Display System on a Tablet: KDS Setup Checklist",
    title: "Set up a kitchen display on a spare tablet",
    description: "Turn a spare iPad or Android tablet into a browser kitchen display system (KDS). Test sound, stations, reconnects and ticket handoff before service.",
    keywords: ["kitchen display system", "KDS tablet", "iPad kitchen display", "browser KDS", "restaurant kitchen screen"],
    quickAnswer: "Any tablet with a modern browser can run a kitchen display system for a small restaurant. Mount it where cooks can read it, keep it on power and the service Wi-Fi, open the kitchen view with a kitchen login, then rehearse a full order, a sound alert and a Wi-Fi reconnect before the first service.",
    faqs: [
      { q: "Do I need special hardware for a kitchen display system?", a: "No. OrderNFlow's KDS runs in a browser, so an iPad, Android tablet, laptop or a TV with a browser can work. Choose a screen large enough to read from the prep position and protect it from heat and water." },
      { q: "What happens to tickets if the kitchen tablet loses Wi-Fi?", a: "The kitchen view reconnects automatically and catches up on open tickets, including ones sent while it was offline. New guest orders need a connection, so keep a phone hotspot as a backup." },
    ],
    category: "Kitchen display",
    intro: "A spare tablet can be enough for a pilot kitchen display. Set it up where cooks can read it while working, protect the cable from heat and water, and have someone use it in a full practice order before relying on it during service.",
    sections: [
      {
        title: "Set up the screen during prep",
        paragraphs: ["Connect the tablet to the same network it will use during service and plug it into a safe power source. Open the kitchen view in the browser using a kitchen account. If your team uses stations, select the station for that device. Play a test sound at the volume you expect to use while equipment and extraction fans are running."],
      },
      {
        title: "Send a ticket with a real modifier",
        paragraphs: ["Order one dish with an add-on and one item for another station. Check that the cook can read the table or pickup number, modifiers and any allergy note. Mark one item ready, then finish the ticket. Confirm when staff see that food is ready to serve or collect."],
      },
      {
        title: "Practise a reconnect",
        paragraphs: ["Disconnect Wi-Fi briefly, then restore it. Check that open tickets are visible after reconnecting, including any sent while the display was disconnected. Decide who checks the status when the screen goes quiet and where the team will record orders during an outage."],
        checklist: ["Check the screen from the usual prep position.", "Confirm the sound after reopening the browser.", "Show the shift lead how to recover a ticket marked served by mistake."],
      },
    ],
    related: ["choose-qr-ordering-software", "qr-ordering-rollout-mistakes"],
  },
  {
    slug: "qr-ordering-vs-restaurant-pos",
    cover: covers.softwareCost,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "QR Ordering vs Restaurant POS: What a Small Café Needs",
    title: "QR ordering vs a restaurant POS for small cafés",
    description: "QR ordering system or full restaurant POS? Compare kitchen tickets, payments, receipts and double entry to choose the right setup for a small café.",
    keywords: ["QR ordering vs POS", "restaurant POS for small cafe", "browser restaurant POS", "cafe ordering system"],
    quickAnswer: "A QR ordering system takes guest orders and sends them to the kitchen, while a restaurant POS also handles payments, refunds and sales records. Small cafés that already have a card terminal often need ordering, a kitchen display and bills more than a new POS. Run a test shift with both to check for double entry.",
    faqs: [
      { q: "Is OrderNFlow a POS or a QR ordering system?", a: "Both, in a browser. It takes QR, waiter and pickup orders, runs a kitchen display, and handles table bills, splits, tips, receipts and end-of-day reports. Card payments stay on your existing terminal, and staff record the payment method." },
      { q: "Can I keep my existing card terminal?", a: "Yes. Keep your current terminal or payment provider and record each payment in OrderNFlow as card, cash or another method. Your provider's own processing fees still apply." },
    ],
    category: "Buying guide",
    intro: "A QR ordering system takes orders and sends them to the kitchen. A restaurant POS can also handle payment capture, refunds and sales records. If your café already has a till, check how many steps staff must repeat when those two systems run side by side.",
    sections: [
      {
        title: "Keep the kitchen and payment decisions explicit",
        paragraphs: ["If orders get missed between the floor and the kitchen, try a shared ticket screen first. If the difficult work is combining payment records, tracking stock or syncing delivery marketplaces, ask a POS vendor to demonstrate those flows with an actual order."],
      },
      {
        title: "Test the two systems together",
        paragraphs: ["OrderNFlow can send QR, waiter and pickup orders to a browser kitchen display while staff take payment on their existing terminal and record it. If your till is the official sales record, test what staff have to enter there. A second entry might be manageable at one counter and too slow across a busy dining room."],
      },
      {
        title: "Run a settlement and refund before committing",
        paragraphs: ["Put through a split bill and a cancelled item. Compare what the guest sees, what the kitchen sees and which records the owner needs at close. Include a card refund in the test if you intend to use an existing processor. Write down who does each step and how they reconcile the two systems."],
      },
    ],
    related: ["restaurant-qr-ordering-cost", "choose-qr-ordering-software", "toast-square-foodics-alternative-browser-pos"],
  },
  {
    slug: "restaurant-qr-ordering-cost",
    cover: covers.softwareCost,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "QR Ordering Cost for Restaurants: Fees, Commission and Hardware",
    title: "How to calculate the cost of restaurant QR ordering",
    description: "Work out the real monthly cost of restaurant QR ordering: subscription, per-order commission, card processing, hardware and staff time, with worked examples.",
    keywords: ["QR ordering cost", "restaurant ordering commission", "zero commission restaurant ordering", "restaurant software pricing"],
    quickAnswer: "The monthly cost of QR ordering is the subscription plus any per-order or percentage commission, card processing fees and hardware. Per-order fees grow with volume, so compare quotes at a typical and a peak month's order count. OrderNFlow charges a flat US$29 per location per month with 0% commission on orders.",
    faqs: [
      { q: "Does OrderNFlow charge commission on orders?", a: "No. OrderNFlow is US$29 per location per month, or US$290 per year, with 0% commission on orders. Your card processor's fees are separate and paid to your provider." },
      { q: "Is there a free trial?", a: "Yes. Every new venue gets a 45-day free trial with full access and no card required." },
    ],
    category: "Costs & pricing",
    intro: "To estimate the monthly cost of QR ordering, add the subscription, any per-order charges, payment processing and hardware costs. Use a typical month’s order count and sales to compare quotes. Include the staff time needed if each QR order has to be entered into a separate till.",
    sections: [
      {
        title: "Calculate the recurring software fee",
        paragraphs: ["Multiply per-location and per-screen fees by the number of sites and screens you’ll actually use. Add fees charged per order or as a percentage of order value. For example, a hypothetical £20 subscription plus 25p per QR order comes to £120 at 400 orders. A hypothetical £49 flat subscription remains £49 at the same volume, before other charges."],
      },
      {
        title: "Add the costs your payment provider charges",
        paragraphs: ["List payment charges separately. An online card payment may have a different fee from a card presented at the counter. Use the quote from your actual provider. Budget for any tablets, mounts, printers, QR signs and initial menu setup the venue needs."],
      },
      {
        title: "Compare the labour on a real shift",
        paragraphs: ["Record whether staff have to type each order into a separate till, and watch how long it takes to fix a cancelled item or close a split bill. Repeat the estimate using a quiet month and a peak month. Check OrderNFlow’s pricing page for its current plan details."],
      },
    ],
    related: ["qr-ordering-vs-restaurant-pos", "choose-qr-ordering-software", "gloriafood-alternative-zero-commission-qr-pos"],
  },
  {
    slug: "choose-qr-ordering-software",
    cover: covers.softwareCost,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "How to Choose QR Ordering Software: A Buyer’s Checklist",
    title: "A restaurant buyer’s checklist for QR ordering software",
    description: "A practical buyer's checklist for restaurant QR ordering software: test modifiers, kitchen screens, guest languages, outages, split bills and payments.",
    keywords: ["best QR ordering software", "QR menu ordering system", "restaurant ordering software checklist", "QR code ordering for restaurants"],
    quickAnswer: "Choose QR ordering software by testing it with a real dish from your menu. Order it with a required option and an extra, follow the ticket on the kitchen screen, then split and settle the bill. Also check guest languages, sold-out items, outage recovery, your local tax and the total monthly cost per location.",
    faqs: [
      { q: "What features should restaurant QR ordering software have?", a: "At minimum: modifiers and extras, sold-out control, a live kitchen display, table bills with split payments, your local tax on receipts, and staff logins. Check that it runs on the devices you already own." },
      { q: "How long should a software trial last?", a: "Long enough to run several real shifts, including a busy one. OrderNFlow's 45-day free trial gives time to test quiet and peak service before you pay." },
    ],
    category: "Buying guide",
    intro: "Test QR ordering software with one real dish from your menu. Send it with a required option and an optional extra, find it on the kitchen screen, then split and settle the bill. Ask the staff who will use each screen to complete their part of the test.",
    sections: [
      {
        title: "Test the guest experience on your own phone",
        paragraphs: ["Scan a table QR, read the dish details, change your options and check the total. Switch the browser to a language your guests use. Confirm which labels translate and whether dish names and descriptions need their own translations. Run the same test with screen zoom and on mobile data."],
      },
      {
        title: "Follow a ticket through the kitchen",
        paragraphs: ["Place an order with both a bar item and a kitchen item. Check whether the venue can direct each item to its station. Try a sold-out dish, a missed sound and a disconnected screen. Ask the vendor to show what staff see when an order can’t be confirmed."],
      },
      {
        title: "Agree what you need before the first shift",
        paragraphs: ["Have the owner confirm payment and reporting arrangements, the chef confirm the food handoff, and floor staff confirm how they handle guests who order in person. Write down the essentials and compare how much setup and daily work each system takes."],
        checklist: ["Complete a QR order and a waiter-entered order.", "Test a split and a cancelled item.", "Get a written quote that matches your location count."],
      },
    ],
    related: ["restaurant-qr-ordering-cost", "tablet-kitchen-display-setup", "toast-square-foodics-alternative-browser-pos"],
  },
  {
    slug: "how-to-get-guests-to-use-qr-ordering",
    cover: covers.qrOrdering,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "How to Get Guests to Use QR Code Ordering at the Table",
    title: "How to get more guests to use table QR ordering",
    description: "Increase QR ordering adoption: where to place table codes, what staff should say, and which numbers to track during a café or restaurant pilot.",
    keywords: ["QR ordering adoption", "table QR code ordering", "contactless ordering restaurant", "QR menu tips"],
    quickAnswer: "Guests use QR ordering more when the code is easy to reach, the sign says what it does, and staff mention it without forcing it. Start with a few tables, keep waiter ordering available, and track scans, completed orders and help requests. Some guests who order first with a waiter will use the QR for the next round.",
    faqs: [
      { q: "What should a table QR code sign say?", a: "Say what happens after the scan, for example “Scan to see the menu and order.” Add how payment works so guests aren't surprised at checkout." },
      { q: "Should I remove paper menus when launching QR ordering?", a: "Not at first. Keep printed menus and waiter ordering during the pilot, then decide based on how many tables actually order by QR and where guests ask for help." },
    ],
    category: "Guest experience",
    intro: "Start with QR ordering on a few tables, tell guests what the code opens, and keep waiter ordering available. A guest who places the first order with a waiter might use the QR for a second round. Track how many tables complete each kind of order before expanding the pilot.",
    sections: [
      {
        title: "Place the code where guests can reach it",
        paragraphs: ["Use a label that explains the action, such as “Scan to see the menu and order.” Check that the code works from the usual seating position, even in low light. Avoid putting it on a curved or glossy surface if that makes it hard to scan."],
      },
      {
        title: "Give the staff a short introduction",
        paragraphs: ["Ask staff to say that guests can order from the code or order with them. Tell people how payment works before they get to checkout. Watch a few guests use the menu and note when they look for staff, pause over a price, or back out of the cart."],
      },
      {
        title: "Track useful numbers over a few shifts",
        paragraphs: ["Count tables offered the option, tables that send an order by QR and tables that try the QR but need help. Separate first orders from repeat rounds. If scans rarely turn into orders, fix the biggest obstacle you observed and run another shift before expanding the pilot."],
      },
    ],
    related: ["tableside-ordering-qr-and-waiters", "qr-ordering-rollout-mistakes"],
  },
  {
    slug: "qr-ordering-rollout-mistakes",
    cover: covers.qrOrdering,
    publishedAt: ORIGINAL_PUBLISHED_AT,
    updatedAt: GUIDES_UPDATED_AT,
    seoTitle: "5 QR Ordering Rollout Mistakes and How to Avoid Them",
    title: "Five QR ordering rollout mistakes restaurants can prevent",
    description: "Avoid five common QR ordering rollout mistakes: unchecked table codes, unowned tickets, stale menus, unclear payment instructions and no outage plan.",
    keywords: ["QR ordering rollout", "QR ordering mistakes", "restaurant QR code setup", "launch QR ordering"],
    quickAnswer: "Five avoidable QR ordering rollout mistakes are printing codes before checking table numbers, leaving new tickets without an owner, letting the menu go stale during service, unclear payment instructions, and having no outage plan. Rehearse each handoff during a quiet period and give the shift lead a short pre-service checklist.",
    faqs: [
      { q: "How long does it take to roll out QR ordering?", a: "Setup can take minutes, but plan at least one quiet-shift rehearsal before relying on it. In OrderNFlow, most venues create a venue, paste the menu, print a table QR and send a test ticket in about five minutes." },
      { q: "What should staff do if the internet goes down?", a: "Take orders on paper with the time and table, then reconcile them with the digital queue once screens reconnect so nothing is cooked twice." },
    ],
    category: "Rollout",
    intro: "A QR rollout touches the table, the kitchen and the counter. Rehearse the handoffs while it’s quiet, then give the shift lead a short checklist they can use before doors open.",
    sections: [
      { title: "1. Printing codes before checking table numbers", paragraphs: ["Take a phone around the room and scan each printed card. Compare the table number on the phone with the label on the kitchen ticket. Repeat this after moving or renumbering a table."] },
      { title: "2. Leaving new tickets without an owner", paragraphs: ["Assign someone to watch each screen and route tickets to the right station. Check the sound and screen placement with the kitchen running at normal volume."] },
      { title: "3. Letting the menu get stale during service", paragraphs: ["Agree on who marks dishes sold out and how they communicate substitutions. Check the visible menu after a change, then review what happens to a guest’s cart if it already contains the dish."] },
      { title: "4. Leaving guests unsure how to pay", paragraphs: ["Use the same payment instructions on the table sign, menu and staff briefing. Run a test order from a guest phone and check the payment instructions at the end of the flow."] },
      { title: "5. Skipping an outage rehearsal", paragraphs: ["Rehearse how staff will take orders while a screen reconnects. After service, agree on who reconciles any manually recorded tickets so they aren’t sent to the kitchen twice."] },
    ],
    related: ["tablet-kitchen-display-setup", "how-to-get-guests-to-use-qr-ordering"],
  },
  {
    slug: "gloriafood-alternative-zero-commission-qr-pos",
    cover: covers.softwareCost,
    publishedAt: NEW_POSTS_PUBLISHED_AT,
    updatedAt: NEW_POSTS_PUBLISHED_AT,
    seoTitle: "GloriaFood Alternative: Zero-Commission QR Ordering and KDS",
    title: "A GloriaFood alternative with zero-commission QR ordering and a kitchen display",
    description: "Need a GloriaFood alternative? Compare commission-free online ordering with a browser POS that adds QR table ordering, a KDS, split bills and tax receipts.",
    keywords: ["GloriaFood alternative", "zero commission online ordering", "commission-free restaurant ordering", "QR table ordering", "restaurant KDS"],
    quickAnswer: "A good GloriaFood alternative keeps online ordering commission-free and adds what dine-in service needs: table QR ordering, waiter orders, a live kitchen display, split bills and tax-ready receipts. OrderNFlow does this in any browser for a flat US$29 per location per month, with 0% commission and a 45-day free trial.",
    faqs: [
      { q: "Is OrderNFlow commission-free?", a: "Yes. OrderNFlow charges a flat subscription per location and takes 0% commission on orders. Payment processing fees from your card provider are separate." },
      { q: "Can I take pickup orders from my website?", a: "Yes. Turn on online pickup in Settings and add the pickup link to your website or social profiles. Guests follow their order with a pickup number on their phone." },
      { q: "Does it work for dine-in as well as pickup?", a: "Yes. Guests can order from a table QR code, waiters can order from a phone, and every order lands on the same kitchen display and table bill." },
    ],
    category: "Comparisons",
    intro: "GloriaFood helped make commission-free online ordering popular with independent restaurants. If you’re comparing alternatives, start with the orders your venue takes every day: pickup from your website, dine-in tables, or both. The right tool covers those orders without adding a percentage fee or extra hardware.",
    sections: [
      {
        title: "Decide which orders the tool must handle",
        paragraphs: ["List the order types you take in a normal week: website pickup, table orders, waiter orders and phone orders. A widget built mainly for online pickup and delivery can leave dine-in tables on paper. If most of your revenue comes from the dining room, test table QR ordering and waiter ordering as carefully as the website link."],
      },
      {
        title: "Check the full monthly cost, not just the headline price",
        paragraphs: ["Free ordering tools often charge for add-ons such as online payments, branded apps or marketing features. Add up the plan, any add-ons, card processing and hardware for a typical month. OrderNFlow is a flat US$29 per location per month, or US$290 per year, with 0% commission on orders. Your card provider’s fees still apply."],
      },
      {
        title: "Follow one order from guest to kitchen",
        paragraphs: ["Place a pickup order from the public link and a table order from a QR code. Watch both tickets arrive on the kitchen display, mark them ready, and check what the guest sees. Then settle a table with a split bill and a tip, and print the receipt with your tax number."],
        checklist: ["Send one pickup order and one table QR order.", "Mark a dish sold out and confirm both routes hide it.", "Split a table bill and print a tax-ready receipt.", "Compare a typical month’s total cost with your current setup."],
      },
      {
        title: "Know what OrderNFlow leaves out",
        paragraphs: ["OrderNFlow focuses on ordering, the kitchen and the bill. It doesn’t manage inventory, recipes or payroll, doesn’t connect to delivery marketplaces, and doesn’t process cards itself: payments stay on your existing terminal, with an optional payment link for guests. If any of those are must-haves, add them to your comparison."],
      },
    ],
    related: ["restaurant-qr-ordering-cost", "toast-square-foodics-alternative-browser-pos"],
  },
  {
    slug: "toast-square-foodics-alternative-browser-pos",
    cover: covers.softwareCost,
    publishedAt: NEW_POSTS_PUBLISHED_AT,
    updatedAt: NEW_POSTS_PUBLISHED_AT,
    seoTitle: "Toast, Square or Foodics Alternative: Is a Browser POS Enough?",
    title: "Toast, Square or Foodics alternative: when a browser POS is enough",
    description: "Comparing Toast, Square and Foodics? See when a browser-based restaurant POS with QR ordering and a kitchen display is enough, and when it isn’t.",
    keywords: ["Toast alternative", "Square for Restaurants alternative", "Foodics alternative", "browser restaurant POS", "cloud POS for small restaurants"],
    quickAnswer: "A browser POS is enough when you mainly need table and pickup ordering, a kitchen display, bills, tips and local tax receipts, and you already have a card terminal. Full platforms like Toast, Square and Foodics suit venues that want bundled payments, inventory or dedicated hardware. Compare total monthly cost, contracts and setup time.",
    faqs: [
      { q: "Is OrderNFlow a full replacement for Toast or Square?", a: "For ordering, the kitchen display, bills, tips and receipts, yes. It doesn’t process card payments itself or manage inventory and payroll, so venues that rely on those features may still need another system." },
      { q: "Do I need to buy hardware?", a: "No. OrderNFlow runs in any modern browser on the phones, tablets, laptops or kitchen TV you already own." },
      { q: "Is there a long-term contract?", a: "No. After the 45-day free trial you pay monthly or yearly per location, with no long-term contract." },
    ],
    category: "Comparisons",
    intro: "Toast, Square and Foodics are full restaurant platforms with payments, hardware and back-office tools. Many small cafés, pubs and restaurants use only part of that. Before signing up, list the jobs your team does every shift and check whether a browser-based POS on your existing devices covers them.",
    sections: [
      {
        title: "Know what each platform is built around",
        paragraphs: ["Toast serves restaurants in the US, Canada, the UK and Ireland and pairs its software with its own payment processing and hardware. Square for Restaurants is built around Square payments. Foodics is a cloud restaurant POS used across Saudi Arabia, the UAE and the wider Middle East. Plans, fees and markets change, so ask each vendor for a written quote for your location."],
      },
      {
        title: "When a browser POS is enough",
        paragraphs: ["A browser POS fits venues that want QR code table ordering, waiter ordering, a kitchen display system, table bills with split payments and tips, and receipts with local VAT, GST or sales tax, on the tablets and phones they already own. OrderNFlow covers those jobs for a flat US$29 per location per month, with no hardware contract and 0% commission on orders."],
      },
      {
        title: "When you need a full platform",
        paragraphs: ["Choose a full platform if you need card processing on the same screen, inventory and recipe costing, payroll or delivery-marketplace integrations. OrderNFlow deliberately leaves those out to stay simple, and card payments stay on your existing terminal."],
      },
      {
        title: "Run the same test on every option",
        paragraphs: ["Use the same menu for each tool so the comparison is fair, and time how long setup takes from creating the venue to the first test ticket."],
        checklist: ["Price one location for 12 months, including hardware and processing.", "Send a QR order and a waiter order to the kitchen screen.", "Split a table bill by item and add a tip.", "Print a receipt with your tax number and check the tax lines.", "Ask how long the contract runs and how to cancel."],
      },
    ],
    related: ["qr-ordering-vs-restaurant-pos", "choose-qr-ordering-software"],
  },
  {
    slug: "dubai-uae-restaurant-vat-service-charge-pos",
    cover: covers.menuAdvice,
    publishedAt: NEW_POSTS_PUBLISHED_AT,
    updatedAt: NEW_POSTS_PUBLISHED_AT,
    seoTitle: "Dubai and UAE Restaurant VAT, Service Charge and Municipality Fee",
    title: "Dubai and UAE restaurant VAT, service charge and municipality fee: a POS setup guide",
    description: "Set up a Dubai or UAE restaurant POS for 5% VAT, service charge and the municipality fee, with VAT-inclusive menu prices and tax invoices showing your TRN.",
    keywords: ["UAE restaurant VAT", "Dubai municipality fee restaurant", "service charge Dubai restaurant", "UAE tax invoice TRN", "restaurant POS Dubai"],
    quickAnswer: "UAE restaurants charge 5% VAT, and menu prices shown to guests should include VAT. Hotel and some licensed outlets in Dubai may also add a service charge and a municipality fee. Your POS should show each charge as its own bill line, apply VAT correctly, and print a tax invoice with your TRN.",
    faqs: [
      { q: "What is the VAT rate for restaurants in the UAE?", a: "The standard rate is 5%, in place since January 2018, and most restaurant food and drink is standard-rated. Check with the Federal Tax Authority or a registered tax agent for your case." },
      { q: "Is VAT charged on a service charge in Dubai?", a: "A service charge added to the bill generally forms part of the taxable supply, so VAT applies to it. Other fees can be treated differently, which is why OrderNFlow lets you choose whether fees are taxed. Confirm with your tax agent." },
      { q: "Can OrderNFlow print my TRN on receipts?", a: "Yes. Enter your TRN as the tax number in Settings. Receipts show a TAX INVOICE heading, the tax number, each fee line and the VAT amount." },
    ],
    category: "Tax & compliance",
    intro: "Restaurant bills in the UAE can carry several lines: food and drink, VAT and, in some outlets, a service charge and a municipality fee. Getting them right matters for guests and for your VAT return. This guide covers what to configure in your POS and what to confirm with your accountant before you open.",
    sections: [
      {
        title: "Show VAT-inclusive menu prices",
        paragraphs: ["The UAE standard VAT rate is 5%, and prices shown to consumers are expected to include VAT. Set your venue to tax-inclusive pricing so the menu price is what the guest pays and the bill shows the VAT portion separately. AED amounts use two decimal places (fils)."],
      },
      {
        title: "Set up the service charge and municipality fee",
        paragraphs: ["Whether you may add a service charge or a municipality fee depends on your outlet type and licence, and the rules differ between hotel outlets and standalone restaurants and between emirates. If your outlet applies them, enter each as a percentage so it appears as its own bill line. In OrderNFlow the service charge applies to table orders only, and you choose whether VAT is calculated on fees. Confirm both settings with your tax agent."],
      },
      {
        title: "Print a compliant tax invoice",
        paragraphs: ["A UAE tax invoice generally needs the words “Tax Invoice”, your Tax Registration Number (TRN), the date and the VAT amount. Add your TRN as the tax number in Settings and OrderNFlow prints it on receipts under a TAX INVOICE heading, with each fee on its own line. Check the Federal Tax Authority’s current requirements, including the rules for simplified tax invoices."],
        checklist: ["Set the currency to AED and pricing to tax-inclusive at 5%.", "Enter your TRN as the tax number.", "Add a service charge and municipality fee only if your outlet applies them.", "Print a test bill and review it with your accountant."],
      },
      {
        title: "Handle mixed menus and takeaway",
        paragraphs: ["If some items need a different rate, set a per-dish tax rate. You can also set a separate takeaway rate, and the service charge isn’t added to pickup orders."],
      },
    ],
    related: ["toast-square-foodics-alternative-browser-pos", "choose-qr-ordering-software"],
    sources: [{ label: "UAE Federal Tax Authority", url: "https://tax.gov.ae/en/" }],
  },
  {
    slug: "uk-eu-restaurant-allergen-vat-qr-menu",
    cover: covers.menuAdvice,
    publishedAt: NEW_POSTS_PUBLISHED_AT,
    updatedAt: NEW_POSTS_PUBLISHED_AT,
    seoTitle: "UK and EU Restaurant QR Menus: Allergens and VAT Done Right",
    title: "UK and EU restaurant QR menus: allergens and VAT done right",
    description: "Run a QR menu in the UK or EU that shows the 14 allergens, handles dine-in and takeaway VAT, and prints VAT receipts. A practical setup checklist.",
    keywords: ["UK restaurant QR menu", "14 allergens menu", "restaurant VAT UK takeaway", "EU restaurant VAT", "allergen QR menu UK"],
    quickAnswer: "In the UK and EU, a QR menu should show the 14 regulated allergens for each dish and make it easy to ask staff. VAT depends on what you sell and how: in the UK, dine-in and hot takeaway are standard-rated, while most cold takeaway food is zero-rated. Some EU countries also require a certified till.",
    faqs: [
      { q: "Do UK restaurants have to list allergens on the menu?", a: "Not necessarily on the menu itself, but customers must be able to get accurate allergen information for food that isn’t prepacked. The Food Standards Agency recommends written information, such as a QR menu, backed by staff who can answer questions." },
      { q: "What VAT rate applies to restaurant takeaway in the UK?", a: "Hot takeaway food is standard-rated at 20%. Most cold takeaway food is zero-rated, with exceptions such as confectionery, crisps and soft drinks. HMRC’s VAT Notice 709/1 has the details." },
      { q: "Can I use a QR ordering system in Germany or France?", a: "Yes, for ordering and the kitchen. Both countries require certified till software for sales (a TSE in Germany, NF525 in France), so ring each sale through your certified till. OrderNFlow isn’t a certified fiscal till." },
      { q: "Is VAT due on a service charge in the UK?", a: "VAT is due on a compulsory service charge but generally not on a genuinely optional one. Check HMRC guidance or ask an accountant about your setup." },
    ],
    category: "Tax & compliance",
    intro: "UK and EU guests expect clear allergen information and accurate VAT on the bill. A QR menu can help with both, as long as someone maintains the data behind it and staff stay part of the conversation. This guide covers what to set up before your first service.",
    sections: [
      {
        title: "Declare the 14 allergens for every dish",
        paragraphs: ["UK and EU rules name 14 allergens that food businesses must be able to tell customers about: celery, cereals containing gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree nuts, peanuts, sesame, soya, and sulphur dioxide and sulphites. Record them for every dish, including sauces and add-ons. In OrderNFlow, dishes without a declaration show “please ask staff”, and a guest’s allergy appears as an alert on the kitchen ticket."],
      },
      {
        title: "Keep staff in the conversation",
        paragraphs: ["For food that isn’t prepacked, UK guidance lets you give allergen information in writing or verbally, as long as guests can easily find out how to get it. Use the QR menu for the written information and keep a clear prompt to speak to staff. Food prepacked for direct sale, such as sandwiches packed on site, needs a full ingredients label with allergens emphasised under Natasha’s Law."],
      },
      {
        title: "Set VAT by dish and by order type",
        paragraphs: ["In the UK, food eaten on the premises and hot takeaway food are standard-rated at 20%, while most cold takeaway food is zero-rated. EU countries set their own rates; France, for example, applies 10% to restaurant meals and 20% to alcoholic drinks. In OrderNFlow, set a default rate for the venue, a per-dish rate for exceptions, and a separate takeaway rate for pickup orders."],
      },
      {
        title: "Check whether your country needs a certified till",
        paragraphs: ["Several EU countries require sales to go through certified till software: Germany’s KassenSichV requires a certified TSE, France requires NF525-compliant software, Italy uses registered telematic tills, and Spain is introducing VeriFactu. The UK, Ireland and the Netherlands have no such requirement. In certified-till countries, use OrderNFlow for QR ordering, the kitchen display and table bills, and ring each sale through your certified till."],
      },
      {
        title: "Print a VAT receipt",
        paragraphs: ["Add your VAT number in Settings so it prints on every receipt with the VAT amount. If you add a discretionary service charge, make it clear on the menu and the bill that it is optional."],
        checklist: ["Declare allergens for every dish, including add-ons.", "Check that undeclared dishes say “please ask staff”.", "Set the venue to VAT-inclusive pricing.", "Set per-dish and takeaway rates, then print a test receipt."],
      },
    ],
    related: ["allergen-information-digital-menus", "dubai-uae-restaurant-vat-service-charge-pos"],
    sources: [
      { label: "Food Standards Agency guidance on allergen information", url: "https://www.gov.uk/government/publications/allergen-information-for-non-prepacked-foods-best-practice" },
      { label: "HMRC VAT Notice 709/1: catering and takeaway food", url: "https://www.gov.uk/guidance/catering-takeaway-food-and-vat-notice-7091" },
      { label: "Regulation (EU) No 1169/2011 on food information to consumers", url: "https://eur-lex.europa.eu/eli/reg/2011/1169/oj" },
    ],
  },
  {
    slug: "dubai-cafe-small-restaurant-problems-ordering-system",
    cover: covers.qrOrdering,
    publishedAt: DUBAI_OWNER_GUIDE_PUBLISHED_AT,
    updatedAt: DUBAI_OWNER_GUIDE_PUBLISHED_AT,
    seoTitle: "Dubai Café and Small Restaurant Problems, and How to Fix Them",
    title: "Running a café or small restaurant in Dubai: 7 everyday problems and how to fix them",
    description: "Delivery app commissions, lunch rushes, VAT bills, Arabic-speaking guests and split bills: practical fixes for Dubai and UAE café and small restaurant owners.",
    keywords: [
      "Dubai café owner",
      "small restaurant Dubai",
      "Talabat commission alternative",
      "QR ordering Dubai",
      "restaurant POS UAE",
      "direct ordering Dubai restaurant",
      "Arabic QR menu",
      "café ordering system UAE",
    ],
    quickAnswer: "Small cafés and restaurants in Dubai most often lose money to delivery app commissions, slow ordering at peak times, short staff and bill mistakes. The fixes are direct pickup ordering for regulars, QR ordering at tables, one kitchen screen for every order, VAT-inclusive AED pricing and bills that split cleanly.",
    faqs: [
      {
        q: "How much commission do delivery apps take from restaurants in Dubai?",
        a: "Rates are negotiated per restaurant and aren’t published. Dubai restaurant owners told The National and Khaleej Times in 2020 that aggregators took about 25 to 35% of each order. Check your own contract and compare it with your margin per dish.",
      },
      {
        q: "Should a small Dubai café leave Talabat or Deliveroo?",
        a: "Usually not. Delivery apps bring new customers you wouldn’t reach otherwise. A common approach is to stay listed for discovery and give regulars a direct pickup link, so repeat orders don’t pay commission.",
      },
      {
        q: "Do UAE guests use QR code menus?",
        a: "Yes, QR menus are common in Dubai cafés and restaurants. Some guests still prefer to order from a person, so keep staff available and let waiters take orders on a phone into the same kitchen screen.",
      },
      {
        q: "Can guests see the menu in Arabic?",
        a: "OrderNFlow guest screens are available in English and Arabic (right to left), plus French and Spanish. Dish names and descriptions appear as you type them, so you can write them in both English and Arabic.",
      },
      {
        q: "Does OrderNFlow take a commission on orders?",
        a: "No. OrderNFlow is US$29 per location per month or US$290 per year, with a 45-day free trial and no card needed. Your own card terminal fees still apply.",
      },
    ],
    category: "Running a venue",
    intro: "Dubai has well over ten thousand restaurants and cafés, and a small independent venue competes with chains, hotel outlets and delivery-only kitchens on the same street. Rent and staff costs are high, so every lost order and every slow table hurts. These are the seven problems owners raise most often, what people usually try, and how to fix each one, with or without new software.",
    sections: [
      {
        title: "1. Delivery app commissions eat the margin",
        paragraphs: [
          "Talabat, Deliveroo, Careem and Noon bring customers, but each order carries a commission. In 2020, Dubai restaurant owners reported paying aggregators about 25 to 35% per order, and today’s rates are still negotiated privately. On a dish with a 30% margin, that can leave almost nothing.",
          "What owners usually try: raising prices on the app, running their own delivery, or taking orders over WhatsApp and the phone. App price rises can cost ranking, own delivery needs riders and insurance, and WhatsApp orders are easy to miss during a rush.",
          "The fix: stay on the apps for discovery, then move repeat customers to direct pickup. Put a pickup link on your Instagram bio, Google Business Profile and takeaway bags. In OrderNFlow, pickup orders land on the same kitchen screen as table orders, a counter screen shows guests when their order is ready, and you pay no commission on them.",
        ],
      },
      {
        title: "2. The lunch rush is slower than it should be",
        paragraphs: [
          "Office areas such as Business Bay, DIFC and JLT get most of their trade in a short lunch window. If guests wait five minutes to order and five more to pay, tables don’t turn and walk-ins leave.",
          "What owners usually try: more staff at peak times, or a counter-order model. Extra staff cost visas, housing and salary all month, and counter queues push people away when the line is out the door.",
          "The fix: let guests order and ask for the bill from a QR code on the table while staff focus on food and service. With OrderNFlow, each table has its own QR code, the order goes straight to the kitchen screen, and a request-bill button tells staff a table is ready to pay.",
        ],
      },
      {
        title: "3. Orders get lost between the floor and the kitchen",
        paragraphs: [
          "Paper tickets fall off the rail, waiters forget a modifier, and a WhatsApp order never reaches the kitchen. In a small venue, one remade dish can wipe out the profit on the table.",
          "What owners usually try: a printed ticket system, or a large POS with kitchen printers. Paper doesn’t show what’s late, and big POS setups often need their own hardware and a contract.",
          "The fix: one kitchen display for every order type. OrderNFlow shows table QR, waiter and pickup orders on one live screen on any tablet or laptop, with stations, all-day counts, sound alerts and modifiers on every ticket.",
        ],
      },
      {
        title: "4. Guests speak many languages",
        paragraphs: [
          "Dubai’s guests come from all over the world, and many read Arabic more comfortably than English. A menu only in English slows ordering and causes mistakes with allergies and add-ons.",
          "What owners usually try: printing menus in two languages and reprinting every price change, or relying on staff who speak several languages.",
          "The fix: a digital menu that changes the moment you edit it. OrderNFlow’s guest screens are available in English and Arabic (right to left), and you can write dish names and descriptions in both. Guests can add allergy notes, which show as an alert on the kitchen ticket.",
        ],
      },
      {
        title: "5. Bills with VAT, service charge and fees confuse guests",
        paragraphs: [
          "UAE menu prices shown to consumers should include 5% VAT, and some outlets also add a service charge or a municipality fee. Hand-written bills and basic tills get these lines wrong, and guests notice.",
          "The fix: set the currency to AED with VAT-inclusive pricing, add your TRN as the tax number, and add a service charge or municipality fee only if your outlet applies them. OrderNFlow prints each charge as its own line under a TAX INVOICE heading. Our UAE VAT guide covers the setup in detail; confirm your case with your tax agent.",
        ],
      },
      {
        title: "6. Splitting the bill takes too long",
        paragraphs: [
          "Groups of friends and colleagues often want to pay separately, by card or cash, sometimes with a tip. Working it out on a calculator at the table slows the evening and leads to mistakes.",
          "The fix: split the table bill equally or by item, take part-payments and add a tip of 10, 15, 18 or 20% or a custom amount. Guests still pay on your existing card terminal or in cash, so you keep your bank rates.",
        ],
      },
      {
        title: "7. Software costs and contracts are too heavy for one location",
        paragraphs: [
          "Many restaurant POS systems are built for chains, with hardware bundles, setup fees and long contracts. For a single café, that can be more than the problem it solves.",
          "What owners usually try: free QR menu generators, which show a menu but don’t send orders to the kitchen, or keeping paper and WhatsApp until the venue grows.",
          "The fix: pick a system that runs in the browser on devices you already own, with no contract. OrderNFlow is US$29 per location per month or US$290 per year with 0% commission, and the 45-day free trial needs no card. It doesn’t include inventory, payroll or delivery-app integrations, so pair it with those tools if you need them.",
        ],
        checklist: [
          "List your top three problems from last week’s service.",
          "Work out what one delivery app order really earns after commission.",
          "Put a direct pickup link on Instagram, Google and your takeaway bags.",
          "Add a QR code to each table and train staff to point guests to it.",
          "Set AED, 5% VAT-inclusive pricing and your TRN, then print a test bill.",
          "Run one lunch service on the new setup before changing anything else.",
        ],
      },
    ],
    related: ["dubai-uae-restaurant-vat-service-charge-pos", "how-to-get-guests-to-use-qr-ordering", "restaurant-qr-ordering-cost"],
    sources: [
      {
        label: "The National: Dubai restaurants say delivery apps must reduce their charges (April 2020)",
        url: "https://www.thenationalnews.com/lifestyle/food/too-big-a-bite-dubai-restaurants-say-delivery-apps-must-reduce-their-charges-1.1009417",
      },
      {
        label: "Khaleej Times: Commission rates by delivery apps proving costly to UAE restaurants (April 2020)",
        url: "https://www.khaleejtimes.com/business/local/commission-rates-by-delivery-apps-proving-costly-to-uae-restaurants",
      },
      { label: "UAE Federal Tax Authority", url: "https://tax.gov.ae/en/" },
    ],
  },
  {
    slug: "how-to-make-qr-code-menu-restaurant",
    // Temporary: replace with a dedicated menu-building cover (see docs/BLOG.md) before promoting the post.
    cover: covers.menuAdvice,
    publishedAt: QR_MENU_GUIDE_PUBLISHED_AT,
    updatedAt: QR_MENU_GUIDE_PUBLISHED_AT,
    seoTitle: "How to Make a QR Code Menu for Your Restaurant, Step by Step",
    title: "How to make a QR code menu guests can order from: a step-by-step guide",
    description: "Turn your paper or PDF menu into a QR code menu guests can order from: import dishes, add options, allergens and phone photos, then print table QR codes.",
    keywords: [
      "how to make a QR code menu",
      "QR code menu for restaurant",
      "PDF menu to QR code",
      "digital menu with photos",
      "QR menu ordering",
      "table QR code size",
      "QR menu Dubai",
      "Arabic English digital menu",
    ],
    quickAnswer: "To make a QR code menu guests can order from, import your existing menu into a QR ordering system, add options, extras and allergens to the dishes that need them, add a few phone photos, then print one QR code per table. Before opening, scan each code from a guest’s seat and send a test order to the kitchen.",
    faqs: [
      {
        q: "What is the difference between a QR menu and a QR ordering menu?",
        a: "A basic QR menu opens a PDF or web page that guests can only read. A QR ordering menu lets guests choose dishes and options and send the order straight to the kitchen, linked to their table. Both start with a scan; only the second removes the wait to order.",
      },
      {
        q: "Can I make a QR code menu for free?",
        a: "Free QR generators can link a code to a PDF of your menu, which works for viewing. Ordering from the table needs software that receives orders. OrderNFlow has a 45-day free trial with no card, then costs US$29 per location per month with 0% commission on orders.",
      },
      {
        q: "Can I use my existing PDF menu?",
        a: "Yes. Copy the text from the PDF, spreadsheet or old ordering system and paste it into OrderNFlow’s menu import. Put each category on its own line ending with a colon, then each dish with its price. A preview shows what will be imported before you save.",
      },
      {
        q: "Do I need to reprint QR codes when prices change?",
        a: "No. Each table QR opens your live menu, so price changes, new dishes and sold-out items show the moment you save them. Reprint only if you replace a table’s code, for example after a printed code is copied or damaged.",
      },
      {
        q: "How big should a table QR code be?",
        a: "Big enough to scan from the guest’s usual seat without leaning over. As a rough guide, keep it at least about 3 cm wide on a table card and larger on a wall or window. Print it with a white margin and test it in your actual lighting.",
      },
      {
        q: "Do I need a photo for every dish?",
        a: "No. Start with your best sellers and the dishes guests ask about most. Photos taken on a phone near a window are enough, as long as the dish looks the way it is actually served.",
      },
      {
        q: "Can guests read the menu in Arabic?",
        a: "OrderNFlow guest screens are available in English, Arabic (right to left), French and Spanish. Dish names and descriptions appear as you write them, so in Dubai and the wider UAE many venues write both the English and Arabic name.",
      },
    ],
    category: "Menu management",
    intro: "Most cafés and small restaurants already have a menu: a printed card, a PDF on Instagram or a spreadsheet of prices. You don’t need to rebuild it to start taking orders from the table. This guide walks through turning that menu into a QR code menu guests can order from, in six steps, with the details that stop problems on the first busy shift.",
    sections: [
      {
        title: "First, decide which kind of QR menu you need",
        paragraphs: [
          "A view-only QR menu is a code that opens a PDF or a web page. It replaces paper, but guests still wait for a waiter to take the order. A QR ordering menu lets the guest choose dishes and options, then sends the order to the kitchen with the table number on it.",
          "If your problem is reprinting menus, a view-only menu may be enough. If your problem is waiting time, missed orders or short staff at peak hours, you need ordering. The rest of this guide covers the ordering kind, using OrderNFlow as the example. The same steps apply to most systems.",
        ],
      },
      {
        title: "Step 1: Get your menu into one clean list",
        paragraphs: [
          "Copy the text of your current menu from wherever it lives: the PDF, your website, a spreadsheet or an old ordering system. Put each category on its own line ending with a colon, such as “Breakfast:”, then one dish per line followed by its price, such as “Shakshuka 38”.",
          "In OrderNFlow, paste that list into the menu import. It reads prices written as 38, 38.00, AED 38 or £12.50, and rows copied from a spreadsheet or CSV. A live preview shows every dish it found and lists any lines it skipped, so you can fix them before importing.",
          "Use the prices guests actually pay. In the UAE, menu prices shown to consumers should include 5% VAT; in the UK, prices shown to consumers normally include VAT too.",
        ],
      },
      {
        title: "Step 2: Add options, extras and allergens where they matter",
        paragraphs: [
          "Look for the questions staff ask at the table, like “Which milk?”, “How would you like it cooked?” or “Any extra cheese?”. Each one becomes an option group on the dish. Mark choices that must be made, such as size or doneness, as required, and give paid extras their own price.",
          "Then record allergens for each dish, including sauces, garnishes and add-ons. Guests can flag their own allergy when ordering, and the note shows on the kitchen ticket. Keep staff available for allergy questions: a digital menu supports that conversation but doesn’t replace it.",
        ],
      },
      {
        title: "Step 3: Add dish photos you can take on a phone",
        paragraphs: [
          "Photos help guests choose, especially for dishes with unfamiliar names. You don’t need a photographer. Start with your five to ten best sellers.",
          "Shoot during a quiet hour next to a window, without the flash. Put the plate on a plain table, take the photo from directly above for flat dishes such as pizza and bowls, or from a low angle for burgers, drinks and desserts, and use the same angle for similar dishes so the menu looks consistent. Photograph the dish as it is really served, so the plate that arrives matches the picture.",
          "In OrderNFlow, open the dish and choose Photo. The image is resized and compressed on the phone before it uploads, so the menu stays quick on mobile data, and location data is removed from the file.",
        ],
        checklist: [
          "Use daylight from a window and turn the flash off.",
          "Clear the background: no bottles, cables or receipts.",
          "Wipe drips off the rim of the plate before shooting.",
          "Keep the whole dish in the frame with a little space around it.",
        ],
      },
      {
        title: "Step 4: Write dish names guests understand",
        paragraphs: [
          "Guests read a QR menu on a small screen, often in a second language. Keep names short, then add a one-line description with the main ingredients. Avoid names that only your regulars understand, or explain them in the description.",
          "In Dubai and the wider UAE, many guests read Arabic more comfortably than English. OrderNFlow’s guest screens switch to Arabic (right to left), French and Spanish, and your dish names and descriptions appear as you type them, so write both languages where it helps, for example “Chicken shawarma plate / صحن شاورما دجاج”.",
        ],
      },
      {
        title: "Step 5: Create one QR code per table and print it",
        paragraphs: [
          "Each table should have its own code, so orders reach the kitchen with the right table number. In OrderNFlow, add your tables under Tables & QR, then download each table’s QR as a high-resolution PNG and print it on a table card, sticker or stand.",
          "Place the code where a seated guest can scan it without leaning over, and avoid curved or glossy surfaces that reflect light. Add one line that says what the code does, such as “Scan to see the menu and order”, and how guests pay. If a code is damaged or copied, use Replace QR: the old code stops working and you print the new one.",
          "Because the code opens your live menu, you won’t need to reprint for price changes or new dishes. Changes show as soon as you save, and dishes marked sold out disappear from guests’ screens.",
        ],
      },
      {
        title: "Step 6: Test one order from table to kitchen",
        paragraphs: [
          "Before the first real guest, sit at a table and order like a guest would, on mobile data rather than the venue Wi-Fi. Then follow the ticket to the kitchen screen and close the bill. Most problems show up in this single test.",
        ],
        checklist: [
          "Scan every printed code and check the table number matches.",
          "Order a dish with a required option and a paid extra.",
          "Add an allergy note and check it appears on the kitchen ticket.",
          "Mark a dish sold out and confirm guests can no longer order it.",
          "Request the bill from the table, then split and settle it.",
          "Open the menu in Arabic or another guest language and read it on a small phone.",
        ],
      },
    ],
    related: ["how-to-get-guests-to-use-qr-ordering", "allergen-information-digital-menus", "qr-ordering-rollout-mistakes"],
  },
];

export const blogPath = (slug: string) => `/blog/${slug}`;

export function findBlogPost(slug: string) {
  return blogPosts.find((post) => post.slug === slug);
}
