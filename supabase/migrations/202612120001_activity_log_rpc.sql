-- LedgerIQ Phase 06: Trusted Activity Log RPC
-- Derives user_id strictly from auth.uid() so clients cannot forge audit entries.

CREATE OR REPLACE FUNCTION public.log_user_activity(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_action TEXT,
  p_metadata JSONB DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID;
  v_log_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to record activity';
  END IF;

  INSERT INTO public.activity_logs (user_id, entity_type, entity_id, action, metadata)
  VALUES (v_user_id, p_entity_type, p_entity_id, p_action, p_metadata)
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.log_user_activity(TEXT, UUID, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_user_activity(TEXT, UUID, TEXT, JSONB) TO authenticated;
