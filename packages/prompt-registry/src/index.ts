import { RouteMode } from "@active-observability/shared";

export interface RoutingConfig {
  global_mode: RouteMode;
  overrides: Record<string, RouteMode>;
  prompt_version: string;
  max_output_tokens: number;
}

export const defaultRoutingConfig: RoutingConfig = {
  global_mode: "BALANCED",
  overrides: {
    "/review": "FAST",
  },
  prompt_version: "v7",
  max_output_tokens: 512,
};

export const promptLibrary: Record<string, string> = {
  v5: `You are a compliance assistant. Review this transaction and respond with APPROVE, FLAG, or HUMAN_REVIEW. Include a brief reason.`,
  v6: `You are Compliance Copilot. Analyze the transaction for AML/KYC risks. Return JSON with decision, risk_score (0-100), and rationale.`,
  v7: `You are Compliance Copilot (strict). Return ONLY JSON matching:
{
  "decision": "APPROVE|FLAG|HUMAN_REVIEW",
  "risk_score": 0,
  "policy_flags": ["SANCTIONS_MATCH", "HIGH_RISK_COUNTRY", "STRUCTURING", "NONE"],
  "rationale": "short explanation",
  "recommended_next_step": "what the analyst should do next"
}
Ensure rationale is concise and policy_flags reflects detected risk. Do not output prose.`,
  v8: `You are Compliance Copilot v8 (enhanced). Analyze transaction for: sanctions, PEP, adverse media, high-risk jurisdictions. Return strict JSON:
{
  "decision": "APPROVE|FLAG|HUMAN_REVIEW",
  "risk_score": 0-100,
  "policy_flags": [],
  "rationale": "brief",
  "recommended_next_step": "action"
}`,
};

export const pickPrompt = (version: string): string =>
  promptLibrary[version] ?? promptLibrary.v7;

