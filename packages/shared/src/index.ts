export type Decision = "APPROVE" | "FLAG" | "HUMAN_REVIEW";

export type PolicyFlag =
  | "SANCTIONS_MATCH"
  | "HIGH_RISK_COUNTRY"
  | "STRUCTURING"
  | "NONE";

export type RouteMode = "BALANCED" | "FAST" | "SAFE";

export interface LlmDecisionPayload {
  decision: Decision;
  risk_score: number;
  policy_flags: PolicyFlag[];
  rationale: string;
  recommended_next_step: string;
}

export interface LlmTelemetryEvent {
  event_type: "LLM_CALL_COMPLETED";
  service: string;
  env: string;
  trace_id: string;
  rum_session_id?: string;
  user_id?: string;
  tenant?: string;
  prompt_version: string;
  model: string;
  temperature: number;
  max_output_tokens: number;
  route_mode: RouteMode;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  finish_reason: "STOP" | "MAX_TOKENS" | "SAFETY";
  refused: boolean;
  blocked: boolean;
  safety_flags: PolicyFlag[];
  tool_calls: number;
  validator_pass: boolean;
  validator_error: string | null;
}

export interface ReviewRequest {
  amount: number;
  sender: string;
  receiver: string;
  country: string;
  memo?: string;
}

export interface ReviewResponse {
  trace_id: string;
  prompt_version: string;
  route_mode: RouteMode;
  decision: LlmDecisionPayload;
  raw_response?: unknown;
  validator_pass: boolean;
  validator_error: string | null;
}

export const isLlmDecisionPayload = (
  candidate: unknown
): candidate is LlmDecisionPayload => {
  if (candidate === null || typeof candidate !== "object") return false;
  const data = candidate as Record<string, unknown>;
  const decisions = ["APPROVE", "FLAG", "HUMAN_REVIEW"];
  const policyFlags = [
    "SANCTIONS_MATCH",
    "HIGH_RISK_COUNTRY",
    "STRUCTURING",
    "NONE",
  ];
  return (
    decisions.includes(data.decision as string) &&
    typeof data.risk_score === "number" &&
    Array.isArray(data.policy_flags) &&
    (data.policy_flags as unknown[]).every((f) =>
      policyFlags.includes(f as string)
    ) &&
    typeof data.rationale === "string" &&
    typeof data.recommended_next_step === "string"
  );
};

