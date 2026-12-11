-- =============================================================================
-- LedgerIQ Development-Only Seed Data
-- =============================================================================
-- IMPORTANT:
-- - Default categories are seeded via 202612110005_default_categories.sql.
-- - Do NOT run this file in production.
-- - This file is intentionally non-destructive and only runs sample inserts
--   if a designated local development user exists in auth.users.
-- =============================================================================

DO $$
DECLARE
  v_dev_user_id UUID;
  v_cat_travel UUID;
  v_cat_food UUID;
  v_receipt_1 UUID := '11111111-1111-4111-8111-111111111101';
  v_receipt_2 UUID := '11111111-1111-4111-8111-111111111102';
  v_expense_1 UUID := '22222222-2222-4222-8222-222222222201';
  v_expense_2 UUID := '22222222-2222-4222-8222-222222222202';
  v_report_1  UUID := '33333333-3333-4333-8333-333333333301';
BEGIN
  -- Look up an existing local test user if one has been created in Supabase Auth.
  SELECT id INTO v_dev_user_id
  FROM auth.users
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_dev_user_id IS NULL THEN
    RAISE NOTICE 'Skipping development seed: no auth.users record found.';
    RETURN;
  END IF;

  SELECT id INTO v_cat_travel
  FROM public.categories
  WHERE user_id IS NULL AND name = 'Travel'
  LIMIT 1;

  SELECT id INTO v_cat_food
  FROM public.categories
  WHERE user_id IS NULL AND name = 'Food & Dining'
  LIMIT 1;

  -- Sample receipts (metadata only; no binaries)
  INSERT INTO public.receipts (
    id, user_id, original_filename, storage_path, mime_type, file_size,
    file_hash, page_count, status, extracted_data, extraction_metadata
  )
  VALUES
    (
      v_receipt_1,
      v_dev_user_id,
      'sample-indigo-flight.pdf',
      v_dev_user_id::text || '/' || v_receipt_1::text || '/sample-indigo-flight.pdf',
      'application/pdf',
      245120,
      'dev-seed-hash-indigo-001',
      1,
      'verified',
      '{"merchant_name":"IndiGo Airlines","total_amount":"6840.0000","currency":"INR"}'::jsonb,
      '{"source":"dev_seed","confidence":0.98}'::jsonb
    ),
    (
      v_receipt_2,
      v_dev_user_id,
      'sample-blue-tokai.jpg',
      v_dev_user_id::text || '/' || v_receipt_2::text || '/sample-blue-tokai.jpg',
      'image/jpeg',
      118400,
      'dev-seed-hash-bluetokai-002',
      1,
      'verified',
      '{"merchant_name":"Blue Tokai Coffee Roasters","total_amount":"1280.0000","currency":"INR"}'::jsonb,
      '{"source":"dev_seed","confidence":0.96}'::jsonb
    )
  ON CONFLICT (id) DO NOTHING;

  -- Sample verified expenses
  INSERT INTO public.expenses (
    id, user_id, receipt_id, category_id, merchant_name, transaction_date,
    currency, subtotal, tax_amount, total_amount, payment_method, status,
    extraction_method, verified_at
  )
  VALUES
    (
      v_expense_1,
      v_dev_user_id,
      v_receipt_1,
      v_cat_travel,
      'IndiGo Airlines',
      DATE '2026-11-18',
      'INR',
      6514.2900,
      325.7100,
      6840.0000,
      'Corporate Visa',
      'verified',
      'gemini_vision',
      now()
    ),
    (
      v_expense_2,
      v_dev_user_id,
      v_receipt_2,
      v_cat_food,
      'Blue Tokai Coffee Roasters',
      DATE '2026-11-19',
      'INR',
      1219.0500,
      60.9500,
      1280.0000,
      'UPI',
      'verified',
      'gemini_vision',
      now()
    )
  ON CONFLICT (id) DO NOTHING;

  -- Sample draft report
  INSERT INTO public.reports (
    id, user_id, report_name, report_number, description,
    period_start, period_end, currency, status
  )
  VALUES (
    v_report_1,
    v_dev_user_id,
    'Sample November Travel Report',
    'RPT-DEV-2026-001',
    'Development seed expense report',
    DATE '2026-11-01',
    DATE '2026-11-30',
    'INR',
    'draft'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.report_items (
    user_id, report_id, expense_id, amount, currency
  )
  VALUES
    (v_dev_user_id, v_report_1, v_expense_1, 6840.0000, 'INR'),
    (v_dev_user_id, v_report_1, v_expense_2, 1280.0000, 'INR')
  ON CONFLICT (report_id, expense_id) DO NOTHING;
END $$;
