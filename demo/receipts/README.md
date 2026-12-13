# LedgerIQ Synthetic Demonstration Receipts

All documents in this directory are **100% synthetic** and created specifically for testing and demonstrating LedgerIQ without using any real or private financial records.

| File | Scenario | Expected Merchant | Date | Currency | Total | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `01_restaurant_gst_receipt.pdf` | Restaurant GST bill | Blue Tokai Coffee Roasters Pvt Ltd | `2026-10-12` | `INR` | `1180.00` | CGST 90 + SGST 90, 2 line items |
| `02_transportation_receipt.pdf` | Airport cab ride | Uber India Systems Pvt Ltd | `2026-10-13` | `INR` | `485.00` | Travel / Transportation |
| `03_hotel_invoice.pdf` | Hotel stay | Lemon Tree Premier Hotels | `2026-10-14` | `INR` | `5600.00` | IGST 600 |
| `04_office_supplies_invoice.pdf` | Office equipment | Workspace Office Supplies LLP | `2026-10-16` | `INR` | `2360.00` | GST 360, 2 line items |
| `05_software_subscription.pdf` | SaaS subscription | CloudHosting Platform Inc. | `2026-10-18` | `USD` | `20.00` | Tests multi-currency isolation |
| `06_fuel_receipt.pdf` | Fuel station | IndianOil Service Station | `2026-10-19` | `INR` | `1500.00` | Tax not itemized |
| `07_exact_duplicate_copy.pdf` | Exact SHA-256 duplicate | Blue Tokai Coffee Roasters Pvt Ltd | `2026-10-12` | `INR` | `1180.00` | Caught at upload by SHA-256 hash |
| `08_similar_transaction_duplicate.pdf` | Semantic duplicate | Blue Tokai Coffee Roasters | `2026-10-12` | `INR` | `1180.00` | Caught by duplicate scoring |
| `09_ambiguous_missing_tax.pdf` | Ambiguous date & currency | Local Hardware & Stationery | `04/05/2026` | `null` | `640.00` | Flagged for manual verification |
