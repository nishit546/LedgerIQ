# LedgerIQ — Demo Video Storyboard

| Scene | Duration | Screen | Interaction & Narration | Expected Output |
| :--- | :--- | :--- | :--- | :--- |
| **1. Hook** | 0:00–0:20 | `/` (Landing) | Show headline & receipt-to-report preview. Explain the manual expense reporting pain point. | Clear product value proposition. |
| **2. Bulk Upload** | 0:20–0:45 | `/receipts` | Drag & drop 3 synthetic receipts (including 1 exact duplicate). | Real upload progress bar; exact duplicate caught via SHA-256. |
| **3. AI Extraction** | 0:45–1:15 | `/receipts` | Click Extract; show job status transition to `extracted`. | Merchant, date, GST, and line items populated via Gemini. |
| **4. Verification & Duplicates** | 1:15–1:55 | `/expenses/[id]` | Open side-by-side PDF preview + fields, resolve duplicate candidate, click **Verify Expense**. | Expense transitions to `verified` with revision log. |
| **5. Report & Exports** | 1:55–2:30 | `/reports/new` → `/reports/[id]` | Create report, preview totals, click **Finalize**, download PDF, Excel, and CSV. | Reconciled PDF, multi-sheet XLSX, and CSV files. |
| **6. Analytics & Outro** | 2:30–3:00 | `/analytics` | Show spending trend, category chart, insights, and anomaly review card. | Verified data-driven insights & closing tagline. |
