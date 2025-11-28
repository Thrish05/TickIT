-- Set response_time equal to resolution_time for all active SLA definitions
-- This simplifies SLA tracking since tickets are auto-assigned (response is instant)
-- Focus on resolution time only

UPDATE sla_definitions
SET response_time = resolution_time
WHERE is_active = true;

-- Log the update
DO $$
DECLARE
  updated_count INTEGER;
BEGIN
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Updated % SLA definitions: response_time = resolution_time', updated_count;
END $$;

