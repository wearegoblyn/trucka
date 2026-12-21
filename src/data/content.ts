export const site = {
  name: "Carrier Exchange",
  shortName: "Carrier Exchange",
  url: "https://velocitystrategic.com",
  phone: "407.490.1010",
  phoneRaw: "4074901010",
  phoneHref: "tel:+14074901010",
  email: "admin@velostrat.net",
  emailHref: "mailto:admin@velostrat.net",
  city: "Orlando",
  region: "FL",
  country: "US",
  locale: "en_US",
  title: "Carrier Exchange | Trucking Companies Bought & Sold the Safe Way",
  description:
    "Carrier Exchange facilitates whole-company trucking acquisitions with verified safety and financial files and licensed third-party escrow on every deal.",
} as const;

export const fmcsaBulletinUrl =
  "https://www.fmcsa.dot.gov/newsroom/do-not-sell-purchase-or-lease-usdot-or-mc-number";

export const fmcsaQuote =
  '"Corporation (or any legal Business Organization): If John, however, forms a corporation (e.g., John Doe, Inc.), John can sell the company and the USDOT Number goes with the company – John Doe, Inc., is a separate legal person from John Doe."';

export const navLinks = [
  { href: "/", label: "Home" },
  { href: "/sellers", label: "Sellers" },
  { href: "/buyers", label: "Buyers" },
  { href: "/process", label: "Our Process" },
  { href: "/about", label: "About Us" },
] as const;

export const escrowSteps = [
  {
    number: "01",
    title: "Buyer deposits funds",
    description:
      "Into a licensed, independent escrow service. The money is held there, untouched by us or the seller, until the deal's conditions are met.",
  },
  {
    number: "02",
    title: "Transfer of credentials",
    description:
      "Logins, corporate documents, FMCSA portal access, bank and load-board accounts. Every item checked off in writing.",
  },
  {
    number: "03",
    title: "Ownership transfers, funds release",
    description:
      "Ownership is recorded with the state and FMCSA, then escrow releases the funds to the seller.",
  },
] as const;

export const escrowSafeguards = [
  "Seller never gives up control without the money secured",
  "Buyer never pays and walks away empty",
  "Escrow: funds held by a licensed, independent service, released only when both sides' conditions are met",
] as const;

export const faqs = [
  {
    question: "Who holds the money?",
    answer:
      "A licensed, independent escrow service. Neither we nor the other party hold the funds. They're released only when the conditions both sides signed are met.",
  },
  {
    question: "Who do you represent?",
    answer:
      "Neither side. We verify, document and run the closing. Each party is free to use their own attorney.",
  },
  {
    question: "Is the quote really free?",
    answer:
      "Yes. No cost, no listing agreement, no obligation. If it isn't a deal we'd do, we tell you why.",
  },
  {
    question: "What does it cost?",
    answer:
      "It depends on the deal. We go over it on the first call, before you commit to anything.",
  },
  {
    question: "Do you buy companies yourselves?",
    answer:
      "Yes. Carrier Exchange buys companies directly when they fit. We tell you in writing before you choose, and you can list instead.",
  },
  {
    question: "Do you handle sole proprietorships?",
    answer:
      "No. Only LLCs and corporations, because only those can change owners with the authority intact.",
  },
  {
    question: "What happens to the drivers?",
    answer:
      "That's your call, and it goes in the agreement. Nothing changes until closing.",
  },
] as const;

export const homeChecks = {
  buyer: [
    "FreightGuard reports",
    "Insurance loss runs",
    "Carrier411 and all safety scores",
    "Pending audits",
    "Broker blacklists",
    "Motus linkage",
    "Liens and UCC filings",
    "Prior ownership history",
  ],
  seller: [
    "Removed from the EIN",
    "Off state records",
    "Off FMCSA registration",
    "Factoring release letter",
    "Insurance properly closed",
    "Every account handed over in writing",
  ],
} as const;

export const buyerVerificationItems = [
  {
    title: "FreightGuard reports",
    description: "Broker complaints that never show on SAFER",
  },
  {
    title: "Insurance loss runs",
    description: "Claims history that sets your premium",
  },
  {
    title: "Every safety score",
    description: "Carrier411, CSA BASICs, OOS rates, crash history",
  },
  {
    title: "Pending audits",
    description: "New entrant or compliance reviews in the pipeline",
  },
  {
    title: "Broker blacklists",
    description: "Do-not-use lists at the brokers you'd haul for",
  },
  {
    title: "Motus linkage",
    description: "Whether the FMCSA portal is linked and transferable",
  },
  {
    title: "Liens and UCC filings",
    description: "Debt that follows the company, not the seller",
  },
  {
    title: "Factoring agreements",
    description: "Open contracts and release letters",
  },
  {
    title: "Ownership history",
    description: "Ties to revoked or reincarnated carriers",
  },
] as const;

export const sellerCleanExitItems = [
  {
    title: "IRS / EIN",
    description: "Responsible party updated",
  },
  {
    title: "State records",
    description: "Officers and registered agent changed",
  },
  {
    title: "FMCSA",
    description: "Ownership change filed, portal access handed over",
  },
  {
    title: "Factoring",
    description: "Release letter obtained",
  },
  {
    title: "Insurance",
    description: "Policies closed or assigned, no gap in your name",
  },
  {
    title: "Accounts",
    description: "Load boards, ELD, bank, phone: handed over in writing",
  },
] as const;

export const transferCredentialsItems = [
  {
    title: "Corporate documents",
    description: "Articles, operating agreement, EIN letter, state filings",
  },
  {
    title: "FMCSA portal",
    description: "Login, PIN, Motus linkage, ownership update",
  },
  {
    title: "Insurance",
    description: "Policy records, loss runs, agent handoff",
  },
  {
    title: "Banking and factoring",
    description: "Account access, factoring release letter",
  },
  {
    title: "Load boards and ELD",
    description: "Every account the company runs on",
  },
  {
    title: "Phone, email, domain",
    description: "The business lines brokers already know",
  },
] as const;
