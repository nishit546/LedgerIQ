-- LedgerIQ Phase 07: Extraction Pipeline Schema & Trusted Job RPCs

-- ---------------------------------------------------------------------------
-- 1. Allow NULL currency on unverified draft expenses while requiring valid
--    currency on verified expenses.
-- ---------------------------------------------------------------------------
ALTER TABLE public.expenses
  ALTER COLUMN currency DROP NOT NULL,
  ALTER COLUMN currency DROP DEFAULT;

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS chk_expenses_currency,
  ADD CONSTRAINT chk_expenses_currency
    CHECK (
      currency IS NULL
      OR (char_length(currency) = 3 AND currency = upper(currency))
    );

ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS chk_expenses_verified_required_fields,
  ADD CONSTRAINT chk_expenses_verified_required_fields
    CHECK (
      status <> 'verified'
      OR (
        merchant_name IS NOT NULL
        AND length(btrim(merchant_name)) > 0
        AND transaction_date IS NOT NULL
        AND currency IS NOT NULL
        AND total_amount IS NOT NULL
      )
    );

-- Enforce one logical expense record per receipt for the MVP.
CREATE UNIQUE INDEX IF NOT EXISTS uq_expenses_one_per_receipt
  ON public.expenses (receipt_id)
  WHERE receipt_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2. Atomic Processing Job Acquisition (with Stale Job Recovery)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.acquire_processing_job(
  p_receipt_id UUID,
  p_processing_method TEXT,
  p_provider TEXT,
  p_model_name TEXT DEFAULT NULL,
  p_stale_seconds INTEGER DEFAULT 180
)
RETURNS TABLE (
  acquired BOOLEAN,
  job_id UUID,
  attempt_number INTEGER,
  reason TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_receipt_status public.receipt_status;
  v_active_job_id UUID;
  v_next_attempt INTEGER;
  v_new_job_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT status INTO v_receipt_status
  FROM public.receipts
  WHERE id = p_receipt_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::UUID, 0, 'Receipt not found';
    RETURN;
  END IF;

  IF v_receipt_status = 'verified' THEN
    RETURN QUERY SELECT false, NULL::UUID, 0, 'Verified receipts cannot be reprocessed automatically';
    RETURN;
  END IF;

  -- Recover stale active jobs that exceeded their lease timeout.
  UPDATE public.processing_jobs
  SET
    status = 'failed',
    error_code = 'STALE_JOB_TIMEOUT',
    error_message = 'Previous processing attempt timed out and was recovered.',
    completed_at = now()
  WHERE receipt_id = p_receipt_id
    AND user_id = v_user_id
    AND status IN ('pending', 'processing')
    AND created_at < (now() - make_interval(secs => GREATEST(30, p_stale_seconds)));

  -- Check if a non-stale active job still exists.
  SELECT id INTO v_active_job_id
  FROM public.processing_jobs
  WHERE receipt_id = p_receipt_id
    AND user_id = v_user_id
    AND status IN ('pending', 'processing')
  LIMIT 1;

  IF v_active_job_id IS NOT NULL THEN
    RETURN QUERY SELECT false, v_active_job_id, 0, 'Processing is already in progress for this receipt';
    RETURN;
  END IF;

  SELECT COALESCE(MAX(pj.attempt_number), 0) + 1
  INTO v_next_attempt
  FROM public.processing_jobs pj
  WHERE pj.receipt_id = p_receipt_id AND pj.user_id = v_user_id;

  INSERT INTO public.processing_jobs (
    user_id,
    receipt_id,
    status,
    processing_method,
    provider,
    model_name,
    attempt_number,
    started_at
  )
  VALUES (
    v_user_id,
    p_receipt_id,
    'processing',
    p_processing_method,
    p_provider,
    p_model_name,
    v_next_attempt,
    now()
  )
  RETURNING id INTO v_new_job_id;

  UPDATE public.receipts
  SET status = 'processing'
  WHERE id = p_receipt_id AND user_id = v_user_id;

  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, metadata)
  VALUES (
    v_user_id,
    'receipt',
    p_receipt_id,
    'extraction_started',
    jsonb_build_object('job_id', v_new_job_id, 'attempt', v_next_attempt, 'method', p_processing_method)
  );

  RETURN QUERY SELECT true, v_new_job_id, v_next_attempt, NULL::TEXT;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Trusted Completion & Persistence of Extracted Expense + Line Items
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_processing_job(
  p_job_id UUID,
  p_receipt_id UUID,
  p_receipt_status public.receipt_status,
  p_raw_ocr_text TEXT,
  p_extracted_data JSONB,
  p_extraction_metadata JSONB,
  p_processing_time_ms INTEGER,
  p_expense JSONB,
  p_line_items JSONB DEFAULT '[]'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_existing_expense_id UUID;
  v_existing_expense_status public.expense_status;
  v_expense_id UUID;
  v_item JSONB;
  v_idx INTEGER := 0;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Verify job ownership
  PERFORM 1
  FROM public.processing_jobs
  WHERE id = p_job_id AND receipt_id = p_receipt_id AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Processing job not found';
  END IF;

  -- Protect already-verified expenses from silent overwrites
  SELECT id, status INTO v_existing_expense_id, v_existing_expense_status
  FROM public.expenses
  WHERE receipt_id = p_receipt_id AND user_id = v_user_id;

  IF v_existing_expense_status = 'verified' THEN
    RAISE EXCEPTION 'Cannot overwrite an already verified expense';
  END IF;

  IF v_existing_expense_id IS NULL THEN
    INSERT INTO public.expenses (
      user_id,
      receipt_id,
      category_id,
      merchant_name,
      merchant_address,
      receipt_number,
      transaction_date,
      description,
      currency,
      subtotal,
      tax_amount,
      discount_amount,
      total_amount,
      payment_method,
      status,
      extraction_method,
      confidence_metadata,
      validation_flags
    )
    VALUES (
      v_user_id,
      p_receipt_id,
      NULLIF(p_expense ->> 'category_id', '')::UUID,
      NULLIF(p_expense ->> 'merchant_name', ''),
      NULLIF(p_expense ->> 'merchant_address', ''),
      NULLIF(p_expense ->> 'receipt_number', ''),
      NULLIF(p_expense ->> 'transaction_date', '')::DATE,
      NULLIF(p_expense ->> 'description', ''),
      NULLIF(p_expense ->> 'currency', '')::VARCHAR(3),
      NULLIF(p_expense ->> 'subtotal', '')::NUMERIC(18, 4),
      NULLIF(p_expense ->> 'tax_amount', '')::NUMERIC(18, 4),
      NULLIF(p_expense ->> 'discount_amount', '')::NUMERIC(18, 4),
      NULLIF(p_expense ->> 'total_amount', '')::NUMERIC(18, 4),
      NULLIF(p_expense ->> 'payment_method', ''),
      (p_expense ->> 'status')::public.expense_status,
      NULLIF(p_expense ->> 'extraction_method', ''),
      p_expense -> 'confidence_metadata',
      COALESCE(p_expense -> 'validation_flags', '[]'::jsonb)
    )
    RETURNING id INTO v_expense_id;
  ELSE
    UPDATE public.expenses
    SET
      category_id = NULLIF(p_expense ->> 'category_id', '')::UUID,
      merchant_name = NULLIF(p_expense ->> 'merchant_name', ''),
      merchant_address = NULLIF(p_expense ->> 'merchant_address', ''),
      receipt_number = NULLIF(p_expense ->> 'receipt_number', ''),
      transaction_date = NULLIF(p_expense ->> 'transaction_date', '')::DATE,
      description = NULLIF(p_expense ->> 'description', ''),
      currency = NULLIF(p_expense ->> 'currency', '')::VARCHAR(3),
      subtotal = NULLIF(p_expense ->> 'subtotal', '')::NUMERIC(18, 4),
      tax_amount = NULLIF(p_expense ->> 'tax_amount', '')::NUMERIC(18, 4),
      discount_amount = NULLIF(p_expense ->> 'discount_amount', '')::NUMERIC(18, 4),
      total_amount = NULLIF(p_expense ->> 'total_amount', '')::NUMERIC(18, 4),
      payment_method = NULLIF(p_expense ->> 'payment_method', ''),
      status = (p_expense ->> 'status')::public.expense_status,
      extraction_method = NULLIF(p_expense ->> 'extraction_method', ''),
      confidence_metadata = p_expense -> 'confidence_metadata',
      validation_flags = COALESCE(p_expense -> 'validation_flags', '[]'::jsonb)
    WHERE id = v_existing_expense_id AND user_id = v_user_id
    RETURNING id INTO v_expense_id;

    DELETE FROM public.expense_items
    WHERE expense_id = v_expense_id AND user_id = v_user_id;
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_line_items, '[]'::jsonb))
  LOOP
    INSERT INTO public.expense_items (
      user_id,
      expense_id,
      item_name,
      quantity,
      unit_price,
      tax_amount,
      total_price,
      position,
      metadata
    )
    VALUES (
      v_user_id,
      v_expense_id,
      COALESCE(NULLIF(v_item ->> 'item_name', ''), 'Line item'),
      NULLIF(v_item ->> 'quantity', '')::NUMERIC(12, 4),
      NULLIF(v_item ->> 'unit_price', '')::NUMERIC(18, 4),
      NULLIF(v_item ->> 'tax_amount', '')::NUMERIC(18, 4),
      NULLIF(v_item ->> 'total_price', '')::NUMERIC(18, 4),
      v_idx,
      v_item -> 'metadata'
    );
    v_idx := v_idx + 1;
  END LOOP;

  UPDATE public.receipts
  SET
    raw_ocr_text = p_raw_ocr_text,
    extracted_data = p_extracted_data,
    extraction_metadata = p_extraction_metadata,
    status = p_receipt_status,
    processed_at = now()
  WHERE id = p_receipt_id AND user_id = v_user_id;

  UPDATE public.processing_jobs
  SET
    status = 'completed',
    progress = 100,
    processing_time_ms = GREATEST(0, p_processing_time_ms),
    metadata = p_extraction_metadata,
    completed_at = now()
  WHERE id = p_job_id AND user_id = v_user_id;

  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, metadata)
  VALUES (
    v_user_id,
    'receipt',
    p_receipt_id,
    'extraction_completed',
    jsonb_build_object(
      'job_id', p_job_id,
      'expense_id', v_expense_id,
      'status', p_receipt_status
    )
  );

  RETURN v_expense_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Trusted Failure Marking
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fail_processing_job(
  p_job_id UUID,
  p_receipt_id UUID,
  p_error_code TEXT,
  p_error_message TEXT,
  p_processing_time_ms INTEGER DEFAULT 0
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.processing_jobs
  SET
    status = 'failed',
    error_code = p_error_code,
    error_message = p_error_message,
    processing_time_ms = GREATEST(0, p_processing_time_ms),
    completed_at = now()
  WHERE id = p_job_id AND receipt_id = p_receipt_id AND user_id = v_user_id;

  UPDATE public.receipts
  SET status = 'failed'
  WHERE id = p_receipt_id AND user_id = v_user_id AND status <> 'verified';

  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, metadata)
  VALUES (
    v_user_id,
    'receipt',
    p_receipt_id,
    'extraction_failed',
    jsonb_build_object('job_id', p_job_id, 'error_code', p_error_code)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.acquire_processing_job(UUID, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_processing_job(UUID, UUID, public.receipt_status, TEXT, JSONB, JSONB, INTEGER, JSONB, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fail_processing_job(UUID, UUID, TEXT, TEXT, INTEGER) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.acquire_processing_job(UUID, TEXT, TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_processing_job(UUID, UUID, public.receipt_status, TEXT, JSONB, JSONB, INTEGER, JSONB, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fail_processing_job(UUID, UUID, TEXT, TEXT, INTEGER) TO authenticated;
