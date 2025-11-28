# Disabled Response Time Alerts

## Why Response Time Alerts Are Disabled

Since tickets are **automatically assigned** when created:

- Response happens **instantly** (milliseconds)
- Response time = Resolution time (they're equal now)
- Response status is always "MET" immediately

**Result**: Response time alerts are meaningless and would spam users.

## What's Disabled

The following alerts are **no longer sent**:

1. ❌ Response SLA breach alerts
2. ❌ Response SLA warning alerts (20% remaining)
3. ❌ Response SLA critical alerts (10% remaining)

## What Still Works

Only **Resolution Time** alerts are sent:

1. ✅ Resolution SLA breach alerts
2. ✅ Resolution SLA warning alerts (20% remaining)
3. ✅ Resolution SLA critical alerts (10% remaining)

## Code Changes

**File**: `src/services/sla-engine.service.js`

**Function**: `checkAndSendAlerts()`

The response deadline alerts section has been commented out/disabled. Only resolution deadline alerts are processed.

## Impact

- **No more spam**: Users won't get alerts for response time (which is always instant)
- **Focus on what matters**: Only resolution time alerts (actual problem-solving time)
- **Cleaner notifications**: Less noise, more actionable alerts

## Re-enabling (If Needed)

If you ever need to re-enable response time alerts:

1. Uncomment the response deadline alerts section in `checkAndSendAlerts()`
2. Note: This would only make sense if you disable auto-assignment
