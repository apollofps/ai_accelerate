# Datadog Integration Troubleshooting

## ✅ Current Status

- **Logs**: ✅ Working - Test logs appear in Datadog
- **APM Traces**: ⚠️  Needs verification - Traces may take 1-2 minutes to appear

## APM Traces Setup

### Why APM might not show traces immediately:

1. **Processing Delay**: Datadog APM can take 1-2 minutes to index traces
2. **Service Name**: Must match exactly `compliance-api`
3. **API Key Permissions**: Needs "APM Write" permission

### How to Verify APM is Working:

1. **Check if traces are being sent:**
   ```bash
   # Look for trace IDs in API logs
   tail -f /tmp/api-output.log | grep trace_id
   ```

2. **Wait 2 minutes**, then check Datadog:
   - Go to: https://us5.datadoghq.com/apm/traces
   - Search: `service:compliance-api`
   - Or: `env:dev`

3. **Verify API Key has APM permissions:**
   - Go to: https://us5.datadoghq.com/organization-settings/api-keys
   - Check your API key has:
     - ✅ Logs Write (working)
     - ✅ APM Write (needed for traces)

### Test APM Directly:

```bash
cd /Users/apollo/ai_accelerate
source .env
node scripts/test-datadog-apm.js
# In another terminal:
curl http://localhost:8081/health
curl -X POST http://localhost:8081/test -H "Content-Type: application/json" -d '{}'
```

Wait 2 minutes, then check: https://us5.datadoghq.com/apm/traces?query=service:compliance-api

## Common Issues

### Issue: "Setup APM instrumenting to my services"

**Solution**: 
1. Make sure `DD_TRACE_ENABLED=true` is set
2. Make sure `DD_API_KEY` is set
3. Restart the API server
4. Wait 2 minutes for traces to appear
5. Check API key has "APM Write" permission

### Issue: Traces not appearing

**Checklist**:
- [ ] API key has "APM Write" permission
- [ ] `DD_TRACE_ENABLED=true` is set
- [ ] `DD_SERVICE=compliance-api` is set
- [ ] `DD_SITE=us5.datadoghq.com` is set
- [ ] API server was restarted after setting env vars
- [ ] Waited 2 minutes after sending requests
- [ ] Search in Datadog: `service:compliance-api`

## Quick Verification Commands

```bash
# Check environment variables
cd /Users/apollo/ai_accelerate
source .env
echo "DD_API_KEY: ${DD_API_KEY:0:10}..."
echo "DD_SITE: $DD_SITE"
echo "DD_SERVICE: $DD_SERVICE"
echo "DD_TRACE_ENABLED: $DD_TRACE_ENABLED"

# Send test requests
for i in {1..5}; do
  curl -s -X POST http://localhost:8080/review \
    -H "Content-Type: application/json" \
    -d "{\"amount\": $((i*1000)), \"sender\": \"User$i\", \"receiver\": \"Recipient$i\", \"country\": \"US\", \"memo\": \"test $i\"}" | jq -r '.trace_id'
  sleep 1
done

# Wait 2 minutes, then check:
# https://us5.datadoghq.com/apm/traces?query=service:compliance-api
```

## Expected Results

After waiting 2 minutes, you should see:
- **APM Traces**: Service map showing `compliance-api`
- **Trace Details**: Individual traces with spans for `/review` endpoint
- **Logs**: `LLM_CALL_COMPLETED` events linked to traces via `trace_id`

