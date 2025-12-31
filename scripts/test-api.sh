#!/bin/bash
# Quick test script for the API

set -e

echo "🧪 Testing Compliance API with Datadog telemetry..."
echo ""

# Load environment variables
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
else
  echo "⚠️  .env file not found. Make sure it exists in the project root."
  exit 1
fi

# Set Google Cloud vars if not already set
export GOOGLE_APPLICATION_CREDENTIALS=${GOOGLE_APPLICATION_CREDENTIALS:-~/vertex-runner-key.json}
export GOOGLE_CLOUD_PROJECT=${GOOGLE_CLOUD_PROJECT:-active-observability}
export VERTEX_LOCATION=${VERTEX_LOCATION:-us-central1}

echo "📋 Configuration:"
echo "   DD_SITE: ${DD_SITE:-not set}"
echo "   DD_SERVICE: ${DD_SERVICE:-not set}"
echo "   GOOGLE_CLOUD_PROJECT: $GOOGLE_CLOUD_PROJECT"
echo ""

# Check if API is running
API_URL=${NEXT_PUBLIC_API_URL:-http://localhost:8080}
if ! curl -s "$API_URL/health" > /dev/null 2>&1 && ! curl -s "$API_URL" > /dev/null 2>&1; then
  echo "⚠️  API doesn't seem to be running at $API_URL"
  echo "   Start it with: cd apps/api && npm run dev"
  echo ""
  read -p "Press Enter to continue anyway, or Ctrl+C to exit..."
fi

echo "📤 Sending test request..."
echo ""

RESPONSE=$(curl -s -X POST "$API_URL/review" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5000,
    "sender": "Alice",
    "receiver": "Bob",
    "country": "US",
    "memo": "test transaction"
  }')

echo "✅ Response received:"
echo "$RESPONSE" | jq '.' 2>/dev/null || echo "$RESPONSE"
echo ""

# Check for trace_id
TRACE_ID=$(echo "$RESPONSE" | jq -r '.trace_id' 2>/dev/null || echo "")
if [ -n "$TRACE_ID" ] && [ "$TRACE_ID" != "null" ]; then
  echo "🔍 Trace ID: $TRACE_ID"
  echo "   View in Datadog: https://${DD_SITE}/apm/trace/$TRACE_ID"
else
  echo "⚠️  No trace_id in response"
fi

echo ""
echo "✅ Test complete! Check Datadog for telemetry data."

