export type ReportStatus = "draft" | "finalized" | "archived";
export type ExportStatus = "not_generated" | "generating" | "generated" | "failed";
export type ReportGrouping = "date" | "category" | "merchant" | "payment_method";

export interface ReportConfig {
  includeCoverSummary: boolean;
  includeExpenseTable: boolean;
  includeCategoryBreakdown: boolean;
  includeTaxSummary: boolean;
  includeLineItems: boolean;
  includePaymentMethodSummary: boolean;
  includeReceiptAppendix: boolean;
  includeNotes: boolean;
  groupBy: ReportGrouping;
  reimbursementMode: boolean;
}

export const DEFAULT_REPORT_CONFIG: ReportConfig = {
  includeCoverSummary: true,
  includeExpenseTable: true,
  includeCategoryBreakdown: true,
  includeTaxSummary: true,
  includeLineItems: false,
  includePaymentMethodSummary: true,
  includeReceiptAppendix: true,
  includeNotes: true,
  groupBy: "date",
  reimbursementMode: false,
};

export interface ReportLineItemSnapshot {
  id: string;
  itemName: string;
  quantity: number | null;
  unitPrice: number | null;
  taxAmount: number | null;
  totalPrice: number | null;
}

export interface ReportExpenseSnapshot {
  expenseId: string;
  receiptId: string | null;
  receiptFilename: string | null;
  receiptPageCount: number | null;
  merchantName: string;
  transactionDate: string;
  receiptNumber: string | null;
  categoryId: string | null;
  categoryName: string;
  paymentMethod: string | null;
  description: string | null;
  notes: string | null;
  currency: string;
  subtotal: number | null;
  taxAmount: number | null;
  discountAmount: number | null;
  totalAmount: number;
  isRefund: boolean;
  taxStatus: "known" | "zero" | "missing";
  gstComponents: {
    cgst: number | null;
    sgst: number | null;
    igst: number | null;
  } | null;
  verificationStatus: string;
  verifiedAt: string | null;
  lineItems: ReportLineItemSnapshot[];
}

export interface ReportTotals {
  expenseCount: number;
  refundCount: number;
  grossExpenseAmount: number;
  refundAmount: number;
  netExpenseAmount: number;
  knownSubtotalAmount: number;
  knownTaxAmount: number;
  knownDiscountAmount: number;
  expensesWithKnownTax: number;
  expensesWithMissingTax: number;
  hasAnyNegativeOrRefund: boolean;
}

export interface ReportCategorySummary {
  categoryName: string;
  expenseCount: number;
  netAmount: number;
  sharePercent: number | null;
}

export interface ReportPaymentMethodSummary {
  paymentMethod: string;
  expenseCount: number;
  netAmount: number;
}

export interface ReportTaxSummaryItem {
  expenseId: string;
  merchantName: string;
  transactionDate: string;
  receiptNumber: string | null;
  taxStatus: "known" | "zero" | "missing";
  taxAmount: number | null;
  cgst: number | null;
  sgst: number | null;
  igst: number | null;
}

export interface ReportReceiptReference {
  receiptId: string;
  originalFilename: string;
  pageCount: number | null;
  expenseId: string;
  merchantName: string;
  transactionDate: string;
  totalAmount: number;
}

export interface CanonicalReportData {
  templateVersion: string;
  snapshotVersion: number;
  reportId: string;
  reportNumber: string;
  reportName: string;
  description: string | null;
  businessName: string | null;
  preparedFor: string | null;
  preparedBy: {
    name: string;
    email: string | null;
  };
  status: ReportStatus;
  currency: string;
  periodStart: string | null;
  periodEnd: string | null;
  createdAt: string;
  finalizedAt: string | null;
  config: ReportConfig;
  totals: ReportTotals;
  categoryBreakdown: ReportCategorySummary[];
  paymentMethodBreakdown: ReportPaymentMethodSummary[];
  taxSummary: ReportTaxSummaryItem[];
  receiptReferences: ReportReceiptReference[];
  expenses: ReportExpenseSnapshot[];
}
