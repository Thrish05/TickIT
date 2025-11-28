# SMS Alerts Control Guide

## Enable/Disable SMS Alerts

SMS alerts are **disabled by default** to prevent accidental charges during development and testing.

### To Disable SMS Alerts (Default)

**Option 1: Remove the environment variable**

- Don't add `ENABLE_SMS_ALERTS` to your `.env` file
- Or set it to `false`:

```env
ENABLE_SMS_ALERTS=false
```

**Option 2: Comment it out**

```env
# ENABLE_SMS_ALERTS=true
```

### To Enable SMS Alerts

Add to your `.env` file:

```env
ENABLE_SMS_ALERTS=true
FAST2SMS_API_KEY=your_api_key_here
```

### Current Status

- **SMS Alerts**: Disabled by default (won't send SMS)
- **WhatsApp Alerts**: Disabled by default (won't send WhatsApp)
- **Database Alerts**: Always enabled (alerts are still created in database)

## What Happens When Disabled?

When `ENABLE_SMS_ALERTS` is not set to `"true"`:

1. ✅ **SLA alerts are still created** in the database (`sla_alerts` table)
2. ✅ **Alerts are still visible** in the UI (notification bell, ticket details)
3. ❌ **SMS is NOT sent** (saves money)
4. ❌ **WhatsApp is NOT sent** (if enabled separately)

## Quick Toggle

### Disable SMS (Current State)

```env
# In .env file - either remove this line or set to false
ENABLE_SMS_ALERTS=false
```

### Enable SMS

```env
# In .env file
ENABLE_SMS_ALERTS=true
FAST2SMS_API_KEY=your_api_key_here
```

## Testing

Even when SMS is disabled, you can still:

- Test SMS manually using: `node src/scripts/test-fast2sms.js <phone> "message"`
- View alerts in the database
- See alerts in the UI

## Cost Savings

With SMS disabled:

- **No SMS charges** (₹0 per alert)
- **Alerts still tracked** in database
- **UI notifications still work**
- **Full functionality** except actual SMS delivery


