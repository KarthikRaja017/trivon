import type { IllustrationName } from "../illustrations/Illustrations";

/** Shared public-site content: modules, plans and FAQs.
 *  One source of truth so home previews and detail pages never drift. */

export type ModuleInfo = {
  slug: string;
  name: string;
  short: string;
  tagline: string;
  blurb: string;
  illustration: IllustrationName;
  chip: string;
  dot: string;
  audience: string;
  features: { title: string; text: string }[];
  workflow: { title: string; text: string }[];
};

export const MODULES: ModuleInfo[] = [
  {
    slug: "smart-food",
    name: "Smart Food",
    short: "Food & QR tokens",
    tagline: "Meal plans and QR food tokens, without the mess register.",
    blurb: "Daily menus, meal plans and QR food tokens so residents walk in, scan and eat — and you know exactly how many plates to prepare.",
    illustration: "food",
    chip: "bg-amber2-50 text-amber2-600",
    dot: "bg-amber2-500",
    audience: "Owners, kitchen staff and residents",
    features: [
      { title: "QR food tokens", text: "Every meal gets a scannable token, so entry at the counter is quick and each serving is recorded against the resident." },
      { title: "Meal plans", text: "Set up plans by resident or room type — full board, lunch only, or custom — and keep pricing attached to the plan." },
      { title: "Daily menu planner", text: "Publish the week's menu once; residents see what is being served from their own login." },
      { title: "Meal attendance summary", text: "See who ate, who skipped and how counts trend, so grocery buying matches real demand." },
      { title: "Food feedback", text: "Residents rate meals in the app, giving the kitchen a clear signal instead of corridor complaints." },
      { title: "Grocery usage link", text: "Food operations connect to grocery stock, so consumption shows up in inventory rather than in a notebook." },
    ],
    workflow: [
      { title: "Set the menu and plans", text: "Owner or staff publishes the menu and assigns meal plans when residents onboard." },
      { title: "Residents carry their token", text: "Each resident's token is ready in their login for the day's meals." },
      { title: "Scan at the counter", text: "Kitchen staff scans, the serving is logged, and the day's meal summary builds itself." },
    ],
  },
  {
    slug: "billing",
    name: "Billing & Payments",
    short: "Rent, dues & deposits",
    tagline: "Rent invoices, dues and deposits tracked to the rupee.",
    blurb: "Monthly rent billing, security deposits, dues ageing and payment records for every resident — no more chasing a spreadsheet at month end.",
    illustration: "billing",
    chip: "bg-green2-50 text-green2-600",
    dot: "bg-green2-500",
    audience: "Owners and accounts staff",
    features: [
      { title: "Monthly billing run", text: "Generate rent invoices for all occupied beds in one run, with each resident's rent and charges applied." },
      { title: "Dues and ageing", text: "Outstanding amounts grouped by how long they have been pending, so follow-ups start with the oldest dues." },
      { title: "Deposits and refunds", text: "Security deposits recorded at move-in and refunded against a clear record at move-out." },
      { title: "Payment records", text: "Every payment logged against its invoice, so a resident's balance is never a matter of memory." },
      { title: "Split room bills", text: "Shared charges such as electricity can be split across a room's residents instead of calculated by hand." },
      { title: "Expenses alongside income", text: "Property expenses recorded next to collections, feeding the financial reports in Analytics." },
    ],
    workflow: [
      { title: "Set rent per bed", text: "Rent and deposit terms are captured when a resident is allocated a room and bed." },
      { title: "Run the month's billing", text: "Invoices are generated for the cycle and residents can see what they owe." },
      { title: "Record and follow up", text: "Payments clear invoices; anything pending stays visible in dues until it is settled." },
    ],
  },
  {
    slug: "operations-maintenance",
    name: "Operations & Maintenance",
    short: "Tickets & cleaning",
    tagline: "Repair requests and cleaning, tracked to closure.",
    blurb: "Residents raise issues from their login, staff get assigned work with clear priorities, and nothing disappears into a WhatsApp thread.",
    illustration: "maintenance",
    chip: "bg-blue2-50 text-blue2-600",
    dot: "bg-blue2-500",
    audience: "Owners, maintenance staff and residents",
    features: [
      { title: "Maintenance tickets", text: "Plumbing, electrical, carpentry and more — each request is a ticket with a status from raised to closed." },
      { title: "Priority and assignment", text: "Urgent work is marked and assigned to a staff member or vendor, with ownership clear at a glance." },
      { title: "Cleaning schedules", text: "Recurring cleaning for rooms and common areas planned on a schedule instead of remembered." },
      { title: "Vendor records", text: "External vendors kept on record against the jobs they handle for the property." },
      { title: "Electricity billing support", text: "Meter-based electricity amounts worked into resident billing rather than a separate register." },
      { title: "Resident updates", text: "The resident who raised a request can see its status move, which cuts follow-up calls." },
    ],
    workflow: [
      { title: "Resident raises a request", text: "The issue is logged with its room and category from the resident login." },
      { title: "Owner triages and assigns", text: "Priority is set and the ticket goes to staff or a vendor." },
      { title: "Closed with a record", text: "Completion closes the ticket and the property keeps a maintenance history." },
    ],
  },
  {
    slug: "resident-experience",
    name: "Resident Experience",
    short: "Onboarding & rooms",
    tagline: "From enquiry to move-out, one resident record.",
    blurb: "Onboarding, room and bed allocation, documents and a resident login that keeps meals, bills and requests in one place.",
    illustration: "community",
    chip: "bg-violet2-50 text-violet2-600",
    dot: "bg-violet2-500",
    audience: "Owners, front-desk staff and residents",
    features: [
      { title: "Guided onboarding", text: "Personal details, documents, meal plan and room allocation captured step by step at move-in." },
      { title: "Room and bed map", text: "See every floor, room and bed with its occupancy, so allocation decisions take seconds." },
      { title: "Resident 360 profile", text: "Payments, meals, tickets and documents for a resident in a single profile view." },
      { title: "Documents on record", text: "ID proofs and agreements stored against the resident instead of in a file cabinet." },
      { title: "Resident login", text: "Residents see their menu and tokens, rent invoices and maintenance status from their own account." },
      { title: "Community and notices", text: "Property announcements reach residents in the app rather than on a notice board nobody reads." },
    ],
    workflow: [
      { title: "Add the resident", text: "Details and documents are captured, and a bed is allocated from the room map." },
      { title: "Resident gets a login", text: "Meal plan, rent terms and property notices are visible from day one." },
      { title: "Stay managed in one record", text: "Billing, food and tickets all attach to the same resident profile until move-out." },
    ],
  },
  {
    slug: "inventory",
    name: "Inventory",
    short: "Assets & grocery stock",
    tagline: "Beds, furniture and grocery stock under control.",
    blurb: "Know what assets sit in which room, what condition they are in, and how much grocery stock the kitchen actually holds.",
    illustration: "inventory",
    chip: "bg-accent-50 text-accent-600",
    dot: "bg-accent-500",
    audience: "Owners, store and kitchen staff",
    features: [
      { title: "Asset register", text: "Beds, mattresses, furniture and appliances recorded per room with their condition." },
      { title: "Allocation tracking", text: "Assets assigned to rooms and residents, so move-out checks compare against a record." },
      { title: "Damage tracking", text: "Damage noted against the asset and resident, ready to settle against the deposit." },
      { title: "Grocery stock", text: "Kitchen staples tracked by quantity, with purchases added as stock arrives." },
      { title: "Bulk usage entry", text: "Daily consumption recorded in bulk, including spreadsheet import for larger kitchens." },
      { title: "Low-stock visibility", text: "Stock levels visible before the kitchen runs out mid-service." },
    ],
    workflow: [
      { title: "Register what you own", text: "Assets and opening grocery stock are entered room by room and item by item." },
      { title: "Allocate and consume", text: "Furniture goes to rooms; groceries are drawn down as meals are prepared." },
      { title: "Check at move-out", text: "Room assets are verified against the register before the deposit is settled." },
    ],
  },
  {
    slug: "security",
    name: "Security",
    short: "Gate & visitor logs",
    tagline: "Gate entries and visitor records for a safer property.",
    blurb: "Visitor logs and access records that replace the gate register, with an emergency SOS path for residents.",
    illustration: "security",
    chip: "bg-blue2-50 text-blue2-600",
    dot: "bg-blue2-600",
    audience: "Owners, gate staff and residents",
    features: [
      { title: "Visitor log", text: "Guests recorded at entry with whom they are visiting and when they leave." },
      { title: "Gate entry records", text: "Resident and staff entries kept as a searchable record instead of a paper register." },
      { title: "Resident SOS", text: "Residents have a direct emergency alert path from their login." },
      { title: "Role-based access", text: "Owners, staff and residents each see only what their role allows across the platform." },
      { title: "Audit trail", text: "Important actions in the system are logged, so changes can be traced to who made them." },
    ],
    workflow: [
      { title: "Record at the gate", text: "Visitors and entries are logged as people arrive." },
      { title: "Residents stay reachable", text: "SOS alerts go out immediately when a resident needs help." },
      { title: "Review anytime", text: "Owners can look back over entries and activity whenever a question comes up." },
    ],
  },
  {
    slug: "staff-payroll",
    name: "Staff & Payroll",
    short: "Team, attendance & salary",
    tagline: "Your on-ground team, organised like the rest of the PG.",
    blurb: "Staff profiles, attendance and salary runs for wardens, cooks, housekeeping and security — connected to the work they actually do.",
    illustration: "staff",
    chip: "bg-primary-50 text-primary-700",
    dot: "bg-primary-500",
    audience: "Owners and managers",
    features: [
      { title: "Staff profiles", text: "Roles, contact details and joining information for every team member in one directory." },
      { title: "Attendance", text: "Daily attendance recorded for staff, feeding directly into salary calculation." },
      { title: "Payroll runs", text: "Monthly salary runs prepared from attendance and pay terms, with a record of what was paid." },
      { title: "Work assignment link", text: "Maintenance and cleaning work assigned to named staff, visible against their profile." },
      { title: "Staff logins", text: "Team members sign in with role-based access to only the areas they work in." },
    ],
    workflow: [
      { title: "Add the team", text: "Staff profiles and roles are created with their pay terms." },
      { title: "Mark attendance daily", text: "Presence is recorded through the month as work is assigned and completed." },
      { title: "Run payroll", text: "Salaries are calculated and recorded at month end without a separate sheet." },
    ],
  },
  {
    slug: "analytics",
    name: "Analytics",
    short: "Occupancy & collections",
    tagline: "Run the PG on numbers, not gut feel.",
    blurb: "Occupancy, collections, expenses and meal trends in dashboards the owner can read in minutes each morning.",
    illustration: "analytics",
    chip: "bg-violet2-50 text-violet2-600",
    dot: "bg-violet2-600",
    audience: "Owners and managers",
    features: [
      { title: "Occupancy view", text: "Filled and vacant beds across rooms and floors, updated as residents move in and out." },
      { title: "Collections tracking", text: "Rent collected versus pending, so cash-flow surprises surface early in the month." },
      { title: "Revenue and expense reports", text: "Income against property expenses over time, drawn from billing and expense records." },
      { title: "Meal insights", text: "Meal counts and feedback trends that help plan menus and grocery buying." },
      { title: "Financial settings", text: "Billing cycles and financial preferences configured per property." },
    ],
    workflow: [
      { title: "Operations feed the data", text: "Billing, food, occupancy and expenses record themselves as the team works." },
      { title: "Owner checks the dashboard", text: "The morning view shows occupancy, collections and pending items together." },
      { title: "Decide with the full picture", text: "Pricing, purchasing and staffing decisions use the same numbers the team sees." },
    ],
  },
  {
    slug: "multi-pg",
    name: "Multi-PG Portfolio",
    short: "Many properties, one account",
    tagline: "Several properties, one owner account.",
    blurb: "Run multiple PGs from a single login, switch between properties instantly, and keep each property's operations cleanly separate.",
    illustration: "portfolio",
    chip: "bg-green2-50 text-green2-600",
    dot: "bg-green2-600",
    audience: "Multi-property owners and chains",
    features: [
      { title: "One account, many properties", text: "Every PG you run sits under one owner login — no separate credentials per building." },
      { title: "Instant property switching", text: "Move between properties in a click; rooms, residents and billing follow the selected PG." },
      { title: "Clean separation", text: "Each property's residents, staff and finances stay separate, so reports never mix buildings." },
      { title: "Consistent operations", text: "The same modules and workflows in every property, which makes staff training and transfers simple." },
      { title: "Portfolio oversight", text: "Owners keep visibility across properties without visiting each site." },
    ],
    workflow: [
      { title: "Add each property", text: "Properties are created under the owner account with their own rooms and beds." },
      { title: "Teams work per property", text: "Staff and residents belong to their PG and see only that property." },
      { title: "Owner switches and reviews", text: "The owner moves between properties to check occupancy, billing and operations." },
    ],
  },
];

export const moduleBySlug = (slug: string) => MODULES.find((m) => m.slug === slug);

export type Plan = {
  name: string;
  monthly: number | null;
  annual: number | null;
  tagline: string;
  features: string[];
  cta: string;
  featured: boolean;
};

export const PLANS: Plan[] = [
  {
    name: "Starter",
    monthly: 1499,
    annual: 14990,
    tagline: "For a single PG getting organised.",
    features: [
      "Resident, room & bed management",
      "Smart Food menu & QR tokens",
      "Rent billing, dues & deposits",
      "Maintenance requests & cleaning",
      "Resident logins",
    ],
    cta: "Start free trial",
    featured: false,
  },
  {
    name: "Professional",
    monthly: 3499,
    annual: 34990,
    tagline: "For growing PGs that want every module.",
    features: [
      "Everything in Starter",
      "Inventory & grocery management",
      "Staff, attendance & payroll",
      "Analytics & financial reports",
      "Notifications desk",
    ],
    cta: "Start free trial",
    featured: true,
  },
  {
    name: "Enterprise",
    monthly: null,
    annual: null,
    tagline: "For multi-property operators and chains.",
    features: [
      "Everything in Professional",
      "Multi-PG portfolio management",
      "Security & access records",
      "Priority onboarding support",
      "Customised to your portfolio",
    ],
    cta: "Talk to us",
    featured: false,
  },
];

/** Feature comparison rows: [label, starter, professional, enterprise] */
export const COMPARISON: [string, boolean | string, boolean | string, boolean | string][] = [
  ["Residents, rooms & bed map", true, true, true],
  ["Resident logins & documents", true, true, true],
  ["Smart Food: menus & QR tokens", true, true, true],
  ["Billing, dues ageing & deposits", true, true, true],
  ["Maintenance tickets & cleaning schedules", true, true, true],
  ["Inventory & grocery stock", false, true, true],
  ["Staff, attendance & payroll", false, true, true],
  ["Analytics & financial reports", false, true, true],
  ["Notifications desk", false, true, true],
  ["Security, visitor logs & SOS", false, false, true],
  ["Multi-PG portfolio", "1 property", "1 property", "Multiple properties"],
  ["Onboarding support", "Self-serve setup", "Self-serve setup", "Priority onboarding"],
];

export type Faq = { q: string; a: string };

export const FAQ_GROUPS: { title: string; faqs: Faq[] }[] = [
  {
    title: "Getting started",
    faqs: [
      { q: "How does the free trial work?", a: "Create your owner account and set up your PG — you get 30 days to use Trivon before choosing a plan. No card is needed to register." },
      { q: "What do I need to get started?", a: "Just your PG details — name, address, rooms and beds. You can add residents and start billing, food tokens and maintenance from day one." },
      { q: "How long does setup take?", a: "Most single properties can enter rooms, beds and current residents in a day. Our how-it-works page lays out a 30-day onboarding path that takes you from signup to running the full month on Trivon." },
      { q: "Do I need to install anything?", a: "No. Trivon runs in the browser for owners and staff, and residents sign in with their own login. There is no local server or special hardware to maintain." },
    ],
  },
  {
    title: "Residents & daily operations",
    faqs: [
      { q: "Can residents use Trivon too?", a: "Yes. Residents get their own login to see meal plans and tokens, rent invoices and maintenance updates for their stay." },
      { q: "How do QR food tokens work?", a: "Each resident's meal plan generates a token for the day's meals. Kitchen staff scan it at the counter, the serving is recorded, and the day's meal summary updates automatically." },
      { q: "How are maintenance requests handled?", a: "Residents raise a request from their login. You set its priority, assign it to staff or a vendor, and the resident can follow the status until it is closed." },
      { q: "Can staff have their own logins?", a: "Yes. Staff sign in with role-based access, so a cook, warden or housekeeping member sees the areas they work in — and nothing they should not." },
    ],
  },
  {
    title: "Billing & plans",
    faqs: [
      { q: "What do the plans cost?", a: "Starter is ₹1,499/month (₹14,990/year) and Professional is ₹3,499/month (₹34,990/year), per property. Enterprise pricing is customised for multi-property operators. Annual billing works out to two months free compared with paying monthly." },
      { q: "What happens when my trial ends?", a: "You choose the plan that fits your property and continue with the data you have already entered. Your rooms, residents and billing history stay in place." },
      { q: "Can I change plans later?", a: "Yes. If you start on Starter and later need inventory, payroll or analytics, you can move to Professional without re-entering your property data." },
      { q: "Does Trivon collect rent from residents for me?", a: "Trivon generates invoices and tracks dues, deposits and payment records so balances are always clear. Payments themselves are recorded against each invoice as residents pay you." },
    ],
  },
  {
    title: "Multi-PG & support",
    faqs: [
      { q: "I run more than one PG. Can I manage them together?", a: "Yes — the multi-PG portfolio on Enterprise lets you switch between properties from one owner account and see each property's operations separately." },
      { q: "Is my property data kept separate between PGs?", a: "Yes. Residents, staff, rooms and finances belong to a specific property, so one PG's data never mixes with another's." },
      { q: "How do I talk to the Trivon team?", a: "Use the contact page to request a demo or ask a question — it opens an email to our team at contact@orynez.com with your details filled in." },
    ],
  },
];

export const ALL_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.faqs);
