import type { ExpenseStatus } from "@/components/shared/status-badge";

export interface SampleReceipt {
  id: string;
  fileName: string;
  fileType: "PDF" | "JPG" | "PNG";
  merchant: string;
  date: string;
  category: string;
  amount: number;
  currency: string;
  taxAmount: number;
  paymentMethod: string;
  status: ExpenseStatus;
  flagNote?: string;
  receiptLines: { label: string; value: string }[];
}

export const EXPENSE_CATEGORIES = [
  "Travel & Transit",
  "Meals & Client Dining",
  "Software & Cloud",
  "Office Supplies",
  "Lodging",
] as const;

export const SAMPLE_RECEIPTS: SampleReceipt[] = [
  {
    id: "rcp-01",
    fileName: "indigo-6e-2419-boarding.pdf",
    fileType: "PDF",
    merchant: "IndiGo Airlines",
    date: "2026-11-18",
    category: "Travel & Transit",
    amount: 6840.0,
    currency: "INR",
    taxAmount: 325.71,
    paymentMethod: "Corporate Visa ••4821",
    status: "verified",
    receiptLines: [
      { label: "PNR / Invoice", value: "6E-984210-BLR" },
      { label: "Route", value: "BLR → BOM (Economy)" },
      { label: "Base Fare + Taxes", value: "₹6,514.29 + ₹325.71" },
    ],
  },
  {
    id: "rcp-02",
    fileName: "blue-tokai-receipt-092.jpg",
    fileType: "JPG",
    merchant: "Blue Tokai Coffee Roasters",
    date: "2026-11-19",
    category: "Meals & Client Dining",
    amount: 1280.0,
    currency: "INR",
    taxAmount: 60.95,
    paymentMethod: "UPI ••9012",
    status: "verified",
    receiptLines: [
      { label: "Location", value: "Indiranagar, Bengaluru" },
      { label: "Items", value: "3x Pour Over, 2x Sourdough Toast" },
      { label: "GST (5%)", value: "₹60.95" },
    ],
  },
  {
    id: "rcp-03",
    fileName: "hotel-receipt-scan-04.png",
    fileType: "PNG",
    merchant: "Lemon Tree Premier",
    date: "",
    category: "Lodging",
    amount: 5400.0,
    currency: "INR",
    taxAmount: 648.0,
    paymentMethod: "Corporate Visa ••4821",
    status: "flagged",
    flagNote: "Transaction date unreadable on scan — enter manually to verify.",
    receiptLines: [
      { label: "Folio No.", value: "LTP-2026-4418" },
      { label: "Stay", value: "1 Night · Standard Business" },
      { label: "Date Field", value: "Blurry / Missing on source scan" },
    ],
  },
  {
    id: "rcp-04",
    fileName: "uber-trip-mumbai-copy.pdf",
    fileType: "PDF",
    merchant: "Uber India Systems",
    date: "2026-11-18",
    category: "Travel & Transit",
    amount: 645.0,
    currency: "INR",
    taxAmount: 30.71,
    paymentMethod: "Corporate Visa ••4821",
    status: "duplicate",
    flagNote: "Matches an existing ₹645.00 Uber receipt on 2026-11-18.",
    receiptLines: [
      { label: "Trip ID", value: "UBR-88412-MUM" },
      { label: "Pickup → Drop", value: "CSMIA T2 → BKC" },
      { label: "Duplicate Match", value: "Same merchant, date & total" },
    ],
  },
];

export const NAV_LINKS = [
  { label: "Product", href: "#product" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
  { label: "FAQ", href: "#faq" },
] as const;

export const PROBLEM_ITEMS = [
  {
    title: "Scattered receipts and invoices",
    description:
      "Paper thermal slips, emailed PDFs, and phone photos end up spread across folders and chat threads before month-end.",
  },
  {
    title: "Repetitive manual data entry",
    description:
      "Transcribing merchant names, dates, tax breakdowns, and line totals into spreadsheets slows down every reimbursement cycle.",
  },
  {
    title: "Missing transaction information",
    description:
      "Faded ink, cropped scans, or missing dates slip into drafts unnoticed and delay finance approval.",
  },
  {
    title: "Duplicate reimbursement claims",
    description:
      "The same invoice submitted twice across batches creates reconciliation friction for both employees and reviewers.",
  },
  {
    title: "Time-consuming report preparation",
    description:
      "Formatting totals, attaching source receipts, and exporting clean summaries takes hours of avoidable administrative work.",
  },
] as const;

export const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Upload",
    description:
      "Drop multiple receipts, camera images, and PDF invoices into one queue.",
  },
  {
    step: "02",
    title: "Extract",
    description:
      "Intelligent document processing extracts merchant, date, currency, tax, and totals.",
  },
  {
    step: "03",
    title: "Organize",
    description:
      "Expenses are categorized consistently and prepared for structured review.",
  },
  {
    step: "04",
    title: "Verify",
    description:
      "Review extracted fields, resolve flagged gaps, and catch duplicate claims.",
  },
  {
    step: "05",
    title: "Report",
    description:
      "Generate clean, audit-ready PDF and Excel expense reports ready to share.",
  },
] as const;

export const TARGET_USERS = [
  {
    role: "Employees",
    title: "Submit clean reimbursement claims without spreadsheet busywork",
    example:
      "Turn a week of travel flights, cab rides, and client meals into a single verified claim packet.",
  },
  {
    role: "Freelancers",
    title: "Keep deductible business expenses organized year-round",
    example:
      "Separate software subscriptions, equipment purchases, and travel bills before tax filing.",
  },
  {
    role: "Small Businesses",
    title: "Standardize how team receipts are collected and reviewed",
    example:
      "Replace ad-hoc email attachments with a consistent approval and export workflow.",
  },
  {
    role: "Finance Teams",
    title: "Spot duplicates and missing fields before payout",
    example:
      "Focus review time on flagged exceptions instead of re-checking every clean line item.",
  },
  {
    role: "Individuals",
    title: "Track personal or project spending with structured clarity",
    example:
      "Keep digital copies of warranties, utility bills, and monthly expenses in one place.",
  },
] as const;

export const TRUST_PRINCIPLES = [
  {
    title: "Human control over every record",
    description:
      "Users retain full ownership of their financial records and can edit or override any extracted field.",
  },
  {
    title: "Transparent AI-assisted extraction",
    description:
      "AI-extracted values are presented alongside the original receipt so reviewers can verify them directly.",
  },
  {
    title: "Flags instead of silent guesses",
    description:
      "Missing or illegible fields are explicitly flagged for review rather than silently invented.",
  },
  {
    title: "Source receipts stay linked",
    description:
      "Original uploaded images and PDFs remain associated with their corresponding expense entries.",
  },
  {
    title: "Deterministic financial totals",
    description:
      "Subtotals, category sums, and report totals are computed deterministically in application code.",
  },
  {
    title: "Private document handling",
    description:
      "Financial documents are scoped to authenticated workspaces and excluded from shared public caches.",
  },
] as const;

export const FAQ_ITEMS = [
  {
    question: "What is LedgerIQ?",
    answer:
      "LedgerIQ is an AI-powered expense automation and financial management platform designed to turn scattered receipts and invoices into structured, verified, and export-ready expense reports. It is currently being built for the Edvinci AI Hackathon 2026.",
  },
  {
    question: "Which receipt formats will LedgerIQ support?",
    answer:
      "LedgerIQ is planned to support common image formats (JPG, PNG, WebP) as well as PDF receipts and invoices.",
  },
  {
    question: "Can I upload multiple receipts at once?",
    answer:
      "Yes. Bulk receipt uploading with bounded concurrent processing is part of the core architecture so you can drop an entire batch of receipts into a single queue.",
  },
  {
    question: "Can extracted information be corrected manually?",
    answer:
      "Yes. Human-in-the-loop verification is central to LedgerIQ. Every extracted field—including merchant, date, category, currency, and amount—can be reviewed and edited before generating a report.",
  },
  {
    question: "How will duplicate receipts be handled?",
    answer:
      "LedgerIQ is designed to compare incoming receipts against existing entries using merchant, date, amount, and document fingerprints, flagging potential duplicates for manual confirmation.",
  },
  {
    question: "Can expense reports be downloaded?",
    answer:
      "Yes. Export generation for structured PDF expense reports and Excel spreadsheets is planned for Phase 06.",
  },
  {
    question: "How will my receipt data be protected?",
    answer:
      "Receipt files and expense records are planned to be stored in user-scoped Supabase Storage buckets and PostgreSQL tables with row-level access controls. Authentication and storage integration are scheduled for upcoming phases.",
  },
] as const;
