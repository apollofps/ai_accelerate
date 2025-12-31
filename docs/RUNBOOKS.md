# Runbooks (copy/paste)

## Semantic Drift (SEV-1)
1) Open Case “Semantic Drift – PROD”.
2) Scope by `prompt_version` and `route_mode`.
3) Inspect validator_error and safety_flags in sample logs/traces.
4) Mitigate: set `global_mode=SAFE`, rollback `prompt_version` to last good, drop temperature to 0.2.
5) Verify: validator_fail_rate normalizes for 10m, then close Case with summary + prompt diff.

## Budget Burn (SEV-2)
1) Confirm p95(total_tokens) or tokens_per_success spike by `prompt_version`.
2) Mitigate: cap `max_output_tokens` (e.g., 256), switch `/review` to FAST, rollback prompt if needed.
3) Verify tokens/min and p95 total_tokens return to baseline.

## UX Friction (SEV-2)
1) Review RUM rage/dead clicks on `/review`, open session replay.
2) Jump to correlated traces; check LLM latency and validator fails.
3) Mitigate: FAST routing for `/review`, add UI guardrails (disable repeat clicks, show loading).
4) Verify rage clicks drop and latency improves.

