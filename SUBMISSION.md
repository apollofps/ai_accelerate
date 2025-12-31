# Hackathon Submission: Active Observability - Compliance Copilot

## Submission Checklist

| Requirement | Status | Details |
|-------------|--------|---------|
| Hosted Application URL | Pending | Deploy to Cloud Run |
| Public Repo | Pending | Push to GitHub |
| OSI License | Complete | Apache 2.0 |
| Instrumented LLM App | Complete | apps/api/ + apps/web/ |
| README with deployment | Complete | README.md |
| Datadog Config JSONs | Complete | infra/datadog/ |
| Datadog Org Name | Complete | Aswin Rajendran's Org |
| Traffic Generator | Complete | scripts/traffic-generator.ts |
| 3-min Video | Pending | Record walkthrough |

---

## Datadog Organization

- **Organization Name**: Aswin Rajendran's Org
- **Site**: us5.datadoghq.com
- **Dashboard**: https://us5.datadoghq.com/dashboard/bqh-vn2-wm4
- **Incident**: https://us5.datadoghq.com/incidents/f12a7d48-d38c-5afe-b682-025e771aedca

---

## Detection Rules (Monitors)

| Monitor | ID | Query | Threshold | Rationale |
|---------|-----|-------|-----------|-----------|
| Semantic Drift | 17341377 | @validator_pass:false | >2 in 5min | Detects when LLM outputs deviate from expected schema |
| Budget Burn | 17341458 | @validator_pass:true | >5 in 5min | Detects high call volume indicating cost spikes |
| UX Friction | 17344599 | status:error | >1 in 5min | Detects API errors impacting user experience |

### Detection Rule Rationale

1. **Semantic Drift**: LLM outputs are non-deterministic. Schema validation failures indicate prompt regression, model behavior changes, or need for prompt engineering adjustments.

2. **Budget Burn**: LLM API calls are expensive. High call volume indicates potential retry loops, unexpected traffic spikes, or need for rate limiting.

3. **UX Friction**: Errors directly impact users. Error spikes require immediate investigation to maintain system reliability.

---

## Dashboard Sections

1. Health Metrics: Real-time counts of total calls, validations, failures
2. Detection Rules: Timeseries charts with alert thresholds
3. Performance Trends: Latency tracking with SLO markers
4. LLM Analysis: Breakdowns by prompt version and route mode
5. Runbooks: Quick reference for incident response
6. Live Stream: Real-time log flow

---

## Video Walkthrough Script (3 minutes)

### Introduction (30 seconds)
- Compliance Copilot: AI-powered transaction compliance system
- Built with Vertex AI Gemini 2.5 Flash, monitored with Datadog

### Observability Strategy (45 seconds)
- Structured telemetry emitted for every LLM call
- Key signals: latency, token usage, schema validation, route mode
- Full trace correlation for end-to-end observability

### Detection Rules (60 seconds)
- Semantic Drift: Catches AI output schema deviations
- Budget Burn: Alerts on cost spikes from high call volume
- UX Friction: Detects errors impacting users
- Each monitor has clear thresholds and actionable runbooks

### Live Demo (30 seconds)
- Traffic generator execution
- Dashboard real-time updates
- Monitor alerts triggering

### Innovation (15 seconds)
- AI behavior monitoring, not just infrastructure
- Schema validation catches semantic drift proactively
- Prompt versioning enables A/B testing and rollback

---

## Datadog Config Exports

```
infra/datadog/
├── dashboard.json
├── dashboard-export.json
├── monitors-export.json
├── monitors/
│   ├── semantic.json
│   ├── semantic-export.json
│   ├── budget.json
│   ├── budget-export.json
│   ├── ux.json
│   └── ux-export.json
└── incident-export.json
```

---

## Deploy to Cloud Run

```bash
# Build and push container
cd apps/api
gcloud builds submit --tag gcr.io/active-observability/compliance-api

# Deploy
gcloud run deploy compliance-api \
  --image gcr.io/active-observability/compliance-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars "DD_API_KEY=xxx,DD_SITE=us5.datadoghq.com,MODEL=gemini-2.5-flash"
```

---

## Evidence Screenshots Required

1. Dashboard: Full dashboard showing all widgets with data
2. Monitors: All 3 monitors in Alert state
3. Incident: Incident page showing context and timeline
4. Logs: Log stream showing LLM calls with facets
5. Traffic Generator: Terminal showing diverse traffic

---

## Links

- Dashboard: https://us5.datadoghq.com/dashboard/bqh-vn2-wm4
- Monitors: https://us5.datadoghq.com/monitors/manage
- Incident: https://us5.datadoghq.com/incidents/f12a7d48-d38c-5afe-b682-025e771aedca
- Logs: https://us5.datadoghq.com/logs?query=service%3Acompliance-api
