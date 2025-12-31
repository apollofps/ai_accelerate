# Setup Status & Next Steps

## ✅ Completed

### 1. GCP / Vertex AI Setup
- ✅ Project `active-observability` created
- ✅ Service account `vertex-runner` created with IAM roles:
  - `roles/aiplatform.user` (Vertex AI access)
  - `roles/storage.objectViewer` (for model artifacts if needed)
- ✅ Service account key created at `~/vertex-runner-key.json`
- ✅ Environment variables configured:
  - `GOOGLE_CLOUD_PROJECT=active-observability`
  - `VERTEX_LOCATION=us-central1`
  - `MODEL=gemini-1.5-pro`

### 2. Code Integration
- ✅ Vertex AI SDK (`@google-cloud/vertexai`) added to `apps/api/package.json`
- ✅ Real Vertex AI client integrated in `apps/api/src/index.ts`
- ✅ Falls back to mock if Vertex AI API not enabled
- ✅ Extracts real token counts from API responses
- ✅ All dependencies installed

### 3. Project Structure
- ✅ Monorepo scaffolded with all packages
- ✅ API endpoint `/review` with telemetry
- ✅ Frontend Next.js app
- ✅ Traffic generator script
- ✅ Datadog monitor/dashboard JSON exports

## ⚠️ Action Required

### 1. Enable Vertex AI API
The API is not yet enabled. You need to enable it:

**Option A: GCP Console (Recommended)**
1. Go to: https://console.cloud.google.com/apis/library/aiplatform.googleapis.com?project=active-observability
2. Click "Enable"

**Option B: CLI (if you have Service Usage Admin role)**
```bash
gcloud services enable aiplatform.googleapis.com --project=active-observability
```

### 2. Datadog Setup
1. **Get your Datadog credentials:**
   - API Key: Organization Settings → API Keys
   - Site: Check your Datadog URL (e.g., `app.datadoghq.com` → site is `datadoghq.com`)
   - RUM Client Token & App ID: RUM → Setup → Browser

2. **Create `.env` file:**
   ```bash
   cp .env.example .env
   # Edit .env and add your Datadog credentials
   ```

3. **Import Datadog configurations:**
   - Go to Datadog UI → Monitors → Import
   - Import `infra/datadog/monitors.json`
   - Copy the created monitor IDs
   - Update `infra/datadog/dashboard.json` with real monitor IDs
   - Import the dashboard

### 3. Test the Setup

**Start the API:**
```bash
cd apps/api
export GOOGLE_APPLICATION_CREDENTIALS=~/vertex-runner-key.json
export GOOGLE_CLOUD_PROJECT=active-observability
export DD_API_KEY=your_key
export DD_SITE=datadoghq.com
ENV=dev SERVICE=compliance-api DD_ENV=dev DD_SERVICE=compliance-api DD_TRACE_ENABLED=true npm run dev
```

**Test a request:**
```bash
curl -X POST http://localhost:8080/review \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 5000,
    "sender": "Alice",
    "receiver": "Bob",
    "country": "US",
    "memo": "test transaction"
  }'
```

**Check logs:** You should see structured `LLM_CALL_COMPLETED` logs with token counts.

## 📋 Remaining Tasks

1. **Enable Vertex AI API** (see above)
2. **Configure Datadog** (see above)
3. **Add RUM to frontend** (`apps/web/app/layout.tsx`)
4. **Deploy to Cloud Run** (optional, for demo)
5. **Test all 3 monitors** with traffic generator
6. **Record demo video** showing monitors triggering

## 🎯 Demo Checklist

- [ ] Vertex AI API enabled and working
- [ ] Datadog API key configured
- [ ] Monitors imported and IDs updated in dashboard
- [ ] Dashboard imported
- [ ] RUM configured on frontend
- [ ] Traffic generator triggers all 3 monitors
- [ ] Cases/Incidents created automatically
- [ ] Demo video recorded (3 minutes)

