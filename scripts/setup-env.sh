#!/bin/bash
# Setup script for Active Observability project

set -e

echo "🚀 Setting up Active Observability environment..."

# Check if .env exists
if [ ! -f .env ]; then
  echo "📝 Creating .env file from .env.example..."
  cp .env.example .env
  echo "⚠️  Please edit .env and add your Datadog API key and RUM credentials"
fi

# Set Google Cloud environment variables
export GOOGLE_APPLICATION_CREDENTIALS=~/vertex-runner-key.json
export GOOGLE_CLOUD_PROJECT=active-observability
export VERTEX_LOCATION=us-central1
export MODEL=gemini-1.5-pro
export TEMPERATURE=0.3
export MAX_OUTPUT_TOKENS=512

echo "✅ Google Cloud environment variables set"
echo ""
echo "📋 Next steps:"
echo "1. Edit .env and add your Datadog credentials"
echo "2. Make sure Vertex AI API is enabled in GCP Console"
echo "3. Run 'npm install --workspaces' if you haven't already"
echo "4. Start the API: cd apps/api && npm run dev"
echo "5. Start the web app: cd apps/web && npm run dev"
echo ""
echo "🔍 To check Vertex AI API status:"
echo "   gcloud services list --enabled --filter='name:vertexai'"

