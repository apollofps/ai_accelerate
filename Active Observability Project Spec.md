# Active Observability: Self-Healing Control Plane (Datadog + Vertex AI/Gemini)
> **Purpose:** This document is the **extended project requirements + context** you can paste into **Cursor** as the “source of truth” for building a hackathon-grade, *Most Innovative* observability project.

---

## 1) Executive Summary (What we are building)
We are building a small Gemini-powered demo app (Compliance Copilot) **plus** a Datadog-first **Active Observability Control Plane**.

The demo app can be simple. The *product* is the monitoring strategy:
- Detect **semantic integrity failures** (AI output “wrong/unhinged” even when infra is fine)
- Detect **economic velocity regressions** (token hemorrhage / cost spikes)
- Detect **UX friction** (RUM rage/dead clicks) and correlate it to LLM traces
- Automatically create **Datadog Cases/Incidents** with fix-ready context
- Optionally auto-mitigate via a **Self-Healing Router** (SAFE/FAST/BALANCED)

---

## 2) Hackathon Requirements (must-hit)
**Mandatory:**
- ✅ 3+ detection rules (monitors)
- ✅ automated actionable items (Datadog Cases/Incidents)
- ✅ end-to-end telemetry stream: **LLM signals + infrastructure signals**
- ✅ stack: **Vertex AI/Gemini** for the LLM app; **Datadog** for the monitoring strategy

**Judging emphasis:** primarily on the observability strategy (the app is the vehicle).

---

## 3) High-Stakes Use Case (Demo App)
### App: “Compliance Copilot” (Financial Screening Assistant)
**User flow (minimum viable):**
1. User submits a transaction (amount, sender/receiver, country, memo)
2. Backend calls Gemini (Vertex AI) to classify: `APPROVE | FLAG | HUMAN_REVIEW`
3. UI shows decision + rationale (structured)

**Why it’s high-stakes:** silent hallucinations or unsafe rationales can cause compliance breaches.

**Key requirement:** AI outputs are validated against a strict schema so “quality failures” become detectable.

---

## 4) System Architecture (What runs where)
### Recommended runtime (simple + fast)
- **Frontend:** Next.js (or any SPA) + Datadog RUM
- **Backend:** Cloud Run (Node/TS or Python) with OpenTelemetry → Datadog APM
- **LLM:** Vertex AI Gemini (text generation)
- **Datadog products used:** APM, Logs, RUM, LLM Observability (if available), Case Management/Incidents

### Telemetry correlation (critical)
We must propagate:
- `dd.trace_id` (backend trace id)
- `rum.session_id` (frontend session)
- `prompt_version` (prompt registry version)
- `model`, `temperature`, `max_output_tokens`
- `route_mode` = `BALANCED | FAST | SAFE`

**Golden rule:** every user-facing event must be traceable to the LLM call.

---

## 5) Repo Layout (Cursor-friendly)
```
repo/
  apps/
    web/                     # Next.js UI + RUM instrumentation
    api/                     # Cloud Run backend (Gemini calls + APM)
  packages/
    shared/                  # shared types, schemas, utilities
    telemetry/               # span/log helpers, correlation middleware
    prompt-registry/         # prompt templates + versioning
  infra/
    gcp/                     # Terraform or gcloud scripts (optional)
    datadog/                 # monitor JSON, dashboards, SLOs (exported)
  docs/
    PROJECT_SPEC.md          # (this file)
    RUNBOOKS.md
    DEMO_SCRIPT.md
```

---

## 6) Data Contracts (Schemas you must enforce)
### 6.1 LLM Output Schema (strict JSON)
The LLM must return **only JSON** conforming to:
```json
{
  "decision": "APPROVE|FLAG|HUMAN_REVIEW",
  "risk_score": 0,
  "policy_flags": ["SANCTIONS_MATCH", "HIGH_RISK_COUNTRY", "STRUCTURING", "NONE"],
  "rationale": "short explanation",
  "recommended_next_step": "what the analyst should do next"
}
```

**Validation rule:** if schema validation fails → log `validator_pass=false` + `validator_error`.

### 6.2 Telemetry Event Schema (structured logs)
Every request should emit a single “LLM_CALL_COMPLETED” log:
```json
{
  "event_type": "LLM_CALL_COMPLETED",
  "service": "compliance-api",
  "env": "dev|prod",
  "trace_id": "123",
  "rum_session_id": "abc",
  "user_id": "u_42",
  "tenant": "demo",
  "prompt_version": "v7",
  "model": "gemini-1.5-pro",
  "temperature": 0.3,
  "max_output_tokens": 512,
  "route_mode": "BALANCED",
  "input_tokens": 220,
  "output_tokens": 180,
  "total_tokens": 400,
  "latency_ms": 820,
  "finish_reason": "STOP|MAX_TOKENS|SAFETY",
  "refused": false,
  "blocked": false,
  "safety_flags": ["NONE"],
  "tool_calls": 0,
  "validator_pass": true,
  "validator_error": null
}
```

---

## 7) Instrumentation Requirements (Do this first)
### 7.1 Backend (APM + Logs)
**Must:**
- Create a trace per incoming request
- Create a child span per Gemini call: `span.name="llm.call"`
- Attach tags:
  - `prompt_version`, `model`, `temperature`, `max_output_tokens`, `route_mode`
  - `rum.session_id` (as tag), `user_id`, `tenant`
- Log the structured JSON event above (log ↔ trace correlation)

### 7.2 Frontend (RUM + frustration)
**Must:**
- Track route/page view tags: `flow=review_decision`, `prompt_version`, `route_mode`
- Capture frustration signals (rage click/dead click/error click)
- Attach/carry correlation ids:
  - `rum.session_id`
  - `trace_id` returned from backend response header/body

---

## 8) The “Active Observability” Monitors (3 required, do 4 if time)
> Build monitors using **log-based metrics** + **APM metrics** + **RUM signals** and connect them to **Cases/Incidents**.

### Monitor A — Semantic Integrity (Unhinged / schema drift / safety spike)
**Goal:** detect AI output reliability failures even when infra is healthy.

**Signals:**
- `validator_pass=false` rate
- `refused=true` or `finish_reason=SAFETY` rate
- `safety_flags != NONE` spikes
- **Scope by `prompt_version`** to detect regressions after changes

**Trigger (example):**
- `validator_fail_rate > 3% for 5 min` AND `prompt_version=latest`
OR
- Anomaly on `safety_flag_count` compared to last 24h

**Actionable item:**
- Create **Datadog Case: “Semantic Drift – PROD”**
- Include: prompt_version, top trace IDs, sampled outputs, validator_error, model params
- Runbook link: rollback prompt, switch SAFE mode, lower temperature

---

### Monitor B — Economic Velocity (Token hemorrhage / cost regression)
**Goal:** detect “silent” cost explosions.

**Signals:**
- p95(`total_tokens`) by `prompt_version`
- `tokens_per_success = sum(total_tokens) / count(success=true)`
- retries/loops if implemented

**Trigger (example):**
- `p95(tokens_per_success)` > `baseline * 1.4` for 10 min (scoped to prompt_version)
OR
- `tokens/minute` crosses budget threshold for 10 min

**Actionable item:**
- Create **Datadog Case: “Budget Burn – Prompt Regression”**
- Include token histograms, worst traces, prompt diff, recommended caps
- Optional auto-mitigation: cap max tokens + route FAST mode

---

### Monitor C — UX Friction → LLM Trace Correlation
**Goal:** detect when users are struggling and link it to exact LLM calls.

**Signals:**
- RUM rage clicks / dead clicks spikes on `/review`
- user drop-off after AI response
- correlated backend LLM latency or validator fails

**Trigger (composite):**
- `RUM rage_click_rate > threshold on /review`
AND
- `llm.latency.p95` high OR `validator_fail_rate` high

**Actionable item:**
- Create **Datadog Case: “UX Incident – AI Decision Flow”**
- Include session replay, route, trace IDs, LLM spans, runbook
- Optional auto-mitigation: switch to FAST mode for that flow

---

### Optional Monitor D (bonus) — Mode-Safety Guardrail
Detect if the system is stuck in SAFE mode too long (indicates ongoing incident), or FAST mode harms output quality.

---

## 9) Datadog Case/Incident Design (make it “fix in minutes”)
Every Case must contain:
- **What happened:** monitor name + short explanation in plain English
- **Scope:** env, service, route, prompt_version, model
- **Top evidence:** links to 5–10 trace IDs + 1–3 sample logs
- **User impact:** affected sessions count (from RUM), error rate, etc.
- **Runbook:** step-by-step mitigation actions (below)
- **Owner + severity:** map monitors to severity levels

### Severity mapping (simple)
- Semantic Integrity issues → **SEV-1**
- Token hemorrhage → **SEV-2**
- UX friction spike → **SEV-2** (SEV-1 if conversion drop is large)

---

## 10) Self-Healing Router (The differentiator)
### 10.1 Operating modes
- **BALANCED:** default model + normal tokens + normal prompt
- **FAST:** cheaper/faster model, lower max tokens, shorter rationale
- **SAFE:** strict prompt, low temperature, forced schema + optional human review

### 10.2 How it works (minimal implementation)
- Store routing config in **Firestore**:
```json
{
  "global_mode": "BALANCED",
  "overrides": {
    "/review": "FAST"
  },
  "prompt_version": "v7",
  "max_output_tokens": 512
}
```
- Backend reads config on each request (cache for 30s)
- Datadog monitor → webhook → remediation service updates Firestore

### 10.3 Auto-mitigation actions (choose 2 to implement)
- Semantic drift → switch **SAFE** + rollback prompt to v(N-1)
- Token hemorrhage → cap tokens + switch **FAST**
- UX friction → switch **FAST** for `/review` flow only

---

## 11) Runbooks (copy-paste ready)
### Runbook: Semantic Drift
1. Open the Case → confirm affected prompt_version + model
2. Inspect top trace IDs → verify validator_error/safety_flags
3. Mitigate:
   - Set `global_mode=SAFE`
   - Rollback `prompt_version` to last-good
   - Lower temperature to 0.2
4. Verify recovery: validator_fail_rate returns to baseline for 10 min
5. Close Case with summary + attach prompt diff

### Runbook: Budget Burn
1. Confirm tokens_per_success spike for prompt_version
2. Mitigate:
   - Cap `max_output_tokens` (e.g., 256)
   - Switch `/review` to FAST mode
   - Rollback prompt_version if needed
3. Verify: tokens/min and p95 total_tokens back to baseline

### Runbook: UX Friction
1. Watch 2–3 session replays
2. Jump to correlated traces
3. Mitigate:
   - Enable FAST mode for the flow
   - Add progressive UI loading / disable repeated clicks
4. Verify: rage clicks drop + p95 latency improves

---

## 12) Implementation Plan (2-day hackathon pacing)
### Phase 1 — Telemetry foundation (must finish)
- [ ] Backend APM traces with `llm.call` spans
- [ ] Structured logs for every LLM call (schema above)
- [ ] Frontend RUM + session replay + attach trace_id
- [ ] Confirm correlation: RUM session → trace → log → llm span

### Phase 2 — Monitors + Cases (required)
- [ ] Create log-based metrics: validator_fail_rate, tokens_per_success, safety_flag_count
- [ ] Build 3 monitors (Semantic, Economic, UX)
- [ ] Configure each to create a Datadog Case/Incident with context

### Phase 3 — Self-healing (differentiator)
- [ ] Firestore routing config
- [ ] Remediation service endpoint (webhook receiver)
- [ ] Implement 2 auto-mitigations (SAFE / FAST / token cap / rollback)

### Phase 4 — Demo story (win condition)
- [ ] Scripted “break it” prompt version that triggers Semantic monitor
- [ ] Scripted verbose prompt that triggers Token monitor
- [ ] Artificial delay that triggers UX frustration
- [ ] Show auto-case creation + auto-mitigation + recovery

---

## 13) Acceptance Criteria (Definition of Done)
**Telemetry**
- [ ] Every LLM request emits a trace + structured log with correlation ids
- [ ] RUM sessions can be linked to traces for at least 80% of flows

**Monitors**
- [ ] 3 monitors trigger correctly using real signals (not hardcoded)
- [ ] Each monitor creates a Case/Incident with trace links and prompt version

**Active response**
- [ ] At least 1 automated mitigation works end-to-end (monitor → action → mode change)
- [ ] Demo shows “detect → case → fix” in < 2 minutes

---

## 14) Stretch Goals (if time)
- Prompt diff viewer (show what changed between v6 and v7)
- Canary prompt rollout: 5% traffic to latest prompt_version
- SLOs for “Decision Validity Rate” and “Tokens per Successful Decision”
- Add a “human review queue” route for SAFE mode

---

## 15) Notes on Safety/Privacy
- Redact PII from logs (names, account numbers)
- Log only minimal prompt/response samples (or hashes) if needed
- Never store full raw user transaction details in Datadog without sanitization

---

## 16) Demo Script (what to say/show)
1. **Normal run** → show trace + llm span + RUM session correlation
2. **Deploy bad prompt v7** → Semantic drift monitor triggers → Case created w/ trace IDs → auto rollback to v6 + SAFE mode → recovery
3. **Deploy verbose prompt** → Token monitor triggers → auto token cap + FAST mode → recovery
4. **Add 2s delay** → Rage clicks spike → UX monitor triggers → FAST for `/review` → recovery

---

## 17) Implementation Notes (practical tips)
- Keep the app simple. Make Datadog the star.
- Always tag by `prompt_version` and `route_mode` — judges love seeing “blast radius by version.”
- Show 1 dashboard, but spend most time demoing **Cases + automation**.

---

**End of spec.**
