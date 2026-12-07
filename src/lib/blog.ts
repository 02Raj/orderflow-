type BlogSection = {
  title: string;
  paragraphs: string[];
  checklist?: string[];
};

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  category: string;
  intro: string;
  sections: BlogSection[];
  related: string[];
  sources?: { label: string; url: string }[];
};

export const blogCover = {
  src: "/blog/cafe-before-service.webp",
  alt: "A barista setting out a menu stand at a café counter before service",
};

export const blogPosts: BlogPost[] = [
  {
    slug: "tableside-ordering-qr-and-waiters",
    title: "Tableside ordering with QR codes and waiter phones",
    description: "Choose when guests should order by QR, when staff should take the order, and how to send both to the same kitchen display.",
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
    title: "How to show allergen information on a digital menu",
    description: "Build a reliable allergen workflow for digital menus, from ingredient records and modifier options to staff handoffs and kitchen tickets.",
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
    related: ["tableside-ordering-qr-and-waiters", "qr-ordering-rollout-mistakes"],
    sources: [{ label: "Food Standards Agency guidance on allergen information", url: "https://www.gov.uk/government/publications/allergen-information-for-non-prepacked-foods-best-practice" }],
  },
  {
    slug: "qr-ordering-bars-food-trucks-hotels",
    title: "QR ordering for bars, food trucks and hotels",
    description: "See how to place QR codes and route orders for bar tables, food truck queues and hotel dining areas.",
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
    related: ["tableside-ordering-qr-and-waiters", "qr-ordering-rollout-mistakes"],
  },
  {
    slug: "tablet-kitchen-display-setup",
    title: "Set up a kitchen display on a spare tablet",
    description: "Turn a browser-equipped tablet into a kitchen display and test sound, prep stations, reconnects and ticket handoff before service.",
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
    title: "QR ordering vs a restaurant POS for small cafés",
    description: "Compare the jobs a QR ordering system and a café POS handle, including kitchen tickets, payments, receipts and duplicate entry.",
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
    related: ["restaurant-qr-ordering-cost", "choose-qr-ordering-software"],
  },
  {
    slug: "restaurant-qr-ordering-cost",
    title: "How to calculate the cost of restaurant QR ordering",
    description: "Estimate monthly QR ordering costs using software fees, order volume, payment processing, hardware and staff time.",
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
    related: ["qr-ordering-vs-restaurant-pos", "choose-qr-ordering-software"],
  },
  {
    slug: "choose-qr-ordering-software",
    title: "A restaurant buyer’s checklist for QR ordering software",
    description: "Evaluate QR ordering software using realistic tests for modifiers, kitchen screens, guest language, outages and payments.",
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
    related: ["restaurant-qr-ordering-cost", "tablet-kitchen-display-setup"],
  },
  {
    slug: "how-to-get-guests-to-use-qr-ordering",
    title: "How to get more guests to use table QR ordering",
    description: "Introduce QR ordering during a small café pilot and measure adoption, completed orders and where guests ask for help.",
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
    title: "Five QR ordering rollout mistakes restaurants can prevent",
    description: "Avoid common first-shift problems with QR codes, kitchen routing, menu updates, payment instructions and outage preparation.",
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
];

export const blogPath = (slug: string) => `/blog/${slug}`;

export function findBlogPost(slug: string) {
  return blogPosts.find((post) => post.slug === slug);
}
