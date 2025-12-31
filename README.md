# Active Observability - Compliance Copilot

An AI-powered transaction compliance system with end-to-end observability monitoring, built for the Google Cloud + Datadog Hackathon.

## Overview

Compliance Copilot uses Vertex AI Gemini to analyze financial transactions for compliance risks. The system implements a comprehensive observability strategy using Datadog for monitoring LLM application health, detecting anomalies, and creating actionable incidents.

## Hackathon Submission

| Item | Details |
|------|---------|
| Datadog Organization | Aswin Rajendran's Org (us5.datadoghq.com) |
| Dashboard | https://us5.datadoghq.com/dashboard/bqh-vn2-wm4 |
| LLM Provider | Vertex AI Gemini 2.5 Flash |
| License | Apache 2.0 |

### Detection Rules

| Monitor | Purpose | Threshold |
|---------|---------|-----------|
| Semantic Drift | Schema validation failures | >2 in 5min |
| Budget Burn | High call volume | >5 in 5min |
| UX Friction | API errors | >1 in 5min |

## Technology Stack

- **Backend**: Node.js / TypeScript (Express)
- **Frontend**: Next.js
- **LLM**: Vertex AI Gemini 2.5 Flash
- **Observability**: Datadog APM, Logs, Monitors, Dashboards
- **Infrastructure**: Google Cloud Run

## Project Structure

```
├── apps/
│   ├── api/              # Express backend with Vertex AI integration
│   └── web/              # Next.js frontend
├── packages/
│   ├── shared/           # Shared types and schemas
│   ├── telemetry/        # Datadog instrumentation helpers
│   └── prompt-registry/  # Prompt versioning and routing
├── infra/
│   └── datadog/          # Monitor and dashboard JSON exports
├── scripts/
│   └── traffic-generator.ts  # Demo traffic generator
└── docs/                 # Additional documentation
```

## Quick Start

### Prerequisites

- Node.js 18+
- Google Cloud project with Vertex AI API enabled
- Datadog account
- Docker (for local Datadog Agent)

### Installation

```bash
git clone <repo-url>
cd ai_accelerate
npm install
npm run build --workspaces --if-present
```

### Environment Configuration

Create a `.env` file in the project root:

```bash
# Datadog
DD_API_KEY=your_datadog_api_key
DD_SITE=us5.datadoghq.com
DD_APPLICATION_KEY=your_application_key

# Google Cloud
GOOGLE_CLOUD_PROJECT=your-project-id
VERTEX_LOCATION=us-central1
MODEL=gemini-2.5-flash
TEMPERATURE=0.2
MAX_OUTPUT_TOKENS=512
```

### Running Locally

**Terminal 1 - Datadog Agent:**
```bash
docker run -d --name datadog-agent \
  -e DD_API_KEY=$DD_API_KEY \
  -e DD_SITE=us5.datadoghq.com \
  -e DD_APM_ENABLED=true \
  -e DD_APM_NON_LOCAL_TRAFFIC=true \
  -p 8126:8126 \
  gcr.io/datadoghq/agent:latest
```

**Terminal 2 - API Server:**
```bash
cd apps/api
export GOOGLE_APPLICATION_CREDENTIALS=~/vertex-runner-key.json
export GOOGLE_CLOUD_PROJECT=active-observability
export MODEL=gemini-2.5-flash
export ENV=prod
npm run dev
```

**Terminal 3 - Web App:**
```bash
cd apps/web
NEXT_PUBLIC_API_URL=http://localhost:8080 npm run dev
```

**Terminal 4 - Traffic Generator:**
```bash
API_URL=http://localhost:8080 npx tsx scripts/traffic-generator.ts
```

## Observability Strategy

### Telemetry Signals

- **APM**: Automatic instrumentation via dd-trace with custom LLM spans
- **Logs**: Structured LLM_CALL_COMPLETED events with full context
- **Metrics**: Token counts, latency, validation pass/fail rates

### Detection Rules

1. **Semantic Drift**: Monitors schema validation failures to detect when LLM outputs deviate from expected format. Triggers when failure count exceeds threshold, indicating potential prompt regression or model behavior changes.

2. **Budget Burn**: Monitors successful call volume to detect cost spikes. High call rates may indicate retry loops, traffic bursts, or need for rate limiting.

3. **UX Friction**: Monitors error rates to detect issues impacting users. Error spikes require immediate investigation.

### Dashboard

The dashboard provides visibility into:
- Real-time health metrics (calls, validations, errors)
- Detection rule status with threshold markers
- Performance trends (latency with SLO markers)
- LLM analysis by prompt version and route mode
- Live log stream

## API Endpoints

### POST /review

Analyzes a transaction for compliance risks.

**Request:**
```json
{
  "amount": 5000,
  "sender": "Alice Corp",
  "receiver": "Bob LLC",
  "country": "US",
  "memo": "Consulting services"
}
```

**Response:**
```json
{
  "trace_id": "uuid",
  "prompt_version": "v7",
  "route_mode": "BALANCED",
  "decision": {
    "decision": "APPROVE",
    "risk_score": 15,
    "policy_flags": ["NONE"],
    "rationale": "Low risk transaction",
    "recommended_next_step": "Process transaction"
  },
  "validator_pass": true
}
```

## Datadog Configuration

All Datadog configurations are exported in `infra/datadog/`:

- `dashboard.json` - Dashboard definition
- `monitors/` - Individual monitor definitions
- `monitors-export.json` - Combined monitor export
- `incident-export.json` - Example incident

## Deployment

### Cloud Run

```bash
cd apps/api
gcloud builds submit --tag gcr.io/PROJECT_ID/compliance-api
gcloud run deploy compliance-api \
  --image gcr.io/PROJECT_ID/compliance-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "DD_API_KEY=xxx,DD_SITE=us5.datadoghq.com,MODEL=gemini-2.5-flash"
```

## Traffic Generator

The traffic generator simulates diverse transaction scenarios:

```bash
API_URL=http://localhost:8080 npx tsx scripts/traffic-generator.ts
```

Scenarios include:
- Low-risk transactions (US, CA, UK)
- Medium-risk transactions (DE, JP)
- High-risk transactions (RU, CN, KY)
- Schema drift triggers (older prompt versions)
- Large transactions (budget burn)
- Safety escalations (sanctions, structuring)

## License

Apache 2.0 - See LICENSE file for details.
