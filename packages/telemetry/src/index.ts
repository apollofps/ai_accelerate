import {
  LlmTelemetryEvent,
  RouteMode,
  ReviewRequest,
  ReviewResponse,
} from "@active-observability/shared";

type Logger = (message: string, meta?: Record<string, unknown>) => void;

export interface TelemetryContext {
  env: string;
  service: string;
  promptVersion: string;
  routeMode: RouteMode;
  model: string;
  temperature: number;
  maxOutputTokens: number;
}

export interface TraceAdapter {
  getTraceId(): string;
  startSpan(name: string, tags?: Record<string, unknown>): SpanHandle;
}

export interface SpanHandle {
  addTags(tags: Record<string, unknown>): void;
  finish(): void;
}

export const makeNoopTraceAdapter = (): TraceAdapter => ({
  getTraceId: () => "",
  startSpan: () => ({
    addTags: () => {},
    finish: () => {},
  }),
});

export const ensureDdTrace = async () => {
  try {
    // Lazy require to avoid crashes if dd-trace is not installed locally.
    const dd = await import("dd-trace");
    if (!dd || !("init" in dd)) {
      return null;
    }
    return dd.default || (dd as unknown);
  } catch (err) {
    return null;
  }
};

export const buildTraceAdapter = (dd: any, service: string): TraceAdapter => {
  if (!dd) return makeNoopTraceAdapter();
  const tracer = dd.tracer || dd.trace;
  if (!tracer) return makeNoopTraceAdapter();
  return {
    getTraceId: () => {
      const span = tracer.scope().active();
      return span ? span.context().toTraceId() : "";
    },
    startSpan: (name, tags) => {
      const span = tracer.startSpan(name, { tags: { service, ...tags } });
      return {
        addTags: (more) => span.setTags(more),
        finish: () => span.finish(),
      };
    },
  };
};

export const emitStructuredLog = (
  logger: Logger,
  event: LlmTelemetryEvent
): void => {
  // Send to Datadog if configured, otherwise use provided logger
  if (typeof logger === "function") {
    logger("LLM_CALL_COMPLETED", event as unknown as Record<string, unknown>);
  }
};

// Export Datadog log forwarder
export { initDatadogLogs, sendLogToDatadog } from "./datadog-logs";

export const buildTelemetryEvent = (
  ctx: TelemetryContext,
  req: ReviewRequest,
  res: ReviewResponse,
  metrics: {
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    finishReason: "STOP" | "MAX_TOKENS" | "SAFETY";
    refused: boolean;
    blocked: boolean;
    safetyFlags: string[];
    toolCalls: number;
  }
): LlmTelemetryEvent => {
  const totalTokens = metrics.inputTokens + metrics.outputTokens;
  return {
    event_type: "LLM_CALL_COMPLETED",
    service: ctx.service,
    env: ctx.env,
    trace_id: res.trace_id,
    rum_session_id: undefined,
    user_id: "demo-user",
    tenant: "demo",
    prompt_version: ctx.promptVersion,
    model: ctx.model,
    temperature: ctx.temperature,
    max_output_tokens: ctx.maxOutputTokens,
    route_mode: ctx.routeMode,
    input_tokens: metrics.inputTokens,
    output_tokens: metrics.outputTokens,
    total_tokens: totalTokens,
    latency_ms: metrics.latencyMs,
    finish_reason: metrics.finishReason,
    refused: metrics.refused,
    blocked: metrics.blocked,
    safety_flags: metrics.safetyFlags as any,
    tool_calls: metrics.toolCalls,
    validator_pass: res.validator_pass,
    validator_error: res.validator_error,
  };
};

