# Datadog APM Setup - What to Do

## You're Seeing the Setup Page - Here's Why

Datadog shows the APM setup page when it hasn't detected any services yet. **This is normal!** We've already instrumented the code, but Datadog needs to receive traces first before it recognizes the service.

## What to Do Now

### Option 1: Skip the Setup Page (Recommended)
1. Click **"View Existing Services"** (top right of the page)
2. OR navigate directly to: https://us5.datadoghq.com/apm/services
3. Wait 1-2 minutes for traces to appear

### Option 2: Check Traces Directly
1. Go to: https://us5.datadoghq.com/apm/traces?query=service:compliance-api
2. This will show traces even if the service isn't in the services list yet

### Option 3: Wait and Refresh
1. The setup page will automatically update once traces are received
2. Wait 2-3 minutes, then refresh the page
3. Your service `compliance-api` should appear

## Why This Happens

- ✅ **Code is instrumented**: We're using `dd-trace` in the API
- ✅ **Traces are being generated**: Test requests created trace IDs
- ⏳ **Datadog needs time**: 1-2 minutes to index and display traces
- 📡 **First-time detection**: Datadog doesn't know about the service until it receives traces

## Verification Steps

1. **Check if API is running:**
   ```bash
   curl http://localhost:8080/review -X POST -H "Content-Type: application/json" -d '{"amount": 1000, "sender": "Test", "receiver": "User", "country": "US", "memo": "verify"}'
   ```

2. **Wait 2 minutes**, then check:
   - Services: https://us5.datadoghq.com/apm/services
   - Traces: https://us5.datadoghq.com/apm/traces?query=service:compliance-api

3. **If still not showing:**
   - Verify API key has "APM Write" permission
   - Check environment variables are set correctly
   - Restart the API server

## Quick Links

- **APM Services**: https://us5.datadoghq.com/apm/services
- **APM Traces**: https://us5.datadoghq.com/apm/traces
- **APM Documentation**: https://docs.datadoghq.com/tracing/

## Note

You do NOT need to use the "Single-Step Instrumentation" or "Manual Instrumentation" options shown on that page. We've already done the manual instrumentation in the code using `dd-trace`.

