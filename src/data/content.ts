/**
 * All site content lives here — static, hardcoded, no backend.
 *
 * NOTE: A previous session's build was lost to a container reset, so a few
 * pieces below were reconstructed from the surviving brief. Sections marked
 * with `// RECONSTRUCTED` should be re-verified against the original source.
 */

export const profile = {
  name: "Muhammad Ali Raza",
  firstName: "Muhammad",
  lastName: "Ali Raza",
  kicker: "Aspiring Investment Banker",
  role: "Finance Student · Equity Research · CFA Level I Candidate",
  intro:
    "Accounting and finance student at IBA Karachi and CFA Level I candidate. I write long-form equity research, build valuation models, and run PSX Indicators, a market intelligence workspace for Pakistan's markets.",
  phone: "+92-311-7023800",
  phoneHref: "tel:+923117023800",
  email: "letscontactali@gmail.com",
  linkedinHref: "https://www.linkedin.com/in/alirazaasif/",
  resumeHref: "/resume.pdf",
  resumeFileName: "Muhammad-Ali-Raza-Resume.pdf",
  indicatorsHref: "https://indicators.alirazaasif.site/",
};

export const navLinks = [
  { label: "About", href: "#about" },
  { label: "Projects", href: "#projects" },
  { label: "Experience", href: "#experience" },
  { label: "Skills", href: "#skills" },
  { label: "Contact", href: "#contact" },
];

export const cfaHref = "/cfa/";

export const education = {
  school: "Institute of Business Administration (IBA Karachi)",
  degree: "B.S. Accounting & Finance",
  designation: "CFA Level I Candidate",
  period: "Aug 2023 – May 2027",
  graduation: "Expected graduation · May 2027",
  coursework: [
    "Financial Modelling",
    "Mergers & Acquisitions",
    "Security Analysis",
    "Financial Management",
    "Auditing",
    "Financial Reporting",
    "Regulations & Financial Markets",
    "Taxation",
  ],
  activities: [
    { role: "Director, Finance & Registrations", org: "IBA Accounting Club" },
    { role: "Management Team", org: "IBA Alumni & Placement Society" },
  ],
};

/** Key-number counters animated on scroll into view. */
export interface Stat {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label: string;
}

export const stats: Stat[] = [
  { value: 4, suffix: "x", label: "Valuation methods" },
  { value: 30, suffix: "+", label: "Page research reports" },
  { value: 29, label: "ESG indicators scored" },
  { value: 600, suffix: "+", label: "Event attendees managed" },
];

export interface Metric {
  value: string;
  label: string;
}

export interface Feature {
  label: string;
  text: string;
}

/**
 * Adding a project: append an entry to `projects` with a `date` ("YYYY-MM").
 * Everything except the featured (`wide`) panel becomes a card in the swipe
 * deck, which sorts itself newest first, so the position in this array does
 * not matter.
 */
export interface Project {
  title: string;
  tag: string;
  /** When the work was finished, as "YYYY-MM". Orders the deck; printed on the card only when SHOW_DATES is on in ProjectDeck.tsx. */
  date?: string;
  summary: string;
  features?: Feature[];
  metrics?: Metric[];
  href: string;
  /** Link label; defaults to "Read the report". */
  cta?: string;
  /** Renders as the full-width featured panel. */
  wide?: boolean;
}

export const projects: Project[] = [
  {
    title: "PSX Indicators",
    tag: "Market Intelligence Workspace",
    summary:
      "Rebuilt from the ground up to end tab-hunting. Markets, macro, a KSE-100 screener, live WACC and DCF models, watchlists and alerts share one screen, so the time goes into modelling rather than gathering data.",
    features: [
      {
        label: "Markets",
        text: "KSE-100, KMI-30, ALLSHR and sector indices with daily sparklines and 1D / 1W / MTD / YTD moves.",
      },
      {
        label: "Macro",
        text: "45 series across CPI, FX, rates, the yield curve, commodities and remittances, each with an as-of date and one-click XLSX / CSV export.",
      },
      {
        label: "Companies",
        text: "KSE-100 screener with P/E, market cap, free float, margins, EPS growth and latest quarter, plus a sectors guide.",
      },
      {
        label: "Models",
        text: "A transparent WACC feeder on live PIB 10Y and KIBOR 6M with editable assumptions, feeding a DCF (Gordon growth or exit multiple) that imports financials from XLSX, CSV or PDF.",
      },
      {
        label: "Watchlists & alerts",
        text: "Star any series, build custom lists, and get an email when a rule fires after the day's data lands.",
      },
      {
        label: "Keyboard search",
        text: "Jump to any series, company or page without touching the mouse.",
      },
    ],
    metrics: [
      { value: "45", label: "Macro Series" },
      { value: "KSE-100", label: "Screener Coverage" },
      { value: "WACC", label: "Live Feeder" },
      { value: "DCF", label: "Gordon / Exit" },
      { value: "XLSX", label: "One-Click Reports" },
      { value: "Email", label: "Watchlist Alerts" },
    ],
    href: "https://indicators.alirazaasif.site/",
    cta: "Open PSX Indicators",
    wide: true,
  },
  // PLACEHOLDER DATES: the six dates below only preserve the intended order
  // (POL newest, Diwali oldest) and are not shown on the site. Replace each
  // with the real month before turning on SHOW_DATES in ProjectDeck.tsx.
  {
    title: "Pakistan Oilfields Limited (POL)",
    tag: "Equity Research",
    date: "2026-10",
    summary:
      "Institutional-grade initiation report covering industry structure, the regulatory environment and an 8-year forward outlook, FY2020–FY2027E. Four valuation methodologies triangulate to a price target with +1.5% upside.",
    metrics: [
      { value: "~30pp", label: "Report Length" },
      { value: "50+", label: "Forecast Line Items" },
      { value: "FY27E", label: "Horizon" },
    ],
    href: "https://drive.google.com/drive/folders/1PCNOdsxWuQKOHDT9phgoYFesfL5zqB_a?usp=sharing",
  },
  {
    title: "Fatima Fertilizers Limited",
    tag: "Equity Research",
    date: "2026-05",
    summary:
      "A dynamic 3-statement model projecting 3-year performance, built on granular product-wise revenue build-ups (NP, CAN, DAP) and historical cost analysis to forecast margins.",
    metrics: [
      { value: "~25pp", label: "Report Length" },
      { value: "5+", label: "Forecasted Years" },
      { value: "3+", label: "Statements" },
    ],
    href: "https://drive.google.com/drive/folders/1D0WQ9NBAqLFPvOFN965Llc5MlAPZVppX?usp=sharing",
  },
  {
    title: "Abbott Laboratories",
    tag: "Capital Budgeting Analysis",
    date: "2025-12",
    summary:
      "A review of Abbott Labs Ltd's financials: a WACC of 8% and a beta of 1.1 frame the company's investment risk, financial stability and shareholder value.",
    metrics: [
      { value: "8%", label: "WACC" },
      { value: "0.5x", label: "Debt-to-Equity" },
      { value: "~22pp", label: "Report Length" },
    ],
    href: "https://drive.google.com/drive/folders/1mx_pkI4rVFLhF6aW45oaI2KIRcIWHpxp?usp=drive_link",
  },
  {
    title: "FFBL / FFC Merger Analysis",
    tag: "M&A Modelling",
    date: "2025-05",
    summary:
      "Five-scenario DCF for the proposed FFBL–FFC merger. Implied enterprise value of PKR 66.5Bn and a target price of PKR 48, with granular NWC modelling and a PKR 118Bn terminal value at a 4x EV/EBITDA exit multiple.",
    metrics: [
      { value: "66.5Bn", label: "EV (PKR)" },
      { value: "20.4%", label: "WACC" },
      { value: "5", label: "Scenarios" },
    ],
    href: "https://drive.google.com/drive/folders/1ZgLNj6bPkvVONYCg3JQ6tasOzsdK9NkT?usp=sharing",
  },
  {
    title: "Tesla ESG Scoring Framework",
    tag: "ESG & Quantitative",
    date: "2024-12",
    summary:
      "A proprietary 29-indicator ESG framework across 3 pillars, benchmarking 5 global automakers through min-max normalisation. An OLS regression on ~25 firm-year observations quantifies the correlation between ESG and financial performance.",
    metrics: [
      { value: "29", label: "Indicators" },
      { value: "5", label: "Automakers" },
      { value: "~15pp", label: "Write-up" },
    ],
    href: "https://drive.google.com/drive/folders/1O80TEa15TjkNx_hgt_dmi8UxC8t-VNBE?usp=sharing",
  },
  {
    title: "Diwali Dataset Dashboard",
    tag: "Power BI Dashboard",
    date: "2024-06",
    summary:
      "An interactive dashboard of charts and diagrams, built after cleaning and analysing the Diwali dataset to support data-driven decisions.",
    metrics: [
      { value: "7+", label: "Visualizations" },
      { value: "5000+", label: "Rows" },
      { value: "12+", label: "Variables" },
    ],
    href: "https://drive.google.com/drive/folders/11oWVRjdRPQhDypa8QGAvSKzjd8bBdSYR?usp=sharing",
    cta: "View the dashboard",
  },
];

export interface ExperienceEntry {
  role: string;
  org: string;
  location: string;
  period: string;
  bullets: string[];
}

export const experience: ExperienceEntry[] = [
  {
    role: "Customer Experience Manager",
    org: "Nafa: PSX Stock & Investing",
    location: "Karachi, Pakistan",
    period: "Sept 2026 – Present",
    bullets: [
      "Manage client onboarding and KYC verification, keeping documentation accurate and the experience smooth while meeting brokerage requirements.",
      "Serve as the primary point of contact for clients, resolving account issues and coordinating with brokerage partner Chase Securities for timely solutions.",
    ],
  },
  {
    role: "Data Analyst Intern",
    org: "Fudge Consulting",
    location: "Lahore, Pakistan",
    period: "Jun 2026 – Jul 2026",
    bullets: [
      "Analysed datasets tracking key performance metrics and academic counselling outcomes to support data-driven decisions.",
      "Built Excel and Power BI dashboards that turn raw operational data into actionable insight, backed by quantitative research and data cleaning for strategic reporting.",
    ],
  },
  {
    role: "Social Work Intern",
    org: "The Buraaq Association",
    location: "Karachi, Sindh, Pakistan",
    period: "Feb 2026 – Jun 2026",
    bullets: [
      "Drove participant engagement as part of the organising team, supporting event execution and cross-functional coordination.",
      "Co-organised a community donation drive, collecting clothing and blood contributions and coordinating distribution to underprivileged communities.",
    ],
  },
  {
    role: "Freelance Product Analyst",
    org: "FullGripEcom",
    location: "Karachi, Pakistan",
    period: "Nov 2025 – Feb 2026",
    bullets: [
      "Identified 12+ profitable product opportunities across 3 e-commerce niches (including leather jackets and overcoats) by analysing competitor pricing, customer demand trends and sell-through data before listing.",
      "Every identified product generated active revenue for the client after listing.",
    ],
  },
  {
    role: "Director, Finance & Registrations",
    org: "IBA Accounting Club",
    location: "Karachi, Pakistan",
    period: "Sept 2024 – May 2025",
    bullets: [
      "Ran end-to-end financial operations for The Vista Summit, IBA's flagship annual finance conference: a PKR 740,000 budget spanning vendor negotiations, cost controls and disbursements for 600+ attendees, including senior diplomats, politicians and C-suite executives.",
      "Designed and ran a guest registration system for 600+ attendees from scratch, covering credential management, RSVP tracking and on-ground logistics across every conference touchpoint.",
    ],
  },
  {
    role: "Student Fellow",
    org: "Millennium Campus Network (MCN)",
    location: "Remote, Global",
    period: "Jun 2024 – Aug 2025",
    bullets: [
      "Selected to represent Pakistan in a 100+ member global cohort spanning 30+ countries, leading data collection, team coordination and stakeholder presentations for Project QALAM, an initiative on the transformative power of education.",
      "Delivered 3 written project briefs on education access, poverty alleviation and environmental sustainability.",
    ],
  },
];

export const skillGroups = [
  {
    group: "Finance & Valuation",
    skills: [
      "DCF / DDM / EV·EBITDA / P/E",
      "3-Statement Financial Modelling",
      "M&A Valuation & NWC Modelling",
      "Comparable & Precedent Analysis",
      "Sensitivity & Scenario Analysis",
      "ESG Frameworks",
      "Capital Markets & Investment Banking",
      "Portfolio Management",
    ],
  },
  {
    group: "Data & Technical",
    skills: [
      "Python — Pandas, NumPy, Matplotlib",
      "SQL",
      "Tableau",
      "Power BI",
      "Advanced Excel",
      "Jupyter Notebook",
      "n8n (Workflow Automation)",
      "Supabase",
    ],
  },
  {
    group: "Research & Analysis",
    skills: [
      "Equity Research & Fundamental Analysis",
      "Financial Statement Analysis",
      "ESG Scoring & OLS Regression",
      "Sector & Industry Research",
      "Bloomberg Terminal",
      "PSX Portfolio Management",
      "Long-Form Report Authorship",
    ],
  },
  {
    group: "Certifications",
    skills: [
      "JP Morgan IB Job Simulation",
      "WSO Excel DCF & Financial Modeling",
      "WSO Excel Financial Modeling",
      "Google Data Analytics",
      "Google Business Intelligence",
      "Tableau BI Analyst",
      "Accenture Data Analytics",
    ],
  },
];
